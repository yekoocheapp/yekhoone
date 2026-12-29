"use client";

import React from "react";
import { Search, X } from "lucide-react";
import YkButton from "./YkButton";
import YkCard from "./YkCard";

export interface YkToolbarFilterItem {
  id: string;
  label: string;
  count?: number;
}

export interface YkToolbarAction {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  title?: string;
}

export interface YkWorkspaceToolbarProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: YkToolbarFilterItem[];
  activeFilterId?: string;
  onFilterChange?: (id: string) => void;
  primaryAction?: YkToolbarAction;
  secondaryAction?: YkToolbarAction;
  className?: string;
}

export default function YkWorkspaceToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "جستجو...",
  filters,
  activeFilterId,
  onFilterChange,
  primaryAction,
  secondaryAction,
  className = "",
}: YkWorkspaceToolbarProps) {
  return (
    <YkCard
      elevation={1}
      rounded="2xl"
      className={`p-2.5 sm:p-3 ${className}`}
    >
      <div className="flex flex-col xl:flex-row xl:items-center gap-2.5 justify-between">
        {/* Right: Search Input */}
        {onSearchChange !== undefined && (
          <div className="relative flex-1 min-w-0 xl:max-w-xs">
            <Search
              className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: "var(--yk-ink-3)" }}
            />
            <input
              type="text"
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-10 pr-9 pl-8 rounded-xl text-xs sm:text-sm outline-none transition-colors border focus:border-[var(--yk-border-gold)]"
              style={{
                background: "var(--yk-surface-input)",
                borderColor: "var(--yk-border)",
                color: "var(--yk-ink-1)",
              }}
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="پاک کردن جستجو"
                className="w-6 h-6 rounded-lg flex items-center justify-center absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer transition-colors hover:bg-[var(--yk-hover-surface)]"
                style={{ color: "var(--yk-ink-3)" }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Center: Segmented Filter Pills */}
        {filters && filters.length > 0 && onFilterChange && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 xl:pb-0 no-scrollbar">
            {filters.map((item) => {
              const isActive = activeFilterId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onFilterChange(item.id)}
                  className="h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 border shrink-0"
                  style={
                    isActive
                      ? {
                          background: "var(--yk-gold-soft)",
                          borderColor: "var(--yk-border-gold)",
                          color: "var(--yk-gold)",
                        }
                      : {
                          background: "transparent",
                          borderColor: "transparent",
                          color: "var(--yk-ink-2)",
                        }
                  }
                >
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded-md yk-tabular-nums"
                      style={{
                        background: isActive
                          ? "var(--yk-gold-soft)"
                          : "var(--yk-hover-surface)",
                        color: isActive ? "var(--yk-gold)" : "var(--yk-ink-3)",
                      }}
                    >
                      {item.count.toLocaleString("fa-IR")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Left: Anchored Actions (Always Primary Champagne Gold on Far Left) */}
        {(secondaryAction || primaryAction) && (
          <div className="flex items-center gap-2 shrink-0 xl:mr-auto justify-end">
            {secondaryAction && (
              <YkButton
                variant="secondary"
                size="md"
                href={secondaryAction.href}
                onClick={secondaryAction.onClick}
                disabled={secondaryAction.disabled}
                title={secondaryAction.title}
              >
                {secondaryAction.icon}
                <span>{secondaryAction.label}</span>
              </YkButton>
            )}
            {primaryAction && (
              <YkButton
                variant="primary"
                size="md"
                href={primaryAction.href}
                onClick={primaryAction.onClick}
                disabled={primaryAction.disabled}
                title={primaryAction.title}
              >
                {primaryAction.icon}
                <span>{primaryAction.label}</span>
              </YkButton>
            )}
          </div>
        )}
      </div>
    </YkCard>
  );
}
