"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import {
  Cpu,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Sparkles,
  Bot,
  Scale,
  Zap,
  ArrowLeft,
  Timer,
  TrendingUp,
  Award,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Lightbulb
} from "lucide-react";

const CYCLE_STEPS = [
  {
    id: 1,
    stepNum: "۰۱",
    shortTitle: "سپر تازه‌واردی ۱۵ دقیقه‌ای",
    title: "محافظت از آگهی تازه پس از انتشار",
    desc: "هر آگهی جدید بلافاصله پس از ثبت به مدت ۱۵ دقیقه در ۲ ردیف نخست (سهمیه تازه‌واردها) می‌ماند تا هیچ فایل قدیمیِ نردبانی آن را پایین نبرد.",
    badge: "۱۵ دقیقه محافظت",
    color: "emerald",
    angle: -90,
    highlights: [
      "ورود خودکار به سهمیه اختصاصی ۲ ردیف اول بلافاصله پس از انتشار آگهی",
      "محافظت کامل در برابر دفن شدن زیر حجم بالای فایل‌های قدیمی‌تر",
      "انتقال نرم و تدریجی به صف چرخشی محله پس از پایان ۱۵ دقیقه بدون سقوط ناگهانی"
    ],
    example:
      "اگر ساعت ۱۸:۰۰ در اوج شلوغی یک آپارتمان در سعادت‌آباد ثبت کنید، تا ۱۸:۱۵ در ۲ ردیف بالای فهرست می‌ماند تا اولین موج خریداران واقعی آن را ببینند."
  },
  {
    id: 2,
    stepNum: "۰۲",
    shortTitle: "سنجش انصاف قیمت محله",
    title: "مقایسه قیمت متری با میانه همان محله (۳۵٪)",
    desc: "الگوریتم به‌صورت ریاضی قیمت هر متر مربع را با میانه همان محله مقایسه می‌کند؛ قیمت منصفانه امتیاز کامل و قیمت فضایی/غیرمنطقی چرخش کندتر می‌گیرد.",
    badge: "۳۵ امتیاز",
    color: "amber",
    angle: -18,
    highlights: [
      "محاسبه خودکار قیمت هر متر مربع و مقایسه با میانه واقعی همان محله و نوع معامله",
      "تخصیص بیشترین وزن الگوریتم (۳۵ امتیاز از ۱۰۰) به منصفانه بودن قیمت",
      "ارسال راهنمای شفاف در پنل مالک/مشاور در صورت فاصله غیرمنطقی از عرف بازار"
    ],
    example:
      "اگر میانه محله متری ۱۱۰ میلیون باشد، فایل ۱۱۲ میلیونی امتیاز انصاف کامل می‌گیرد، اما فایل ۱۸۰ میلیونی بدون حذف شدن، با سرعت کمتری چرخش می‌کند."
  },
  {
    id: 3,
    stepNum: "۰۳",
    shortTitle: "امتیاز کیفیت و شفافیت",
    title: "تصاویر واقعی، نقشه و اطلاعات کامل (۳۰٪)",
    desc: "فایل‌های دارای عکس واقعی، موقعیت روی نقشه، تور ۳۶۰ درجه، سند شفاف و توضیحات دقیق امتیاز کیفیت بالاتری کسب می‌کنند.",
    badge: "۳۰ امتیاز",
    color: "sky",
    angle: 54,
    highlights: [
      "امتیاز ویژه برای تصاویر واقعی باکیفیت و تور ۳۶۰ درجه به‌جای آگهی بدون عکس",
      "تأثیر مستقیم ثبت موقعیت نقشه (دقیق یا محدوده تقریبی)، نوع سند و امکانات سازه",
      "نمایش چک‌لیست دقیق بهبود امتیاز در پروفایل برای افزایش دیده‌شدن رایگان"
    ],
    example:
      "آگهی دارای ۵ عکس واقعی، موقعیت نقشه، نوع سند و توضیحات شفاف، تا ۳۰ امتیاز کامل کیفیت می‌گیرد و در چرخه نمایش از فایل‌های ناقص جلوتر قرار می‌گیرد."
  },
  {
    id: 4,
    stepNum: "۰۴",
    shortTitle: "واکنش واقعی خریداران",
    title: "بازدید، نشان‌کردن و سلامت آگهی (۳۵٪)",
    desc: "بازدید واقعی، ذخیره در علاقه‌مندی‌ها (با محافظت ۲۴ ساعته برای آگهی‌های جدید) و نداشتن گزارش تخلف، جایگاه واقعی فایل را تقویت می‌کند.",
    badge: "۲۵ + ۱۰ امتیاز",
    color: "indigo",
    angle: 126,
    highlights: [
      "۲۵ امتیاز بر اساس بازدید واقعی و ذخیره آگهی در علاقه‌مندی‌های خریداران",
      "محافظت ۲۴ ساعته برای فایل‌های تازه‌ثبت‌شده تا به خاطر کم بودن بازدید اولیه جریمه نشوند",
      "۱۰ امتیاز سلامت و اعتبار برای آگهی‌های واقعی و بدون گزارش تخلف یا قیمت صوری"
    ],
    example:
      "فایلی که خریداران آن را بررسی و نشان (ذخیره) می‌کنند و گزارش تخلف ندارد، سیگنال اعتماد واقعی به موتور الگوریتم می‌فرستد و جایگاهش تقویت می‌شود."
  },
  {
    id: 5,
    stepNum: "۰۵",
    shortTitle: "چرخش عادلانه وزن‌دار",
    title: "بازگشت منظم هر ۱.۵ تا ۱۰ ساعت (بدون پول!)",
    desc: "بر اساس فرمول «امتیاز شایستگی × ضریب نوبت چرخشی»، هر ۳۰ دقیقه چرخش آرام انجام می‌شود؛ فایل‌های عالی هر ۱.۵ ساعت و فایل‌های گران/ناقص هر ۱۰ ساعت به صدر برمی‌گردند.",
    badge: "۰٪ نردبان پولی",
    color: "violet",
    angle: 198,
    highlights: [
      "اجرای خودکار و ابری چرخش هر ۳۰ دقیقه یک‌بار بدون نیاز به یک کلیک دستی یا ربات",
      "بازگشت سریع فایل‌های طلایی (هر ۱.۵ ساعت) و چرخش کندتر فایل‌های گران/ناقص (هر ۱۰ ساعت)",
      "حذف کامل نردبان پولی و رانت تبلیغاتی برای عدالت پایدار میان همه مالکین و مشاوران"
    ],
    example:
      "حتی اگر شب استراحت کنید، موتور چرخش هر ۳۰ دقیقه نوبت فایل شما را به‌روزرسانی می‌کند و بر اساس امتیاز شایستگی، آن را به‌صورت منظم به بالای فهرست برمی‌گرداند."
  }
];

