"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  MessageCircle,
  Plus,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlink
} from "lucide-react";

type MessengerPlatform = "telegram" | "bale" | "whatsapp" | "eitaa";

interface PlatformStatus {
  platform: MessengerPlatform;
  label: string;
  configured: boolean;
  botUsername: string | null;
  driver: string;
  supportsTwoWay: boolean;
  channelBroadcastConfigured: boolean;
  setupHint: string;
}

interface MessengerConnectionItem {
  id: string;
  platform: MessengerPlatform;
  externalChatId: string;
  externalUsername?: string | null;
  displayLabel?: string | null;
  isVerified: boolean;
  isActive: boolean;
  linkedAt: string;
}

interface SavedSearchAlertItem {
  id: string;
  title: string;
  filters: Record<string, unknown>;
  isAlertEnabled: boolean;
  notifyChannels: string[];
  createdAt: string;
}

interface LinkTokenModalState {
  platform: MessengerPlatform;
  code: string;
  deepLink: string | null;
  manualCommand: string;
  expiresAt: string;
}

interface CardPreviewState {
  platform: MessengerPlatform;
  previewOnly: boolean;
  message: string;
  captionPlain: string;
  propertyUrl: string;
}

const PLATFORM_META: Record<
  MessengerPlatform,
  {
    name: string;
    subtitle: string;
    accent: string;
    badge: string;
    modeLabel: string;
  }
> = {
  telegram: {
    name: "ربات تلگرام",
    subtitle: "ارسال آنی کارت کامل آگهی + جستجو و ثبت گوش‌به‌زنگ دوطرفه",
    accent: "from-sky-500/20 to-blue-600/10 border-sky-500/30",
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    modeLabel: "ربات دوطرفه"
  },
  bale: {
    name: "بازوی بله",
    subtitle: "بدون نیاز به فیلترشکن — ارسال فوری کارت آگهی و دستورهای هوشمند",
    accent: "from-emerald-500/20 to-teal-600/10 border-emerald-500/30",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    modeLabel: "دوطرفه • داخلی"
  },
  whatsapp: {
    name: "واتساپ هوشمند",
    subtitle: "دریافت آگهی‌های جدید روی شماره واتساپ (پشتیبانی از Cloud و Self-Hosted)",
    accent: "from-green-500/20 to-emerald-700/10 border-green-500/30",
    badge: "bg-green-500/15 text-green-300 border-green-500/30",
    modeLabel: "دوطرفه • شماره موبایل"
  },
  eitaa: {
    name: "کانال ایتا",
    subtitle: "انتشار خودکار آگهی‌های مطابق در کانال یا گروه ایتای شما / دفتر املاک",
    accent: "from-orange-500/20 to-amber-600/10 border-orange-500/30",
    badge: "bg-orange-500/15 text-orange-300 border-orange-500/30",
    modeLabel: "انتشار در کانال"
  }
};

const CHANNEL_LABELS: Record<string, string> = {
  in_app: "سایت",
  telegram: "تلگرام",
  bale: "بله",
  whatsapp: "واتساپ",
  eitaa: "ایتا"
};

