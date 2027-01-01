"use client";

import React, { useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};
function getDetectedClientOS(): "android" | "ios" | "desktop" {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}
import Link from "next/link";
import {
  Smartphone,
  Download,
  Share,
  PlusSquare,
  CheckCircle2,
  Sparkles,
  Bot,
  Send,
  BellRing,
  Bookmark,
  Link2,
  Zap,
  Compass,
  Video,
  MessageSquare,
  ShieldCheck,
  ArrowLeft,
  ExternalLink,
  Search,
  PauseCircle,
  Radio,
} from "lucide-react";

type AppPlatform = "android" | "ios";
type BotPlatform = "telegram" | "whatsapp" | "bale" | "eitaa";

interface HomeEcosystemShowcaseProps {
  activeCity?: string;
  isAuthenticated?: boolean;
  onStartSaveSearch?: () => void;
  showMobileAppPromo?: boolean;
  showMessengerBots?: boolean;
}

const BOT_PLATFORM_DETAILS: Record<
  BotPlatform,
  {
    name: string;
    enName: string;
    badge: string;
    accentText: string;
    accentBg: string;
    accentBorder: string;
    activeTabClass: string;
    summary: string;
    features: string[];
    commands: { cmd: string; desc: string }[];
    howToConnect: string;
    previewSender: string;
    previewTime: string;
  }
