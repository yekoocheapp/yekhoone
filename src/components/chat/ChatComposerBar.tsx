"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Send,
  Smile,
  Paperclip,
  MapPin,
  Mic,
  Trash2,
  X,
  RefreshCw,
  Navigation,
  Search,
  Clock,
  Home,
  Car,
  Lightbulb,
  Heart,
  Upload
} from "lucide-react";

export interface OutgoingChatPayload {
  messageType: "text" | "image" | "document" | "voice" | "location";
  body?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentMime?: string;
  attachmentSize?: number;
  voiceDuration?: number;
  locationLat?: number;
  locationLng?: number;
  locationLabel?: string;
}

interface ChatComposerBarProps {
  placeholder: string;
  disabled?: boolean;
  onSend: (payload: OutgoingChatPayload) => Promise<boolean>;
  onTypingChange?: (isTyping: boolean) => void;
  onError?: (msg: string | null) => void;
}

interface EmojiEntry {
  char: string;
  keywords: string;
}

interface EmojiCategory {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: EmojiEntry[];
}

const DEFAULT_RECENT_EMOJIS = [
  "😂", "😘", "❤️", "😍", "😊", "😀", "👍", "😌", "😔",
  "🙏", "🤝", "👌", "🔥", "✨", "🏠", "🔑", "📍", "💰"
];

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "people",
    label: "شکلک‌ها و احساسات",
    icon: Smile,
    items: [
      { char: "😀", keywords: "خنده لبخند خوشحال smile happy" },
      { char: "😃", keywords: "خنده خوشحال happy" },
      { char: "😄", keywords: "خنده خوشحال laugh" },
      { char: "😁", keywords: "لبخند دندان grin" },
      { char: "😆", keywords: "خنده زیاد haha" },
      { char: "😅", keywords: "عرق خجالت sweat" },
      { char: "🤣", keywords: "خنده روده‌بر rofl" },
      { char: "😂", keywords: "اشک شوق خنده joy lol" },
      { char: "🙂", keywords: "لبخند ملایم slight" },
      { char: "😉", keywords: "چشمک wink" },
      { char: "😊", keywords: "خوشحال مهربان blush" },
      { char: "😇", keywords: "فرشته معصوم angel" },
      { char: "🥰", keywords: "عاشق دوست داشتن love" },
      { char: "😍", keywords: "قلب چشم عاشق heart eyes" },
      { char: "🤩", keywords: "ستاره شگفت‌زده star" },
      { char: "😘", keywords: "بوسه kiss" },
      { char: "😋", keywords: "خوشمزه yum" },
      { char: "😜", keywords: "شیطون tongue" },
      { char: "🤗", keywords: "بغل آغوش hug" },
      { char: "🤔", keywords: "فکر سوال think" },
      { char: "🤨", keywords: "تعجب شک eyebrow" },
      { char: "😐", keywords: "بی‌حس خنثی neutral" },
      { char: "😌", keywords: "آرامش راحت relieved" },
      { char: "😔", keywords: "ناراحت sad" },
      { char: "😢", keywords: "گریه اشک cry" },
      { char: "😭", keywords: "گریه شدید sob" },
      { char: "😱", keywords: "ترس شوک scream" },
      { char: "😡", keywords: "عصبانی angry" },
      { char: "😎", keywords: "عینک باحال cool" },
      { char: "🥳", keywords: "جشن تبریک party" },
      { char: "👍", keywords: "لایک تایید عالی ok thumbs up" },
      { char: "👎", keywords: "دیسلایک نه thumbs down" },
      { char: "👌", keywords: "عالی اوکی ok" },
      { char: "🤝", keywords: "توافق دست دادن معامله handshake" },
      { char: "🙏", keywords: "ممنون تشکر خواهش please thanks" },
      { char: "👏", keywords: "تشویق آفرین clap" }
    ]
  },
  {
    id: "realestate",
    label: "ملک، خانه و ساختمان",
    icon: Home,
    items: [
      { char: "🏠", keywords: "خانه منزل ملک house home" },
      { char: "🏡", keywords: "ویلا باغ خانه garden villa" },
      { char: "🏢", keywords: "آپارتمان برج ساختمان building apartment" },
      { char: "🏗️", keywords: "ساخت و ساز مشارکت کلنگی construction" },
      { char: "🏘️", keywords: "شهرک محله houses" },
      { char: "🏛️", keywords: "لوکس عمارت mansion" },
      { char: "🔑", keywords: "کلید تحویل key" },
      { char: "🗝️", keywords: "کلید قدیمی old key" },
      { char: "🚪", keywords: "ورودی در door" },
      { char: "🛋️", keywords: "مبل پذیرایی سالن sofa" },
      { char: "🛏️", keywords: "اتاق خواب تخت bed" },
      { char: "🛁", keywords: "حمام جکوزی bath" },
      { char: "🌳", keywords: "درخت باغ حیاط tree" },
      { char: "🌴", keywords: "نخل ویلا palm" },
      { char: "☀️", keywords: "نورگیر آفتاب sun" },
      { char: "❄️", keywords: "کولر سرمایش cool" },
      { char: "🔥", keywords: "گرمایش شوفاژ داغ fire" },
      { char: "🛡️", keywords: "امنیت سند تایید shield" }
    ]
  },
  {
    id: "places",
    label: "مکان، مسیر و خودرو",
    icon: Car,
    items: [
      { char: "📍", keywords: "لوکیشن موقعیت مکان pin location" },
      { char: "🗺️", keywords: "نقشه آدرس map" },
      { char: "🧭", keywords: "جهت شمالی جنوبی compass" },
      { char: "🚗", keywords: "پارکینگ خودرو ماشین car" },
      { char: "🅿️", keywords: "پارکینگ parking" },
      { char: "🚇", keywords: "مترو دسترسی metro" },
      { char: "🚌", keywords: "اتوبوس بی‌آرتی bus" },
      { char: "✈️", keywords: "فرودگاه سفر plane" },
      { char: "🌆", keywords: "تهران شهر ویو city" },
      { char: "🏔️", keywords: "کوه ویو شمال mountain" },
      { char: "🚶", keywords: "پیاده دسترسی walk" },
      { char: "🛣️", keywords: "اتوبان بزرگراه highway" }
    ]
  },
  {
    id: "objects",
    label: "مالی، سند و ارتباط",
    icon: Lightbulb,
    items: [
      { char: "💰", keywords: "پول قیمت رهن اجاره money" },
      { char: "💵", keywords: "دلار نقد cash" },
      { char: "💳", keywords: "کارت پرداخت card" },
      { char: "📄", keywords: "سند قرارداد مدرک document" },
      { char: "📋", keywords: "چک لیست مشخصات clipboard" },
      { char: "✍️", keywords: "امضا قرارداد مبایعه‌نامه sign" },
      { char: "📐", keywords: "متراژ نقشه ruler" },
      { char: "📏", keywords: "اندازه بر زمین measure" },
      { char: "📞", keywords: "تماس تلفن phone" },
      { char: "📱", keywords: "موبایل شماره mobile" },
      { char: "⏰", keywords: "ساعت زمان قرار clock" },
      { char: "📅", keywords: "تاریخ بازدید تقویم calendar" },
      { char: "📸", keywords: "عکس تصویر camera" },
      { char: "🎥", keywords: "ویدیو تور video" },
      { char: "💡", keywords: "ایده پیشنهاد نور idea" },
      { char: "📌", keywords: "نشان مهم pin" }
    ]
  },
  {
    id: "symbols",
    label: "نمادها و قلب‌ها",
    icon: Heart,
    items: [
      { char: "❤️", keywords: "قلب قرمز عشق heart red" },
      { char: "🧡", keywords: "قلب نارنجی heart orange" },
      { char: "💛", keywords: "قلب زرد heart yellow" },
      { char: "💚", keywords: "قلب سبز heart green" },
      { char: "💙", keywords: "قلب آبی heart blue" },
      { char: "💜", keywords: "قلب بنفش heart purple" },
      { char: "✅", keywords: "تایید بله درست check" },
      { char: "❌", keywords: "خیر لغو رد cross" },
      { char: "⭐", keywords: "ستاره امتیاز ویژه star" },
      { char: "🌟", keywords: "درخشان عالی glow" },
      { char: "✨", keywords: "نوساز تمیز sparkles" },
      { char: "💯", keywords: "صد درصد عالی 100" },
      { char: "⚡", keywords: "فوری سریع urgent" },
      { char: "🔔", keywords: "اعلان زنگ bell" },
      { char: "🎉", keywords: "مبارک تبریک celebrate" },
      { char: "❓", keywords: "سوال پرسش question" }
    ]
  }
];

