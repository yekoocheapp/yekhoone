import prisma from "@/lib/prisma";
import { type GuideCategory, safeDecodeSegment } from "./seoConfig";

export interface StarterGuideSeed {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: GuideCategory;
  tags: string[];
  relatedCity: string;
  relatedDistrict: string | null;
  seoTitle: string;
  seoDescription: string;
  readingMinutes: number;
}

export const STARTER_GUIDE_ARTICLES: readonly StarterGuideSeed[] = [
  {
    slug: "راهنمای-جامع-تهاتر-ملک-و-محاسبه-سرک-نقدی",
    title: "راهنمای جامع تهاتر ملک و محاسبه دقیق سرک نقدی بدون ریسک",
    excerpt:
      "در بازار امروز مسکن، تهاتر یا معاوضه ملک یکی از سریع‌ترین راه‌ها برای تبدیل دارایی است. در این راهنما روش ارزش‌گذاری عادلانه، محاسبه سرک و نکات قرارداد امن را می‌خوانید.",
    category: "barter",
    tags: ["تهاتر ملک", "معاوضه آپارتمان", "سرک نقدی", "قرارداد تهاتر"],
    relatedCity: "تهران",
    relatedDistrict: null,
    seoTitle: "راهنمای تهاتر ملک و محاسبه سرک نقدی | مجله یه خونه",
    seoDescription:
      "آموزش گام‌به‌گام تهاتر و معاوضه آپارتمان، زمین و کلنگی همراه با نکات حقوقی و فرمول تعیین سرک نقدی در سامانه یه خونه.",
    readingMinutes: 5,
    content: `## تهاتر ملک چیست و چه زمانی به‌صرفه است؟
تهاتر یا معاوضه ملک زمانی بهترین گزینه است که مالک قصد ارتقا یا جابه‌جایی ملک را دارد اما نقدینگی کامل برای خرید جدید و انتظار طولانی برای فروش ملک فعلی را ندارد. با تطبیق مستقیم دو دارایی در سامانه یه خونه، زمان معامله و ریسک نوسان قیمت به شکل محسوسی کاهش پیدا می‌کند.

## اصول ارزش‌گذاری عادلانه دو ملک
برای اینکه هیچ‌یک از طرفین در معامله تهاتر متضرر نشود، باید هر دو ملک بر مبنای یک شاخص واحد و در یک بازه زمانی یکسان قیمت‌گذاری شوند:
- مقایسه قیمت هر متر با فایل‌های واقعی و تأییدشده همان محله در صفحه کاوش محله‌ها
- بررسی وضعیت سند (تک‌برگ، اوقافی، مشاع)، عمر بنا، قدرالسهم و دسترسی‌های شهری
- توافق مکتوب درباره سقف سرک نقدی و زمان‌بندی تسویه آن

## نکات حقوقی ضروری پیش از امضای قرارداد معاوضه
- استعلام هم‌زمان ثبت اسناد، خلافی شهرداری و بدهی مالیاتی برای هر دو ملک
- درج دقیق مشخصات هر دو مورد تهاتر، مبلغ سرک نقدی، تاریخ تحویل و تنظیم سند
- برگزاری جلسه هماهنگی با حضور مشاور و سرپرست آژانس در اتاق نشست آنلاین پیش از امضای نهایی`,
  },
  {
    slug: "راهنمای-مشارکت-در-ساخت-سهم-مالک-و-سازنده",
    title: "مشارکت در ساخت: چگونه سهم مالک، سازنده و بلاعوض را درست تعیین کنیم؟",
    excerpt:
      "مشارکت در ساخت یکی از مهم‌ترین قراردادهای ملکی است. در این مقاله معیارهای تعیین درصد سهم، بلاعوض، بر ملک، عرض گذر و تعهدات فنی سازنده را مرور می‌کنیم.",
    category: "partnership",
    tags: ["مشارکت در ساخت", "ملک کلنگی", "بلاعوض", "سهم مالک"],
    relatedCity: "تهران",
    relatedDistrict: null,
    seoTitle: "راهنمای مشارکت در ساخت، درصد سهم و بلاعوض | مجله یه خونه",
    seoDescription:
      "بررسی جامع نحوه محاسبه سهم مالک و سازنده، مبلغ بلاعوض، تراکم و نکات فنی قرارداد مشارکت در ساخت.",
    readingMinutes: 6,
    content: `## عوامل اصلی تعیین درصد سهم مالک و سازنده
در هر پروژه مشارکت در ساخت، نسبت سهم (مثلاً ۶۰/۴۰ یا ۵۰/۵۰) و مبلغ بلاعوض به ارزش زمین نسبت به هزینه ساخت بستگی دارد:
- موقعیت جغرافیایی و میانگین قیمت نوساز در همان محله
- متراژ زمین، بر ملک، عرض گذر و میزان تراکم و طبقات مجاز شهرداری
- کیفیت مصالح و لیست مشخصات فنی تعهدشده توسط سازنده

## بلاعوض چیست و چه نقشی در تعادل قرارداد دارد؟
بلاعوض مبلغی است که سازنده بدون بازگشت به مالک پرداخت می‌کند تا تفاوت ارزش آورده زمین با هزینه ساخت و ریسک پروژه به تعادل برسد. این مبلغ معمولاً در چند مرحله (زمان عقد قرارداد، صدور پروانه، اتمام اسکلت و تحویل) پرداخت می‌شود.

## بندهای حیاتی که نباید از قرارداد جا بماند
- جدول دقیق زمان‌بندی (تخریب، پروانه، اسکلت، سفت‌کاری، نازک‌کاری و تحویل)
- لیست کامل مصالح مصرفی با برند و درجه کیفی مشخص
- تعیین دقیق قدرالسهم، شماره پارکینگ‌ها، انباری‌ها و طبقات اختصاصی هر طرف
- پیش‌بینی ضمانت اجرای تأخیر در تحویل و داوری مرضی‌الطرفین`,
  },
  {
    slug: "چک-لیست-امن-خرید-آپارتمان-و-استعلام-سند",
    title: "چک‌لیست ۱۲گانه خرید امن آپارتمان و استعلام سند در ایران",
    excerpt:
      "پیش از پرداخت بیعانه یا امضای مبایعه‌نامه، این چک‌لیست کاربردی را مرور کنید تا از سلامت سند، عدم وجود رهن و توقیف و تطابق مشخصات ملک مطمئن شوید.",
    category: "legal",
    tags: ["خرید آپارتمان", "استعلام سند", "چک‌لیست خرید", "امنیت معامله"],
    relatedCity: "تهران",
    relatedDistrict: null,
    seoTitle: "چک‌لیست خرید امن آپارتمان و استعلام سند | مجله یه خونه",
    seoDescription:
      "نکات حقوقی و عملی برای استعلام سند، بررسی پارکینگ و انباری، تطابق متراژ و پرداخت امن بیعانه هنگام خرید آپارتمان.",
    readingMinutes: 4,
    content: `## مدارک و استعلام‌هایی که باید پیش از بیعانه بررسی شود
- تطابق کد ملی و هویت فروشنده با نام درج‌شده در سند رسمی تک‌برگ
- استعلام عدم بازداشت، رهن بانکی یا تعارض حقوقی سند
- تطابق متراژ واقعی واحد، پارکینگ، انباری و جهت ساختمان با صورتمجلس تفکیکی
- بررسی پایان‌کار و نداشتن خلافی ساختمانی یا بدهی‌های شارژ معوق

## پرداخت امن و مدیریت ریسک بیعانه
هرگز پیش از رؤیت اصل سند و احراز مالکیت یا وکالت‌نامه رسمی و معتبر، مبلغی به‌عنوان بیعانه واریز نکنید. پرداخت‌ها باید صرفاً به حساب بانکی شخص مالک رسمی و با رسید و شماره شبا ثبت‌شده در قرارداد انجام شود.

## مقایسه قیمت واقعی پیش از تصمیم نهایی
پیش از مذاکره قیمتی، میانگین قیمت هر متر در همان محله را از طریق صفحات کاوش شهرها و محله‌های یه خونه بررسی کنید و حداقل ۳ تا ۵ فایل مشابه را از نظر نورگیر، طبقه، سن بنا و امکانات مقایسه نمایید.`,
  },
  {
    slug: "مذاکره-آنلاین-در-اتاق-نشست-املاک-یه-خونه",
    title: "مذاکره هوشمند در اتاق نشست آنلاین قرارداد: صرفه‌جویی در زمان و حفظ حریم خصوصی",
    excerpt:
      "اتاق نشست آنلاین یه خونه امکان برگزاری جلسه امن میان مالک، متقاضی، مشاور و سرپرست آژانس را با کنترل حریم خصوصی تصویر و صورت‌جلسه دیجیتال فراهم می‌کند.",
    category: "buying_guide",
    tags: ["اتاق نشست", "مذاکره ملکی", "حریم خصوصی", "یه خونه"],
    relatedCity: "تهران",
    relatedDistrict: null,
    seoTitle: "مذاکره آنلاین در اتاق نشست قرارداد املاک | مجله یه خونه",
    seoDescription:
      "آشنایی با مزایای برگزاری جلسات پیش‌توافق ملکی در اتاق نشست آنلاین یه خونه با حفظ محرمانگی طرفین.",
    readingMinutes: 4,
    content: `## چرا اتاق نشست آنلاین جایگزین جلسات پراکنده حضوری است؟
در معاملات ملکی، هماهنگی زمان و مکان میان خریدار، فروشنده، مشاور و مدیر املاک معمولاً چندین روز زمان می‌برد. اتاق نشست آنلاین یه خونه این فرآیند را به یک جلسه ساختارمند و امن منتقل می‌کند.

## قابلیت‌های کلیدی اتاق نشست یه خونه
- برگزاری نشست تحت نظارت مشاور، سرپرست رنج یا مالک تأییدشده
- امکان انتخاب حالت فقط‌صوتی برای حفظ محرمانگی چهره خریدار و فروشنده در مراحل اولیه مذاکره
- ثبت یادداشت، دستور جلسه و تبادل مدارک داخل فضای کنترل‌شده نشست

## بهترین زمان استفاده از اتاق نشست
- زمانی که خریدار و فروشنده در دو شهر متفاوت حضور دارند
- برای جمع‌بندی نهایی قیمت، شرایط تهاتر یا درصد مشارکت در ساخت پیش از مراجعه به دفترخانه یا آژانس`,
  },
];

