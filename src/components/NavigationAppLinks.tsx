"use client";

import React, { useState } from "react";
import {
  Navigation,
  MapPin,
  Lock,
  ExternalLink,
  Copy,
  Check,
  Compass
} from "lucide-react";

interface NavigationAppLinksProps {
  lat: number;
  lng: number;
  locationVisibility?: "exact" | "approximate" | "hidden" | string;
  district?: string;
  compact?: boolean;
}

export default function NavigationAppLinks({
  lat,
  lng,
  locationVisibility = "exact",
  district,
  compact = false
}: NavigationAppLinksProps) {
  const [copied, setCopied] = useState(false);

  if (locationVisibility === "hidden") {
    return (
      <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div className="space-y-1">
          <div className="text-xs font-bold text-slate-200">
            موقعیت مکانی این فایل روی نقشه مخفی است
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            ثبت‌کننده این آگهی (جهت حفظ حریم خصوصی فایل) نمایش روی نقشه را غیرفعال کرده است. برای دریافت آدرس دقیق و هماهنگی بازدید، با ثبت‌کننده تماس بگیرید.
          </p>
        </div>
      </div>
    );
  }

  const safeLat = Number(lat) || 35.79;
  const safeLng = Number(lng) || 51.37;

  const navApps = [
    {
      id: "neshan",
      name: "مسیریابی با نشان",
      shortName: "نشان",
      url: `https://neshan.org/maps/routing/car/destination/${safeLat},${safeLng}`,
      bgClass: "bg-blue-600/20 hover:bg-blue-600/35 border-blue-500/40 text-blue-200",
      dotClass: "bg-blue-400"
    },
    {
      id: "balad",
      name: "مسیریابی با بلد",
      shortName: "بلد",
      url: `https://balad.ir/location?latitude=${safeLat}&longitude=${safeLng}&zoom=16`,
      bgClass: "bg-sky-500/20 hover:bg-sky-500/35 border-sky-400/40 text-sky-200",
      dotClass: "bg-sky-400"
    },
    {
      id: "google",
      name: "گوگل مپ",
      shortName: "گوگل مپ",
      url: `https://www.google.com/maps/dir/?api=1&destination=${safeLat},${safeLng}`,
      bgClass: "bg-emerald-500/15 hover:bg-emerald-500/30 border-emerald-500/40 text-emerald-200",
      dotClass: "bg-emerald-400"
    },
    {
      id: "waze",
      name: "ویز (Waze)",
      shortName: "ویز",
      url: `https://waze.com/ul?ll=${safeLat},${safeLng}&navigate=yes`,
      bgClass: "bg-indigo-500/15 hover:bg-indigo-500/30 border-indigo-400/40 text-indigo-200",
      dotClass: "bg-indigo-400"
    }
  ];

  const handleCopyCoords = () => {
    try {
      navigator.clipboard.writeText(`${safeLat.toFixed(6)}, ${safeLng.toFixed(6)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className={compact ? "space-y-2.5" : "space-y-3"}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Navigation className="w-4 h-4 text-amber-400" />
          <span>
            {locationVisibility === "approximate"
              ? `مسیریابی به محدوده تقریبی ${district ? `(${district})` : "ملک"}`
              : "مسیریابی مستقیم با اپلیکیشن‌های رانندگی برای بازدید"}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyCoords}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 transition-colors"
          title="کپی مختصات جغرافیایی"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-300">کپی شد</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 text-slate-400" />
              <span dir="ltr" className="font-sans">
                {safeLat.toFixed(4)}, {safeLng.toFixed(4)}
              </span>
            </>
          )}
        </button>
      </div>

      {locationVisibility === "approximate" && !compact && (
        <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 flex items-center gap-2">
          <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            ثبت‌کننده نمایش <strong>محدوده تقریبی</strong> را انتخاب کرده است؛ پلاک دقیق هنگام هماهنگی بازدید در اختیار شما قرار می‌گیرد.
          </span>
        </div>
      )}

      <div className={compact ? "grid grid-cols-2 sm:grid-cols-4 gap-2" : "grid grid-cols-2 sm:grid-cols-4 gap-2.5"}>
        {navApps.map((app) => (
          <a
            key={app.id}
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-extrabold transition-all hover:scale-[1.02] ${app.bgClass}`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${app.dotClass}`} />
            <span className="truncate">{compact ? app.shortName : app.name}</span>
            <ExternalLink className="w-3 h-3 opacity-75 shrink-0" />
          </a>
        ))}
      </div>

      {!compact && (
        <p className="text-[10px] text-slate-500 flex items-center gap-1.5">
          <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
          <span>با لمس هر گزینه روی موبایل، اپلیکیشن نشان، بلد، گوگل مپ یا ویز مستقیماً در حالت مسیریابی باز می‌شود.</span>
        </p>
      )}
    </div>
  );
}