export default function MessengerAlertsPanel() {
  const [loading, setLoading] = useState(true);
  const [platforms, setPlatforms] = useState<PlatformStatus[]>([]);
  const [connections, setConnections] = useState<MessengerConnectionItem[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearchAlertItem[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Direct bind inputs
  const [whatsappInput, setWhatsappInput] = useState("");
  const [eitaaInput, setEitaaInput] = useState("");

  // Quick natural-language alert creator
  const [quickDistrict, setQuickDistrict] = useState("");
  const [quickDealType, setQuickDealType] = useState("sale");
  const [quickPropertyType, setQuickPropertyType] = useState("آپارتمان");

  // Link token & preview drawers
  const [linkModal, setLinkModal] = useState<LinkTokenModalState | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [cardPreview, setCardPreview] = useState<CardPreviewState | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/messenger/connections", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setPlatforms(data.platforms || []);
        setConnections(data.connections || []);
        setSavedSearches(data.savedSearches || []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const showMsg = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 6000);
  };

  const handleGenerateMagicLink = async (platform: "telegram" | "bale" | "whatsapp") => {
    setBusyKey(`link_${platform}`);
    try {
      const res = await fetch("/api/messenger/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_link", platform })
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg("err", data.error || "خطا در ساخت لینک اتصال");
        return;
      }
      setLinkModal({
        platform,
        code: data.code,
        deepLink: data.deepLink || null,
        manualCommand: data.manualCommand,
        expiresAt: data.expiresAt
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDirectConnect = async (platform: "whatsapp" | "eitaa") => {
    const value = platform === "whatsapp" ? whatsappInput.trim() : eitaaInput.trim();
    if (!value) {
      showMsg(
        "err",
        platform === "whatsapp"
          ? "شماره واتساپ را وارد کنید (مثال: 09123456789)"
          : "شناسه کانال یا گروه ایتا را وارد کنید (مثال: @yekhoone_channel)"
      );
      return;
    }

    setBusyKey(`direct_${platform}`);
    try {
      const res = await fetch("/api/messenger/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect_direct",
          platform,
          ...(platform === "whatsapp" ? { phone: value } : { channelId: value })
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg("err", data.error || "خطا در ثبت اتصال");
        return;
      }
      if (platform === "whatsapp") setWhatsappInput("");
      else setEitaaInput("");
      showMsg("ok", data.message || "با موفقیت متصل شد.");
      await fetchData();
    } finally {
      setBusyKey(null);
    }
  };

  const handleDisconnect = async (connId: string) => {
    setBusyKey(`del_${connId}`);
    try {
      const res = await fetch(`/api/messenger/connections?id=${encodeURIComponent(connId)}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg("err", data.error || "خطا در قطع اتصال");
        return;
      }
      showMsg("ok", data.message || "اتصال قطع شد.");
      await fetchData();
    } finally {
      setBusyKey(null);
    }
  };

  const handleSendTest = async (platform: MessengerPlatform) => {
    setBusyKey(`test_${platform}`);
    try {
      const res = await fetch("/api/messenger/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform })
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.preview) {
          setCardPreview({
            platform,
            previewOnly: true,
            message: data.error || "پیش‌نمایش کارت آگهی",
            captionPlain: data.preview.captionPlain,
            propertyUrl: data.preview.propertyUrl
          });
        } else {
          showMsg("err", data.error || "خطا در ارسال پیام تست");
        }
        return;
      }
      if (data.preview) {
        setCardPreview({
          platform,
          previewOnly: Boolean(data.previewOnly),
          message: data.message,
          captionPlain: data.preview.captionPlain,
          propertyUrl: data.preview.propertyUrl
        });
      }
      showMsg("ok", data.message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateQuickAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const district = quickDistrict.trim();
    if (!district) {
      showMsg("err", "نام محله یا محدوده را وارد کنید (مثال: سازمان برنامه شمالی).");
      return;
    }

    setBusyKey("create_alert");
    try {
      const dealLabelMap: Record<string, string> = {
        sale: "فروش",
        rent: "رهن و اجاره",
        barter: "تهاتر",
        partnership: "مشارکت"
      };
      const title = `${quickPropertyType} ${dealLabelMap[quickDealType] || ""} در ${district}`.trim();
      const res = await fetch("/api/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          filters: {
            district,
            dealType: quickDealType,
            propertyType: quickPropertyType
          },
          isAlertEnabled: true,
          notifyChannels: ["in_app", "telegram", "bale", "whatsapp", "eitaa"]
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg("err", data.error || "خطا در ثبت گوش‌به‌زنگ");
        return;
      }
      setQuickDistrict("");
      showMsg("ok", `گوش‌به‌زنگ «${title}» ثبت و فعال شد!`);
      await fetchData();
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleSearchAlert = async (item: SavedSearchAlertItem) => {
    setBusyKey(`toggle_search_${item.id}`);
    try {
      const res = await fetch("/api/saved-searches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          isAlertEnabled: !item.isAlertEnabled
        })
      });
      if (res.ok) {
        setSavedSearches((prev) =>
          prev.map((s) =>
            s.id === item.id ? { ...s, isAlertEnabled: !s.isAlertEnabled } : s
          )
        );
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleSearchChannel = async (item: SavedSearchAlertItem, channel: string) => {
    const exists = item.notifyChannels.includes(channel);
    const nextChannels = exists
      ? item.notifyChannels.filter((c) => c !== channel)
      : [...item.notifyChannels, channel];

    setSavedSearches((prev) =>
      prev.map((s) => (s.id === item.id ? { ...s, notifyChannels: nextChannels } : s))
    );

    await fetch("/api/saved-searches", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        notifyChannels: nextChannels
      })
    });
  };

  const handleDeleteSearch = async (id: string) => {
    setBusyKey(`del_search_${id}`);
    try {
      const res = await fetch(`/api/saved-searches?id=${encodeURIComponent(id)}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setSavedSearches((prev) => prev.filter((s) => s.id !== id));
      }
    } finally {
      setBusyKey(null);
    }
  };

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const getConnectionFor = (platform: MessengerPlatform) =>
    connections.find((c) => c.platform === platform);

  return (
    <section
      id="messenger-bots-panel"
      className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 border border-slate-800/90 p-5 sm:p-7 shadow-2xl space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-600/10 border border-amber-500/30 text-amber-400 shrink-0">
            <Radio className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-black text-white">
                ربات‌های پیام‌رسان و گوش‌به‌زنگ آنی آگهی‌ها
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                تلگرام • بله • واتساپ • ایتا
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              به محض ثبت آگهی جدید مطابق محله و شرایط دلخواه شما (مثلاً «آپارتمان فروشی در سازمان برنامه شمالی»)،
              کارت کامل آگهی شامل عکس، مشخصات، قیمت و لینک مستقیم فوراً در پیام‌رسان شما ارسال می‌شود.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchData()}
          className="self-start md:self-center flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white transition-all cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>بروزرسانی وضعیت</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-300"
              : "bg-rose-950/60 border-rose-500/40 text-rose-300"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 4 Platform Connection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(["telegram", "bale", "whatsapp", "eitaa"] as MessengerPlatform[]).map((platform) => {
          const meta = PLATFORM_META[platform];
          const status = platforms.find((p) => p.platform === platform);
          const conn = getConnectionFor(platform);

          return (
            <div
              key={platform}
              className={`rounded-2xl bg-gradient-to-br ${meta.accent} border p-4 sm:p-5 flex flex-col justify-between gap-4`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-black text-white">{meta.name}</h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${meta.badge}`}>
                        {meta.modeLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300/90 mt-1 leading-relaxed">
                      {meta.subtitle}
                    </p>
                  </div>

                  {conn ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black shrink-0">
                      <ShieldCheck className="w-3 h-3" />
                      متصل
                    </span>
                  ) : status?.configured ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700 text-slate-300 text-[10px] font-bold shrink-0">
                      آماده اتصال
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-bold shrink-0">
                      در انتظار توکن سرور
                    </span>
                  )}
                </div>

                {conn && (
                  <div className="px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
                    <div className="truncate text-slate-300">
                      <span className="text-slate-500 ml-1">شناسه متصل:</span>
                      <span dir="ltr" className="font-mono text-amber-300">
                        {conn.externalUsername
                          ? `@${conn.externalUsername}`
                          : conn.displayLabel || conn.externalChatId}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busyKey === `del_${conn.id}`}
                      onClick={() => void handleDisconnect(conn.id)}
                      className="flex items-center gap-1 text-rose-400 hover:text-rose-300 font-bold shrink-0 cursor-pointer"
                      title="قطع اتصال"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>قطع</span>
                    </button>
                  </div>
                )}

                {/* Direct input for WhatsApp / Eitaa */}
                {!conn && platform === "whatsapp" && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      dir="ltr"
                      value={whatsappInput}
                      onChange={(e) => setWhatsappInput(e.target.value)}
                      placeholder="09123456789"
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700/80 text-xs text-white focus:outline-none focus:border-green-400"
                    />
                    <button
                      type="button"
                      disabled={busyKey === "direct_whatsapp"}
                      onClick={() => void handleDirectConnect("whatsapp")}
                      className="px-3.5 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-bold transition-all cursor-pointer shrink-0"
                    >
                      ثبت شماره
                    </button>
                  </div>
                )}

                {!conn && platform === "eitaa" && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      dir="ltr"
                      value={eitaaInput}
                      onChange={(e) => setEitaaInput(e.target.value)}
                      placeholder="@channel_id"
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700/80 text-xs text-white focus:outline-none focus:border-orange-400"
                    />
                    <button
                      type="button"
                      disabled={busyKey === "direct_eitaa"}
                      onClick={() => void handleDirectConnect("eitaa")}
                      className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition-all cursor-pointer shrink-0"
                    >
                      اتصال کانال
                    </button>
                  </div>
                )}
              </div>

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(platform === "telegram" || platform === "bale") && (
                  <button
                    type="button"
                    disabled={busyKey === `link_${platform}`}
                    onClick={() => void handleGenerateMagicLink(platform)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-slate-700 text-xs font-bold text-white transition-all cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>{conn ? "تولید کد اتصال جدید" : "اتصال یک‌کلیکی به ربات"}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyKey === `test_${platform}`}
                  onClick={() => void handleSendTest(platform)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-bold text-amber-300 transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{status?.configured && conn ? "ارسال کارت تست" : "پیش‌نمایش کارت آگهی"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Magic Link Code Box */}
      {linkModal && (
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-amber-500/40 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>
                کد اتصال ۱۵ دقیقه‌ای {PLATFORM_META[linkModal.platform].name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLinkModal(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              بستن
            </button>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {linkModal.deepLink
              ? "روی دکمه زیر کلیک کنید و در ربات دکمه Start را بزنید، یا دستور زیر را برای ربات بفرستید:"
              : "کد زیر را کپی کرده و پس از تنظیم نام کاربری ربات، به عنوان اولین پیام برای ربات بفرستید:"}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <code
              dir="ltr"
              className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-amber-300 text-xs font-mono select-all"
            >
              {linkModal.manualCommand}
            </code>

            <button
              type="button"
              onClick={() => void copyCommand(linkModal.manualCommand)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedCode ? "کپی شد!" : "کپی دستور"}</span>
            </button>

            {linkModal.deepLink && (
              <a
                href={linkModal.deepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>باز کردن ربات و اتصال فوری</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Card Preview Box */}
      {cardPreview && (
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/90 border border-sky-500/35 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-sky-300">
              <MessageCircle className="w-4 h-4" />
              <span>
                {cardPreview.previewOnly
                  ? `پیش‌نمایش پست آگهی در ${PLATFORM_META[cardPreview.platform].name}`
                  : `ارسال موفق در ${PLATFORM_META[cardPreview.platform].name}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCardPreview(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              بستن
            </button>
          </div>
          <p className="text-[11px] text-slate-400">{cardPreview.message}</p>
          <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-slate-900/90 border border-slate-800 rounded-xl p-4 leading-7">
            {cardPreview.captionPlain}
          </pre>
        </div>
      )}

      {/* Quick Alert Creator + Saved Searches Alert Manager */}
      <div className="rounded-2xl bg-slate-950/70 border border-slate-800/90 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-sm font-black text-white">
            <Bell className="w-4 h-4 text-amber-400" />
            <span>مدیریت گوش‌به‌زنگ‌های فعال (همگام با ربات و سایت)</span>
          </div>
          <span className="text-[11px] text-slate-400">
            {savedSearches.length.toLocaleString("fa-IR")} گوش‌به‌زنگ ثبت‌شده
          </span>
        </div>

        {/* Quick Add Form */}
        <form
          onSubmit={(e) => void handleCreateQuickAlert(e)}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
        >
          <select
            value={quickPropertyType}
            onChange={(e) => setQuickPropertyType(e.target.value)}
            className="sm:col-span-3 px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
          >
            <option value="آپارتمان">آپارتمان</option>
            <option value="ویلایی">ویلایی</option>
            <option value="کلنگی">کلنگی</option>
            <option value="زمین">زمین</option>
            <option value="باغ و باغچه">باغ و باغچه</option>
          </select>

          <select
            value={quickDealType}
            onChange={(e) => setQuickDealType(e.target.value)}
            className="sm:col-span-3 px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
          >
            <option value="sale">خرید و فروش</option>
            <option value="rent">رهن و اجاره</option>
            <option value="barter">تهاتر و معاوضه</option>
            <option value="partnership">مشارکت در ساخت</option>
          </select>

          <input
            type="text"
            value={quickDistrict}
            onChange={(e) => setQuickDistrict(e.target.value)}
            placeholder="نام محله یا خیابان (مثلاً: سازمان برنامه شمالی)"
            className="sm:col-span-4 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />

          <button
            type="submit"
            disabled={busyKey === "create_alert"}
            className="sm:col-span-2 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 text-xs font-black transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>ثبت گوش‌به‌زنگ</span>
          </button>
        </form>

        {/* Active SavedSearch Alert List */}
        {savedSearches.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 text-center text-xs text-slate-400">
            هنوز گوش‌به‌زنگی ثبت نکرده‌اید. از فرم بالا یا دکمه «ذخیره جستجو» در صفحه اصلی، محله دلخواهتان را ثبت کنید.
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedSearches.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    disabled={busyKey === `toggle_search_${item.id}`}
                    onClick={() => void handleToggleSearchAlert(item)}
                    className={`p-2 rounded-xl border transition-all cursor-pointer shrink-0 ${
                      item.isAlertEnabled
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                        : "bg-slate-800 border-slate-700 text-slate-500"
                    }`}
                    title={item.isAlertEnabled ? "توقف هشدار" : "فعال‌سازی هشدار"}
                  >
                    {item.isAlertEnabled ? (
                      <Bell className="w-4 h-4" />
                    ) : (
                      <BellOff className="w-4 h-4" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{item.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {item.isAlertEnabled ? "هشدار لحظه‌ای فعال است" : "هشدار موقتاً متوقف شده"}
                    </div>
                  </div>
                </div>

                {/* Channel Pills + Delete */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["in_app", "telegram", "bale", "whatsapp", "eitaa"] as const).map((ch) => {
                    const active = item.notifyChannels.includes(ch);
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => void handleToggleSearchChannel(item, ch)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                          active
                            ? "bg-amber-500/20 border-amber-500/45 text-amber-300"
                            : "bg-slate-950/70 border-slate-800 text-slate-500 hover:text-slate-300"
                        }`}
                      >
                        {CHANNEL_LABELS[ch]}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={busyKey === `del_search_${item.id}`}
                    onClick={() => void handleDeleteSearch(item.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer mr-1"
                    title="حذف گوش‌به‌زنگ"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
