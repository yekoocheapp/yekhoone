"use client";

/**
 * Client-side WebRTC & Web Audio API helpers for the YeKhoone Online Neshasst Room:
 * 1. ICE servers (default STUN + optional self-hosted coturn via env vars)
 * 2. Real-time Voice Disguiser (Pitch-Shifter + Formant Coloration) keeping Persian speech clear & intelligible
 * 3. Real-time Microphone Level Meter for Pre-Join Lobby
 */

export function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" }
  ];

  const turnUrlsRaw = process.env.NEXT_PUBLIC_TURN_URLS?.trim();
  if (turnUrlsRaw) {
    const urls = turnUrlsRaw
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      const turnEntry: RTCIceServer = { urls };
      const username = process.env.NEXT_PUBLIC_TURN_USERNAME?.trim();
      const credential = process.env.NEXT_PUBLIC_TURN_CREDENTIAL?.trim();
      if (username) turnEntry.username = username;
      if (credential) turnEntry.credential = credential;
      servers.push(turnEntry);
    }
  }

  return servers;
}

export interface VoiceDisguisePipeline {
  processedStream: MediaStream;
  cleanup: () => void;
}

/**
 * Real-time browser Voice Disguiser using a dual-delay Hann-windowed pitch shifter
 * + gentle formant coloration + dynamics compressor.
 * Shifts pitch ~ -3.2 semitones while preserving crisp Persian consonant intelligibility.
 */
export function createVoiceDisguisePipeline(
  rawAudioStream: MediaStream
): VoiceDisguisePipeline {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  const ctx = new AudioCtx();
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const source = ctx.createMediaStreamSource(rawAudioStream);

  // Subtle dual-delay granular pitch shifter
  const shiftSemitones = -3.2;
  const pitchFactor = Math.pow(2, shiftSemitones / 12); // ~0.83
  const bufferTime = 0.085; // 85ms window gives natural vocal quality
  const fadeRate = (1 - pitchFactor) / bufferTime;

  const delayA = ctx.createDelay(0.5);
  const delayB = ctx.createDelay(0.5);
  const gainA = ctx.createGain();
  const gainB = ctx.createGain();

  const processor = ctx.createScriptProcessor(1024, 1, 1);
  // Keep script processor node alive silently via a zero-gain sink
  const silentGain = ctx.createGain();
  silentGain.gain.value = 0;

  let phase = 0;
  processor.onaudioprocess = () => {
    const dt = 1024 / ctx.sampleRate;
    phase = (phase + fadeRate * dt) % 1;
    if (phase < 0) phase += 1;

    const phaseA = phase;
    const phaseB = (phase + 0.5) % 1;

    const t = ctx.currentTime;
    delayA.delayTime.setTargetAtTime(0.012 + phaseA * bufferTime, t, 0.008);
    delayB.delayTime.setTargetAtTime(0.012 + phaseB * bufferTime, t, 0.008);

    // Smooth triangular/sine crossfade prevents clicks
    const wA = Math.sin(phaseA * Math.PI);
    const wB = Math.sin(phaseB * Math.PI);
    gainA.gain.setTargetAtTime(wA * wA, t, 0.008);
    gainB.gain.setTargetAtTime(wB * wB, t, 0.008);
  };

  // Formant coloration filter chain (masks personal vocal signature while keeping speech clear)
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = "highpass";
  lowCut.frequency.value = 95;

  const formantShift = ctx.createBiquadFilter();
  formantShift.type = "peaking";
  formantShift.frequency.value = 1150;
  formantShift.Q.value = 1.4;
  formantShift.gain.value = -5.5;

  const presenceBoost = ctx.createBiquadFilter();
  presenceBoost.type = "peaking";
  presenceBoost.frequency.value = 2850;
  presenceBoost.Q.value = 1.1;
  presenceBoost.gain.value = 4.0;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -22;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.12;

  const dest = ctx.createMediaStreamDestination();

  source.connect(lowCut);
  lowCut.connect(delayA);
  lowCut.connect(delayB);
  delayA.connect(gainA);
  delayB.connect(gainB);
  gainA.connect(formantShift);
  gainB.connect(formantShift);
  formantShift.connect(presenceBoost);
  presenceBoost.connect(compressor);
  compressor.connect(dest);

  // Clock the phase modulator
  source.connect(processor);
  processor.connect(silentGain);
  silentGain.connect(ctx.destination);

  return {
    processedStream: dest.stream,
    cleanup: () => {
      try {
        processor.disconnect();
        source.disconnect();
        dest.disconnect();
      } catch {}
      void ctx.close().catch(() => {});
    }
  };
}

/**
 * Computes real-time normalized mic volume (0..100) for Pre-Join Lobby meter.
 */
