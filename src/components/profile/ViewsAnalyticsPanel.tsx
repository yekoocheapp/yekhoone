"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  BarChart3,
  Eye,
  TrendingUp,
  Bookmark,
  Calendar,
  RefreshCw,
  ExternalLink,
  PlusCircle,
  Sparkles
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";

type AnalyticsRange = "24h" | "7d" | "30d";

interface SeriesPoint {
  key: string;
  label: string;
  shortLabel: string;
  views: number;
}

interface PropertyStat {
  id: number;
  title: string;
  district: string;
  type: string;
  viewsCount: number;
  todayViews: number;
  bookmarksCount: number;
}

interface AnalyticsResponse {
  range: AnalyticsRange;
  selectedPropertyId: number | "all";
  summary: {
    todayViews: number;
    yesterdayViews: number;
    periodViews: number;
    totalAllTimeViews: number;
    totalBookmarks: number;
    postsCount: number;
  };
  series: SeriesPoint[];
  properties: PropertyStat[];
}

export default function ViewsAnalyticsPanel() {
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("all");
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);
  const queryKey = `${range}:${selectedPropertyId}:${refreshNonce}`;
  const [loadedQueryKey, setLoadedQueryKey] = useState<string>("");
  const loading = loadedQueryKey !== queryKey;
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const fetchAnalytics = () => {
    setRefreshNonce((n) => n + 1);
  };

  useEffect(() => {
    let active = true;
    const reqKey = `${range}:${selectedPropertyId}:${refreshNonce}`;
    const params = new URLSearchParams({
      range,
      propertyId: selectedPropertyId
    });
    fetch(`/api/analytics/views?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.success) {
          setData(json);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadedQueryKey(reqKey);
      });
    return () => {
      active = false;
    };
  }, [range, selectedPropertyId, refreshNonce]);

  const series = data?.series || [];
  const summary = data?.summary || {
    todayViews: 0,
    yesterdayViews: 0,
    periodViews: 0,
    totalAllTimeViews: 0,
    totalBookmarks: 0,
    postsCount: 0
  };
  const properties = data?.properties || [];

  // SVG Chart Geometry (YouTube Studio style)
  const chartW = 760;
  const chartH = 240;
  const padTop = 24;
  const padBottom = 34;
  const padLeft = 18;
  const padRight = 46;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;

  const rawMax = Math.max(0, ...series.map((s) => s.views));
  const yMax = rawMax <= 4 ? 4 : Math.ceil(rawMax / 4) * 4;
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

  const points = series.map((pt, idx) => {
    const x =
      series.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (series.length - 1)) * plotW;
    const y = padTop + plotH - (pt.views / (yMax || 1)) * plotH;
    return { ...pt, x, y, idx };
  });

  // Smooth path (catmull-rom-like quadratic smoothing)
  const linePath =
    points.length === 0
      ? ""
      : points.reduce((acc, pt, i, arr) => {
          if (i === 0) return `M ${pt.x} ${pt.y}`;
          const prev = arr[i - 1];
          const midX = (prev.x + pt.x) / 2;
          return `${acc} Q ${prev.x} ${prev.y}, ${midX} ${(prev.y + pt.y) / 2} T ${pt.x} ${pt.y}`;
        }, "");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
      : "";

  const activePoint =
    hoveredIndex !== null && points[hoveredIndex]
      ? points[hoveredIndex]
      : points.length > 0
      ? points[points.length - 1]
      : null;

  const todayDelta = summary.todayViews - summary.yesterdayViews;

  // Decide which X-axis labels to show so they never crowd
  const xLabelStep =
    series.length <= 7 ? 1 : series.length <= 24 ? 4 : 5;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header & Range / Property Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-slate-900/70 border border-slate-800">
        <div>
          <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-amber-400" />
            <span>آمار بازدید آگهی‌ها (نمودار زنده)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            مشاهده تعداد کاربرانی که روی آگهی‌های شما کلیک کرده و آن‌ها را دیده‌اند؛ به‌تفکیک ساعت، روز و هر آگهی.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Property Filter Dropdown */}
          {properties.length > 0 && (
            <select
              value={selectedPropertyId}
              onChange={(e) => {
                setSelectedPropertyId(e.target.value);
                setHoveredIndex(null);
              }}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-xs font-bold text-slate-200 focus:border-amber-500 outline-none max-w-[220px] truncate cursor-pointer"
            >
              <option value="all">همه آگهی‌های من ({formatPersianNumber(properties.length)})</option>
              {properties.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.title}
                </option>
              ))}
            </select>
          )}

          {/* Range Switcher (YouTube Studio style) */}
          <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1">
            {(
              [
                { id: "24h", label: "امروز (۲۴ ساعت)" },
                { id: "7d", label: "۷ روز" },
                { id: "30d", label: "۳۰ روز" }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRange(opt.id);
                  setHoveredIndex(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  range === opt.id
                    ? "bg-amber-500 text-slate-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fetchAnalytics}
            title="به‌روزرسانی آمار"
            className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-amber-400" : ""}`} />
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/70 border border-amber-500/30">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400">بازدید امروز</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white">
            {formatPersianNumber(summary.todayViews)}
          </div>
          <div className="text-[11px] mt-1 font-semibold">
            {todayDelta > 0 ? (
              <span className="text-emerald-400">
                +{formatPersianNumber(todayDelta)} بیشتر از دیروز
              </span>
            ) : todayDelta < 0 ? (
              <span className="text-slate-400">
                دیروز: {formatPersianNumber(summary.yesterdayViews)} بازدید
              </span>
            ) : (
              <span className="text-slate-500">برابر با دیروز</span>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/70 border border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400">
              {range === "24h"
                ? "بازدید ۲۴ ساعت اخیر"
                : range === "7d"
                ? "بازدید ۷ روز اخیر"
                : "بازدید ۳۰ روز اخیر"}
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white">
            {formatPersianNumber(summary.periodViews)}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">مجموع کلیک‌ها در بازه انتخابی</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/70 border border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400">کل بازدیدها</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white">
            {formatPersianNumber(summary.totalAllTimeViews)}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">از زمان انتشار آگهی‌ها</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/70 border border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400">نشان‌شده توسط کاربران</span>
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
              <Bookmark className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white">
            {formatPersianNumber(summary.totalBookmarks)}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">ذخیره‌شده توسط علاقه‌مندان</span>
        </div>
      </div>

      {/* Main YouTube-Style Area/Line Chart */}
      <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h4 className="text-sm font-black text-white">نمودار روند بازدیدها</h4>
          </div>

          {activePoint && (
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-500/30 text-xs">
              <span className="text-slate-400">{activePoint.label}:</span>
              <span className="font-black text-amber-400">
                {formatPersianNumber(activePoint.views)} بازدید
              </span>
            </div>
          )}
        </div>

        {loading && !data ? (
          <div className="h-60 flex items-center justify-center text-slate-400 text-xs gap-2">
            <RefreshCw className="w-5 h-5 text-amber-400 animate-spin" />
            <span>در حال ترسیم نمودار بازدیدها...</span>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto min-w-[520px] select-none"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <defs>
                <linearGradient id="viewsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.38" />
                  <stop offset="75%" stopColor="#f59e0b" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines + Y-Axis Labels */}
              {yTicks.map((tick, idx) => {
                const y = padTop + plotH - (tick / (yMax || 1)) * plotH;
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartW - padRight}
                      y2={y}
                      stroke="rgba(148,163,184,0.14)"
                      strokeDasharray={idx === 0 ? undefined : "4 4"}
                    />
                    <text
                      x={chartW - padRight + 10}
                      y={y + 4}
                      fill="#94a3b8"
                      fontSize="10"
                      textAnchor="start"
                    >
                      {formatPersianNumber(Math.round(tick))}
                    </text>
                  </g>
                );
              })}

              {/* Area Fill */}
              {areaPath && <path d={areaPath} fill="url(#viewsAreaGrad)" />}

              {/* Line Curve */}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Active Vertical Crosshair */}
              {activePoint && (
                <line
                  x1={activePoint.x}
                  y1={padTop}
                  x2={activePoint.x}
                  y2={padTop + plotH}
                  stroke="rgba(245,158,11,0.45)"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
              )}

              {/* Interactive Data Points & Invisible Hover Hit Columns */}
              {points.map((pt, idx) => {
                const isActive = activePoint?.idx === idx;
                const colWidth =
                  points.length > 1 ? plotW / (points.length - 1) : plotW;
                const showXLabel =
                  idx % xLabelStep === 0 || idx === points.length - 1;

                return (
                  <g
                    key={pt.key}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onClick={() => setHoveredIndex(idx)}
                    className="cursor-pointer"
                  >
                    {/* Wide invisible hit target for easy hover */}
                    <rect
                      x={pt.x - colWidth / 2}
                      y={padTop}
                      width={colWidth}
                      height={plotH + padBottom}
                      fill="transparent"
                    />

                    {/* Point Dot */}
                    {(isActive || series.length <= 12) && (
                      <>
                        {isActive && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="9"
                            fill="rgba(245,158,11,0.22)"
                          />
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isActive ? "5" : "3.2"}
                          fill={isActive ? "#fbbf24" : "#0f172a"}
                          stroke="#f59e0b"
                          strokeWidth="2"
                        />
                      </>
                    )}

                    {/* X-axis label */}
                    {showXLabel && (
                      <text
                        x={pt.x}
                        y={chartH - 10}
                        textAnchor="middle"
                        fill={isActive ? "#fbbf24" : "#94a3b8"}
                        fontSize="10"
                        fontWeight={isActive ? "700" : "400"}
                      >
                        {pt.shortLabel}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Per-Post Breakdown Table */}
      <div className="rounded-3xl bg-slate-900/70 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-black text-white">عملکرد بازدید به‌تفکیک هر آگهی</h4>
          <span className="text-[11px] text-slate-400">
            برای دیدن نمودار اختصاصی، روی هر آگهی کلیک کنید
          </span>
        </div>

        {properties.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-2xl bg-slate-950/60 border border-dashed border-slate-800 space-y-3">
            <p className="text-xs text-slate-400">
              هنوز هیچ آگهی یا درخواستی ثبت نکرده‌اید تا آمار بازدید آن نمایش داده شود.
            </p>
            <Link
              href="/submit-property"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>ثبت اولین آگهی</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {properties.map((prop) => {
              const isSelected = selectedPropertyId === String(prop.id);
              return (
                <div
                  key={prop.id}
                  onClick={() =>
                    setSelectedPropertyId(isSelected ? "all" : String(prop.id))
                  }
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelected
                      ? "bg-amber-500/10 border-amber-500/50"
                      : "bg-slate-950/70 border-slate-800/80 hover:border-slate-700"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-white truncate">
                        {prop.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[10px] font-semibold text-slate-300">
                        {prop.district}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 text-xs shrink-0">
                    <div className="text-center">
                      <span className="text-[10px] text-slate-500 block">امروز</span>
                      <span className="font-black text-amber-400">
                        {formatPersianNumber(prop.todayViews)}
                      </span>
                    </div>
                    <div className="text-center">
                      <span className="text-[10px] text-slate-500 block">کل بازدید</span>
                      <span className="font-black text-white">
                        {formatPersianNumber(prop.viewsCount)}
                      </span>
                    </div>
                    <div className="text-center">
                      <span className="text-[10px] text-slate-500 block">نشان‌شده</span>
                      <span className="font-bold text-sky-400">
                        {formatPersianNumber(prop.bookmarksCount)}
                      </span>
                    </div>
                    <Link
                      href={`/property/${prop.id}`}
                      onClick={(e) => e.stopPropagation()}
                      title="مشاهده آگهی"
                      className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-amber-300 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
