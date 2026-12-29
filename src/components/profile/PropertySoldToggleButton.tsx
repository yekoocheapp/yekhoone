"use client";

import React, { useState } from "react";
import { Archive, CheckCircle2, RotateCcw } from "lucide-react";

export default function PropertySoldToggleButton({
  propertyId,
  currentStatus,
  onStatusChanged,
  compact = false,
}: {
  propertyId: number;
  currentStatus?: string | null;
  onStatusChanged?: (nextStatus: "sold" | "approved", message: string) => void;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);

  // Only allow toggling between approved <-> sold
  if (currentStatus !== "approved" && currentStatus !== "sold") {
    return null;
  }

  const isSold = currentStatus === "sold";
  const nextStatus: "sold" | "approved" = isSold ? "approved" : "sold";

  const handleToggle = async () => {
    if (busy) return;
    const confirmMsg = isSold
      ? "آیا می‌خواهید این آگهی مجدداً فعال و منتشر شود؟"
      : "آیا مطمئن هستید که این ملک واگذار شده است؟ (صفحه آن به‌صورت هوشمند بایگانی می‌شود تا لینک‌های گوگل شما از بین نروند و به فایل‌های مشابه هدایت شوند.)";
    if (!window.confirm(confirmMsg)) return;

    setBusy(true);
    try {
      const res = await fetch(`/api/properties/${propertyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        window.alert(data?.error || "خطا در تغییر وضعیت آگهی");
        return;
      }
      onStatusChanged?.(
        nextStatus,
        data?.message ||
          (nextStatus === "sold"
            ? "آگهی در وضعیت «واگذار شده» بایگانی شد."
            : "آگهی مجدداً فعال شد.")
      );
    } catch {
      window.alert("خطا در ارتباط با سرور");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
      disabled={busy}
      title={
        isSold
          ? "فعال‌سازی مجدد آگهی"
          : "علامت‌گذاری به‌عنوان واگذارشده (بایگانی هوشمند ضد ۴۰۴)"
      }
      className={`inline-flex items-center justify-center gap-1 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
        compact ? "p-2" : "py-1.5 px-2.5"
      } ${
        isSold
          ? "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-300"
          : "bg-slate-950 hover:bg-amber-500/15 border-slate-800 hover:border-amber-500/35 text-slate-300 hover:text-amber-300"
      }`}
    >
      {isSold ? (
        <>
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          {!compact && <span>فعال‌سازی مجدد</span>}
        </>
      ) : (
        <>
          {busy ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 animate-pulse" />
          ) : (
            <Archive className="w-3.5 h-3.5 shrink-0" />
          )}
          {!compact && <span>واگذار شد</span>}
        </>
      )}
    </button>
  );
}
