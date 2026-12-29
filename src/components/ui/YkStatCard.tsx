"use client";

import React, { useId } from "react";
import YkCard from "./YkCard";

export type YkStatAccent = "gold" | "emerald" | "sapphire" | "rose";

export interface YkStatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  accent?: YkStatAccent;
  trendLabel?: string;
  sparkline?: number[];
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

const ACCENT_HEX: Record<YkStatAccent, string> = {
  gold: "var(--yk-gold)",
  emerald: "var(--yk-emerald)",
  sapphire: "var(--yk-sapphire)",
  rose: "var(--yk-danger)",
};

const ACCENT_SOFT: Record<YkStatAccent, string> = {
  gold: "var(--yk-gold-soft)",
  emerald: "var(--yk-emerald-soft)",
  sapphire: "var(--yk-sapphire-soft)",
  rose: "var(--yk-danger-soft)",
};

function SparklineSvg({ data, color }: { data: number[]; color: string }) {
  const gradId = useId().replace(/:/g, "");
  if (data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const width = 92;
  const height = 28;
  const pad = 3;

  const points = data.map((val, idx) => {
    const x = pad + (idx / (data.length - 1)) * (width - pad * 2);
    const y = height - pad - ((val - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(" L ")}`;
  const areaPath = `${linePath} L ${(width - pad).toFixed(1)},${height} L ${pad},${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function YkStatCard({
  label,
  value,
  hint,
  icon,
  accent = "gold",
  trendLabel,
  sparkline,
  active = false,
  onClick,
  className = "",
}: YkStatCardProps) {
  const accentColor = ACCENT_HEX[accent];
  const accentBg = ACCENT_SOFT[accent];
  const isInteractive = Boolean(onClick);

  const inner = (
    <div className="relative z-10 flex h-full flex-col justify-between gap-3 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className="text-xs font-semibold truncate"
            style={{ color: "var(--yk-ink-3)" }}
          >
            {label}
          </p>
        </div>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
          style={{
            background: accentBg,
            color: accentColor,
            borderColor: "var(--yk-border)",
          }}
        >
          {icon}
        </div>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div
            className="text-xl sm:text-2xl font-black leading-none yk-tabular-nums truncate"
            style={{ color: "var(--yk-ink-1)" }}
          >
            {value}
          </div>
          {hint && (
            <p
              className="text-[11px] leading-snug line-clamp-1"
              style={{ color: "var(--yk-ink-3)" }}
            >
              {hint}
            </p>
          )}
        </div>

        {sparkline && sparkline.length >= 2 ? (
          <SparklineSvg data={sparkline} color={accentColor} />
        ) : trendLabel ? (
          <span
            className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap yk-tabular-nums shrink-0"
            style={{ background: accentBg, color: accentColor }}
          >
            {trendLabel}
          </span>
        ) : null}
      </div>
    </div>
  );

  return (
    <YkCard
      elevation={1}
      specular
      rounded="2xl"
      className={[
        "h-full",
        isInteractive ? "cursor-pointer hover:-translate-y-0.5" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={active ? { borderColor: accentColor } : undefined}
      onClick={onClick}
      role={isInteractive ? "button" : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
    >
      {inner}
    </YkCard>
  );
}