const MERIT_TIERS = [
  {
    label: "طلایی / بسیار منصفانه",
    scoreRange: "۸۵ تا ۱۰۰ امتیاز",
    cycle: "هر ۱.۵ ساعت یک‌بار",
    desc: "خوش‌قیمت نسبت به محله، دارای تصاویر واقعی، نقشه و واکنش عالی خریداران",
    borderClass: "border-amber-500/40 bg-amber-500/5",
    badgeClass: "bg-amber-500 text-slate-950"
  },
  {
    label: "استاندارد و منصفانه",
    scoreRange: "۶۵ تا ۸۴ امتیاز",
    cycle: "هر ۳.۵ ساعت یک‌بار",
    desc: "قیمت متعادل و اطلاعات کافی — چرخش منظم و پایدار در تمام طول روز",
    borderClass: "border-emerald-500/35 bg-emerald-500/5",
    badgeClass: "bg-emerald-500 text-slate-950"
  },
  {
    label: "متوسط (قابل بهبود)",
    scoreRange: "۴۵ تا ۶۴ امتیاز",
    cycle: "هر ۶ ساعت یک‌بار",
    desc: "قیمت کمی بالاتر از عرف یا کمبود عکس/نقشه — با راهنمای پنل قابل ارتقا",
    borderClass: "border-sky-500/30 bg-sky-500/5",
    badgeClass: "bg-sky-500 text-slate-950"
  },
  {
    label: "چرخش کند",
    scoreRange: "۲۰ تا ۴۴ امتیاز",
    cycle: "هر ۱۰ ساعت یک‌بار",
    desc: "قیمت غیرمنطقی و بسیار بالاتر از عرف محله یا آگهی ناقص؛ حذف نمی‌شود اما جای فایل‌های خوب را نمی‌گیرد",
    borderClass: "border-slate-700 bg-slate-900/60",
    badgeClass: "bg-slate-700 text-slate-200"
  }
];

