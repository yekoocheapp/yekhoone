"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Printer, QrCode, X } from "lucide-react";

export default function AgencyShareQrCard({
  agencyId,
  agencyName,
  city,
}: {
  agencyId: string;
  agencyName: string;
  city: string;
}) {
  const [open, setOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [shareUrl, setShareUrl] = useState<string>(
    `https://yekhoone.ir/agencies/${encodeURIComponent(agencyId)}`
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 512,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, shareUrl]);

  const handleOpen = () => {
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://yekhoone.ir";
    setShareUrl(`${origin}/agencies/${encodeURIComponent(agencyId)}`);
    setOpen(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted browsers
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `yekhoone-agency-${agencyId}-qr.png`;
    link.click();
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-emerald-500/35 text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
      >
        <QrCode className="w-4 h-4" />
        <span>کارت QR چاپی و اشتراک‌گذاری ویترین</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 relative shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer print:hidden"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="rounded-3xl bg-white text-slate-900 p-6 text-center space-y-4 border-4 border-emerald-500/60">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                دپارتمان املاک احرازشده در یه‌خونه
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-950">{agencyName}</h3>
                <p className="text-xs text-slate-600 mt-1">{city}</p>
              </div>
              <div className="flex justify-center">
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt={`کد QR ویترین ${agencyName}`}
                    className="w-52 h-52 rounded-2xl border border-slate-200"
                  />
                ) : (
                  <div className="w-52 h-52 rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                    در حال تولید QR...
                  </div>
                )}
              </div>
              <p className="text-xs font-bold text-slate-700">
                برای مشاهده فایل‌های فعال و تأییدشده ما اسکن کنید
              </p>
              <p className="text-[10px] font-mono text-slate-500 break-all" dir="ltr">
                {shareUrl}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 print:hidden">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "کپی شد" : "کپی لینک"}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!qrDataUrl}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>دانلود PNG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>چاپ کارت</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