function formatTimerFa(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`.replace(
    /[0-9]/g,
    (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]
  );
}

function pickSupportedAudioMime(): string | undefined {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return undefined;
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg"
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return undefined;
}

export default function ChatComposerBar({
  placeholder,
  disabled = false,
  onSend,
  onTypingChange,
  onError
}: ChatComposerBarProps) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Popover states
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiSearch, setEmojiSearch] = useState("");
  const [activeEmojiCat, setActiveEmojiCat] = useState<string>("recent");
  const [recentEmojis, setRecentEmojis] = useState<string[]>(DEFAULT_RECENT_EMOJIS);
  const [attachOpen, setAttachOpen] = useState(false);
  const [locationPanelOpen, setLocationPanelOpen] = useState(false);
  const [locationLabel, setLocationLabel] = useState("");
  const [gettingGps, setGettingGps] = useState(false);

  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecondsRef = useRef<number>(0);

  // Typing throttle refs
  const typingThrottleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Single unified file input (accepts ANY image or document format)
  const unifiedFileInputRef = useRef<HTMLInputElement>(null);
  const emojiScrollRef = useRef<HTMLDivElement>(null);
  const categorySectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Load recent emojis asynchronously from localStorage to avoid synchronous setState in effect
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const saved = localStorage.getItem("yekhoone_recent_emojis");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRecentEmojis(parsed.slice(0, 18));
          }
        }
      } catch {}
    });
    return () => {
      active = false;
    };
  }, []);

  const stopMediaTracks = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopMediaTracks();
      if (typingThrottleTimerRef.current) clearTimeout(typingThrottleTimerRef.current);
      if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
    };
  }, []);

  const handleTextChange = (val: string) => {
    setDraft(val);
    if (!onTypingChange) return;

    if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);

    if (!val.trim()) {
      if (typingThrottleTimerRef.current) {
        clearTimeout(typingThrottleTimerRef.current);
        typingThrottleTimerRef.current = null;
      }
      onTypingChange(false);
      return;
    }

    if (!typingThrottleTimerRef.current) {
      onTypingChange(true);
      typingThrottleTimerRef.current = setTimeout(() => {
        typingThrottleTimerRef.current = null;
      }, 1800);
    }

    stopTypingTimerRef.current = setTimeout(() => {
      if (typingThrottleTimerRef.current) {
        clearTimeout(typingThrottleTimerRef.current);
        typingThrottleTimerRef.current = null;
      }
      onTypingChange(false);
    }, 3000);
  };

  const handlePickEmoji = (emojiChar: string) => {
    handleTextChange(`${draft}${emojiChar}`);
    setRecentEmojis((prev) => {
      const next = [emojiChar, ...prev.filter((e) => e !== emojiChar)].slice(0, 18);
      try {
        localStorage.setItem("yekhoone_recent_emojis", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const scrollToEmojiCategory = (catId: string) => {
    setActiveEmojiCat(catId);
    setEmojiSearch("");
    const target = categorySectionRefs.current[catId];
    if (target && emojiScrollRef.current) {
      emojiScrollRef.current.scrollTo({
        top: target.offsetTop - 8,
        behavior: "smooth"
      });
    }
  };

  const filteredSearchEmojis = useMemo(() => {
    const q = emojiSearch.trim().toLowerCase();
    if (!q) return [];
    const results: string[] = [];
    const seen = new Set<string>();
    for (const cat of EMOJI_CATEGORIES) {
      for (const item of cat.items) {
        if (
          !seen.has(item.char) &&
          (item.keywords.toLowerCase().includes(q) || item.char.includes(q))
        ) {
          seen.add(item.char);
          results.push(item.char);
        }
      }
    }
    return results;
  }, [emojiSearch]);

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending || disabled) return;

    if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
    if (typingThrottleTimerRef.current) {
      clearTimeout(typingThrottleTimerRef.current);
      typingThrottleTimerRef.current = null;
    }
    onTypingChange?.(false);
    setEmojiOpen(false);
    setAttachOpen(false);

    setSending(true);
    onError?.(null);
    try {
      const ok = await onSend({ messageType: "text", body: trimmed });
      if (ok) setDraft("");
    } finally {
      setSending(false);
    }
  };

  const handleUnifiedFileUpload = async (file: File) => {
    if (!file) return;
    setAttachOpen(false);
    setUploading(true);
    onError?.(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      // Let backend auto-detect image / document / audio cleanly from MIME & extension
      const res = await fetch("/api/chat/upload", {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (!res.ok) {
        onError?.(data.error || "خطا در بارگذاری فایل.");
        return;
      }

      const caption = draft.trim();
      const ok = await onSend({
        messageType: data.messageType || "document",
        body: caption || undefined,
        attachmentUrl: data.url,
        attachmentName: data.fileName,
        attachmentMime: data.fileMime,
        attachmentSize: data.fileSize
      });
      if (ok && caption) setDraft("");
    } catch {
      onError?.("خطا در بارگذاری فایل.");
    } finally {
      setUploading(false);
    }
  };

  const handleSendGpsLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      onError?.("مرورگر شما از موقعیت‌یاب GPS پشتیبانی نمی‌کند.");
      return;
    }
    setGettingGps(true);
    onError?.(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const ok = await onSend({
            messageType: "location",
            locationLat: pos.coords.latitude,
            locationLng: pos.coords.longitude,
            locationLabel: locationLabel.trim() || "موقعیت مکانی فعلی من"
          });
          if (ok) {
            setLocationLabel("");
            setLocationPanelOpen(false);
          }
        } finally {
          setGettingGps(false);
        }
      },
      () => {
        setGettingGps(false);
        onError?.(
          "دسترسی به موقعیت مکانی (GPS) رد شد یا در دسترس نیست. لطفاً مجوز مکان مرورگر را فعال کنید."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const startVoiceRecording = async () => {
    onError?.(null);
    setEmojiOpen(false);
    setAttachOpen(false);
    setLocationPanelOpen(false);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      onError?.("دستگاه یا مرورگر شما از ضبط صدای میکروفون پشتیبانی نمی‌کند.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      recordSecondsRef.current = 0;
      setRecordSeconds(0);

      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      onTypingChange?.(true);

      recordTimerRef.current = setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);
    } catch {
      stopMediaTracks();
      onError?.("دسترسی به میکروفون داده نشد. لطفاً مجوز میکروفون گوشی یا سیستم را تأیید کنید.");
    }
  };

  const cancelVoiceRecording = () => {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    } catch {}
    stopMediaTracks();
    audioChunksRef.current = [];
    setIsRecording(false);
    setRecordSeconds(0);
    onTypingChange?.(false);
  };

  const finishAndSendVoice = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    const finalDuration = Math.max(1, recordSecondsRef.current);
    const mimeType = recorder.mimeType || "audio/webm";

    recorder.onstop = async () => {
      const chunks = [...audioChunksRef.current];
      stopMediaTracks();
      setIsRecording(false);
      setRecordSeconds(0);
      onTypingChange?.(false);

      if (chunks.length === 0) return;

      const blob = new Blob(chunks, { type: mimeType });
      const ext = mimeType.includes("mp4")
        ? "m4a"
        : mimeType.includes("ogg")
        ? "ogg"
        : "webm";
      const file = new File([blob], `voice_${Date.now()}.${ext}`, { type: mimeType });

      setUploading(true);
      onError?.(null);
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("kind", "voice");
        const res = await fetch("/api/chat/upload", {
          method: "POST",
          body: formData
        });
        const data = await res.json();
        if (!res.ok) {
          onError?.(data.error || "خطا در ارسال پیام صوتی.");
          return;
        }
        await onSend({
          messageType: "voice",
          attachmentUrl: data.url,
          attachmentName: data.fileName,
          attachmentMime: data.fileMime,
          attachmentSize: data.fileSize,
          voiceDuration: finalDuration
        });
      } catch {
        onError?.("خطا در ارسال پیام صوتی.");
      } finally {
        setUploading(false);
      }
    };

    try {
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
    } catch {
      cancelVoiceRecording();
    }
  };

  return (
    <div className="relative space-y-2">
      {/* Single Unified File Input (All Image & Document Formats) */}
      <input
        ref={unifiedFileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUnifiedFileUpload(f);
          e.target.value = "";
        }}
      />

      {/* Telegram-Style Floating Emoji Picker Popover */}
      {emojiOpen && (
        <div className="absolute bottom-full right-0 mb-2.5 w-[min(340px,calc(100vw-2.5rem))] rounded-2xl bg-[#141d29]/98 backdrop-blur-xl border border-slate-700/80 shadow-2xl z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Top Header Tabs (Telegram Style) */}
          <div className="px-3.5 pt-2.5 pb-2 border-b border-slate-800/90 flex items-center justify-between gap-2">
            <div className="flex items-center gap-4">
              <span className="text-xs font-black text-sky-400 border-b-2 border-sky-400 pb-1.5 -mb-2">
                ایموجی‌ها
              </span>
            </div>
            <button
              type="button"
              onClick={() => setEmojiOpen(false)}
              aria-label="بستن ایموجی"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Search Capsule (Telegram Style) */}
          <div className="px-3 pt-2.5 pb-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 focus-within:border-sky-500/60 transition-colors">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={emojiSearch}
                onChange={(e) => setEmojiSearch(e.target.value)}
                placeholder="جستجوی ایموجی..."
                className="w-full bg-transparent text-xs text-white placeholder-slate-500 outline-none"
              />
              {emojiSearch && (
                <button
                  type="button"
                  onClick={() => setEmojiSearch("")}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable 9-Column Emoji Grid with Section Titles */}
          <div
            ref={emojiScrollRef}
            className="h-60 overflow-y-auto px-2.5 pb-2 space-y-3 relative"
          >
            {emojiSearch.trim() ? (
              filteredSearchEmojis.length > 0 ? (
                <div>
                  <div className="px-1.5 py-1 text-[11px] font-bold text-slate-400">
                    نتایج جستجو
                  </div>
                  <div className="grid grid-cols-8 sm:grid-cols-9 gap-0.5">
                    {filteredSearchEmojis.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => handlePickEmoji(em)}
                        className="h-8 rounded-lg hover:bg-slate-800/90 flex items-center justify-center text-lg transition-transform hover:scale-115 cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  ایموجی مطابقی یافت نشد
                </div>
              )
            ) : (
              <>
                {/* Recent / Frequently Used Section */}
                <div
                  ref={(el) => {
                    categorySectionRefs.current["recent"] = el;
                  }}
                >
                  <div className="px-1.5 py-1 text-[11px] font-bold text-slate-400">
                    پرکاربرد و اخیر
                  </div>
                  <div className="grid grid-cols-8 sm:grid-cols-9 gap-0.5">
                    {recentEmojis.map((em) => (
                      <button
                        key={`rec-${em}`}
                        type="button"
                        onClick={() => handlePickEmoji(em)}
                        className="h-8 rounded-lg hover:bg-slate-800/90 flex items-center justify-center text-lg transition-transform hover:scale-115 cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>

                {/* All Categorized Emoji Sections */}
                {EMOJI_CATEGORIES.map((cat) => (
                  <div
                    key={cat.id}
                    ref={(el) => {
                      categorySectionRefs.current[cat.id] = el;
                    }}
                  >
                    <div className="px-1.5 py-1 text-[11px] font-bold text-slate-400">
                      {cat.label}
                    </div>
                    <div className="grid grid-cols-8 sm:grid-cols-9 gap-0.5">
                      {cat.items.map((item) => (
                        <button
                          key={`${cat.id}-${item.char}`}
                          type="button"
                          onClick={() => handlePickEmoji(item.char)}
                          className="h-8 rounded-lg hover:bg-slate-800/90 flex items-center justify-center text-lg transition-transform hover:scale-115 cursor-pointer"
                        >
                          {item.char}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          {/* Bottom Telegram-Style Category Icon Dock */}
          <div className="px-2 py-1.5 bg-slate-950/90 border-t border-slate-800/90 flex items-center justify-around">
            <button
              type="button"
              onClick={() => scrollToEmojiCategory("recent")}
              title="پرکاربرد و اخیر"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                activeEmojiCat === "recent"
                  ? "text-sky-400 bg-sky-500/10"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Clock className="w-4 h-4" />
            </button>
            {EMOJI_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isAct = activeEmojiCat === cat.id;
              return (
                <button
                  key={`dock-${cat.id}`}
                  type="button"
                  onClick={() => scrollToEmojiCategory(cat.id)}
                  title={cat.label}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isAct
                      ? "text-sky-400 bg-sky-500/10"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Simplified 2-Option Attachment Popover (انتخاب فایل + لوکیشن) */}
      {attachOpen && (
        <div className="absolute bottom-full right-10 mb-2.5 w-60 p-2 rounded-2xl bg-[#141d29]/98 backdrop-blur-xl border border-slate-700/80 shadow-2xl z-40 grid grid-cols-2 gap-2 animate-in fade-in zoom-in-95 duration-150">
          <button
            type="button"
            onClick={() => unifiedFileInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-xs font-bold text-slate-200 transition-colors cursor-pointer"
          >
            <Upload className="w-5 h-5 text-amber-400" />
            <span>انتخاب فایل</span>
            <span className="text-[10px] font-normal text-slate-400">عکس، سند و...</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAttachOpen(false);
              setLocationPanelOpen(true);
            }}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 text-xs font-bold text-slate-200 transition-colors cursor-pointer"
          >
            <MapPin className="w-5 h-5 text-emerald-400" />
            <span>لوکیشن</span>
            <span className="text-[10px] font-normal text-slate-400">موقعیت مکانی</span>
          </button>
        </div>
      )}

      {/* Location Share Mini Panel */}
      {locationPanelOpen && (
        <div className="p-3.5 rounded-2xl bg-slate-900 border border-emerald-500/35 shadow-2xl space-y-2.5 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>اشتراک‌گذاری موقعیت مکانی (لوکیشن)</span>
            </span>
            <button
              type="button"
              onClick={() => setLocationPanelOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            type="text"
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder="عنوان دلخواه (مثلاً: ورودی ساختمان یا محل قرار بازدید)"
            maxLength={120}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:border-emerald-500 outline-none"
          />
          <button
            type="button"
            disabled={gettingGps}
            onClick={handleSendGpsLocation}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {gettingGps ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Navigation className="w-4 h-4" />
            )}
            <span>{gettingGps ? "در حال دریافت موقعیت GPS..." : "ارسال موقعیت فعلی من (GPS)"}</span>
          </button>
        </div>
      )}

      {/* Main Composer Row OR Active Voice Recording Bar */}
      {isRecording ? (
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-rose-950/40 border border-rose-500/45">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-3 h-3 rounded-full bg-rose-500 animate-pulse shrink-0" />
            <span className="text-xs font-black text-rose-200 whitespace-nowrap">
              در حال ضبط پیام صوتی...
            </span>
            <span className="text-xs font-mono font-bold text-white bg-slate-950/70 px-2 py-0.5 rounded-lg">
              {formatTimerFa(recordSeconds)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cancelVoiceRecording}
              title="حذف و لغو ضبط"
              className="p-2 rounded-xl bg-slate-900 hover:bg-rose-600/30 text-slate-300 hover:text-rose-300 border border-slate-700 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={finishAndSendVoice}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>ارسال پیام صوتی</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmitText} className="flex items-center gap-1.5 sm:gap-2">
          {/* Emoji Button */}
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => {
              setEmojiOpen((v) => !v);
              setAttachOpen(false);
              setLocationPanelOpen(false);
            }}
            title="ایموجی"
            className={`p-2.5 rounded-xl border transition-colors shrink-0 cursor-pointer ${
              emojiOpen
                ? "bg-sky-500/20 border-sky-500/45 text-sky-300"
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-amber-300 hover:border-slate-700"
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>

          {/* Attachment (File / Location) Button */}
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => {
              setAttachOpen((v) => !v);
              setEmojiOpen(false);
              setLocationPanelOpen(false);
            }}
            title="انتخاب فایل یا ارسال لوکیشن"
            className={`p-2.5 rounded-xl border transition-colors shrink-0 cursor-pointer ${
              attachOpen || locationPanelOpen
                ? "bg-amber-500/20 border-amber-500/45 text-amber-300"
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
            }`}
          >
            {uploading ? (
              <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
            ) : (
              <Paperclip className="w-4 h-4" />
            )}
          </button>

          {/* Text Input */}
          <input
            type="text"
            value={draft}
            disabled={disabled || uploading}
            onChange={(e) => handleTextChange(e.target.value)}
            onBlur={() => {
              if (typingThrottleTimerRef.current) {
                clearTimeout(typingThrottleTimerRef.current);
                typingThrottleTimerRef.current = null;
              }
              onTypingChange?.(false);
            }}
            placeholder={uploading ? "در حال ارسال فایل..." : placeholder}
            maxLength={2000}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-slate-900 border border-slate-700/90 focus:border-amber-500 text-xs sm:text-sm text-white placeholder-slate-500 outline-none"
          />

          {/* Voice Message Mic Button (when draft is empty) OR Send Button */}
          {draft.trim().length > 0 ? (
            <button
              type="submit"
              disabled={sending || uploading || disabled}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">ارسال</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={startVoiceRecording}
              title="ضبط و ارسال پیام صوتی"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-slate-900 hover:bg-amber-500/15 border border-slate-700 hover:border-amber-500/45 text-slate-200 hover:text-amber-300 font-bold text-xs transition-colors shrink-0 cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">پیام صوتی</span>
            </button>
          )}
        </form>
      )}
    </div>
  );
}