const COMPARISON_ROWS = [
  {
    topic: "نردبان پولی و رانت تبلیغاتی",
    traditional: "برتری مطلق افراد و آژانس‌هایی که مدام هزینه نردبان پولی می‌پردازند",
    yekhoone: "صفر درصد رانت پولی؛ تنها معیار، انصاف قیمت و کیفیت واقعی فایل است"
  },
  {
    topic: "آگهی‌های گرانِ غیرمنطقی و ناقص",
    traditional: "با پرداخت پول یا ربات، بالای صفحه می‌مانند و وقت خریدار را می‌گیرند",
    yekhoone: "امتیاز پایین‌تر و چرخش کندتر (هر ۱۰ ساعت) به‌همراه راهنمای شفاف اصلاح قیمت"
  },
  {
    topic: "سرنوشت آگهی تازه‌ثبت‌شده در شلوغی",
    traditional: "در کمتر از چند دقیقه زیر موج آگهی‌های نردبانی دفن می‌شود",
    yekhoone: "سپر تازه‌واردی ۱۵ دقیقه‌ای در ۲ ردیف اول و سپس ورود نرم به چرخه عادلانه"
  },
  {
    topic: "ربات‌ها، افزونه‌ها و نیاز به کلیک دستی",
    traditional: "نیاز به بیدار ماندن، کلیک دستی یا استفاده از ربات‌های مخرب نردبان‌زن",
    yekhoone: "۱۰۰٪ سیستمی، ابری و ضد ربات — چرخش خودکار هر ۳۰ دقیقه بدون یک کلیک"
  }
];

interface AlgorithmShowcaseSectionProps {
  heroImageSrc?: string;
  heroImageAlt?: string;
}

