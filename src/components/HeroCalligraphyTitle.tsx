"use client";

import React, { useEffect, useRef, useCallback, useSyncExternalStore } from "react";

function subscribeReducedMotion(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface DustParticle {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  phase: number;
  freq: number;
  /** Normalized horizontal trigger position (0 = right edge, 1 = left edge) */
  normX: number;
  spread: number;
}

interface AmbientEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  phase: number;
}

const GOLD_PALETTE = [
  "#ffffff",
  "#fffbeb",
  "#fef08a",
  "#fde047",
  "#fbbf24",
  "#f59e0b",
  "#fb923c",
  "#5eead4", // subtle cosmic nebula glint
];

const PAD_LEFT = 140;
const PAD_RIGHT = 60;
const PAD_TOP = 64;
const PAD_BOTTOM = 64;

const DEFAULT_LINE_1 = "فراتر از یک جست‌وجو،";
const DEFAULT_LINE_2 = "یک نقشه از فرصت‌ها";

interface HeroCalligraphyTitleProps {
  line1?: string;
  line2?: string;
}

export default function HeroCalligraphyTitle({
  line1,
  line2,
}: HeroCalligraphyTitleProps = {}) {
  const displayLine1 = (line1 ?? "").trim() || DEFAULT_LINE_1;
  const displayLine2 = (line2 ?? "").trim();
  const effectiveLine2 = line2 === undefined ? DEFAULT_LINE_2 : displayLine2;
  const containerRef = useRef<HTMLDivElement>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const line1Ref = useRef<HTMLSpanElement>(null);
  const line2Ref = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);

  const particlesRef = useRef<DustParticle[]>([]);
  const embersRef = useRef<AmbientEmber[]>([]);
  const boxRef = useRef({ w: 0, h: 0 });
  const phaseRef = useRef<{
    mode: "entrance" | "idle" | "dissolve" | "hold" | "reassemble";
    startedAt: number;
  }>({ mode: "idle", startedAt: 0 });

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );

  const sampleTextParticles = useCallback(() => {
    const container = containerRef.current;
    const h1 = h1Ref.current;
    const l1 = line1Ref.current;
    const l2 = line2Ref.current;
    const canvas = canvasRef.current;
    if (!container || !h1 || !l1 || !l2 || !canvas) return;

    const cRect = container.getBoundingClientRect();
    if (cRect.width < 20 || cRect.height < 20) return;

    const w = Math.ceil(cRect.width);
    const h = Math.ceil(cRect.height);
    boxRef.current = { w, h };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const totalW = w + PAD_LEFT + PAD_RIGHT;
    const totalH = h + PAD_TOP + PAD_BOTTOM;
    canvas.width = Math.ceil(totalW * dpr);
    canvas.height = Math.ceil(totalH * dpr);
    canvas.style.width = `${totalW}px`;
    canvas.style.height = `${totalH}px`;

    // Offscreen canvas to sample exact Nastaliq glyph ink pixels
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d", { willReadFrequently: true });
    if (!octx) return;

    const cs = window.getComputedStyle(h1);
    const fontStr = `${cs.fontWeight || "400"} ${cs.fontSize} ${cs.fontFamily}`;

    octx.clearRect(0, 0, w, h);
    octx.font = fontStr;
    octx.fillStyle = "#ffffff";
    octx.textAlign = "right";
    octx.textBaseline = "middle";
    octx.direction = "rtl";

    const r1 = l1.getBoundingClientRect();
    const r2 = l2.getBoundingClientRect();
    const x1 = r1.right - cRect.left;
    const y1 = r1.top - cRect.top + r1.height * 0.52;
    const x2 = r2.right - cRect.left;
    const y2 = r2.top - cRect.top + r2.height * 0.52;

    octx.fillText(displayLine1, x1, y1);
    if (effectiveLine2) {
      octx.fillText(effectiveLine2, x2, y2);
    }

    const imgData = octx.getImageData(0, 0, w, h).data;
    const rawPoints: Array<{ x: number; y: number }> = [];
    const step = w > 500 ? 4 : 3;

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const a = imgData[(y * w + x) * 4 + 3];
        if (a > 70) {
          rawPoints.push({ x, y });
        }
      }
    }

    // Cap particle count at ~1100 for silky 60fps on every GPU
    const maxParticles = 1100;
    const stride = Math.max(1, Math.floor(rawPoints.length / maxParticles));
    const particles: DustParticle[] = [];

    for (let i = 0; i < rawPoints.length; i += stride) {
      const pt = rawPoints[i];
      // RTL sweep: 0 at right edge, 1 at left edge
      const normX = Math.max(0, Math.min(1, 1 - pt.x / Math.max(1, w)));
      const colorPick =
        Math.random() < 0.07
          ? GOLD_PALETTE[7]
          : GOLD_PALETTE[Math.floor(Math.random() * 7)];

      particles.push({
        ox: pt.x + PAD_LEFT,
        oy: pt.y + PAD_TOP,
        vx: -(48 + Math.random() * 115), // drift leftward into starry sky
        vy: -(16 + Math.random() * 68), // lift gently upward like cosmic ash
        size: 1.15 + Math.random() * 2.2,
        color: colorPick,
        phase: Math.random() * Math.PI * 2,
        freq: 2.2 + Math.random() * 3.4,
        normX,
        spread: (Math.random() - 0.5) * 0.14,
      });
    }

    particlesRef.current = particles;
  }, [displayLine1, effectiveLine2]);

  const triggerThanosSnap = useCallback(() => {
    if (reducedMotion || particlesRef.current.length === 0) return;
    const mode = phaseRef.current.mode;
    if (mode === "idle") {
      phaseRef.current = { mode: "dissolve", startedAt: performance.now() };
    }
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return;

    let rafId = 0;
    let alive = true;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    const init = async () => {
      try {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
      } catch {
        // ignore
      }
      if (!alive) return;
      sampleTextParticles();
      phaseRef.current = { mode: "entrance", startedAt: performance.now() };
    };

    init();

    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (alive) sampleTextParticles();
      }, 180);
    };
    window.addEventListener("resize", onResize);

    const setMask = (el: HTMLDivElement | null, mode: string, progress: number) => {
      if (!el) return;
      if (mode === "idle") {
        el.style.maskImage = "none";
        el.style.webkitMaskImage = "none";
        el.style.opacity = "1";
        return;
      }
      if (mode === "hold") {
        el.style.opacity = "0";
        return;
      }

      el.style.opacity = "1";
      // RTL gradient: right edge = 0%, left edge = 100%
      if (mode === "dissolve") {
        // Sweeps right-to-left: right side becomes transparent (dissolved), left side remains visible
        const edge = Math.round(progress * 124 - 12);
        const soft = edge + 16;
        const grad = `linear-gradient(to left, transparent ${Math.max(0, edge)}%, black ${Math.min(100, Math.max(0, soft))}%)`;
        el.style.maskImage = grad;
        el.style.webkitMaskImage = grad;
      } else {
        // entrance / reassemble: sweeps right-to-left unveiling crisp calligraphy behind converging stardust
        const edge = Math.round(progress * 124 - 12);
        const soft = edge + 16;
        const grad = `linear-gradient(to left, black ${Math.max(0, edge)}%, transparent ${Math.min(100, Math.max(0, soft))}%)`;
        el.style.maskImage = grad;
        el.style.webkitMaskImage = grad;
      }
    };

    const spawnEmber = () => {
      const pts = particlesRef.current;
      if (pts.length === 0) return;
      const src = pts[Math.floor(Math.random() * pts.length)];
      embersRef.current.push({
        x: src.ox + (Math.random() - 0.5) * 6,
        y: src.oy + (Math.random() - 0.5) * 6,
        vx: -(10 + Math.random() * 24),
        vy: -(12 + Math.random() * 28),
        size: 1.0 + Math.random() * 1.9,
        alpha: 0.95,
        life: 0,
        maxLife: 1.2 + Math.random() * 1.6,
        color:
          Math.random() < 0.1
            ? "#5eead4"
            : GOLD_PALETTE[Math.floor(Math.random() * 6)],
        phase: Math.random() * Math.PI * 2,
      });
    };

    let lastTime = performance.now();

    const tick = (now: number) => {
      if (!alive) return;
      rafId = requestAnimationFrame(tick);

      if (document.visibilityState === "hidden") {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      const textLayer = textLayerRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);

      const st = phaseRef.current;
      const elapsed = (now - st.startedAt) / 1000;
      const particles = particlesRef.current;

      // State machine timings
      const ENTRANCE_DUR = 1.75;
      const IDLE_DUR = 7.8;
      const DISSOLVE_DUR = 2.05;
      const HOLD_DUR = 0.45;
      const REASSEMBLE_DUR = 1.85;

      if (st.mode === "entrance" && elapsed >= ENTRANCE_DUR) {
        phaseRef.current = { mode: "idle", startedAt: now };
      } else if (st.mode === "idle" && elapsed >= IDLE_DUR) {
        phaseRef.current = { mode: "dissolve", startedAt: now };
      } else if (st.mode === "dissolve" && elapsed >= DISSOLVE_DUR) {
        phaseRef.current = { mode: "hold", startedAt: now };
      } else if (st.mode === "hold" && elapsed >= HOLD_DUR) {
        phaseRef.current = { mode: "reassemble", startedAt: now };
      } else if (st.mode === "reassemble" && elapsed >= REASSEMBLE_DUR) {
        phaseRef.current = { mode: "idle", startedAt: now };
      }

      const cur = phaseRef.current;
      const t = (now - cur.startedAt) / 1000;

      ctx.globalCompositeOperation = "lighter";

      if (cur.mode === "idle") {
        setMask(textLayer, "idle", 1);

        // Gentle continuous golden stardust peeling off calligraphy strokes
        if (embersRef.current.length < 48 && Math.random() < 0.55) {
          spawnEmber();
        }
        const nextEmbers: AmbientEmber[] = [];
        for (const em of embersRef.current) {
          em.life += dt;
          if (em.life >= em.maxLife) continue;
          const p = em.life / em.maxLife;
          em.x += (em.vx + Math.sin(em.life * 4 + em.phase) * 12) * dt;
          em.y += em.vy * dt;
          const fade = Math.sin(p * Math.PI);
          ctx.globalAlpha = fade * 0.85;
          ctx.fillStyle = em.color;
          ctx.beginPath();
          ctx.arc(em.x, em.y, em.size * (1 - p * 0.35), 0, Math.PI * 2);
          ctx.fill();
          nextEmbers.push(em);
        }
        embersRef.current = nextEmbers;
      } else if (cur.mode === "dissolve") {
        const progress = Math.min(1, t / DISSOLVE_DUR);
        setMask(textLayer, "dissolve", progress);

        for (const pt of particles) {
          const trigger = pt.normX * 0.72 + pt.spread;
          const local = (progress - trigger) / 0.42;
          if (local <= 0 || local >= 1.35) continue;

          const clamped = Math.min(1, local);
          const ease = clamped * clamped * (3 - 2 * clamped);
          const swirlX = Math.sin(clamped * pt.freq + pt.phase) * 14 * clamped;
          const swirlY = Math.cos(clamped * pt.freq + pt.phase) * 10 * clamped;

          const px = pt.ox + pt.vx * ease + swirlX;
          const py = pt.oy + pt.vy * ease + swirlY;
          const alpha =
            local < 0.18
              ? local / 0.18
              : Math.max(0, 1 - (local - 0.18) / 1.15);

          ctx.globalAlpha = alpha * 0.95;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(px, py, pt.size * (1 + (1 - clamped) * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (cur.mode === "hold") {
        setMask(textLayer, "hold", 1);
        // Faint shimmering stardust suspended in the starry night sky before re-assembling
        const holdP = Math.min(1, t / HOLD_DUR);
        for (let i = 0; i < particles.length; i += 2) {
          const pt = particles[i];
          const px = pt.ox + pt.vx * 0.92 + Math.sin(now * 0.004 + pt.phase) * 10;
          const py = pt.oy + pt.vy * 0.92 + Math.cos(now * 0.004 + pt.phase) * 8;
          ctx.globalAlpha = (0.28 + 0.25 * Math.sin(holdP * Math.PI)) * 0.9;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(px, py, pt.size * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // entrance OR reassemble (Thanos Reverse-Snap crystallization!)
        const dur = cur.mode === "entrance" ? ENTRANCE_DUR : REASSEMBLE_DUR;
        const progress = Math.min(1, t / dur);
        setMask(textLayer, cur.mode, progress);

        for (const pt of particles) {
          const trigger = pt.normX * 0.68 + pt.spread;
          const local = (progress - trigger) / 0.42;
          if (local >= 1.05) continue;

          const inv = Math.max(0, 1 - Math.max(0, local));
          const ease = inv * inv;
          const swirlX = Math.sin(inv * pt.freq * 1.4 + pt.phase) * 20 * inv;
          const swirlY = Math.cos(inv * pt.freq * 1.4 + pt.phase) * 14 * inv;

          const px = pt.ox + pt.vx * ease + swirlX;
          const py = pt.oy + pt.vy * ease + swirlY;

          // Bright golden flash right as each particle snaps into the calligraphy stroke
          const snapFlash = local > 0.72 && local < 1.05 ? 1 : 0.82 * (1 - ease * 0.5);
          ctx.globalAlpha = Math.max(0, Math.min(1, snapFlash));
          ctx.fillStyle = local > 0.8 ? "#ffffff" : pt.color;
          ctx.beginPath();
          ctx.arc(
            px,
            py,
            pt.size * (local > 0.8 ? 1.35 : 0.9 + inv * 0.5),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      if (resizeTimer) clearTimeout(resizeTimer);
    };
  }, [reducedMotion, sampleTextParticles, displayLine1, effectiveLine2]);

  return (
    <div
      ref={containerRef}
      onClick={triggerThanosSnap}
      title="برای اجرای افکت پودر طلایی تانوس کلیک کنید"
      className="relative inline-block w-fit mb-2.5 cursor-pointer select-none overflow-visible group"
    >
      {/* Real-pixel Thanos Golden Stardust Canvas Overlay */}
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute z-20"
          style={{
            top: `-${PAD_TOP}px`,
            left: `-${PAD_LEFT}px`,
          }}
        />
      )}

      {/* Crisp Vector Liquid-Gold Nastaliq Calligraphy Layer */}
      <div ref={textLayerRef} className="relative z-10">
        <h1
          ref={h1Ref}
          className="yk-hero-nastaliq"
          style={{
            fontSize: "clamp(2.9rem, 4.95vw, 5.6rem)",
            lineHeight: 1.48,
          }}
        >
          <span className="block yk-gold-glow">
            <span
              ref={line1Ref}
              className="yk-hero-nastaliq-span yk-gold-shimmer-light sm:whitespace-nowrap"
            >
              {displayLine1}
            </span>
          </span>
          <span
            className="yk-hero-nastaliq-line2 yk-gold-glow"
            style={{ marginTop: "-0.12em" }}
          >
            <span
              ref={line2Ref}
              className="yk-hero-nastaliq-span yk-gold-shimmer-rich sm:whitespace-nowrap"
            >
              {effectiveLine2}
            </span>
          </span>
        </h1>
      </div>
    </div>
  );
}
