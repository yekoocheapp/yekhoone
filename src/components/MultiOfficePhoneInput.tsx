"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Phone, Plus, Trash2 } from "lucide-react";
import {
  MAX_OFFICE_PHONES,
  parseOfficePhoneList,
  toLatinDigits,
  validateIranLandlinePhone,
} from "@/lib/authValidation";

export interface MultiOfficePhoneInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  onBlur?: () => void;
  label?: string;
  placeholder?: string;
  error?: string;
  accent?: "teal" | "purple" | "blue" | "amber";
  maxPhones?: number;
  compact?: boolean;
  hasFieldErrorAttr?: boolean;
}

const ACCENT_STYLES: Record<
  NonNullable<MultiOfficePhoneInputProps["accent"]>,
  { focus: string; addBtn: string; icon: string; badge: string }
> = {
  teal: {
    focus: "focus:border-teal-500",
    addBtn:
      "bg-teal-500/10 hover:bg-teal-500/20 border-teal-500/30 text-teal-300",
    icon: "text-teal-400",
    badge: "bg-teal-500/10 text-teal-300 border-teal-500/25",
  },
  purple: {
    focus: "focus:border-purple-500",
    addBtn:
      "bg-purple-500/10 hover:bg-purple-500/20 border-purple-500/30 text-purple-300",
    icon: "text-purple-400",
    badge: "bg-purple-500/10 text-purple-300 border-purple-500/25",
  },
  blue: {
    focus: "focus:border-blue-500",
    addBtn:
      "bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/30 text-blue-300",
    icon: "text-blue-400",
    badge: "bg-blue-500/10 text-blue-300 border-blue-500/25",
  },
  amber: {
    focus: "focus:border-amber-500",
    addBtn:
      "bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300",
    icon: "text-amber-400",
    badge: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  },
};

export default function MultiOfficePhoneInput({
  value,
  onChange,
  onBlur,
  label = "شماره تلفن ثابت",
  placeholder = "مثال: 02122334455",
  error,
  accent = "teal",
  maxPhones = MAX_OFFICE_PHONES,
  compact = false,
  hasFieldErrorAttr = false,
}: MultiOfficePhoneInputProps) {
  const [rows, setRows] = useState<string[]>(() => {
    const parsed = parseOfficePhoneList(value);
    return parsed.length > 0 ? parsed : [""];
  });
  const lastEmittedRef = useRef<string>(value);

  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      const parsed = parseOfficePhoneList(value);
      setRows(parsed.length > 0 ? parsed : [""]);
    }
  }, [value]);

  const styles = ACCENT_STYLES[accent];

  const emitRows = (nextRows: string[]) => {
    setRows(nextRows);
    const serialized = nextRows
      .map((r) => toLatinDigits(r).replace(/[\s\-_()]/g, "").trim())
      .filter(Boolean)
      .join(", ");
    lastEmittedRef.current = serialized;
    onChange(serialized);
  };

  const handleRowChange = (index: number, raw: string) => {
    const digits = toLatinDigits(raw).replace(/[^\d]/g, "").slice(0, 11);
    const nextRows = rows.map((r, i) => (i === index ? digits : r));
    emitRows(nextRows);
  };

  const handleAddRow = () => {
    if (rows.length >= maxPhones) return;
    setRows((prev) => [...prev, ""]);
  };

  const handleRemoveRow = (index: number) => {
    const nextRows = rows.filter((_, i) => i !== index);
    emitRows(nextRows.length > 0 ? nextRows : [""]);
  };

  return (
    <div
      className="space-y-1.5 w-full"
      data-field-error={hasFieldErrorAttr && error ? "true" : undefined}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label
          className={`flex items-center gap-1.5 font-bold ${
            compact ? "text-[11px] text-slate-300" : "text-xs text-slate-300"
          }`}
        >
          <Phone className={`w-3.5 h-3.5 shrink-0 ${styles.icon}`} />
          <span>{label}</span>
          {rows.length > 1 && (
            <span
              className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${styles.badge}`}
            >
              {rows.length.toLocaleString("fa-IR")} از{" "}
              {maxPhones.toLocaleString("fa-IR")} خط
            </span>
          )}
        </label>

        {rows.length < maxPhones && (
          <button
            type="button"
            onClick={handleAddRow}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer ${styles.addBtn}`}
          >
            <Plus className="w-3 h-3 shrink-0" />
            <span>افزودن شماره ثابت دیگر</span>
          </button>
        )}
      </div>

      <div className="space-y-2">
        {rows.map((rowValue, idx) => {
          const check =
            rowValue.length === 11
              ? validateIranLandlinePhone(rowValue, true)
              : null;
          const isValidCity = Boolean(check?.valid && check.areaCity);

          return (
            <div key={idx} className="flex items-center gap-2 w-full">
              {rows.length > 1 && (
                <span className="shrink-0 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-400">
                  خط {(idx + 1).toLocaleString("fa-IR")}
                </span>
              )}

              <div className="relative flex-1 min-w-0">
                <input
                  type="tel"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={13}
                  placeholder={placeholder}
                  value={rowValue}
                  onChange={(e) => handleRowChange(idx, e.target.value)}
                  onBlur={onBlur}
                  aria-invalid={Boolean(error)}
                  className={`w-full bg-slate-950/75 border rounded-xl ${
                    compact ? "px-3 py-2 text-xs" : "px-3.5 py-2.5 text-xs sm:text-sm"
                  } ${
                    isValidCity ? "pr-20" : ""
                  } text-white placeholder-slate-500 placeholder:text-right focus:outline-none text-left font-mono transition-colors ${
                    error
                      ? "border-red-500 bg-red-950/15"
                      : `border-slate-800 ${styles.focus}`
                  }`}
                />

                {isValidCity && check?.areaCity && (
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                    {check.areaCity}
                  </span>
                )}
              </div>

              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveRow(idx)}
                  aria-label="حذف شماره ثابت"
                  title="حذف این شماره"
                  className="shrink-0 p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {error && (
        <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
