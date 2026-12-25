"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import WebThanosOverlay from "@/components/chat/WebThanosOverlay";
import ReportViolationModal from "@/components/ReportViolationModal";
import {
  Flag,
  Clock,
  Check,
  CheckCheck,
  FileText,
  Download,
  MapPin,
  Mic,
  ExternalLink,
  Pencil,
  Trash2,
  Maximize2,
  BedDouble,
  Home
} from "lucide-react";

export interface RichChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  isMine: boolean;
  messageType?: "text" | "image" | "document" | "voice" | "location" | string;
  body: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  voiceDuration?: number | null;
  locationLat?: number | null;
  locationLng?: number | null;
  locationLabel?: string | null;
  editedAt?: string | null;
  isRead: boolean;
  createdAt: string;
}

export function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function formatLastSeenFa(iso?: string | null): string {
  if (!iso) return "آخرین بازدید: هنوز آنلاین نشده";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "آخرین بازدید: نامشخص";
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const timeStr = new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      hour: "2-digit",
      minute: "2-digit"
    }).format(d);

    if (diffMin < 1) return "آخرین بازدید همین الان";
    if (diffMin < 60) {
      return `آخرین بازدید ${diffMin.toLocaleString("fa-IR")} دقیقه پیش (ساعت ${timeStr})`;
    }

    const dayFmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    const todayKey = dayFmt.format(new Date());
    const yesterdayKey = dayFmt.format(new Date(Date.now() - 86400000));
    const targetKey = dayFmt.format(d);

    if (targetKey === todayKey) return `آخرین بازدید امروز ساعت ${timeStr}`;
    if (targetKey === yesterdayKey) return `آخرین بازدید دیروز ساعت ${timeStr}`;

    const dateStr = new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      month: "long",
      day: "numeric"
    }).format(d);
    return `آخرین بازدید ${dateStr} ساعت ${timeStr}`;
  } catch {
    return "آفلاین";
  }
}

function formatFileSizeFa(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes.toLocaleString("fa-IR")} بایت`;
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024).toLocaleString("fa-IR")} کیلوبایت`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])} مگابایت`;
}

function formatDurationFa(sec?: number | null): string {
  if (sec === undefined || sec === null || sec < 0) return "۰۰:۰۰";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`.replace(
    /[0-9]/g,
    (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]
  );
}

