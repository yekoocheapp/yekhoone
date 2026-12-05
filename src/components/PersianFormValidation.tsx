"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { AlertCircle } from "lucide-react";

interface TooltipState {
  message: string;
  top: number;
  right: number;
  placement: "bottom" | "top";
  visible: boolean;
}

/**
 * PersianFormValidation
 * 1. Suppresses the native OS/browser validation bubble (e.preventDefault()).
 * 2. Highlights invalid fields with a gentle YeKhoone-themed pulse/border.
 * 3. Displays a floating glassmorphic Persian tooltip matching YeKhoone dark theme.
 * 4. Automatically clears when the user interacts with the field.
 */
export default function PersianFormValidation() {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const activeElementRef = useRef<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const updatePosition = useCallback(() => {
    const el = activeElementRef.current;
    if (!el || !document.body.contains(el)) {
      setTooltip(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    // If element is hidden or scrolled off screen
    if (rect.width === 0 && rect.height === 0) {
      setTooltip(null);
      return;
    }

    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    // Check if there is enough space below (needs ~44px)
    const placeAbove = rect.bottom + 50 > viewportHeight && rect.top > 50;
    const placement = placeAbove ? "top" : "bottom";

    // Align with the right edge in RTL layout (with small margin)
    let rightPos = viewportWidth - rect.right;
    if (rightPos < 12) rightPos = 12;
    if (rightPos > viewportWidth - 200) rightPos = viewportWidth - 200;

    const topPos = placeAbove ? rect.top - 44 : rect.bottom + 8;

    setTooltip(prev => (prev ? {
      ...prev,
      top: topPos,
      right: rightPos,
      placement,
      visible: true
    } : null));
  }, []);

  const hideTooltip = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setTooltip(null);
    if (activeElementRef.current) {
      activeElementRef.current.classList.remove("yk-invalid-input");
      activeElementRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    let isFirstInvalidOfTurn = true;
    let turnResetTimer: NodeJS.Timeout | null = null;

    const getPersianMessage = (target: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string => {
      const v = target.validity;
      if (!v) return "تکمیل این فیلد الزامی است";

      if (v.valueMissing) {
        const ph = "placeholder" in target ? (target as HTMLInputElement).placeholder : "";
        if (
          target.getAttribute("data-field-type") === "price" ||
          ph.includes("تومان") ||
          target.name?.toLowerCase().includes("price") ||
          target.name?.toLowerCase().includes("deposit") ||
          target.name?.toLowerCase().includes("rent")
        ) {
          return "وارد کردن مبلغ الزامی است";
        }
        return "تکمیل این فیلد الزامی است";
      }
      if (v.rangeUnderflow) {
        const minVal = "min" in target ? (target as HTMLInputElement).min : "1";
        return `مقدار وارد شده باید حداقل ${minVal || 1} باشد`;
      }
      if (v.rangeOverflow) {
        const maxVal = "max" in target ? (target as HTMLInputElement).max : "";
        return `مقدار وارد شده باید حداکثر ${maxVal} باشد`;
      }
      if (v.typeMismatch) {
        if ("type" in target && target.type === "email") {
          return "لطفاً یک نشانی ایمیل معتبر وارد کنید";
        }
        if ("type" in target && target.type === "url") {
          return "لطفاً یک نشانی اینترنتی معتبر وارد کنید";
        }
        return "فرمت وارد شده معتبر نمی‌باشد";
      }
      if (v.tooShort) {
        const minLen = "minLength" in target ? (target as HTMLInputElement).minLength : "";
        return `حداقل طول مجاز ${minLen} کاراکتر است`;
      }
      if (v.tooLong) {
        const maxLen = "maxLength" in target ? (target as HTMLInputElement).maxLength : "";
        return `حداکثر طول مجاز ${maxLen} کاراکتر است`;
      }
      if (v.patternMismatch) {
        return "لطفاً قالب و فرمت درخواستی را رعایت فرمایید";
      }
      if (v.badInput) {
        return "لطفاً یک مقدار معتبر وارد کنید";
      }
      return target.validationMessage || "تکمیل این فیلد الزامی است";
    };

    const handleInvalid = (event: Event) => {
      // 1. Crucial: Suppress default native browser bubble
      event.preventDefault();

      const target = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      if (!target) return;

      // Mark input visually with YeKhoone theme class
      target.classList.add("yk-invalid-input");

      // Reset turn counter after brief interval
      if (turnResetTimer) clearTimeout(turnResetTimer);
      turnResetTimer = setTimeout(() => {
        isFirstInvalidOfTurn = true;
      }, 300);

      // Only display tooltip on the FIRST invalid field in the form submission
      if (isFirstInvalidOfTurn) {
        isFirstInvalidOfTurn = false;
        activeElementRef.current = target;

        // Focus the first invalid element
        try {
          target.focus({ preventScroll: false });
        } catch {}

        const message = getPersianMessage(target);

        const rect = target.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;
        const placeAbove = rect.bottom + 50 > viewportHeight && rect.top > 50;
        const placement = placeAbove ? "top" : "bottom";

        let rightPos = viewportWidth - rect.right;
        if (rightPos < 12) rightPos = 12;

        setTooltip({
          message,
          top: placeAbove ? rect.top - 44 : rect.bottom + 8,
          right: rightPos,
          placement,
          visible: true
        });

        // Auto-dismiss after 4.5 seconds
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          hideTooltip();
        }, 4500);
      }
    };

    const handleInputOrChange = (event: Event) => {
      const target = event.target as HTMLElement;
      if (target && target.classList.contains("yk-invalid-input")) {
        target.classList.remove("yk-invalid-input");
      }
      if (activeElementRef.current === target) {
        hideTooltip();
      }
    };

    const handleScrollOrResize = () => {
      if (activeElementRef.current) {
        updatePosition();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (activeElementRef.current && e.target !== activeElementRef.current) {
        hideTooltip();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hideTooltip();
      }
    };

    // Use capture phase so we catch all events before anything else
    document.addEventListener("invalid", handleInvalid, true);
    document.addEventListener("input", handleInputOrChange, true);
    document.addEventListener("change", handleInputOrChange, true);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("invalid", handleInvalid, true);
      document.removeEventListener("input", handleInputOrChange, true);
      document.removeEventListener("change", handleInputOrChange, true);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (turnResetTimer) clearTimeout(turnResetTimer);
    };
  }, [hideTooltip, updatePosition]);

  if (!tooltip || !tooltip.visible) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: `${tooltip.top}px`,
        right: `${tooltip.right}px`,
        zIndex: 999999,
        pointerEvents: "none"
      }}
      className="transition-all duration-150 animate-in fade-in zoom-in-95 ease-out"
      dir="rtl"
    >
      {/* Top Arrow (when placed below input) */}
      {tooltip.placement === "bottom" && (
        <div className="mr-5 w-2.5 h-2.5 rotate-45 bg-slate-900 border-t border-r border-rose-500/70 -mb-1.5 relative z-10" />
      )}

      {/* YeKhoone Themed Dark Glass Tooltip Card */}
      <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/95 backdrop-blur-md border border-rose-500/60 shadow-xl shadow-rose-950/40 text-rose-200 text-xs font-bold leading-tight">
        <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
        <span className="whitespace-nowrap">{tooltip.message}</span>
      </div>

      {/* Bottom Arrow (when placed above input) */}
      {tooltip.placement === "top" && (
        <div className="mr-5 w-2.5 h-2.5 rotate-45 bg-slate-900 border-b border-l border-rose-500/70 -mt-1.5 relative z-10" />
      )}
    </div>
  );
}