export function createMicLevelMeter(
  stream: MediaStream,
  onLevel: (level: number) => void
): () => void {
  const audioTracks = stream.getAudioTracks();
  if (audioTracks.length === 0) {
    onLevel(0);
    return () => {};
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.7;
  source.connect(analyser);

  const data = new Uint8Array(analyser.frequencyBinCount);
  let rafId = 0;
  let stopped = false;

  const tick = () => {
    if (stopped) return;
    analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    const avg = sum / data.length;
    onLevel(Math.min(100, Math.round((avg / 140) * 100)));
    rafId = requestAnimationFrame(tick);
  };
  tick();

  return () => {
    stopped = true;
    cancelAnimationFrame(rafId);
    try {
      source.disconnect();
    } catch {}
    void ctx.close().catch(() => {});
  };
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getMediaErrorName(err: unknown): string {
  if (err && typeof err === "object" && "name" in err && typeof (err as { name: unknown }).name === "string") {
    return (err as { name: string }).name;
  }
  return "";
}

function ensureMediaDevicesAvailable(): void {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new DOMException("Insecure context or missing mediaDevices", "SecurityError");
  }
}

export function describeMediaDeviceError(err: unknown, kind: "camera" | "mic"): string {
  const errName = getMediaErrorName(err);
  const label = kind === "camera" ? "دوربین" : "میکروفون";
  const winSection = kind === "camera" ? "Camera" : "Microphone";
  const suffix = errName ? ` (${errName})` : "";

  if (errName === "SecurityError") {
    return `دسترسی به ${label} در این آدرس مجاز نیست. لطفاً صفحه را با http://localhost:3000 یا HTTPS باز کنید.${suffix}`;
  }
  if (
    errName === "NotReadableError" ||
    errName === "TrackStartError" ||
    errName === "AbortError"
  ) {
    return `${label} توسط تب یا برنامه دیگری (مثل صفحه تست وب‌کم آنلاین یا درایور ویندوز) قفل شده است. سایر تب‌ها و برنامه‌های استفاده‌کننده از ${label} را ببندید و دوباره تلاش کنید.${suffix}`;
  }
  if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
    return `مجوز استفاده از ${label} مسدود شده است. مجوز سایت در مرورگر Edge و بخش Settings > Privacy & Security > ${winSection} ویندوز ۱۱ را بررسی کنید.${suffix}`;
  }
  if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
    return `هیچ ${label} فعالی روی سیستم شناسایی نشد. اتصال دستگاه و درایور آن را بررسی کنید.${suffix}`;
  }
  if (errName === "OverconstrainedError") {
    return `تنظیمات درخواستی توسط ${label} انتخاب‌شده پشتیبانی نمی‌شود. دستگاه دیگری انتخاب یا دوباره تلاش کنید.${suffix}`;
  }

  return `دسترسی به ${label} برقرار نشد. وضعیت اتصال و مجوزهای مرورگر را بررسی کنید.${suffix}`;
}

export async function acquireCameraStream(deviceId?: string): Promise<MediaStream> {
  ensureMediaDevicesAvailable();

  const tryDefault = () => navigator.mediaDevices.getUserMedia({ video: true, audio: false });

  if (deviceId) {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { ideal: deviceId } },
        audio: false
      });
    } catch (err) {
      const name = getMediaErrorName(err);
      if (
        name !== "OverconstrainedError" &&
        name !== "NotFoundError" &&
        name !== "NotReadableError" &&
        name !== "TrackStartError" &&
        name !== "AbortError"
      ) {
        throw err;
      }
      if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
        await delayMs(350);
      }
      try {
        return await tryDefault();
      } catch (fallbackErr) {
        const fbName = getMediaErrorName(fallbackErr);
        if (fbName === "NotReadableError" || fbName === "TrackStartError" || fbName === "AbortError") {
          await delayMs(350);
          return await tryDefault();
        }
        throw fallbackErr;
      }
    }
  }

  try {
    return await tryDefault();
  } catch (err) {
    const name = getMediaErrorName(err);
    if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
      await delayMs(350);
      return await tryDefault();
    }
    throw err;
  }
}

export async function acquireMicStream(deviceId?: string): Promise<MediaStream> {
  ensureMediaDevicesAvailable();

  const tryProcessed = () =>
    navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: false
    });
  const tryRaw = () => navigator.mediaDevices.getUserMedia({ audio: true, video: false });

  if (deviceId) {
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: { ideal: deviceId }, echoCancellation: true, noiseSuppression: true },
        video: false
      });
    } catch (err) {
      const name = getMediaErrorName(err);
      if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
        throw err;
      }
    }
  }

  try {
    return await tryProcessed();
  } catch (err) {
    const name = getMediaErrorName(err);
    if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
      throw err;
    }
    if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
      await delayMs(250);
    }
    try {
      return await tryRaw();
    } catch (rawErr) {
      const rawName = getMediaErrorName(rawErr);
      if (rawName === "NotReadableError" || rawName === "TrackStartError" || rawName === "AbortError") {
        await delayMs(250);
        return await tryRaw();
      }
      throw rawErr;
    }
  }
}