export default function ChatMessageBubble({
  message,
  isDeleting = false,
  onStartEdit,
  onRequestDelete
}: {
  message: RichChatMessage;
  isDeleting?: boolean;
  onStartEdit?: (message: RichChatMessage) => void;
  onRequestDelete?: (message: RichChatMessage) => void;
}) {
  const m = message;
  const type = m.messageType || "text";
  const canEdit = Boolean(m.isMine && type === "text" && onStartEdit);
  const canDelete = Boolean(onRequestDelete);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  // In RTL (dir="rtl"):
  // - justify-end => LEFT side (پیغام‌دهنده / من)
  // - justify-start => RIGHT side (پیغام‌گیرنده / طرف مقابل)
  return (
    <div
      dir="rtl"
      className={`group flex items-end gap-1.5 ${m.isMine ? "justify-end" : "justify-start"} ${
        isDeleting ? "yk-thanos-row" : ""
      }`}
    >
      {/* Hover Action Buttons placed neatly beside the bubble (Right of left-aligned sent bubbles) */}
      {m.isMine && (canEdit || canDelete) && (
        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0 mb-1.5">
          {canEdit && (
            <button
              type="button"
              onClick={() => onStartEdit?.(m)}
              title="ویرایش پیام"
              aria-label="ویرایش پیام"
              className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-sky-500/20 border border-slate-800 hover:border-sky-500/40 text-slate-400 hover:text-sky-300 transition-colors cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => onRequestDelete?.(m)}
              title="حذف پیام"
              aria-label="حذف پیام"
              className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-rose-500/20 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Sleek Avatar Chip for Incoming Messages (matching Official Support Drawer style) */}
      {!m.isMine && (
        <div
          title={m.senderName || "کاربر"}
          className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500/20 to-slate-900 border border-sky-500/30 text-sky-300 flex items-center justify-center text-xs font-black shrink-0 self-start mt-0.5 shadow-sm shadow-sky-950/50"
        >
          {(m.senderName || "ک").trim().charAt(0)}
        </div>
      )}

      <div className="relative max-w-[82%] sm:max-w-[78%]">
        {isDeleting && (
          <WebThanosOverlay targetRef={bubbleRef} isMine={m.isMine} />
        )}

      <div
        ref={bubbleRef}
        className={`rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-lg space-y-2 transition-colors ${
          m.isMine
            ? "bg-gradient-to-br from-sky-950/85 via-slate-900/95 to-slate-900 border border-sky-500/40 text-slate-50 shadow-sky-950/40 rounded-tl-sm"
            : "bg-slate-900/95 text-slate-100 border border-slate-700/80 shadow-black/25 rounded-tr-sm"
        }`}
      >
        {/* Sender Name Header on Incoming Messages */}
        {!m.isMine && m.senderName && (
          <div className="flex items-center gap-1.5 -mb-0.5">
            <span className="text-[11px] font-black text-sky-300 truncate">
              {m.senderName}
            </span>
          </div>
        )}
        {/* 1. Image Message */}
        {type === "image" && m.attachmentUrl && (
          <div className="space-y-1.5">
            <a
              href={m.attachmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl overflow-hidden border border-white/10 bg-slate-950/60 group relative"
              title="مشاهده تصویر در اندازه کامل"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.attachmentUrl}
                alt={m.attachmentName || "تصویر ارسالی"}
                className="max-h-64 w-auto max-w-full object-cover group-hover:scale-[1.02] transition-transform"
              />
            </a>
            {m.body && m.body !== "📷 تصویر" && (
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
            )}
          </div>
        )}

        {/* 2. Document / File Message */}
        {type === "document" && m.attachmentUrl && (
          <div className="space-y-1.5">
            <a
              href={m.attachmentUrl}
              download={m.attachmentName || true}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 hover:bg-slate-950 border border-slate-700/80 hover:border-amber-500/40 transition-colors group"
            >
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">
                  {m.attachmentName || "فایل پیوست"}
                </p>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                  {m.attachmentSize ? <span>{formatFileSizeFa(m.attachmentSize)}</span> : null}
                  <span className="text-amber-400 font-semibold group-hover:underline">
                    دانلود فایل
                  </span>
                </div>
              </div>
              <Download className="w-4 h-4 text-slate-400 group-hover:text-amber-400 shrink-0" />
            </a>
            {m.body && !m.body.startsWith("📎") && (
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
            )}
          </div>
        )}

        {/* 3. Voice Message */}
        {type === "voice" && m.attachmentUrl && (
          <div className="space-y-1.5 min-w-[220px] sm:min-w-[260px]">
            <div className="flex items-center justify-between gap-2 text-[11px] text-sky-300 font-bold">
              <span className="inline-flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span>پیام صوتی</span>
              </span>
              {typeof m.voiceDuration === "number" && m.voiceDuration > 0 && (
                <span className="text-[10px] text-slate-400 font-mono">
                  {formatDurationFa(m.voiceDuration)}
                </span>
              )}
            </div>
            <audio
              controls
              preload="metadata"
              src={m.attachmentUrl}
              className="w-full h-9 rounded-lg"
            />
          </div>
        )}

        {/* 4. Location Share Message */}
        {type === "location" &&
          typeof m.locationLat === "number" &&
          typeof m.locationLng === "number" && (
            <div className="space-y-2 min-w-[220px] sm:min-w-[250px]">
              <div className="p-3 rounded-xl bg-slate-950/75 border border-emerald-500/30 space-y-2">
                <div className="flex items-start gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-white leading-snug">
                      {m.locationLabel || "موقعیت مکانی اشتراک‌گذاری‌شده"}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5" dir="ltr">
                      {m.locationLat.toFixed(5)}, {m.locationLng.toFixed(5)}
                    </p>
                  </div>
                </div>

                {/* Direct Navigation App Links: Neshan, Balad, Google Maps, Waze */}
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <a
                    href={`https://nshn.ir/?lat=${m.locationLat}&lng=${m.locationLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 text-[10px] font-bold transition-colors"
                  >
                    <span>نشان</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={`https://balad.ir/location?latitude=${m.locationLat}&longitude=${m.locationLng}&zoom=16`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold transition-colors"
                  >
                    <span>بلد</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${m.locationLat},${m.locationLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-bold transition-colors"
                  >
                    <span>گوگل مپ</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={`https://waze.com/ul?ll=${m.locationLat},${m.locationLng}&navigate=yes`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[10px] font-bold transition-colors"
                  >
                    <span>ویز</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          )}

        {/* 4.5. Rich Shared Property Card Message */}
        {type === "property_card" && (() => {
          let card: {
            propertyId?: number;
            title?: string;
            district?: string;
            meters?: number;
            bedrooms?: number;
            dealLabel?: string;
            priceLabel?: string;
            coverImage?: string;
            note?: string;
          } = {};
          try {
            if (m.attachmentName) card = JSON.parse(m.attachmentName);
          } catch {}
          const href = m.attachmentUrl || (card.propertyId ? `/property/${card.propertyId}` : "/");
          const cover = card.coverImage || "/property-default-cover.svg";
          return (
            <div className="space-y-2 min-w-[235px] sm:min-w-[280px] max-w-[310px]">
              <Link
                href={href}
                className="block rounded-2xl overflow-hidden bg-slate-950/90 border border-slate-700/80 hover:border-amber-500/60 transition-all group shadow-md"
              >
                <div className="relative h-36 w-full bg-slate-900 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cover}
                    alt={card.title || "آگهی ملک"}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                  <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-1.5">
                    {card.dealLabel && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-black shadow">
                        {card.dealLabel}
                      </span>
                    )}
                    {card.district && (
                      <span className="px-2 py-0.5 rounded-lg bg-slate-950/85 border border-white/15 text-slate-200 text-[10px] font-bold truncate max-w-[140px]">
                        {card.district}
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-2 right-2.5 flex items-center gap-1 text-[10px] text-amber-300 font-bold">
                    <Home className="w-3 h-3" />
                    <span>یه خونه</span>
                  </div>
                </div>

                <div className="p-3 space-y-2">
                  <h4 className="text-xs font-black text-white group-hover:text-amber-300 transition-colors line-clamp-2 leading-snug">
                    {card.title || m.body}
                  </h4>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    {typeof card.meters === "number" && card.meters > 0 && (
                      <span className="inline-flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-800">
                        <Maximize2 className="w-3 h-3 text-amber-400" />
                        <span>{card.meters.toLocaleString("fa-IR")} متر</span>
                      </span>
                    )}
                    {typeof card.bedrooms === "number" && card.bedrooms > 0 && (
                      <span className="inline-flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-800">
                        <BedDouble className="w-3 h-3 text-amber-400" />
                        <span>{card.bedrooms.toLocaleString("fa-IR")} خواب</span>
                      </span>
                    )}
                  </div>

                  {card.priceLabel && (
                    <div className="text-xs font-black text-amber-400 pt-1 border-t border-slate-800/80">
                      {card.priceLabel}
                    </div>
                  )}

                  <div className="pt-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-amber-500/15 group-hover:bg-amber-500 text-amber-300 group-hover:text-slate-950 text-[11px] font-black transition-colors">
                    <span>مشاهده کامل آگهی</span>
                    <ExternalLink className="w-3 h-3" />
                  </div>
                </div>
              </Link>

              {card.note && (
                <p className="whitespace-pre-wrap break-words text-xs text-slate-100 px-1">
                  {card.note}
                </p>
              )}
            </div>
          );
        })()}

        {/* 5. Plain Text Message */}
        {type === "text" && (
          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{m.body}</p>
        )}

        {/* Timestamp, Edited Tag & Seen/Unseen Ticks */}
        <div className="flex items-center justify-end gap-1.5 pt-0.5 text-[10px] text-slate-400">
          {m.editedAt && (
            <span className="text-slate-400/80 italic">ویرایش‌شده</span>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3 opacity-75" />
            <span>{formatMessageTime(m.createdAt)}</span>
          </span>
          {m.isMine &&
            (m.isRead ? (
              <span title="خوانده شده (سین شد)" className="inline-flex items-center">
                <CheckCheck className="w-3.5 h-3.5 text-sky-400" strokeWidth={2.5} />
              </span>
            ) : (
              <span title="ارسال شد (هنوز خوانده نشده)" className="inline-flex items-center">
                <Check className="w-3.5 h-3.5 text-slate-400/80" strokeWidth={2.2} />
              </span>
            ))}
        </div>
      </div>
      </div>

      {/* Hover Delete & Report Buttons for Incoming Messages (Left of right-aligned incoming bubbles) */}
      {!m.isMine && (
        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0 mb-1.5">
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            title="گزارش پیام متخلفانه"
            aria-label="گزارش پیام متخلفانه"
            className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-rose-500/20 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
          >
            <Flag className="w-3 h-3" />
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => onRequestDelete?.(m)}
              title="حذف پیام برای خودم"
              aria-label="حذف پیام برای خودم"
              className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-rose-500/20 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {!m.isMine && (
        <ReportViolationModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          targetType="chat_message"
          targetId={m.id}
          targetTitle={`پیام از ${m.senderName || "کاربر"}`}
          targetPreviewText={m.body || m.attachmentName || "پیام رسانه‌ای"}
        />
      )}
    </div>
  );
}