export default function AlgorithmShowcaseSection({
  heroImageSrc = "/tehran-night-hero.jpg",
  heroImageAlt = "نمای شب و چرخه هوشمند عدالت شایسته‌محور یه خونه"
}: AlgorithmShowcaseSectionProps) {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = setInterval(() => {
      setActiveStepIndex((prev) => (prev + 1) % CYCLE_STEPS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isAutoPlaying]);

  const handleSelectStep = (idx: number) => {
    setActiveStepIndex(idx);
    setIsAutoPlaying(false);
  };

  const handleStepDelta = (delta: number) => {
    setActiveStepIndex((prev) => (prev + delta + CYCLE_STEPS.length) % CYCLE_STEPS.length);
    setIsAutoPlaying(false);
  };

  const activeStep = CYCLE_STEPS[activeStepIndex];

  return (
    <section
      id="algorithm"
      className="mt-16 rounded-[2rem] bg-gradient-to-b from-slate-900/95 via-slate-950 to-slate-950 border border-indigo-500/25 overflow-hidden shadow-2xl relative"
    >
      {/* Subtle Background Ambient Lights */}
      <div className="absolute -top-24 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 p-6 sm:p-10 lg:p-12 space-y-10">
        {/* ==================== HEADER ==================== */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-800/80 pb-8">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs font-black">
              <Cpu className="w-4 h-4 text-amber-400" />
              <span>معماری اختصاصی «عدالت شایسته‌محور» در یه خونه</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white leading-tight">
              الگوریتم هوشمند و عادلانه «یه خونه» چگونه کار می‌کند؟
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              در «یه خونه» نه نردبان پولی وجود دارد و نه چرخشِ کورکورانه! هر فایل بر اساس{" "}
              <strong className="text-amber-400 font-extrabold">
                انصاف قیمت نسبت به میانه محله، کامل بودن تصاویر و نقشه، و واکنش واقعی مردم
              </strong>{" "}
              امتیاز شایستگی می‌گیرد و با{" "}
              <strong className="text-emerald-400 font-extrabold">سپر تازه‌واردی ۱۵ دقیقه‌ای</strong>{" "}
              و چرخش عادلانه وزن‌دار، بدون حتی یک کلیک دستی دیده می‌شود.
            </p>
          </div>

          {/* Quick Key Metrics Pills */}
          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="px-3.5 py-3 rounded-2xl bg-slate-900/90 border border-emerald-500/25 text-center">
              <div className="text-base sm:text-lg font-black text-emerald-400">۱۵ دقیقه</div>
              <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">سپر آگهی تازه</div>
            </div>
            <div className="px-3.5 py-3 rounded-2xl bg-slate-900/90 border border-amber-500/25 text-center">
              <div className="text-base sm:text-lg font-black text-amber-400">۱.۵ تا ۱۰ ساعت</div>
              <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">چرخش بر اساس انصاف</div>
            </div>
            <div className="px-3.5 py-3 rounded-2xl bg-slate-900/90 border border-indigo-500/25 text-center">
              <div className="text-base sm:text-lg font-black text-indigo-300">۰٪ پولی</div>
              <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">ضد رانت و ضد ربات</div>
            </div>
          </div>
        </div>

        {/* ==================== PART 1: ARTWORK PHOTO + LIVE ORBITAL INFOGRAPHIC ==================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* RIGHT SIDE (6 cols): Rich Atmospheric Artwork + Interactive Orbital Cycle SVG */}
          <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-slate-800 bg-slate-950 min-h-[390px] sm:min-h-[440px] flex flex-col justify-between p-5 sm:p-6 shadow-2xl">
            <Image
              key={heroImageSrc}
              src={heroImageSrc}
              alt={heroImageAlt}
              fill
              className="object-cover opacity-25 scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-slate-950 via-slate-950/85 to-indigo-950/60" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.14),transparent_62%)] pointer-events-none" />

            {/* Top Live Status Bar inside Visual */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/90 border border-emerald-500/30 text-[11px] font-bold text-emerald-300 backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>موتور عدالت شایسته‌محور فعال است</span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700/80 text-[10px] text-slate-300 font-semibold backdrop-blur-md">
                اینفوگرافیک تعاملی
              </span>
            </div>

            {/* Interactive SVG Orbital Diagram */}
            <div className="relative z-10 my-3 flex items-center justify-center">
              <div className="relative w-[270px] h-[270px] sm:w-[310px] sm:h-[310px]">
                <svg viewBox="0 0 320 320" className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="orbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.85" />
                      <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity="0.85" />
                    </linearGradient>
                    <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.35" />
                      <stop offset="65%" stopColor="#6366f1" stopOpacity="0.15" />
                      <stop offset="100%" stopColor="#020617" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <circle cx="160" cy="160" r="130" fill="url(#coreGlow)" />
                  <circle
                    cx="160"
                    cy="160"
                    r="128"
                    fill="none"
                    stroke="rgba(148,163,184,0.18)"
                    strokeWidth="1.5"
                    strokeDasharray="5 6"
                  />
                  <circle
                    cx="160"
                    cy="160"
                    r="108"
                    fill="none"
                    stroke="url(#orbitGrad)"
                    strokeWidth="3"
                    strokeOpacity="0.65"
                  />
                  <circle
                    cx="160"
                    cy="160"
                    r="64"
                    fill="rgba(15,23,42,0.9)"
                    stroke="rgba(245,158,11,0.45)"
                    strokeWidth="2"
                  />

                  {CYCLE_STEPS.map((step, idx) => {
                    const rad = (step.angle * Math.PI) / 180;
                    const x = 160 + Math.cos(rad) * 108;
                    const y = 160 + Math.sin(rad) * 108;
                    const isActive = idx === activeStepIndex;
                    return (
                      <line
                        key={`spoke-${step.id}`}
                        x1="160"
                        y1="160"
                        x2={x}
                        y2={y}
                        stroke={isActive ? "#f59e0b" : "rgba(148,163,184,0.18)"}
                        strokeWidth={isActive ? "2.5" : "1"}
                        strokeDasharray={isActive ? "none" : "3 4"}
                      />
                    );
                  })}

                  {CYCLE_STEPS.map((step, idx) => {
                    const rad = (step.angle * Math.PI) / 180;
                    const x = 160 + Math.cos(rad) * 108;
                    const y = 160 + Math.sin(rad) * 108;
                    const isActive = idx === activeStepIndex;
                    return (
                      <g
                        key={step.id}
                        onClick={() => handleSelectStep(idx)}
                        className="cursor-pointer transition-all"
                      >
                        {isActive && (
                          <circle
                            cx={x}
                            cy={y}
                            r="28"
                            fill="rgba(245,158,11,0.22)"
                            stroke="rgba(245,158,11,0.7)"
                            strokeWidth="1.5"
                          />
                        )}
                        <circle
                          cx={x}
                          cy={y}
                          r={isActive ? "20" : "16"}
                          fill={isActive ? "#f59e0b" : "#0f172a"}
                          stroke={isActive ? "#fef3c7" : "#6366f1"}
                          strokeWidth={isActive ? "2.5" : "1.8"}
                        />
                        <text
                          x={x}
                          y={y + 4}
                          textAnchor="middle"
                          fill={isActive ? "#020617" : "#e2e8f0"}
                          fontSize={isActive ? "12" : "11"}
                          fontWeight="900"
                        >
                          {step.stepNum}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Center Formula Overlay */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-16">
                  <RefreshCw className="w-5 h-5 text-amber-400 animate-spin [animation-duration:10s] mb-1" />
                  <span className="text-[11px] font-black text-white leading-tight">شایستگی × نوبت</span>
                  <span className="text-[9px] font-bold text-amber-300 mt-0.5">چرخش هر ۳۰ دقیقه</span>
                </div>
              </div>
            </div>

            {/* Active Phase Caption Box at Bottom of Visual */}
            <div className="relative z-10 p-3.5 rounded-2xl bg-slate-900/90 border border-amber-500/35 backdrop-blur-md flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 font-black text-sm flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/25">
                {activeStep.stepNum}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-black text-white">{activeStep.title}</h4>
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[10px] font-bold shrink-0">
                    {activeStep.badge}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed mt-1">
                  {activeStep.desc}
                </p>
              </div>
            </div>
          </div>

          {/* LEFT SIDE (6 cols): Comprehensive 4-Pillar Written Explanation */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-3.5">
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/80 border border-amber-500/25 hover:border-amber-400/50 transition-colors">
              <div className="flex items-center gap-2.5 text-amber-300 font-black text-sm mb-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                  <Scale className="w-4 h-4 text-amber-400" />
                </div>
                <span>۱. فرمول شفاف: اولویت نمایش = امتیاز شایستگی × ضریب نوبت چرخشی</span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                هیچ آگهی معتبری برای همیشه پایین نمی‌ماند، اما سرعت بازگشت به صدر برای فایل‌های{" "}
                <strong className="text-white">خوش‌قیمت و کامل</strong> بیشتر است. اگر ملکی قیمت فضایی و غیرمنطقی نسبت به میانگین محله بگذارد، به‌جای اذیت کردن خریداران، چرخش کندتری می‌گیرد و در پنل مالک دلیل دقیق آن به او اعلام می‌شود.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/80 border border-emerald-500/25 hover:border-emerald-400/50 transition-colors">
              <div className="flex items-center gap-2.5 text-emerald-300 font-black text-sm mb-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                </div>
                <span>۲. سپر تازه‌واردی ۱۵ دقیقه‌ای برای آگهی‌های جدید</span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                حتی اگر ده‌ها هزار آگهی در سامانه فعال باشد، به‌محض ثبت یک فایل جدید، تا{" "}
                <strong className="text-white">۱۵ دقیقه</strong> در سهمیه اختصاصی ۲ ردیف اول محافظت می‌شود تا بلافاصله دیده شود و سپس خیلی نرم و تدریجی وارد صف چرخشی محله شود.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/80 border border-indigo-500/25 hover:border-indigo-400/50 transition-colors">
              <div className="flex items-center gap-2.5 text-indigo-300 font-black text-sm mb-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-indigo-400" />
                </div>
                <span>۳. حذف کامل نردبان پولی، ربات‌ها و زحمت کلیک دستی</span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                چون دکمه نردبان دستی و فروش جایگاه وجود ندارد، هیچ‌کس با ربات یا بودجه تبلیغاتی نمی‌تواند صدر نتایج را تصاحب کند. سرورهای «یه خونه» هر{" "}
                <strong className="text-white">۳۰ دقیقه</strong> چرخش آرام و منظم را در پس‌زمینه اجرا می‌کنند.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/80 border border-sky-500/25 hover:border-sky-400/50 transition-colors">
              <div className="flex items-center gap-2.5 text-sky-300 font-black text-sm mb-2">
                <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 text-sky-400" />
                </div>
                <span>۴. راهنمای هوشمند بهبود امتیاز در پروفایل مالک و مشاور</span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                هر مالک یا مشاور در پروفایل خود{" "}
                <strong className="text-amber-300">امتیاز دقیق فایل از ۱۰۰</strong> و پیشنهادهای عملی (مثل افزودن عکس واقعی، نمایش نقشه یا مقایسه قیمت با عرف محله) را می‌بیند تا با شفافیت کامل دیده‌شدن خود را چند برابر کند.
              </p>
            </div>
          </div>
        </div>

        {/* ==================== PART 2: MERIT TIERS INFOGRAPHIC (ROTATION SPEED BY FAIRNESS) ==================== */}
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              <span>سرعت چرخش هر آگهی بر اساس امتیاز شایستگی (۲۰ تا ۱۰۰)</span>
            </h3>
            <span className="text-[11px] text-slate-400">
              ۳۵٪ انصاف قیمت محله • ۳۰٪ کیفیت و عکس • ۲۵٪ واکنش واقعی مردم • ۱۰٪ اعتبار
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {MERIT_TIERS.map((tier, idx) => (
              <div key={idx} className={`p-4 rounded-2xl border space-y-2 ${tier.borderClass}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black ${tier.badgeClass}`}>
                    {tier.cycle}
                  </span>
                  <span className="text-[11px] font-bold text-slate-300">{tier.scoreRange}</span>
                </div>
                <h4 className="text-sm font-black text-white">{tier.label}</h4>
                <p className="text-[11px] text-slate-400 leading-relaxed">{tier.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ==================== PART 3: 5-STEP HORIZONTAL INFOGRAPHIC TIMELINE ==================== */}
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-400" />
              <span>اینفوگرافیک ۵ مرحله‌ای مسیر یک آگهی در «یه خونه»</span>
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">برای مشاهده جزئیات روی هر مرحله کلیک کنید</span>
              <button
                type="button"
                onClick={() => setIsAutoPlaying((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700/80 hover:border-amber-500/50 text-[11px] font-bold text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
                title={isAutoPlaying ? "توقف پخش خودکار" : "شروع پخش خودکار"}
              >
                {isAutoPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isAutoPlaying ? "توقف خودکار" : "پخش خودکار"}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {CYCLE_STEPS.map((step, idx) => {
              const isSelected = idx === activeStepIndex;
              return (
                <button
                  key={step.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectStep(idx)}
                  className={`text-right p-4 rounded-2xl border transition-all relative group cursor-pointer ${
                    isSelected
                      ? "bg-gradient-to-b from-amber-500/15 to-slate-900 border-amber-500/60 shadow-lg shadow-amber-500/10 ring-1 ring-amber-400/30"
                      : "bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/90"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span
                      className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center transition-colors ${
                        isSelected
                          ? "bg-amber-500 text-slate-950"
                          : "bg-slate-800 text-slate-300 group-hover:bg-slate-700"
                      }`}
                    >
                      {step.stepNum}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300">
                      {step.badge}
                    </span>
                  </div>
                  <h4 className={`text-xs sm:text-sm font-black mb-1 ${isSelected ? "text-amber-300" : "text-white"}`}>
                    {step.shortTitle}
                  </h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-3">
                    {step.desc}
                  </p>
                  {idx < CYCLE_STEPS.length - 1 && (
                    <ArrowLeft className="hidden lg:block w-4 h-4 text-slate-600 absolute -left-3.5 top-1/2 -translate-y-1/2 z-20 pointer-events-none" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Interactive Selected Step Details Panel */}
          <div className="rounded-3xl bg-gradient-to-l from-amber-500/10 via-slate-900/95 to-slate-900 border border-amber-500/35 p-5 sm:p-6 shadow-xl transition-all">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500 text-slate-950 font-black text-base flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/20">
                  {activeStep.stepNum}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-amber-400">
                      جزئیات مرحله {activeStep.stepNum} از ۰۵
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black">
                      {activeStep.badge}
                    </span>
                  </div>
                  <h4 className="text-sm sm:text-base font-black text-white mt-0.5">
                    {activeStep.shortTitle} — {activeStep.title}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => handleStepDelta(-1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 hover:border-amber-500/50 text-xs font-bold text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>مرحله قبل</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStepDelta(1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 hover:border-amber-500/50 text-xs font-bold text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  <span>مرحله بعد</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {activeStep.desc}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {activeStep.highlights.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-slate-950/75 border border-slate-800/90"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="text-xs text-slate-300 leading-relaxed">{item}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25">
                <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-100/90 leading-relaxed">
                  <strong className="text-amber-300 ml-1">مثال واقعی:</strong>
                  {activeStep.example}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ==================== PART 4: INFOGRAPHIC COMPARISON (PAID TRADITIONAL VS YEKHOONE) ==================== */}
        <div className="rounded-3xl bg-slate-900/70 border border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>مقایسه شفاف: نردبان پولی سنتی در برابر عدالت شایسته‌محور «یه خونه»</span>
            </h3>
            <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
              <Timer className="w-3.5 h-3.5" />
              <span>منصفانه برای خریدار، مالک و مشاور</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {COMPARISON_ROWS.map((row, i) => (
              <div
                key={i}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 items-center"
              >
                <div className="md:col-span-3 text-xs font-black text-slate-200 flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{row.topic}</span>
                </div>
                <div className="md:col-span-4 flex items-start gap-2 text-[11px] sm:text-xs text-rose-300/90 bg-rose-500/5 border border-rose-500/20 rounded-xl p-2.5">
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-rose-300 ml-1">نردبان پولی سنتی:</strong>
                    {row.traditional}
                  </span>
                </div>
                <div className="md:col-span-5 flex items-start gap-2 text-[11px] sm:text-xs text-emerald-200 bg-emerald-500/5 border border-emerald-500/25 rounded-xl p-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-emerald-300 ml-1">الگوریتم یه خونه:</strong>
                    {row.yekhoone}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
