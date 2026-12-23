"use client";

import React from "react";
import { RotateCcw, X } from "lucide-react";
import {
  MAP_PIN_LEGEND,
  buildActiveFilterChips,
  type UniversalPropertyFilter,
} from "@yekhoone/shared";

interface ActiveFilterChipsBarProps {
  value: UniversalPropertyFilter;
  onChange: (next: UniversalPropertyFilter) => void;
  onResetAll: () => void;
  compact?: boolean;
  className?: string;
}

export default function ActiveFilterChipsBar({
  value,
  onChange,
  onResetAll,
  compact = false,
  className = "",
}: ActiveFilterChipsBarProps) {
  const chips = buildActiveFilterChips(value);
  if (chips.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
      aria-label="فیلترهای فعال"
    >
      {chips.map((chip) => {
        const legend = chip.category
          ? MAP_PIN_LEGEND.find((m) => m.key === chip.category)
          : undefined;

        return (
          <button
            key={chip.id}
            type="button"
            onClick={() => onChange(chip.clear(value))}
            className={`group inline-flex items-center gap-1.5 rounded-full border backdrop-blur-md transition-all cursor-pointer ${
              compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1 text-xs"
            } bg-slate-950/90 border-slate-700/80 hover:border-rose-400/70 text-slate-100 font-semibold shadow-sm`}
            title={`حذف فیلتر ${chip.label}`}
          >
            {legend ? (
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/80"
                style={{ backgroundColor: legend.color }}
              />
            ) : null}
            <span className="whitespace-nowrap">{chip.label}</span>
            <X className="w-3 h-3 text-slate-400 group-hover:text-rose-400 shrink-0" />
          </button>
        );
      })}

      <button
        type="button"
        onClick={onResetAll}
        className={`inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 font-bold transition-colors cursor-pointer ${
          compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1 text-xs"
        }`}
      >
        <RotateCcw className="w-3 h-3" />
        <span>حذف همه</span>
      </button>
    </div>
  );
}