> = {
  telegram: {
    name: "تلگرام",
    enName: "Telegram",
    badge: "دوطرفه و هوشمند",
    accentText: "text-sky-300",
    accentBg: "bg-sky-500/15",
    accentBorder: "border-sky-400/35",
    activeTabClass:
      "bg-sky-500 text-slate-950 font-black shadow-lg shadow-sky-500/25",
    summary:
      "دریافت آنی کارت کامل آگهی (با عکس، قیمت، متراژ و لینک مستقیم) به محض ثبت در سایت، به همراه جستجو و مدیریت هشدارها مستقیم داخل ربات تلگرام.",
    features: [
      "ارسال لحظه‌ای کارت مصور آگهی مطابق با محله و بودجه شما",
      "جستجوی مستقیم داخل تلگرام بدون نیاز به باز کردن مرورگر",
      "دکمه‌های شیشه‌ای برای مشاهده ملک یا توقف موقت هشدار",
    ],
    commands: [
      { cmd: "/latest", desc: "نمایش جدیدترین فایل‌های ثبت‌شده امروز" },
      { cmd: "/search سازمان برنامه", desc: "جستجوی فوری آگهی‌ها در محله دلخواه" },
      { cmd: "/new آپارتمان فروش", desc: "ثبت گوش‌به‌زنگ جدید مستقیم از چت" },
    ],
    howToConnect:
      "در پروفایل روی «اتصال تلگرام» کلیک کنید؛ لینک یک‌کلیکه ربات باز می‌شود و با زدن Start حساب شما خودکار متصل می‌شود.",
    previewSender: "ربات هوشمند یه‌خونه • Telegram",
    previewTime: "هم‌اکنون • کمتر از ۳ ثانیه پس از ثبت",
  },
  bale: {
    name: "بله",
    enName: "Bale",
    badge: "داخلی و بدون فیلترشکن",
    accentText: "text-emerald-300",
    accentBg: "bg-emerald-500/15",
    accentBorder: "border-emerald-400/35",
    activeTabClass:
      "bg-emerald-500 text-slate-950 font-black shadow-lg shadow-emerald-500/25",
    summary:
      "تمامی امکانات دوطرفه ربات یه‌خونه روی پیام‌رسان بومی بله با سرعت بالا، اتصال پایدار و بدون نیاز به فیلترشکن برای دریافت سریع فایل‌های جدید.",
    features: [
      "پایداری ۱۰۰٪ داخلی و دریافت آنی اعلان بدون نیاز به فیلترشکن",
      "پشتیبانی کامل از دستورات جستجو و نمایش کارت آگهی",
      "مناسب برای متقاضیان، مالکین و مشاوران فعال در سراسر کشور",
    ],
    commands: [
      { cmd: "/latest", desc: "لیست تازه‌ترین آگهی‌های ثبت‌شده" },
      { cmd: "/search سعادت‌آباد", desc: "دریافت فوری فایل‌های محله مورد نظر" },
      { cmd: "/new آپارتمان فروش", desc: "ثبت گوش‌به‌زنگ جدید مستقیم از چت" },
    ],
    howToConnect:
      "در پروفایل گزینه «اتصال پیام‌رسان بله» را بزنید تا با لینک مستقیم ble.ir و دکمه شروع، ربات به حساب شما متصل شود.",
    previewSender: "بازوی هوشمند یه‌خونه • بله",
    previewTime: "هم‌اکنون • ارسال داخلی پرسرعت",
  },
  whatsapp: {
    name: "واتساپ",
    enName: "WhatsApp",
    badge: "دوطرفه • رسمی و سلف‌هاست",
    accentText: "text-green-300",
    accentBg: "bg-green-500/15",
    accentBorder: "border-green-400/35",
    activeTabClass:
      "bg-green-500 text-slate-950 font-black shadow-lg shadow-green-500/25",
    summary:
      "اتصال دوطرفه به ربات هوشمند یه‌خونه روی واتساپ (با پشتیبانی از Meta Cloud API رسمی و سرویس سلف‌هاست WAHA / Evolution)؛ ارسال آنی کارت آگهی، جستجو و مدیریت گوش‌به‌زنگ‌ها.",
    features: [
      "ارسال لحظه‌ای عکس، مشخصات، قیمت و لینک مستقیم آگهی به واتساپ شما",
      "جستجوی مستقیم و ثبت گوش‌به‌زنگ جدید از داخل چت واتساپ",
      "اتصال امن با کد یک‌بارمصرف از طریق لینک مستقیم wa.me بدون امکان سوءاستفاده",
    ],
    commands: [
      { cmd: "/latest", desc: "لیست تازه‌ترین آگهی‌های ثبت‌شده" },
      { cmd: "/search سعادت‌آباد", desc: "جستجوی فوری آگهی‌ها در محله مورد نظر" },
      { cmd: "/new آپارتمان فروش", desc: "ثبت گوش‌به‌زنگ جدید مستقیم از چت" },
    ],
    howToConnect:
      "در پروفایل روی «اتصال یک‌کلیکی به ربات» واتساپ کلیک کنید؛ لینک مستقیم wa.me باز می‌شود و با ارسال کد یک‌بارمصرف، حساب شما فوراً متصل می‌شود.",
    previewSender: "ربات هوشمند یه‌خونه • WhatsApp",
    previewTime: "هم‌اکنون • ارسال فوری",
  },
  eitaa: {
    name: "ایتا",
    enName: "Eitaa",
    badge: "کانال‌های استانی و املاک",
    accentText: "text-amber-300",
    accentBg: "bg-amber-500/15",
    accentBorder: "border-amber-400/35",
    activeTabClass:
      "bg-amber-500 text-slate-950 font-black shadow-lg shadow-amber-500/25",
    summary:
      "انتشار خودکار و لحظه‌ای آگهی‌های جدید در کانال‌های استانی یه‌خونه و همچنین اتصال کانال اختصاصی دفاتر املاک برای انتشار اتوماتیک فایل‌ها در ایتا.",
    features: [
      "ارسال خودکار پست آگهی همراه با عکس و مشخصات به کانال ایتا",
      "تفکیک هوشمند بر اساس استان و شهر (پوشش کامل ۳۱ استان)",
      "عالی برای دفاتر املاک و سازندگان جهت به‌روزرسانی خودکار کانال",
    ],
    commands: [
      { cmd: "@channel_id", desc: "ثبت آیدی کانال ایتای شخصی یا دفتر املاک" },
      { cmd: "انتشار خودکار", desc: "تبدیل هر آگهی جدید به پست آماده در کانال" },
      { cmd: "لینک هوشمند", desc: "هدایت مستقیم مخاطبان کانال به صفحه ملک" },
    ],
    howToConnect:
      "در پروفایل بخش ایتا، آیدی کانال خود را ثبت کنید تا فایل‌های منطبق با فیلتر شما به‌صورت خودکار به پست ایتا تبدیل و منتشر شوند.",
    previewSender: "کانال هوشمند یه‌خونه • ایتا",
    previewTime: "هم‌اکنون • انتشار خودکار کانال",
  },
};

