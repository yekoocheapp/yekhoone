"use client";

import React, { useState, useEffect, useRef } from "react";
import { AlertCircle } from "lucide-react";
import {
  formatPriceCommas,
  numberToPersianWords,
  persianWordsToNumber,
  normalizeDigits
} from "@/lib/persianNumberWords";

export interface PersianPriceInputProps {
  label: string;
  value: string;
  onChange: (numericValue: string, wordsValue?: string) => void;
  placeholder?: string;
  wordsPlaceholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  allowAgreement?: boolean; // allow "توافقی" (negotiable)
  subLabel?: string;
  error?: string | null; // error message to display next to the price field
}

export default function PersianPriceInput({
  label,
  value,
  onChange,
  placeholder = "مثال: ۱۲,۵۰۰,۰۰۰,۰۰۰",
  wordsPlaceholder = "مثال: دوازده میلیارد و پانصد میلیون تومان",
  required = false,
  disabled = false,
  className = "",
  allowAgreement = true,
  subLabel,
  error
}: PersianPriceInputProps) {
  // Track internal text values
  const [numericDisplay, setNumericDisplay] = useState<string>("");
  const [wordsDisplay, setWordsDisplay] = useState<string>("");
  const [internalError, setInternalError] = useState<string | null>(null);

  // Active error is either passed from parent or triggered internally by form submission
  const displayError = error || internalError;
  
  // Track active focus to prevent circular feedback loops during typing
  const activeFieldRef = useRef<"numeric" | "words" | null>(null);

  // Sync from incoming `value` prop
  useEffect(() => {
    // If the active field is currently being typed into, don't clobber it
    if (activeFieldRef.current !== null) return;

    if (!value || value.trim() === "") {
      setNumericDisplay("");
      setWordsDisplay("");
      return;
    }

    const trimmed = value.trim();

    if (trimmed === "توافقی") {
      setNumericDisplay("توافقی");
      setWordsDisplay("توافقی (مذاکره حضوری)");
      setInternalError(null);
      return;
    }

    // Check if value is numeric or words
    const cleanDigits = normalizeDigits(trimmed).replace(/[^0-9]/g, "");
    if (cleanDigits) {
      const formatted = formatPriceCommas(cleanDigits);
      setNumericDisplay(formatted);
      setWordsDisplay(numberToPersianWords(cleanDigits));
      setInternalError(null);
    } else {
      // It might be words stored in value
      const parsedNum = persianWordsToNumber(trimmed);
      if (parsedNum) {
        setNumericDisplay(formatPriceCommas(parsedNum));
        setWordsDisplay(numberToPersianWords(parsedNum));
        setInternalError(null);
      } else {
        setNumericDisplay(trimmed);
        setWordsDisplay(trimmed);
      }
    }
  }, [value]);

  // Handle typing in Numeric Input
  const handleNumericChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    activeFieldRef.current = "numeric";
    if (internalError) setInternalError(null);
    const rawVal = e.target.value;

    if (!rawVal || !rawVal.trim()) {
      setNumericDisplay("");
      setWordsDisplay("");
      onChange("", "");
      return;
    }

    if (rawVal.trim() === "توافقی") {
      setNumericDisplay("توافقی");
      setWordsDisplay("توافقی (مذاکره حضوری)");
      onChange("توافقی", "توافقی");
      return;
    }

    // Extract digits
    const normalized = normalizeDigits(rawVal);
    const digitsOnly = normalized.replace(/[^0-9]/g, "");

    if (!digitsOnly) {
      setNumericDisplay("");
      setWordsDisplay("");
      onChange("", "");
      return;
    }

    const formatted = formatPriceCommas(digitsOnly);
    const words = numberToPersianWords(digitsOnly);

    setNumericDisplay(formatted);
    setWordsDisplay(words);
    onChange(formatted, words);
  };

  // Handle typing in Words Input
  const handleWordsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    activeFieldRef.current = "words";
    if (internalError) setInternalError(null);
    const inputWords = e.target.value;
    setWordsDisplay(inputWords);

    if (!inputWords || !inputWords.trim()) {
      setNumericDisplay("");
      onChange("", "");
      return;
    }

    if (inputWords.includes("توافقی")) {
      setNumericDisplay("توافقی");
      onChange("توافقی", "توافقی");
      return;
    }

    // Attempt to parse Persian words or mixed input into an integer
    const parsedNumber = persianWordsToNumber(inputWords);
    if (parsedNumber !== null && parsedNumber > 0) {
      const formatted = formatPriceCommas(parsedNumber);
      setNumericDisplay(formatted);
      onChange(formatted, inputWords);
    }
  };

  // Quick action: toggle "توافقی"
  const handleToggleAgreement = () => {
    activeFieldRef.current = null;
    setInternalError(null);
    if (isAgreement) {
      setNumericDisplay("");
      setWordsDisplay("");
      onChange("", "");
    } else {
      setNumericDisplay("توافقی");
      setWordsDisplay("قیمت توافقی (مذاکره حضوری)");
      onChange("توافقی", "قیمت توافقی");
    }
  };

  // Clear focus lock on blur
  const handleBlur = () => {
    activeFieldRef.current = null;
    // On blur from words, if valid number, normalize words text to standard Persian form
    if (numericDisplay && numericDisplay !== "توافقی") {
      const digitsOnly = normalizeDigits(numericDisplay).replace(/[^0-9]/g, "");
      if (digitsOnly) {
        setWordsDisplay(numberToPersianWords(digitsOnly));
      }
    }
  };

  const isAgreement = numericDisplay === "توافقی" || wordsDisplay.includes("توافقی");
  const isFilled = numericDisplay.trim() !== "" || wordsDisplay.trim() !== "";

  return (
    <div
      className={`p-3 sm:p-3.5 rounded-2xl bg-slate-950/80 border space-y-2.5 transition-all ${
        displayError
          ? "border-rose-500/80 bg-rose-950/10 shadow-lg shadow-rose-950/20"
          : "border-slate-800/90"
      } ${className}`}
    >
      {/* Header Label, Error Badge, and Actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-xs font-bold text-white flex items-center gap-1">
            <span>{label}</span>
            {required && <span className="text-rose-500">*</span>}
          </label>
          {subLabel && <span className="text-[11px] text-slate-400">({subLabel})</span>}

          {/* خطای نمایان در کنار عنوان فیلد مبلغ */}
          {displayError && (
            <span className="text-[11px] font-bold text-rose-300 flex items-center gap-1 animate-in fade-in slide-in-from-right-1 bg-rose-500/15 px-2 py-0.5 rounded-lg border border-rose-500/40">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
              <span>{displayError}</span>
            </span>
          )}
        </div>

        {allowAgreement && (
          <button
            type="button"
            onClick={handleToggleAgreement}
            title={isAgreement ? "برای حذف حالت توافقی دوباره کلیک کنید" : "تنظیم به عنوان قیمت توافقی"}
            className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition-all ${
              isAgreement
                ? "bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm shadow-amber-500/10 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/40"
                : "bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800"
            }`}
          >
            {isAgreement ? "✓ قیمت توافقی (لغو)" : "ثبت به عنوان توافقی"}
          </button>
        )}
      </div>

      {/* Dual Inputs Grid: Numeric (Right) & Words (Left in RTL) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {/* ۱. ورودی قیمت به عدد با جداسازی ۳ رقمی */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">مبلغ به عدد (تومان)</span>
            <span className="text-[10px] text-amber-500/90 font-mono">تفکیک خودکار ۳ رقمی</span>
          </div>
          <div className="relative flex items-center">
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              data-field-type="price"
              required={required && !isFilled}
              disabled={disabled}
              placeholder={placeholder}
              value={numericDisplay}
              onChange={handleNumericChange}
              onInvalid={(e) => {
                e.preventDefault();
                setInternalError("وارد کردن مبلغ الزامی است");
                e.currentTarget.setCustomValidity("وارد کردن مبلغ الزامی است");
              }}
              onInput={(e) => {
                setInternalError(null);
                e.currentTarget.setCustomValidity("");
              }}
              onFocus={() => { activeFieldRef.current = "numeric"; }}
              onBlur={handleBlur}
              className={`w-full pl-12 pr-3 py-2 rounded-xl bg-slate-900 border text-xs sm:text-sm text-amber-400 font-bold font-mono tracking-wide focus:outline-none transition-all text-left placeholder:text-slate-600 placeholder:font-sans placeholder:tracking-normal ${
                displayError
                  ? "border-rose-500 ring-2 ring-rose-500/20 bg-rose-950/20 focus:border-rose-400"
                  : "border-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              }`}
            />
            <span className="absolute left-2.5 text-[11px] font-bold text-slate-400 pointer-events-none select-none">
              تومان
            </span>
          </div>
        </div>

        {/* ۲. ورودی قیمت به حروف با تبدیل لحظه‌ای دوطرفه */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">مبلغ به حروف</span>
            <span className="text-[10px] text-blue-400/90">تبدیل لحظه‌ای هوشمند</span>
          </div>
          <div className="relative flex items-center">
            <input
              type="text"
              dir="rtl"
              data-field-type="price"
              disabled={disabled}
              placeholder={wordsPlaceholder}
              value={wordsDisplay}
              onChange={handleWordsChange}
              onFocus={() => { activeFieldRef.current = "words"; }}
              onBlur={handleBlur}
              className={`w-full px-3 py-2 rounded-xl bg-slate-900 border text-xs sm:text-sm text-slate-200 font-medium focus:outline-none transition-all placeholder:text-slate-600 ${
                displayError
                  ? "border-rose-500 ring-2 ring-rose-500/20 bg-rose-950/20 focus:border-rose-400"
                  : "border-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              }`}
            />
          </div>
        </div>
      </div>

      {/* راهنمای خطا در پایین اینپوت‌ها */}
      {displayError && (
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-300 pt-0.5 animate-in fade-in">
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span>{displayError} (می‌توانید مبلغ را به عدد یا حروف درج کرده یا روی دکمه «ثبت به عنوان توافقی» کلیک کنید)</span>
        </div>
      )}
    </div>
  );
}
