"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

declare global {
  interface Window {
    ReactNativeWebView?: {
      postMessage: (data: string) => void;
    };
    __ykSetToken?: (token: string) => void;
    __ykPlayAudio?: (id: string, relativeUrl: string, token: string) => Promise<void>;
    __ykPauseAudio?: () => void;
    __ykSeekAudio?: (ratio: number) => void;
  }
}

function postToNative(payload: Record<string, unknown>) {
  try {
    window.ReactNativeWebView?.postMessage(JSON.stringify(payload));
  } catch {
    // Ignore outside WebView
  }
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} کیلوبایت`;
  return `${bytes} بایت`;
}

function VoiceRecorderBridge() {
  const tokenRef = useRef<string>("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const [status, setStatus] = useState<"idle" | "recording" | "uploading" | "error">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [progress, setProgress] = useState(0);
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: 24 }, () => 18));
  const [errorMsg, setErrorMsg] = useState("");

  const stopResources = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    window.__ykSetToken = (tok: string) => {
      tokenRef.current = tok || "";
    };
    const onMsg = (event: MessageEvent) => {
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type === "SET_TOKEN" && typeof data.token === "string") {
          tokenRef.current = data.token;
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener("message", onMsg);
    postToNative({ type: "BRIDGE_READY", mode: "voice" });
    return () => {
      window.removeEventListener("message", onMsg);
      stopResources();
    };
  }, [stopResources]);

  const startRecording = async () => {
    setErrorMsg("");
    chunksRef.current = [];
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      const msg = "ضبط صدا روی این دستگاه پشتیبانی نمی‌شود.";
      setErrorMsg(msg);
      setStatus("error");
      postToNative({ type: "ERROR", message: msg });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const candidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];
      const supportedMime = candidates.find((m) => {
        try {
          return MediaRecorder.isTypeSupported(m);
        } catch {
          return false;
        }
      });

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.start(200);
      startTimeRef.current = Date.now();
      setElapsed(0);
      setStatus("recording");

      timerRef.current = window.setInterval(() => {
        setElapsed((Date.now() - startTimeRef.current) / 1000);
      }, 250);

      // Live audio waveform analyzer
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(buf);
            const nextBars: number[] = [];
            for (let i = 0; i < 24; i++) {
              const v = buf[i % buf.length] || 0;
              nextBars.push(Math.max(12, Math.min(100, Math.round((v / 255) * 100))));
            }
            setBars(nextBars);
            rafRef.current = window.requestAnimationFrame(tick);
          };
          tick();
        }
      } catch {
        // Waveform visual is optional
      }
    } catch {
      const msg = "دسترسی به میکروفون داده نشد. لطفاً مجوز میکروفون را فعال کنید.";
      setErrorMsg(msg);
      setStatus("error");
      postToNative({ type: "ERROR", message: msg });
    }
  };

  const handleCancel = () => {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    stopResources();
    postToNative({ type: "CANCEL" });
  };

  const handleStopAndUpload = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;

    const finalDuration = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    setStatus("uploading");
    setProgress(5);

    recorder.onstop = () => {
      stopResources();
      const mime = recorder.mimeType || "audio/webm";
      const ext = mime.includes("mp4") || mime.includes("m4a")
        ? "m4a"
        : mime.includes("ogg")
        ? "ogg"
        : "webm";
      const blob = new Blob(chunksRef.current, { type: mime });
      if (blob.size < 200) {
        const msg = "پیام صوتی بسیار کوتاه است؛ دوباره ضبط کنید.";
        setErrorMsg(msg);
        setStatus("error");
        return;
      }

      const fileName = `voice_${Date.now()}.${ext}`;
      const fd = new FormData();
      fd.append("file", blob, fileName);
      fd.append("kind", "voice");

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/chat/upload");
      if (tokenRef.current) {
        xhr.setRequestHeader("Authorization", `Bearer ${tokenRef.current}`);
      }
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          setProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300 && data?.url) {
            postToNative({
              type: "VOICE_UPLOADED",
              url: data.url,
              fileName: data.fileName || fileName,
              fileMime: data.fileMime || mime,
              fileSize: data.fileSize || blob.size,
              voiceDuration: finalDuration,
            });
          } else {
            const msg = data?.error || "آپلود پیام صوتی ناموفق بود.";
            setErrorMsg(msg);
            setStatus("error");
            postToNative({ type: "ERROR", message: msg });
          }
        } catch {
          const msg = "پاسخ نامعتبر از سرور هنگام آپلود صدا.";
          setErrorMsg(msg);
          setStatus("error");
          postToNative({ type: "ERROR", message: msg });
        }
      };
      xhr.onerror = () => {
        const msg = "خطا در اتصال به سرور هنگام ارسال صدا.";
        setErrorMsg(msg);
        setStatus("error");
        postToNative({ type: "ERROR", message: msg });
      };
      xhr.send(fd);
    };

    try {
      recorder.stop();
    } catch {
      stopResources();
      postToNative({ type: "ERROR", message: "توقف ضبط صدا با خطا مواجه شد." });
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-5 select-none">
      <div className="space-y-2 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold">
          <span className={`w-2 h-2 rounded-full ${status === "recording" ? "bg-rose-500 animate-pulse" : "bg-amber-400"}`} />
          <span>
            {status === "recording"
              ? "در حال ضبط پیام صوتی..."
              : status === "uploading"
              ? `در حال ارسال... ${progress}%`
              : status === "error"
              ? "خطا در ضبط صدا"
              : "ضبط پیام صوتی"}
          </span>
        </div>

        <div className="text-4xl font-black tracking-wider text-white font-mono pt-2">
          {formatTimer(elapsed)}
        </div>
      </div>

      {/* Live Waveform */}
      <div className="h-24 flex items-center justify-center gap-1 px-2">
        {bars.map((h, i) => (
          <div
            key={i}
            className="w-1.5 rounded-full transition-all duration-100"
            style={{
              height: `${status === "recording" ? h : 16}%`,
              backgroundColor: status === "recording" ? "#f59e0b" : "#334155",
            }}
          />
        ))}
      </div>

      {status === "uploading" && (
        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden mb-3">
          <div
            className="h-full bg-amber-500 transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {errorMsg ? (
        <p className="text-xs text-rose-400 text-center font-bold mb-3">{errorMsg}</p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleCancel}
          className="px-5 py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-300 text-sm font-bold flex-1"
        >
          انصراف
        </button>

        {status === "idle" || status === "error" ? (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="px-5 py-3.5 rounded-2xl bg-rose-600 text-white text-sm font-black flex-[1.6] shadow-lg shadow-rose-600/30"
          >
            شروع ضبط 🎤
          </button>
        ) : status === "recording" ? (
          <button
            type="button"
            onClick={handleStopAndUpload}
            className="px-5 py-3.5 rounded-2xl bg-amber-500 text-slate-950 text-sm font-black flex-[1.6] shadow-lg shadow-amber-500/30"
          >
            ارسال پیام صوتی ➤
          </button>
        ) : (
          <div className="px-5 py-3.5 rounded-2xl bg-slate-800 text-amber-300 text-sm font-black flex-[1.6] text-center">
            در حال آپلود...
          </div>
        )}
      </div>
    </div>
  );
}

function FilePickerBridge() {
  const tokenRef = useRef<string>("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedName, setSelectedName] = useState("");
  const [selectedSize, setSelectedSize] = useState(0);
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    window.__ykSetToken = (tok: string) => {
      tokenRef.current = tok || "";
    };
    const onMsg = (event: MessageEvent) => {
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type === "SET_TOKEN" && typeof data.token === "string") {
          tokenRef.current = data.token;
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener("message", onMsg);
    postToNative({ type: "BRIDGE_READY", mode: "file" });
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const handleFileSelected = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    setSelectedName(file.name);
    setSelectedSize(file.size);

    if (file.size > 25 * 1024 * 1024) {
      const msg = "حداکثر حجم مجاز فایل ۲۵ مگابایت است.";
      setErrorMsg(msg);
      setStatus("error");
      return;
    }

    setStatus("uploading");
    setProgress(5);

    const fd = new FormData();
    fd.append("file", file);
    const kindHint = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("audio/")
      ? "voice"
      : "document";
    fd.append("kind", kindHint);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/chat/upload");
    if (tokenRef.current) {
      xhr.setRequestHeader("Authorization", `Bearer ${tokenRef.current}`);
    }
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) {
        setProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && data?.url) {
          postToNative({
            type: "FILE_UPLOADED",
            url: data.url,
            fileName: data.fileName || file.name,
            fileMime: data.fileMime || file.type || "application/octet-stream",
            fileSize: data.fileSize || file.size,
            messageType: data.messageType || "document",
          });
        } else {
          const msg = data?.error || "آپلود فایل ناموفق بود.";
          setErrorMsg(msg);
          setStatus("error");
        }
      } catch {
        setErrorMsg("پاسخ نامعتبر از سرور.");
        setStatus("error");
      }
    };
    xhr.onerror = () => {
      setErrorMsg("خطا در اتصال به سرور هنگام آپلود فایل.");
      setStatus("error");
    };
    xhr.send(fd);
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-5">
      <div className="text-center space-y-1.5">
        <div className="text-base font-black text-white">انتخاب و ارسال فایل / سند</div>
        <p className="text-xs text-slate-400">
          پشتیبانی از PDF، Word، Excel، PowerPoint، ZIP، TXT، تصویر و صوت (تا ۲۵ مگابایت)
        </p>
      </div>

      <div className="my-5 p-6 rounded-3xl border-2 border-dashed border-amber-500/40 bg-slate-900/70 flex flex-col items-center gap-3 text-center">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv,image/*,audio/*"
          onChange={handleFileSelected}
          className="hidden"
        />
        <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-2xl">
          📎
        </div>

        {selectedName ? (
          <div className="space-y-1">
            <div className="text-sm font-bold text-white break-all">{selectedName}</div>
            <div className="text-xs text-slate-400">{formatSize(selectedSize)}</div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="px-6 py-3 rounded-2xl bg-amber-500 text-slate-950 text-sm font-black shadow-lg shadow-amber-500/20"
          >
            انتخاب فایل از گوشی
          </button>
        )}

        {status === "uploading" ? (
          <div className="w-full space-y-1.5 pt-2">
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="text-xs text-amber-300 font-bold">در حال آپلود امن... {progress}%</div>
          </div>
        ) : null}

        {errorMsg ? (
          <div className="space-y-2">
            <p className="text-xs text-rose-400 font-bold">{errorMsg}</p>
            <button
              type="button"
              onClick={() => {
                setSelectedName("");
                setErrorMsg("");
                setStatus("idle");
                inputRef.current?.click();
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold"
            >
              تلاش مجدد
            </button>
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => postToNative({ type: "CANCEL" })}
        className="w-full py-3 rounded-2xl bg-slate-900 border border-slate-700 text-slate-300 text-sm font-bold"
      >
        انصراف
      </button>
    </div>
  );
}

function AudioPlayerBridge() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const activeIdRef = useRef<string | null>(null);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    const cache = blobCacheRef.current;

    const emitState = (playing: boolean, ended = false, error?: string) => {
      const a = audioRef.current;
      postToNative({
        type: "AUDIO_STATE",
        id: activeIdRef.current,
        playing,
        currentTime: a ? a.currentTime || 0 : 0,
        duration: a && Number.isFinite(a.duration) ? a.duration : 0,
        ended,
        ...(error ? { error } : {}),
      });
    };

    const stopPoll = () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };

    const startPoll = () => {
      stopPoll();
      pollRef.current = window.setInterval(() => {
        const a = audioRef.current;
        if (a && !a.paused) {
          emitState(true, false);
        }
      }, 200);
    };

    window.__ykPlayAudio = async (id: string, relativeUrl: string, token: string) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (activeIdRef.current === id && audio.src && audio.paused) {
        await audio.play().catch(() => undefined);
        startPoll();
        emitState(true, false);
        return;
      }

      activeIdRef.current = id;
      audio.pause();

      try {
        let blobUrl = cache.get(relativeUrl);
        if (!blobUrl) {
          const resp = await fetch(relativeUrl, {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          });
          if (!resp.ok) {
            emitState(false, false, "دانلود فایل صوتی مجاز نبود.");
            return;
          }
          const blob = await resp.blob();
          blobUrl = URL.createObjectURL(blob);
          cache.set(relativeUrl, blobUrl);
        }

        audio.src = blobUrl;
        audio.currentTime = 0;
        await audio.play();
        startPoll();
        emitState(true, false);
      } catch {
        emitState(false, false, "پخش پیام صوتی با خطا مواجه شد.");
      }
    };

    window.__ykPauseAudio = () => {
      audioRef.current?.pause();
      stopPoll();
      emitState(false, false);
    };

    window.__ykSeekAudio = (ratio: number) => {
      const a = audioRef.current;
      if (!a || !Number.isFinite(a.duration) || a.duration <= 0) return;
      a.currentTime = Math.max(0, Math.min(1, ratio)) * a.duration;
      emitState(!a.paused, false);
    };

    const a = audioRef.current;
    const onEnded = () => {
      stopPoll();
      emitState(false, true);
    };
    const onPause = () => {
      stopPoll();
      emitState(false, false);
    };
    a?.addEventListener("ended", onEnded);
    a?.addEventListener("pause", onPause);
    postToNative({ type: "BRIDGE_READY", mode: "player" });

    return () => {
      stopPoll();
      a?.removeEventListener("ended", onEnded);
      a?.removeEventListener("pause", onPause);
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  return <audio ref={audioRef} preload="auto" className="hidden" />;
}

function BridgeRouter() {
  const sp = useSearchParams();
  const mode = sp.get("mode") || "voice";
  if (mode === "file") return <FilePickerBridge />;
  if (mode === "player") return <AudioPlayerBridge />;
  return <VoiceRecorderBridge />;
}

export default function MobileChatBridgePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <BridgeRouter />
    </Suspense>
  );
}
