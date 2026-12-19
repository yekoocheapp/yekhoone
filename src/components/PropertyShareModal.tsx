"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  X,
  Share2,
  Copy,
  Check,
  Mail,
  Send,
  Users,
  Search,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  Link2,
  MessageCircle,
  Globe,
  ExternalLink,
  Download
} from "lucide-react";
import { useUser } from "@/context/UserContext";

export interface ShareableProperty {
  id: number;
  title: string;
  district?: string;
  priceLabel?: string;
}

interface MemberItem {
  id: string;
  fullName: string;
  role: string;
  roleLabel: string;
  isVerified: boolean;
  maskedContact: string;
}

interface PropertyShareModalProps {
  property: ShareableProperty | null;
  onClose: () => void;
}

export default function PropertyShareModal({
  property,
  onClose
}: PropertyShareModalProps) {
  const { baseUser, currentRole } = useUser();
  const isLoggedIn = Boolean(baseUser && currentRole !== "guest");

  const [activeTab, setActiveTab] = useState<"external" | "members">("external");
  const [copied, setCopied] = useState(false);

  // Internal member share state
  const [searchQuery, setSearchQuery] = useState("");
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [sendingToId, setSendingToId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const shareUrl =
    typeof window !== "undefined" && property
      ? `${window.location.origin}/property/${property.id}`
      : property
      ? `/property/${property.id}`
      : "";

  const shareText = property
    ? [
        `🏡 ${property.title}`,
        property.district ? `📍 محله: ${property.district}` : null,
        property.priceLabel ? `💰 ${property.priceLabel}` : null,
        `✨ مشاهده کامل در سامانه هوشمند «یه خونه»`
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const ogPreviewSrc = property ? `/api/og/property/${property.id}` : "";

  const fetchMembers = useCallback(async (q: string) => {
    if (!isLoggedIn) return;
    setLoadingMembers(true);
    try {
      const res = await fetch(`/api/properties/share?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.members)) {
          setMembers(data.members);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingMembers(false);
    }
  }, [isLoggedIn]);

  const [prevSharePropId, setPrevSharePropId] = useState(property?.id ?? null);
  if ((property?.id ?? null) !== prevSharePropId) {
    setPrevSharePropId(property?.id ?? null);
    if (property) {
      setCopied(false);
      setFeedbackMsg(null);
      setSentIds({});
      setShareNote("");
    }
  }

  useEffect(() => {
    if (!property || activeTab !== "members" || !isLoggedIn) return;
    const timer = setTimeout(() => {
      fetchMembers(searchQuery);
    }, 220);
    return () => clearTimeout(timer);
  }, [property, activeTab, searchQuery, isLoggedIn, fetchMembers]);

  if (!property) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = shareUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: property.title,
          text: shareText,
          url: shareUrl
        });
      } catch {
        // user dismissed
      }
    } else {
      handleCopyLink();
    }
  };

  const handleSendToMember = async (member: MemberItem) => {
    setSendingToId(member.id);
    setFeedbackMsg(null);
    try {
      const res = await fetch("/api/properties/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          recipientUserId: member.id,
          note: shareNote.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackMsg({ type: "error", text: data.error || "خطا در ارسال آگهی" });
      } else {
        setSentIds((prev) => ({ ...prev, [member.id]: true }));
        setFeedbackMsg({
          type: "success",
          text: data.message || `آگهی با موفقیت برای ${member.fullName} ارسال شد.`
        });
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "خطا در ارتباط با سرور." });
    } finally {
      setSendingToId(null);
    }
  };

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  const emailSubject = encodeURIComponent(`پیشنهاد ملک در «یه خونه»: ${property.title}`);
  const emailBody = encodeURIComponent(`${shareText}\n\nمشاهده جزئیات کامل آگهی:\n${shareUrl}`);

  const socialPlatforms = [
    {
      name: "تلگرام",
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      color: "bg-sky-500/15 hover:bg-sky-500/25 border-sky-500/35 text-sky-300",
      icon: Send
    },
    {
      name: "واتساپ",
      href: `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`,
      color: "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-300",
      icon: MessageCircle
    },
    {
      name: "ایمیل",
      href: `mailto:?subject=${emailSubject}&body=${emailBody}`,
      color: "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/35 text-amber-300",
      icon: Mail
    },
    {
      name: "ایتا",
      href: `https://eitaa.com/share/url?url=${encodedUrl}&text=${encodedText}`,
      color: "bg-orange-500/15 hover:bg-orange-500/25 border-orange-500/35 text-orange-300",
      icon: Globe
    },
    {
      name: "بله",
      href: `https://ble.ir/share/url?url=${encodedUrl}&text=${encodedText}`,
      color: "bg-teal-500/15 hover:bg-teal-500/25 border-teal-500/35 text-teal-300",
      icon: MessageCircle
    },
    {
      name: "ایکس (توییتر)",
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`,
      color: "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200",
      icon: ExternalLink
    }
  ];

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[110] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Share2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white">اشتراک‌گذاری آگهی</h3>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{property.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
            title="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="px-5 pt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("external")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer ${
              activeTab === "external"
                ? "bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20"
                : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white"
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>لینک، ایمیل و شبکه‌های اجتماعی</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("members")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer ${
              activeTab === "members"
                ? "bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20"
                : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>ارسال به اعضای «یه خونه»</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {activeTab === "external" ? (
            <>
              {/* Live Rich Share Card Preview (Telegram / WhatsApp / X Box) */}
              <div className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-lg">
                <div className="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800/80 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="font-bold text-amber-400">پیش‌نمایش کارت اشتراک‌گذاری (تلگرام / واتساپ / ایتا)</span>
                  <a
                    href={ogPreviewSrc}
                    download={`yekhoone-property-${property.id}.png`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-amber-500 text-slate-200 hover:text-slate-950 font-bold transition-colors"
                    title="دانلود تصویر کارت برای ارسال در تلگرام یا استوری"
                  >
                    <Download className="w-3 h-3" />
                    <span>ذخیره تصویر کارت</span>
                  </a>
                </div>
                <div className="relative w-full aspect-[1200/630] bg-slate-900 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ogPreviewSrc}
                    alt={property.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3 space-y-1 border-r-2 border-amber-500 bg-slate-950/90">
                  <div className="text-xs font-black text-white line-clamp-1">
                    {property.title}
                  </div>
                  <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
                    {property.district && <span>{property.district}</span>}
                    {property.district && property.priceLabel && <span>•</span>}
                    {property.priceLabel && (
                      <span className="text-amber-400 font-bold">{property.priceLabel}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Copy Direct Link Box */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400">لینک مستقیم آگهی</label>
                <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-950 border border-slate-800">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={shareUrl}
                    className="flex-1 bg-transparent px-2.5 py-1.5 text-xs text-slate-300 font-mono focus:outline-none truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                      copied
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-amber-500 hover:bg-amber-400 text-slate-950"
                    }`}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? "کپی شد!" : "کپی لینک"}</span>
                  </button>
                </div>
              </div>

              {/* Social & Email Grid */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400">
                  اشتراک‌گذاری از طریق ایمیل و شبکه‌های اجتماعی
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {socialPlatforms.map((p) => {
                    const Icon = p.icon;
                    const isMailto = p.href.startsWith("mailto:");
                    return (
                      <a
                        key={p.name}
                        href={p.href}
                        target={isMailto ? undefined : "_blank"}
                        rel={isMailto ? undefined : "noopener noreferrer"}
                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${p.color}`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{p.name}</span>
                      </a>
                    );
                  })}
                </div>
              </div>

              {/* Native Web Share CTA */}
              {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-amber-400" />
                  <span>اشتراک‌گذاری با سایر برنامه‌های دستگاه</span>
                </button>
              )}
            </>
          ) : !isLoggedIn ? (
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-white">
                برای ارسال مستقیم آگهی به سایر اعضای «یه خونه»، وارد حساب کاربری شوید
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                پس از ورود می‌توانید هر آگهی را مستقیماً به چت و اعلان‌های سایر کاربران سایت ارسال کنید.
              </p>
              <Link
                href={`/auth?mode=signin&next=/property/${property.id}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all"
              >
                ورود / ثبت‌نام در سامانه
              </Link>
            </div>
          ) : (
            <div className="space-y-3.5">
              {feedbackMsg && (
                <div
                  className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                    feedbackMsg.type === "success"
                      ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300"
                      : "bg-rose-500/10 border-rose-500/35 text-rose-300"
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{feedbackMsg.text}</span>
                </div>
              )}

              {/* Search Members */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجوی نام، شماره تماس یا ایمیل عضو..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Optional Personal Note */}
              <input
                type="text"
                value={shareNote}
                onChange={(e) => setShareNote(e.target.value)}
                placeholder="پیام کوتاه همراه آگهی (اختیاری)..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />

              {/* Members List */}
              <div className="max-h-60 overflow-y-auto space-y-2 pr-0.5">
                {loadingMembers ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>در حال جستجوی اعضای سامانه...</span>
                  </div>
                ) : members.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    عضو دیگری با این مشخصات یافت نشد.
                  </div>
                ) : (
                  members.map((m) => {
                    const isSent = Boolean(sentIds[m.id]);
                    const isSending = sendingToId === m.id;
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-slate-800 text-amber-400 font-black text-xs flex items-center justify-center shrink-0">
                            {m.fullName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-white truncate">
                                {m.fullName}
                              </span>
                              {m.isVerified && (
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                              <span>{m.roleLabel}</span>
                              {m.maskedContact && (
                                <>
                                  <span>•</span>
                                  <span dir="ltr">{m.maskedContact}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isSending || isSent}
                          onClick={() => handleSendToMember(m)}
                          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer disabled:cursor-default ${
                            isSent
                              ? "bg-emerald-500/15 border border-emerald-500/35 text-emerald-300"
                              : "bg-amber-500 hover:bg-amber-400 text-slate-950"
                          }`}
                        >
                          {isSending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isSent ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>{isSent ? "ارسال شد" : "ارسال"}</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
