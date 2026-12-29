"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Mail, MapPin, Phone } from "lucide-react";
import { useCmsConfig } from "@/context/CmsConfigContext";

export default function UnifiedFooter() {
  const { config: cmsConfig } = useCmsConfig();
  const { footer, header } = cmsConfig;

  const links = footer.links.filter((l) => l.enabled);

  return (
    <footer
      className="mt-12 border-t"
      style={{
        background: "var(--yk-surface-1)",
        borderColor: "var(--yk-border)",
        backdropFilter: "blur(18px)",
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand Column */}
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div
                className="relative w-10 h-10 rounded-xl overflow-hidden border"
                style={{ borderColor: "var(--yk-border-gold)" }}
              >
                <Image
                  src={header.logoUrl || "/logo.jpg"}
                  alt={header.brandName || "یه خونه"}
                  fill
                  sizes="40px"
                  className="object-cover"
                />
              </div>
              <div>
                <div
                  className="text-sm font-black"
                  style={{ color: "var(--yk-ink-1)" }}
                >
                  {footer.brandTitle || header.brandName || "یه خونه"}
                </div>
                <div className="text-[11px]" style={{ color: "var(--yk-ink-3)" }}>
                  {footer.brandSubtitle || "سامانه هوشمند معاملات مسکن ایران"}
                </div>
              </div>
            </Link>
            <p
              className="text-xs leading-relaxed max-w-sm"
              style={{ color: "var(--yk-ink-3)" }}
            >
              تجربه‌ای شفاف، امن و آینده‌نگر برای خرید، فروش، رهن و اجاره، تهاتر و مشارکت در ساخت در سراسر ۳۱ استان ایران.
            </p>
          </div>

          {/* Quick Navigation */}
          <div className="space-y-3">
            <h4
              className="text-xs font-black"
              style={{ color: "var(--yk-ink-1)" }}
            >
              دسترسی سریع
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <Link
                href="/explore"
                className="transition-colors hover:text-[var(--yk-gold)]"
                style={{ color: "var(--yk-ink-2)" }}
              >
                کاوش شهرها
              </Link>
              <Link
                href="/price-index"
                className="transition-colors hover:text-[var(--yk-gold)]"
                style={{ color: "var(--yk-ink-2)" }}
              >
                شاخص قیمت مسکن
              </Link>
              <Link
                href="/compare"
                className="transition-colors hover:text-[var(--yk-gold)]"
                style={{ color: "var(--yk-ink-2)" }}
              >
                مقایسه محله‌ها
              </Link>
              <Link
                href="/agencies"
                className="transition-colors hover:text-[var(--yk-gold)]"
                style={{ color: "var(--yk-ink-2)" }}
              >
                دپارتمان‌های تأییدشده
              </Link>
              <Link
                href="/guide"
                className="transition-colors hover:text-[var(--yk-gold)]"
                style={{ color: "var(--yk-ink-2)" }}
              >
                مجله مسکن
              </Link>
              <Link
                href="/map"
                className="transition-colors hover:text-[var(--yk-gold)]"
                style={{ color: "var(--yk-ink-2)" }}
              >
                نقشه هوشمند
              </Link>
              {links.slice(0, 4).map((l) => (
                <Link
                  key={l.id}
                  href={l.href}
                  className="transition-colors hover:text-[var(--yk-gold)] truncate"
                  style={{ color: "var(--yk-ink-2)" }}
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Contact Info */}
          <div className="space-y-3">
            <h4
              className="text-xs font-black"
              style={{ color: "var(--yk-ink-1)" }}
            >
              ارتباط و پشتیبانی
            </h4>
            <div className="space-y-2 text-xs" style={{ color: "var(--yk-ink-2)" }}>
              {footer.supportPhone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span dir="ltr" className="yk-tabular-nums">
                    {footer.supportPhone}
                  </span>
                </div>
              )}
              {footer.supportEmail && (
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span dir="ltr">{footer.supportEmail}</span>
                </div>
              )}
              {footer.officeAddress && (
                <div className="flex items-start gap-2">
                  <MapPin
                    className="w-3.5 h-3.5 shrink-0 mt-0.5"
                    style={{ color: "var(--yk-gold)" }}
                  />
                  <span className="leading-relaxed">{footer.officeAddress}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div
          className="pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px]"
          style={{
            borderColor: "var(--yk-border)",
            color: "var(--yk-ink-3)",
          }}
        >
          <span>
            {footer.copyrightText || "تمامی حقوق مادی و معنوی متعلق به سامانه هوشمند یه خونه است."}
          </span>
          <span className="font-semibold" style={{ color: "var(--yk-gold)" }}>
            معماری رابط کاربری نسل ۲۱۰۰
          </span>
        </div>
      </div>
    </footer>
  );
}
