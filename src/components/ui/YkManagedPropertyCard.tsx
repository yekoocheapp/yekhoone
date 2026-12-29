"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Clock,
  Edit3,
  ExternalLink,
  Share2,
  Trash2,
} from "lucide-react";
import YkCard from "./YkCard";
import YkButton from "./YkButton";

export interface YkManagedPropertyCardProps {
  id: number | string;
  href: string;
  title: string;
  imageSrc: string;
  imageAlt?: string;
  dealBadge: string;
  dealTone?: "gold" | "emerald" | "sapphire" | "danger" | "neutral";
  district?: string;
  address?: string;
  metaLine?: string;
  subline?: React.ReactNode;
  priceLabel: string;
  priceUnit?: string;
  postedTime?: string;
  editHref?: string;
  onEdit?: () => void;
  statusSlot?: React.ReactNode;
  onShare?: () => void;
  onDelete?: () => void;
  deleteTitle?: string;
}

const DEAL_BADGE_STYLE: Record<
  NonNullable<YkManagedPropertyCardProps["dealTone"]>,
  React.CSSProperties
> = {
  gold: {
    background: "rgba(232, 185, 91, 0.92)",
    color: "#0b0f19",
  },
  emerald: {
    background: "rgba(16, 185, 129, 0.92)",
    color: "#042f2e",
  },
  sapphire: {
    background: "rgba(56, 189, 248, 0.92)",
    color: "#082f49",
  },
  danger: {
    background: "rgba(244, 63, 94, 0.92)",
    color: "#ffffff",
  },
  neutral: {
    background: "rgba(15, 23, 42, 0.85)",
    color: "#f8fafc",
    border: "1px solid rgba(255, 255, 255, 0.2)",
  },
};

/**
 * Single unified managed property card used across ALL 6 role dashboards.
 * Enforces the Zero-Drift Action Bar Contract:
 *   [مشاهده]  [ویرایش]  [statusSlot (واگذار شد)]  ...  [اشتراک] [حذف]
 */
export default function YkManagedPropertyCard({
  id,
  href,
  title,
  imageSrc,
  imageAlt,
  dealBadge,
  dealTone = "gold",
  district,
  address,
  metaLine,
  subline,
  priceLabel,
  priceUnit,
  postedTime,
  editHref,
  onEdit,
  statusSlot,
  onShare,
  onDelete,
  deleteTitle = "حذف آگهی",
}: YkManagedPropertyCardProps) {
  return (
    <YkCard
      elevation={1}
      specular
      rounded="2xl"
      className="flex flex-col h-full group overflow-hidden"
    >
      {/* Museum-grade 16:10 photo frame — MAXIMUM 2 crisp pills */}
      <Link
        href={href}
        className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950 block shrink-0"
      >
        <Image
          src={imageSrc || "/property-default-cover.svg"}
          alt={imageAlt || title}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-slate-950/20 pointer-events-none" />

        <div className="yk-media-overlay absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-black shadow-md whitespace-nowrap"
            style={DEAL_BADGE_STYLE[dealTone]}
          >
            {dealBadge}
          </span>
          {district && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-950/70 backdrop-blur-md border border-white/15 text-slate-100 truncate max-w-[140px]">
              {district}
            </span>
          )}
        </div>
      </Link>

      {/* Content */}
      <div className="relative z-10 flex flex-1 flex-col p-4 gap-3">
        <div className="space-y-1.5 flex-1">
          <Link href={href} className="block">
            <h3
              className="text-sm sm:text-[15px] font-extrabold line-clamp-1 transition-colors group-hover:text-[var(--yk-gold)]"
              style={{ color: "var(--yk-ink-1)" }}
            >
              {title}
            </h3>
          </Link>

          {address && (
            <p
              className="text-xs line-clamp-1"
              style={{ color: "var(--yk-ink-3)" }}
            >
              {address}
            </p>
          )}

          {subline && <div className="pt-0.5">{subline}</div>}
        </div>

        {/* Disciplined Spec + Price Block */}
        <div
          className="rounded-xl px-3 py-2.5 border flex items-center justify-between gap-2"
          style={{
            background: "var(--yk-surface-input)",
            borderColor: "var(--yk-border)",
          }}
        >
          <span
            className="text-[11px] font-medium truncate yk-tabular-nums"
            style={{ color: "var(--yk-ink-2)" }}
          >
            {metaLine || "—"}
          </span>
          <div className="flex items-baseline gap-1 shrink-0 yk-tabular-nums">
            <span
              className="text-xs sm:text-sm font-black"
              style={{ color: "var(--yk-gold)" }}
            >
              {priceLabel}
            </span>
            {priceUnit && (
              <span className="text-[10px]" style={{ color: "var(--yk-ink-3)" }}>
                {priceUnit}
              </span>
            )}
          </div>
        </div>

        {/* Meta Timestamp & ID */}
        <div
          className="flex items-center justify-between gap-2 text-[11px] yk-tabular-nums"
          style={{ color: "var(--yk-ink-3)" }}
        >
          <span className="inline-flex items-center gap-1 truncate">
            <Clock className="w-3 h-3 shrink-0" />
            <span suppressHydrationWarning>{postedTime || "ثبت‌شده"}</span>
          </span>
          <span className="shrink-0">شناسه: #{id}</span>
        </div>

        {/* IMMUTABLE FOOTER ACTION BAR: [مشاهده] [ویرایش] [وضعیت] ... [اشتراک] [حذف] */}
        <div
          className="flex items-center gap-1.5 pt-2.5 border-t"
          style={{ borderColor: "var(--yk-border)" }}
        >
          <YkButton
            variant="secondary"
            size="sm"
            href={href}
            className="flex-1 min-w-0"
            title="مشاهده در سایت"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span>مشاهده</span>
          </YkButton>

          {(editHref || onEdit) && (
            <YkButton
              variant="secondary"
              size="sm"
              href={editHref}
              onClick={onEdit}
              className="flex-1 min-w-0"
              title="ویرایش آگهی"
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" />
              <span>ویرایش</span>
            </YkButton>
          )}

          {statusSlot && <div className="shrink-0">{statusSlot}</div>}

          {onShare && (
            <YkButton
              variant="ghost"
              size="sm"
              iconOnly
              onClick={onShare}
              title="اشتراک‌گذاری"
              aria-label="اشتراک‌گذاری"
              className="border border-[var(--yk-border)]"
            >
              <Share2 className="w-3.5 h-3.5" />
            </YkButton>
          )}

          {onDelete && (
            <YkButton
              variant="danger"
              size="sm"
              iconOnly
              onClick={onDelete}
              title={deleteTitle}
              aria-label={deleteTitle}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </YkButton>
          )}
        </div>
      </div>
    </YkCard>
  );
}