const globalForGuideSeed = globalThis as unknown as {
  __yekhooneGuideSeedPromise?: Promise<void> | null;
};

export async function ensureStarterGuides(): Promise<void> {
  if (globalForGuideSeed.__yekhooneGuideSeedPromise) {
    return globalForGuideSeed.__yekhooneGuideSeedPromise;
  }

  const run = (async () => {
    try {
      const count = await prisma.guideArticle.count();
      if (count > 0) return;

      const now = new Date();
      for (let i = 0; i < STARTER_GUIDE_ARTICLES.length; i += 1) {
        const seed = STARTER_GUIDE_ARTICLES[i];
        await prisma.guideArticle.upsert({
          where: { slug: seed.slug },
          update: {},
          create: {
            slug: seed.slug,
            title: seed.title,
            excerpt: seed.excerpt,
            content: seed.content,
            category: seed.category,
            tags: JSON.stringify(seed.tags),
            relatedCity: seed.relatedCity,
            relatedDistrict: seed.relatedDistrict,
            seoTitle: seed.seoTitle,
            seoDescription: seed.seoDescription,
            readingMinutes: seed.readingMinutes,
            status: "published",
            authorName: "تحریریه یه خونه",
            publishedAt: new Date(now.getTime() - i * 86_400_000),
          },
        });
      }
    } catch (error) {
      console.error("ensureStarterGuides error:", error);
    } finally {
      globalForGuideSeed.__yekhooneGuideSeedPromise = null;
    }
  })();

  globalForGuideSeed.__yekhooneGuideSeedPromise = run;
  return run;
}

export async function listPublishedGuides(options?: {
  category?: string;
  limit?: number;
}) {
  await ensureStarterGuides();
  const where: Record<string, unknown> = { status: "published" };
  if (options?.category && options.category.trim()) {
    where.category = options.category.trim();
  }
  return prisma.guideArticle.findMany({
    where,
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: options?.limit ?? 50,
  });
}

export async function getPublishedGuideBySlug(rawSlug: string) {
  await ensureStarterGuides();
  const decoded = safeDecodeSegment(rawSlug);
  if (!decoded) return null;

  const article = await prisma.guideArticle.findFirst({
    where: {
      slug: decoded,
      status: "published",
    },
  });
  return article;
}

export function estimateReadingMinutes(content: string): number {
  const words = String(content || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.min(30, Math.ceil(words / 180)));
}
