"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

interface DustParticle {
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  size: number;
  releaseMs: number;
  lifeMs: number;
  wobbleAmp: number;
  wobbleFreq: number;
  wobblePhase: number;
  rot: number;
  rotSpeed: number;
  color: string;
  glow: string;
  isSpark: boolean;
  isSquareAsh: boolean;
}

const TOTAL_DURATION_MS = 940;
const SWEEP_DURATION_MS = 560;
const PARTICLE_COUNT = 360;

/**
 * High-DPI HTML5 <canvas> Thanos Snap disintegration engine rendered in a fixed
 * document.body portal so particles NEVER clip inside overflow-y-auto chat panes
 * and NEVER break on CSS mask-position / reduced-motion quirks.
 */
export default function WebThanosOverlay({
  targetRef,
  isMine
}: {
  targetRef: React.RefObject<HTMLDivElement | null>;
  isMine: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const targetEl = targetRef.current;
    const canvas = canvasRef.current;
    if (!targetEl || !canvas) return;

    const rect = targetEl.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Save original inline styles so Undo ("بازگشت") restores cleanly
    const prevClip = targetEl.style.clipPath;
    const prevOpacity = targetEl.style.opacity;
    const prevFilter = targetEl.style.filter;
    const prevWillChange = targetEl.style.willChange;
    targetEl.style.willChange = "clip-path, opacity, filter";

    // Particle drift direction:
    // - isMine sits on the LEFT edge => sweep left -> right? Actually inward drift
    //   towards center of chat (+X) keeps dust richly visible in the open pane!
    // - Incoming sits on the RIGHT edge => drift inward (-X) & upward!
    const dirX = isMine ? 1 : -1;

    const minePalette = ["#fffbeb", "#fef08a", "#fde047", "#fbbf24", "#f59e0b", "#fb923c"];
    const otherPalette = ["#f0f9ff", "#e0f2fe", "#bae6fd", "#38bdf8", "#818cf8", "#94a3b8"];
    const palette = isMine ? minePalette : otherPalette;

    // Seed 360 multi-layer stardust, bright sparks & flaky ash across the bubble rect
    const particles: DustParticle[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Rounded-rectangle rejection-free sampling
      const u = Math.random();
      const v = Math.random();
      const px = rect.left + u * rect.width;
      const py = rect.top + v * rect.height;

      // Sync release time with the sweeping erosion frontier
      const sweepPos = isMine ? 1 - u : u;
      const releaseMs = Math.max(
        0,
        sweepPos * (SWEEP_DURATION_MS * 0.92) + (Math.random() - 0.35) * 70
      );

      const isSpark = i % 9 === 0;
      const isSquareAsh = !isSpark && i % 4 === 0;
      const size = isSpark
        ? 1.6 + Math.random() * 2.2
        : isSquareAsh
        ? 1.8 + Math.random() * 2.8
        : 1.1 + Math.random() * 2.1;

      const color = isSpark
        ? palette[0]
        : palette[1 + Math.floor(Math.random() * (palette.length - 1))];

      particles.push({
        x0: px,
        y0: py,
        vx: dirX * (45 + Math.random() * 115),
        vy: -(32 + Math.random() * 92),
        size,
        releaseMs,
        lifeMs: 420 + Math.random() * 340,
        wobbleAmp: 5 + Math.random() * 16,
        wobbleFreq: 5 + Math.random() * 6,
        wobblePhase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 10,
        color,
        glow: isMine ? "rgba(251, 191, 36, 0.95)" : "rgba(56, 189, 248, 0.95)",
        isSpark,
        isSquareAsh
      });
    }

    let rafId = 0;
    const startTs = performance.now();

    const frame = (now: number) => {
      const elapsed = now - startTs;
      ctx.clearRect(0, 0, vw, vh);

      // 1. Progressive bubble erosion using direct clip-path inset
      const sweepT = Math.min(1, elapsed / SWEEP_DURATION_MS);
      const easedSweep = 1 - Math.pow(1 - sweepT, 1.8);
      const pct = (easedSweep * 100).toFixed(2);

      if (sweepT < 1) {
        if (isMine) {
          // Eat from right edge toward left edge
          targetEl.style.clipPath = `inset(0% ${pct}% 0% 0%)`;
        } else {
          // Eat from left edge toward right edge
          targetEl.style.clipPath = `inset(0% 0% 0% ${pct}%)`;
        }
        targetEl.style.opacity = String(Math.max(0.15, 1 - easedSweep * 0.55));
        targetEl.style.filter = `brightness(${(1 + easedSweep * 0.35).toFixed(2)}) saturate(${(
          1 +
          easedSweep * 0.3
        ).toFixed(2)})`;
      } else {
        targetEl.style.opacity = "0";
        targetEl.style.clipPath = isMine
          ? "inset(0% 100% 0% 0%)"
          : "inset(0% 0% 0% 100%)";
      }

      // 2. Draw glowing vertical erosion frontier energy beam right at the cut edge
      if (elapsed < SWEEP_DURATION_MS + 90) {
        const beamX = isMine
          ? rect.right - easedSweep * rect.width
          : rect.left + easedSweep * rect.width;
        const beamAlpha =
          elapsed < SWEEP_DURATION_MS
            ? Math.sin(Math.min(1, sweepT * 1.15) * Math.PI) * 0.85
            : Math.max(0, 1 - (elapsed - SWEEP_DURATION_MS) / 90) * 0.3;

        if (beamAlpha > 0.01) {
          const beamW = 28;
          const grad = ctx.createLinearGradient(
            beamX - beamW,
            rect.top,
            beamX + beamW,
            rect.top
          );
          if (isMine) {
            grad.addColorStop(0, "rgba(245, 158, 11, 0)");
            grad.addColorStop(0.45, `rgba(251, 191, 36, ${(beamAlpha * 0.65).toFixed(3)})`);
            grad.addColorStop(0.5, `rgba(255, 251, 235, ${beamAlpha.toFixed(3)})`);
            grad.addColorStop(0.55, `rgba(251, 146, 60, ${(beamAlpha * 0.65).toFixed(3)})`);
            grad.addColorStop(1, "rgba(245, 158, 11, 0)");
          } else {
            grad.addColorStop(0, "rgba(56, 189, 248, 0)");
            grad.addColorStop(0.45, `rgba(56, 189, 248, ${(beamAlpha * 0.65).toFixed(3)})`);
            grad.addColorStop(0.5, `rgba(240, 249, 255, ${beamAlpha.toFixed(3)})`);
            grad.addColorStop(0.55, `rgba(129, 140, 248, ${(beamAlpha * 0.65).toFixed(3)})`);
            grad.addColorStop(1, "rgba(56, 189, 248, 0)");
          }
          ctx.fillStyle = grad;
          ctx.fillRect(beamX - beamW, rect.top - 10, beamW * 2, rect.height + 20);
        }
      }

      // 3. Draw active swirling stardust, sparks & flaky ash particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const age = elapsed - p.releaseMs;
        if (age <= 0 || age >= p.lifeMs) continue;

        const t = age / p.lifeMs; // 0..1
        const easeOut = 1 - Math.pow(1 - t, 2.1);

        // Curved wind gust + sinusoidal curl turbulence
        const x =
          p.x0 +
          p.vx * easeOut * (p.lifeMs / 650) +
          Math.sin(t * p.wobbleFreq + p.wobblePhase) * p.wobbleAmp * t;
        const y =
          p.y0 +
          p.vy * easeOut * (p.lifeMs / 650) -
          Math.pow(t, 1.5) * 26 +
          Math.cos(t * p.wobbleFreq * 0.8 + p.wobblePhase) * (p.wobbleAmp * 0.5) * t;

        // Crisp pop-in flash then smooth fade out
        const alpha =
          t < 0.14 ? t / 0.14 : Math.max(0, 1 - Math.pow((t - 0.14) / 0.86, 1.35));
        const twinkle = p.isSpark ? 0.75 + 0.35 * Math.sin(age * 0.045 + p.wobblePhase) : 1;
        const s = p.size * (t < 0.16 ? 0.7 + t * 2.2 : Math.max(0.15, 1.05 - t * 0.9));

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha * twinkle));
        if (p.isSpark) {
          ctx.shadowColor = p.glow;
          ctx.shadowBlur = 9;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fillStyle = p.color;

        if (p.isSquareAsh) {
          ctx.translate(x, y);
          ctx.rotate(p.rot + p.rotSpeed * t);
          ctx.fillRect(-s * 0.65, -s * 0.55, s * 1.3, s * 1.1);
        } else {
          ctx.beginPath();
          ctx.arc(x, y, s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (elapsed < TOTAL_DURATION_MS) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, vw, vh);
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, vw, vh);
      targetEl.style.clipPath = prevClip;
      targetEl.style.opacity = prevOpacity;
      targetEl.style.filter = prevFilter;
      targetEl.style.willChange = prevWillChange;
    };
  }, [targetRef, isMine]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[200] pointer-events-none"
    />,
    document.body
  );
}