export default function HomeEcosystemShowcase({
  activeCity = "تهران",
  isAuthenticated = false,
  onStartSaveSearch,
  showMobileAppPromo = true,
  showMessengerBots = true,
}: HomeEcosystemShowcaseProps) {
  const detectedOS = useSyncExternalStore<"android" | "ios" | "desktop">(
    noopSubscribe,
    getDetectedClientOS,
    () => "desktop"
  );
  const [manualAppTab, setManualAppTab] = useState<AppPlatform | null>(null);
  const appTab: AppPlatform = manualAppTab ?? (detectedOS === "ios" ? "ios" : "android");
  const setAppTab = (next: AppPlatform) => setManualAppTab(next);
  const [botTab, setBotTab] = useState<BotPlatform>("telegram");

  const activeBot = BOT_PLATFORM_DETAILS[botTab];
  const botsProfileHref = isAuthenticated
    ? "/profile#messenger-bots-panel"
    : "/auth?next=" + encodeURIComponent("/profile#messenger-bots-panel");

  if (!showMobileAppPromo && !showMessengerBots) {
    return null;
  }

  return (
    <div className="mt-14 space-y-12">
      {/* ==================== SECTION 1: MOBILE APPS SHOWCASE & INSTALL TUTORIAL ==================== */}
      {showMobileAppPromo && (
      <section
        id="mobile-apps"
        className="scroll-mt-24 rounded-3xl bg-gradient-to-bl from-slate-900/95 via-slate-950 to-emerald-950/25 border border-emerald-500/25 p-6 sm:p-8 lg:p-10 relative overflow-hidden shadow-2xl"
      >
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-7">
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-bold">
                <Smartphone className="w-3.5 h-3.5" />
                <span>اپلیکیشن موبایل یه‌خونه • اندروید و آیفون (iOS)</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                بازار مسکن {activeCity} و ۳۱ استان ایران،{" "}
                <span className="bg-gradient-to-l from-emerald-300 via-teal-300 to-amber-300 bg-clip-text text-transparent">
                  همیشه در جیب شما
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                نسخه بومی ۱۲۰ فریم اندروید و نسخه تحت‌وب تمام‌صفحه آیفون (PWA بدون نیاز به اپ‌استور و بدون قطعی) با همگام‌سازی آنی حساب کاربری، نقشه هوشمند و چت مستقیم.
              </p>
            </div>

            {/* Platform Switcher */}
            <div className="inline-flex p-1.5 rounded-2xl bg-slate-950/90 border border-white/10 self-start lg:self-end shrink-0">
              <button
                type="button"
                onClick={() => setAppTab("android")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  appTab === "android"
                    ? "bg-gradient-to-l from-emerald-500 to-teal-500 text-slate-950 font-black shadow-md shadow-emerald-500/20"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>اندروید (APK)</span>
                {detectedOS === "android" && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-950/25 font-black">
                    گوشی شما
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setAppTab("ios")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  appTab === "ios"
                    ? "bg-gradient-to-l from-amber-400 to-orange-500 text-slate-950 font-black shadow-md shadow-amber-500/20"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>آیفون (iOS)</span>
                {detectedOS === "ios" && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-950/25 font-black">
                    گوشی شما
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Main Grid: Tutorial Steps + Capabilities Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Step-by-Step Guide */}
            <div className="lg:col-span-7 rounded-2xl bg-slate-950/80 border border-white/10 p-5 sm:p-6 flex flex-col justify-between space-y-5">
              {appTab === "android" ? (
                <>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        <span>آموزش نصب سریع روی اندروید (در ۳ گام ساده)</span>
                      </h3>
                      <span className="text-[11px] text-emerald-300 font-bold">Android 9+</span>
                    </div>

                    <ol className="space-y-3.5">
                      <li className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          ۱
                        </span>
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-bold text-white">
                            دانلود مستقیم فایل APK (رایگان و بدون تحریم)
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            روی دکمه «دانلود مستقیم اندروید» پایین کلیک کنید تا آخرین نسخه رسمی یه‌خونه بدون نیاز به گوگل‌پلی دانلود شود.
                          </p>
                        </div>
                      </li>

                      <li className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          ۲
                        </span>
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-bold text-white">
                            تایید مجوز نصب و باز کردن اپلیکیشن
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            فایل دانلودشده را لمس کنید؛ اگر گوشی مجوز «نصب از این منبع» (Install unknown apps) خواست، یک‌بار فعال کنید و Install را بزنید.
                          </p>
                        </div>
                      </li>

                      <li className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          ۳
                        </span>
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-bold text-white">
                            ورود یکپارچه با حساب وب‌سایت
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            با همان شماره موبایل و رمز وب‌سایت وارد شوید؛ تمام آگهی‌ها، علاقه‌مندی‌ها، چت‌ها و هشدارهای شما خودکار همگام می‌شوند.
                          </p>
                        </div>
                      </li>
                    </ol>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <a
                      href="/downloads/yekhoone-latest.apk"
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition-all"
                    >
                      <Download className="w-4 h-4" />
                      <span>دانلود مستقیم اندروید (APK)</span>
                    </a>
                    <Link
                      href="/app"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-100 font-bold text-xs sm:text-sm transition-all"
                    >
                      <span>مرکز کامل دانلود و راهنما</span>
                      <ArrowLeft className="w-4 h-4 text-emerald-400" />
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span>آموزش نصب رایگان و همیشگی روی آیفون (iOS PWA)</span>
                      </h3>
                      <span className="text-[11px] text-amber-300 font-bold">بدون نیاز به اپ‌استور</span>
                    </div>

                    <ol className="space-y-3.5">
                      <li className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          ۱
                        </span>
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-bold text-white">
                            باز کردن سایت در مرورگر Safari (سافاری)
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            وارد همین آدرس در مرورگر پیش‌فرض <strong>Safari</strong> آیفون یا آیپد شوید.
                          </p>
                        </div>
                      </li>

                      <li className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          ۲
                        </span>
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-bold text-white flex flex-wrap items-center gap-1.5">
                            <span>لمس دکمه اشتراک‌گذاری</span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[11px]">
                              <Share className="w-3 h-3" />
                              <span>Share</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            در نوار پایین سافاری، آیکون مربع با فلش رو به بالا را لمس کنید و صفحه را کمی به بالا بکشید.
                          </p>
                        </div>
                      </li>

                      <li className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          ۳
                        </span>
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-bold text-white flex flex-wrap items-center gap-1.5">
                            <span>انتخاب</span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[11px]">
                              <PlusSquare className="w-3 h-3" />
                              <span>Add to Home Screen</span>
                            </span>
                            <span>و زدن Add</span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            آیکون اختصاصی «یه‌خونه» با اجرای تمام‌صفحه، سریع و بدون خطر ابطال سرتیفیکیت برای همیشه روی صفحه آیفون شما اضافه می‌شود.
                          </p>
                        </div>
                      </li>
                    </ol>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <Link
                      href="/app"
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-l from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>راهنمای تصویری کامل نصب روی آیفون</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  </div>
                </>
              )}
            </div>

            {/* Right / Visual Highlights Box */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900/70 border border-white/10 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-black text-amber-300">امکانات اختصاصی نسخه موبایل</div>
                <p className="text-xs text-slate-400">
                  طراحی‌شده برای سرعت ۱۲۰ فریم و تجربه روان جستجوی ملک روی گوشی
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/90 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                    <Compass className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">نقشه هوشمند با موقعیت زنده</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      جستجوی پلاک‌به‌پلاک روی نقشه با تفکیک خرید، رهن، تهاتر و مشارکت
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/90 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">چت آنلاین و نوتیفیکیشن فوری</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      گفت‌وگوی مستقیم با مالک و مشاور + اطلاع‌رسانی لحظه‌ای پیام‌های جدید
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/90 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                    <Video className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">ثبت ملک با دوربین گوشی و تور ۳۶۰°</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      عکاسی مستقیم از ملک و انتشار آگهی در کمتر از ۲ دقیقه از داخل اپ
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/90 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">همگام‌سازی کامل با وب و بات‌ها</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      یک حساب واحد برای وب‌سایت، اپلیکیشن موبایل و بات‌های پیام‌رسان
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ==================== SECTION 2: SOCIAL MEDIA BOTS & REAL-TIME ALERTS TUTORIAL ==================== */}
      {showMessengerBots && (
      <section
        id="messenger-bots"
        className="scroll-mt-24 rounded-3xl bg-gradient-to-bl from-sky-950/35 via-slate-950 to-indigo-950/35 border border-sky-500/25 p-6 sm:p-8 lg:p-10 relative overflow-hidden shadow-2xl"
      >
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-7">
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-300 text-xs font-bold">
                <Bot className="w-3.5 h-3.5" />
                <span>بات‌های هوشمند پیام‌رسان • تلگرام، واتساپ، بله و ایتا</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                به محض ثبت ملک دلخواهت،{" "}
                <span className="bg-gradient-to-l from-sky-300 via-cyan-300 to-amber-300 bg-clip-text text-transparent">
                  پست کاملش می‌آید توی پیام‌رسانت!
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                دیگر لازم نیست روزی ده‌بار سایت را چک کنید! مثلاً مشخص کنید «آپارتمان فروشی در سازمان برنامه شمالی»؛ به محض ثبت اولین فایل مطابق با خواسته شما، کارت کامل آگهی با عکس، قیمت و لینک مستقیم در تلگرام، واتساپ، بله یا ایتا برایتان ارسال می‌شود.
              </p>
            </div>

            {/* 4 Platform Selector Pills */}
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-slate-950/90 border border-white/10 self-start lg:self-end shrink-0">
              {(["telegram", "whatsapp", "bale", "eitaa"] as BotPlatform[]).map((key) => {
                const item = BOT_PLATFORM_DETAILS[key];
                const isActive = botTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBotTab(key)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? item.activeTabClass
                        : "text-slate-300 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    {key === "eitaa" ? (
                      <Radio className="w-3.5 h-3.5" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Step Universal Activation Tutorial Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 font-black text-xs flex items-center justify-center">
                  ۱
                </span>
                <Bookmark className="w-4 h-4 text-amber-400/80" />
              </div>
              <div className="text-xs sm:text-sm font-black text-white">
                گام اول: ذخیره جستجوی دلخواه
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                محله، نوع معامله و کلمه کلیدی (مثلاً «سازمان برنامه شمالی») را در نوار جستجوی بالا انتخاب کرده و دکمه <strong>«ذخیره جستجو»</strong> را بزنید.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/80 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="w-7 h-7 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 font-black text-xs flex items-center justify-center">
                  ۲
                </span>
                <Link2 className="w-4 h-4 text-sky-400/80" />
              </div>
              <div className="text-xs sm:text-sm font-black text-white">
                گام دوم: اتصال پیام‌رسان در پروفایل
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                در صفحه پروفایل بخش <strong>«بات‌های پیام‌رسان»</strong>، تلگرام، واتساپ، بله یا کانال ایتای خود را با یک کلیک یا شناسه کانال متصل کنید.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/80 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-black text-xs flex items-center justify-center">
                  ۳
                </span>
                <BellRing className="w-4 h-4 text-emerald-400/80" />
              </div>
              <div className="text-xs sm:text-sm font-black text-white">
                گام سوم: دریافت آنی کارت آگهی
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                با دکمه <strong>«ارسال تست»</strong> اتصال را چک کنید؛ از این پس هر آگهی جدیدی که ثبت شود در چند ثانیه داخل پیام‌رسانتان می‌آید!
              </p>
            </div>
          </div>

          {/* Interactive Platform Guide + Live Bot Message Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Platform Details & Commands */}
            <div className="lg:col-span-7 rounded-2xl bg-slate-950/80 border border-white/10 p-5 sm:p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm sm:text-base font-black text-white">
                      راهنمای بات {activeBot.name} ({activeBot.enName})
                    </h3>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${activeBot.accentBg} ${activeBot.accentBorder} ${activeBot.accentText}`}
                    >
                      {activeBot.badge}
                    </span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {activeBot.summary}
                </p>

                <ul className="space-y-2">
                  {activeBot.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-slate-200">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${activeBot.accentText}`} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                {/* Commands / Quick Actions Cheat Sheet */}
                <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-2">
                  <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>دستورات و قابلیت‌های کلیدی در {activeBot.name}:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {activeBot.commands.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800/90 space-y-1"
                      >
                        <code
                          dir="ltr"
                          className={`block text-[11px] font-bold font-mono truncate ${activeBot.accentText}`}
                        >
                          {item.cmd}
                        </code>
                        <div className="text-[10px] text-slate-400 leading-snug">{item.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-slate-300 leading-relaxed">
                  <strong className="text-amber-300">نحوه اتصال: </strong>
                  {activeBot.howToConnect}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href={botsProfileHref}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-l from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white font-black text-xs sm:text-sm shadow-lg shadow-sky-500/20 transition-all"
                >
                  <Bot className="w-4 h-4" />
                  <span>اتصال بات و فعال‌سازی هشدار لحظه‌ای</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>

                {onStartSaveSearch && (
                  <button
                    type="button"
                    onClick={onStartSaveSearch}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 font-bold text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>ذخیره جستجوی فعلی برای هشدار</span>
                  </button>
                )}
              </div>
            </div>

            {/* Live Realistic Bot Card Preview */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900/80 border border-white/10 p-4 sm:p-5 flex flex-col justify-between space-y-3.5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="text-xs font-black text-white truncate">
                    {activeBot.previewSender}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">نمونه پیام ارسالی</span>
              </div>

              {/* Simulated Incoming Bot Post */}
              <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-xl">
                {/* Visual Top Strip */}
                <div className="px-4 py-3 bg-gradient-to-l from-amber-500/20 via-slate-900 to-sky-500/15 border-b border-slate-800/80 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-amber-300">
                    🏠 آگهی جدید مطابق جستجوی شما!
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                    تطابق ۱۰۰٪
                  </span>
                </div>

                <div className="p-4 space-y-2.5 text-xs">
                  <div className="font-black text-white text-sm leading-snug">
                    آپارتمان ۱۱۰ متری ۲ خواب کلیدنخورده • سازمان برنامه شمالی
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800">
                      <span className="text-slate-400 block">قیمت کل:</span>
                      <span className="font-black text-amber-300">۱۲ میلیارد و ۵۰۰ میلیون</span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800">
                      <span className="text-slate-400 block">مشخصات:</span>
                      <span className="font-bold text-slate-200">۱۱۰ متر • ۲ خواب • طبقه ۴</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 leading-relaxed">
                    📍 تهران، سازمان برنامه شمالی • فول امکانات (پارکینگ، آسانسور، انباری) • دارای تور ۳۶۰°
                  </div>

                  {/* Simulated Inline Bot Buttons */}
                  <div className="pt-2 space-y-1.5">
                    <div className="w-full py-2 px-3 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 font-bold text-[11px] flex items-center justify-center gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>مشاهده کامل آگهی و تماس در یه‌خونه</span>
                    </div>
                    <div className="w-full py-1.5 px-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 font-semibold text-[11px] flex items-center justify-center gap-1.5">
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>توقف موقت این هشدار</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
                <span>{activeBot.previewTime}</span>
                <span className="text-emerald-400 font-bold">ارسال خودکار ۲۴ ساعته</span>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}
    </div>
  );
}
