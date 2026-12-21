export interface IranProvinceData {
  name: string;
  capital: string;
  center: { lat: number; lng: number };
  cities: string[];
}

export const DEFAULT_PROVINCE = "تهران";
export const DEFAULT_CITY = "تهران";

/**
 * All 31 provinces of Iran with their counties and major cities (~460+ cities).
 */
export const IRAN_PROVINCES: IranProvinceData[] = [
  {
    name: "تهران",
    capital: "تهران",
    center: { lat: 35.6892, lng: 51.389 },
    cities: [
      "تهران",
      "اسلامشهر",
      "شهریار",
      "اندیشه",
      "قدس",
      "ملارد",
      "ورامین",
      "پاکدشت",
      "رباط‌کریم",
      "پرند",
      "پردیس",
      "بومهن",
      "رودهن",
      "دماوند",
      "فیروزکوه",
      "لواسان",
      "فشم",
      "شمیرانات",
      "ری",
      "قرچک",
      "پیشوا",
      "بهارستان",
      "نسیم‌شهر",
      "گلستان",
      "صباشهر",
      "چهاردانگه",
      "باقرشهر",
      "کهریزک",
      "حسن‌آباد",
      "صفادشت",
      "آبسرد",
      "کیلان",
      "شریف‌آباد"
    ]
  },
  {
    name: "البرز",
    capital: "کرج",
    center: { lat: 35.84, lng: 50.9391 },
    cities: [
      "کرج",
      "فردیس",
      "کمال‌شهر",
      "نظرآباد",
      "محمدشهر",
      "ماهدشت",
      "مشکین‌دشت",
      "هشتگرد",
      "شهر جدید مهستان",
      "اشتهارد",
      "چهارباغ",
      "طالقان",
      "گرمدره",
      "آسارا",
      "گلسار",
      "تنکمان",
      "کوهسار"
    ]
  },
  {
    name: "اصفهان",
    capital: "اصفهان",
    center: { lat: 32.6546, lng: 51.668 },
    cities: [
      "اصفهان",
      "کاشان",
      "خمینی‌شهر",
      "نجف‌آباد",
      "شاهین‌شهر",
      "شهرضا",
      "فولادشهر",
      "بهارستان",
      "مبارکه",
      "آران و بیدگل",
      "گلپایگان",
      "زرین‌شهر",
      "درچه",
      "فلاورجان",
      "لنجان",
      "سمیرم",
      "نائین",
      "نطنز",
      "اردستان",
      "خوانسار",
      "فریدن",
      "فریدون‌شهر",
      "چادگان",
      "تیران و کرون",
      "دهاقان",
      "برخوار",
      "دولت‌آباد",
      "خور و بیابانک",
      "بویین و میاندشت",
      "ورزنه",
      "کوهپایه",
      "مجلسی"
    ]
  },
  {
    name: "خراسان رضوی",
    capital: "مشهد",
    center: { lat: 36.2605, lng: 59.6168 },
    cities: [
      "مشهد",
      "نیشابور",
      "سبزوار",
      "تربت حیدریه",
      "قوچان",
      "کاشمر",
      "تربت جام",
      "تایباد",
      "چناران",
      "گلبهار",
      "شاندیز",
      "طرقبه",
      "سرخس",
      "گناباد",
      "فریمان",
      "درگز",
      "خواف",
      "بردسکن",
      "تایباد",
      "کلات",
      "خلیل‌آباد",
      "مه ولات",
      "بجستان",
      "رشتخوار",
      "باخرز",
      "زاوه",
      "جغتای",
      "جوین",
      "خوشاب",
      "داورزن",
      "فیروزه",
      "صالح‌آباد",
      "بینالود"
    ]
  },
  {
    name: "پارس",
    capital: "شیراز",
    center: { lat: 29.5918, lng: 52.5837 },
    cities: [
      "شیراز",
      "مرودشت",
      "جهرم",
      "فسا",
      "کازرون",
      "صدرا",
      "داراب",
      "فیروزآباد",
      "لار",
      "آباده",
      "نورآباد ممسنی",
      "نی‌ریز",
      "اقلید",
      "استهبان",
      "گراش",
      "زرقان",
      "کوار",
      "لامرد",
      "صفاشهر",
      "سروستان",
      "سپیدان",
      "ارسنجان",
      "خرامه",
      "خنج",
      "فراشبند",
      "قیر و کارزین",
      "مهر",
      "بوانات",
      "پاسارگاد",
      "خفر",
      "رستم",
      "اوز",
      "بیضا",
      "بختگان",
      "سرچهان"
    ]
  },
  {
    name: "آذربایجان شرقی",
    capital: "تبریز",
    center: { lat: 38.0962, lng: 46.2738 },
    cities: [
      "تبریز",
      "مراغه",
      "مرند",
      "اهر",
      "میانه",
      "بناب",
      "سهند",
      "سراب",
      "آذرشهر",
      "هادیشهر",
      "جلفا",
      "عجب‌شیر",
      "ملکان",
      "شبستر",
      "بستان‌آباد",
      "هشترود",
      "اسکو",
      "ایلخچی",
      "کلیبر",
      "هریس",
      "ورزقان",
      "خداآفرین",
      "چاراویماق",
      "هوراند",
      "صوفیان",
      "سردرود",
      "خسروشاه"
    ]
  },
  {
    name: "خوزستان",
    capital: "اهواز",
    center: { lat: 31.3183, lng: 48.6706 },
    cities: [
      "اهواز",
      "دزفول",
      "آبادان",
      "بندر ماهشهر",
      "اندیمشک",
      "خرمشهر",
      "بهبهان",
      "ایذه",
      "شوشتر",
      "مسجدسلیمان",
      "شوش",
      "بندر امام خمینی",
      "امیدیه",
      "رامهرمز",
      "شادگان",
      "سوسنگرد",
      "کارون",
      "باغ‌ملک",
      "رامشیر",
      "گتوند",
      "هندیجان",
      "لالی",
      "هویزه",
      "هفتکل",
      "حمیدیه",
      "باوی",
      "آغاجاری",
      "اندیکا",
      "کرخه",
      "دشت آزادگان"
    ]
  },
  {
    name: "مازندران",
    capital: "ساری",
    center: { lat: 36.5659, lng: 53.0586 },
    cities: [
      "ساری",
      "بابل",
      "آمل",
      "قائم‌شهر",
      "بهشهر",
      "چالوس",
      "نکا",
      "بابلسر",
      "تنکابن",
      "نوشهر",
      "رامسر",
      "فریدونکنار",
      "محمودآباد",
      "جویبار",
      "نور",
      "رویان",
      "ایزدشهر",
      "متل قو (سلمان‌شهر)",
      "عباس‌آباد",
      "کلاردشت",
      "سوادکوه",
      "زیرآب",
      "پل سفید",
      "گلوگاه",
      "میاندورود",
      "سیمرغ",
      "سرخرود",
      "چمستان",
      "کلارآباد"
    ]
  },
  {
    name: "گیلان",
    capital: "رشت",
    center: { lat: 37.2808, lng: 49.5832 },
    cities: [
      "رشت",
      "بندر انزلی",
      "لاهیجان",
      "لنگرود",
      "تالش",
      "آستارا",
      "صومعه‌سرا",
      "آستانه اشرفیه",
      "رودسر",
      "فومن",
      "خمام",
      "سیاهکل",
      "رضوانشهر",
      "ماسال",
      "شفت",
      "املش",
      "رودبار",
      "منجیل",
      "لوشان",
      "کلاچای",
      "چابکسر",
      "کیاشهر",
      "زیباکنار",
      "ماسوله"
    ]
  },
  {
    name: "قم",
    capital: "قم",
    center: { lat: 34.6416, lng: 50.8746 },
    cities: ["قم", "پردیسان", "قنوات", "جعفریه", "کهک", "دستجرد", "سلفچگان"]
  },
  {
    name: "کرمانشاه",
    capital: "کرمانشاه",
    center: { lat: 34.3142, lng: 47.065 },
    cities: [
      "کرمانشاه",
      "اسلام‌آباد غرب",
      "جوانرود",
      "کنگاور",
      "سرپل ذهاب",
      "سنقر",
      "هرسین",
      "صحنه",
      "پاوه",
      "روانسر",
      "گیلانغرب",
      "قصر شیرین",
      "تازه‌آباد (ثلاث باباجانی)",
      "دالاهو",
      "کرند غرب",
      "بیستون"
    ]
  },
  {
    name: "آذربایجان غربی",
    capital: "ارومیه",
    center: { lat: 37.5527, lng: 45.0761 },
    cities: [
      "ارومیه",
      "خوی",
      "بوکان",
      "مهاباد",
      "میاندوآب",
      "سلماس",
      "پیرانشهر",
      "نقده",
      "تکاب",
      "ماکو",
      "سردشت",
      "شاهین‌دژ",
      "اشنویه",
      "قره ضیاءالدین",
      "شوط",
      "چالدران",
      "پلدشت",
      "چایپاره",
      "باروق",
      "چهاربرج"
    ]
  },
  {
    name: "کرمان",
    capital: "کرمان",
    center: { lat: 30.2839, lng: 57.0834 },
    cities: [
      "کرمان",
      "سیرجان",
      "رفسنجان",
      "جیرفت",
      "بم",
      "زرند",
      "کهنوج",
      "شهربابک",
      "بافت",
      "بردسیر",
      "راور",
      "عنبرآباد",
      "منوجان",
      "رودبار جنوب",
      "قلعه گنج",
      "فهرج",
      "ریگان",
      "نرماشیر",
      "انار",
      "کوهبنان",
      "رابر",
      "ارزوئیه",
      "فاریاب",
      "ماهان"
    ]
  },
  {
    name: "سیستان و بلوچستان",
    capital: "زاهدان",
    center: { lat: 29.4963, lng: 60.8629 },
    cities: [
      "زاهدان",
      "زابل",
      "ایرانشهر",
      "چابهار",
      "سراوان",
      "خاش",
      "کنارک",
      "نیک‌شهر",
      "سرباز",
      "راسك",
      "زهک",
      "هیرمند",
      "هامون",
      "نیمروز",
      "دلگان",
      "فنوج",
      "مهرستان",
      "سیب و سوران",
      "میرجاوه",
      "قصرقند",
      "بمپور",
      "تفتان",
      "دشتیاری",
      "لاشار",
      "گلشن",
      "زرآباد"
    ]
  },
  {
    name: "همدان",
    capital: "همدان",
    center: { lat: 34.7989, lng: 48.515 },
    cities: [
      "همدان",
      "ملایر",
      "نهاوند",
      "اسدآباد",
      "تویسرکان",
      "بهار",
      "کبودرآهنگ",
      "رزن",
      "فامنین",
      "درگزین",
      "لالجین",
      "مریانج"
    ]
  },
  {
    name: "یزد",
    capital: "یزد",
    center: { lat: 31.8974, lng: 54.3569 },
    cities: [
      "یزد",
      "میبد",
      "اردکان",
      "بافق",
      "مهریز",
      "ابرکوه",
      "تفت",
      "اشکذر",
      "هرات (خاتم)",
      "بهاباد",
      "زارچ",
      "مروست",
      "حمیدیا",
      "شاهدیه"
    ]
  },
  {
    name: "هرمزگان",
    capital: "بندرعباس",
    center: { lat: 27.1865, lng: 56.2808 },
    cities: [
      "بندرعباس",
      "کیش",
      "قشم",
      "میناب",
      "بندر لنگه",
      "رودان",
      "بندر خمیر",
      "حاجی‌آباد",
      "بستک",
      "جاسک",
      "پارسیان",
      "سیریک",
      "بشاگرد",
      "ابوموسی",
      "درگهان",
      "کنگ"
    ]
  },
  {
    name: "اردبیل",
    capital: "اردبیل",
    center: { lat: 38.2498, lng: 48.2933 },
    cities: [
      "اردبیل",
      "پارس‌آباد",
      "مشگین‌شهر",
      "خلخال",
      "گرمی",
      "بیله‌سوار",
      "نمین",
      "جعفرآباد",
      "سرعین",
      "نیر",
      "کوثر (گیوی)",
      "اصلاندوز",
      "انگوت"
    ]
  },
  {
    name: "مرکزی",
    capital: "اراک",
    center: { lat: 34.0954, lng: 49.7013 },
    cities: [
      "اراک",
      "ساوه",
      "خمین",
      "محلات",
      "دلیجان",
      "شازند",
      "مهاجران",
      "تفرش",
      "آشتیان",
      "کمیجان",
      "خنداب",
      "فراهان",
      "زرندیه",
      "مأمونیه",
      "پرندک"
    ]
  },
  {
    name: "قزوین",
    capital: "قزوین",
    center: { lat: 36.2797, lng: 50.0049 },
    cities: [
      "قزوین",
      "الوند",
      "تاکستان",
      "محمدیه",
      "آبیک",
      "اقبالیه",
      "بوئین‌زهرا",
      "مهرگان",
      "بیدستان",
      "شال",
      "آوج",
      "آبگرم",
      "ضیاءآباد",
      "خرمدشت"
    ]
  },
  {
    name: "زنجان",
    capital: "زنجان",
    center: { lat: 36.6736, lng: 48.4787 },
    cities: [
      "زنجان",
      "ابهر",
      "خرمدره",
      "قیدار (خدابنده)",
      "هیدج",
      "صائین‌قلعه",
      "آب‌بر (طارم)",
      "سلطانیه",
      "ماهنشان",
      "زرین‌آباد (ایجرود)",
      "سجاس",
      "گرماب"
    ]
  },
  {
    name: "کردستان",
    capital: "سنندج",
    center: { lat: 35.3219, lng: 46.9862 },
    cities: [
      "سنندج",
      "سقز",
      "مریوان",
      "بانه",
      "قروه",
      "کامیاران",
      "بیجار",
      "دیواندره",
      "دهگلان",
      "سروآباد"
    ]
  },
  {
    name: "لرستان",
    capital: "خرم‌آباد",
    center: { lat: 33.4878, lng: 48.3558 },
    cities: [
      "خرم‌آباد",
      "بروجرد",
      "دورود",
      "کوهدشت",
      "الیگودرز",
      "نورآباد (دلفان)",
      "ازنا",
      "الشتر (سلسله)",
      "پلدختر",
      "چگنی",
      "رومشکان",
      "معمولان"
    ]
  },
  {
    name: "گلستان",
    capital: "گرگان",
    center: { lat: 36.8427, lng: 54.4439 },
    cities: [
      "گرگان",
      "گنبد کاووس",
      "بندر ترکمن",
      "علی‌آباد کتول",
      "آزادشهر",
      "کردکوی",
      "کلاله",
      "آق‌قلا",
      "مینودشت",
      "گالیکش",
      "بندر گز",
      "رامیان",
      "گمیشان",
      "مراوه‌تپه",
      "فاضل‌آباد"
    ]
  },
  {
    name: "بوشهر",
    capital: "بوشهر",
    center: { lat: 28.9234, lng: 50.8203 },
    cities: [
      "بوشهر",
      "برازجان (دشتستان)",
      "بندر گناوه",
      "بندر کنگان",
      "خورموج (دشتی)",
      "عسلویه",
      "جم",
      "بندر دیر",
      "عالی‌شهر",
      "اهرم (تنگستان)",
      "بندر دیلم",
      "چغادک",
      "کنگان",
      "خارگ",
      "نخل تقی"
    ]
  },
  {
    name: "چهارمحال و بختیاری",
    capital: "شهرکرد",
    center: { lat: 32.3256, lng: 50.8644 },
    cities: [
      "شهرکرد",
      "بروجن",
      "فرخ‌شهر",
      "فارسان",
      "لردگان",
      "هفشجان",
      "سامان",
      "بن",
      "کیار (شلمزار)",
      "اردل",
      "کوهرنگ (چلگرد)",
      "خانمیرزا",
      "فلارد",
      "فرخشهر"
    ]
  },
  {
    name: "سمنان",
    capital: "سمنان",
    center: { lat: 35.5769, lng: 53.3953 },
    cities: [
      "سمنان",
      "شاهرود",
      "دامغان",
      "گرمسار",
      "مهدی‌شهر",
      "شهمیرزاد",
      "ایوانکی",
      "سرخه",
      "میامی",
      "آرادان",
      "بسطام"
    ]
  },
  {
    name: "خراسان شمالی",
    capital: "بجنورد",
    center: { lat: 37.4747, lng: 57.329 },
    cities: [
      "بجنورد",
      "شیروان",
      "اسفراین",
      "آشخانه (مانه و سملقان)",
      "جاجرم",
      "فاروج",
      "گرمه",
      "راز و جرگلان",
      "بام و صفی‌آباد"
    ]
  },
  {
    name: "خراسان جنوبی",
    capital: "بیرجند",
    center: { lat: 32.8649, lng: 59.2262 },
    cities: [
      "بیرجند",
      "قائن (قائنات)",
      "طبس",
      "فردوس",
      "نهبندان",
      "بشرویه",
      "سرایان",
      "سربیشه",
      "درمیان (اسدیه)",
      "خوسف",
      "زیرکوه (حاجی‌آباد)"
    ]
  },
  {
    name: "کهگیلویه و بویراحمد",
    capital: "یاسوج",
    center: { lat: 30.6684, lng: 51.588 },
    cities: [
      "یاسوج",
      "دوگنبدان (گچساران)",
      "دهدشت (کهگیلویه)",
      "سی‌سخت (دنا)",
      "لیکک (بهمئی)",
      "چرام",
      "باشت",
      "لنده",
      "مارگون"
    ]
  },
  {
    name: "ایلام",
    capital: "ایلام",
    center: { lat: 33.6374, lng: 46.4227 },
    cities: [
      "ایلام",
      "دهلران",
      "ایوان",
      "آبدانان",
      "دره‌شهر",
      "مهران",
      "سرابله (چرداول)",
      "بدره",
      "ملکشاهی",
      "سیروان",
      "چوار",
      "هلیلان"
    ]
  }
];

/**
 * Exact city center coordinates for major Iranian cities (beyond provincial capitals).
 */
export const IRAN_CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  تهران: { lat: 35.6892, lng: 51.389 },
  کرج: { lat: 35.84, lng: 50.9391 },
  اصفهان: { lat: 32.6546, lng: 51.668 },
  مشهد: { lat: 36.2605, lng: 59.6168 },
  شیراز: { lat: 29.5918, lng: 52.5837 },
  تبریز: { lat: 38.0962, lng: 46.2738 },
  اهواز: { lat: 31.3183, lng: 48.6706 },
  قم: { lat: 34.6416, lng: 50.8746 },
  کرمانشاه: { lat: 34.3142, lng: 47.065 },
  ارومیه: { lat: 37.5527, lng: 45.0761 },
  رشت: { lat: 37.2808, lng: 49.5832 },
  زاهدان: { lat: 29.4963, lng: 60.8629 },
  همدان: { lat: 34.7989, lng: 48.515 },
  کرمان: { lat: 30.2839, lng: 57.0834 },
  یزد: { lat: 31.8974, lng: 54.3569 },
  اردبیل: { lat: 38.2498, lng: 48.2933 },
  بندرعباس: { lat: 27.1865, lng: 56.2808 },
  کیش: { lat: 26.5578, lng: 53.9801 },
  قشم: { lat: 26.9581, lng: 56.2719 },
  اراک: { lat: 34.0954, lng: 49.7013 },
  قزوین: { lat: 36.2797, lng: 50.0049 },
  زنجان: { lat: 36.6736, lng: 48.4787 },
  سنندج: { lat: 35.3219, lng: 46.9862 },
  خرم‌آباد: { lat: 33.4878, lng: 48.3558 },
  گرگان: { lat: 36.8427, lng: 54.4439 },
  ساری: { lat: 36.5659, lng: 53.0586 },
  بابل: { lat: 36.5513, lng: 52.679 },
  آمل: { lat: 36.4696, lng: 52.3507 },
  چالوس: { lat: 36.655, lng: 51.4204 },
  نوشهر: { lat: 36.649, lng: 51.4962 },
  رامسر: { lat: 36.9268, lng: 50.6431 },
  لاهیجان: { lat: 37.2071, lng: 50.0039 },
  "بندر انزلی": { lat: 37.473, lng: 49.4622 },
  بوشهر: { lat: 28.9234, lng: 50.8203 },
  شهرکرد: { lat: 32.3256, lng: 50.8644 },
  سمنان: { lat: 35.5769, lng: 53.3953 },
  شاهرود: { lat: 36.4182, lng: 54.9763 },
  بجنورد: { lat: 37.4747, lng: 57.329 },
  بیرجند: { lat: 32.8649, lng: 59.2262 },
  یاسوج: { lat: 30.6684, lng: 51.588 },
  ایلام: { lat: 33.6374, lng: 46.4227 },
  کاشان: { lat: 33.985, lng: 51.41 },
  نیشابور: { lat: 36.2133, lng: 58.7958 },
  سبزوار: { lat: 36.2126, lng: 57.6819 },
  پردیس: { lat: 35.741, lng: 51.805 },
  پرند: { lat: 35.489, lng: 50.974 },
  اندیشه: { lat: 35.687, lng: 51.018 },
  شهریار: { lat: 35.659, lng: 51.059 },
  اسلامشهر: { lat: 35.552, lng: 51.235 },
  ورامین: { lat: 35.324, lng: 51.646 },
  دماوند: { lat: 35.718, lng: 52.065 },
  لواسان: { lat: 35.821, lng: 51.629 },
  فردیس: { lat: 35.724, lng: 50.988 },
  دزفول: { lat: 32.383, lng: 48.401 },
  آبادان: { lat: 30.339, lng: 48.304 },
  بروجرد: { lat: 33.897, lng: 48.751 },
  مراغه: { lat: 37.392, lng: 46.239 },
  سیرجان: { lat: 29.451, lng: 55.681 },
  رفسنجان: { lat: 30.406, lng: 55.993 },
  چابهار: { lat: 25.291, lng: 60.643 }
};

/**
 * Curated popular neighborhoods for major Iranian cities (Tehran uses its dedicated 22-district catalog).
 */
export const MAJOR_CITY_NEIGHBORHOODS: Record<string, string[]> = {
  مشهد: [
    "وکیل‌آباد",
    "احمدآباد",
    "سجاد",
    "هاشمیه",
    "الهیه",
    "قاسم‌آباد",
    "کوهسنگی",
    "معلم",
    "امامت",
    "فرامرز عباسی",
    "ملک‌آباد",
    "آب و برق",
    "صیاد شیرازی",
    "پیروزی",
    "فلسطین",
    "طبرسی",
    "خیام",
    "دانشجو",
    "هفت تیر",
    "بلوار سجاد"
  ],
  اصفهان: [
    "مرداویج",
    "چهارباغ بالا",
    "جلفا",
    "هزارجریب",
    "شیخ صدوق",
    "آبشار",
    "مشتاق",
    "میر",
    "سپاهان‌شهر",
    "ملک‌شهر",
    "خانه اصفهان",
    "نظر شرقی و غربی",
    "حکیم نظامی",
    "آپادانا",
    "بزرگمهر",
    "رباط",
    "جی",
    "دروازه شیراز"
  ],
  شیراز: [
    "معالی‌آباد",
    "قدوسی غربی",
    "قدوسی شرقی",
    "فرهنگ‌شهر",
    "قصرالدشت",
    "ستارخان",
    "عفیف‌آباد",
    "ارم",
    "مالی‌آباد",
    "تاچارا",
    "زرهی",
    "چمران",
    "بهشتی",
    "بعثت",
    "صدرا",
    "گلستان",
    "اطلسی",
    "زند"
  ],
  تبریز: [
    "ولیعصر",
    "ائل‌گلی",
    "رشدیه",
    "زعفرانیه",
    "فرشته",
    "آبرسان",
    "باغمیشه",
    "نصر",
    "مرزداران",
    "ائلار",
    "منظریه",
    "شهناز",
    "نصف راه",
    "یاغچیان",
    "خاوران",
    "اندیشه تبریز"
  ],
  کرج: [
    "گوهردشت",
    "عظیمیه",
    "جهانشهر",
    "مهرشهر",
    "مهرویلا",
    "گلشهر",
    "درختی",
    "دهقان‌ویلا",
    "باغستان",
    "شاهین‌ویلا",
    "مصباح",
    "حصارک",
    "فاز ۴ مهرشهر",
    "کیانمهر",
    "بنفشه"
  ],
  اهواز: [
    "کیانپارس",
    "کیان‌آباد",
    "زیتون کارمندی",
    "گلستان",
    "پادادشهر",
    "کوروش",
    "امانیه",
    "کمپلو",
    "ملی‌راه",
    "مهرشهر اهواز",
    "کیان‌شهر",
    "فرهنگ‌شهر"
  ],
  رشت: [
    "گلسار",
    "منظریه",
    "معلم",
    "بلوار گیلان",
    "دیلمان",
    "مطهری",
    "بیستون",
    "لاکان",
    "قلی‌پور",
    "رشتیان",
    "سبزه‌میدان",
    "بلوار انصاری"
  ],
  قم: [
    "سالاریه",
    "زنبیل‌آباد",
    "صفاشهر",
    "باجک",
    "بلوار امین",
    "بنیاد",
    "پردیسان",
    "دور شهر",
    "انسجام",
    "بلوار جمهوری",
    "عطاران",
    "شهرک قدس قم"
  ],
  کرمانشاه: [
    "نوبهار",
    "گلستان",
    "الهیه",
    "کسری",
    "۲۲ بهمن",
    "فرهنگیان فاز ۱ و ۲",
    "کارمندان",
    "مسکن",
    "تعاون",
    "فردوسی",
    "بهار"
  ],
  ارومیه: [
    "بهداری",
    "حسنی",
    "استادان",
    "آزادگان",
    "سعدی",
    "مولوی",
    "شیخ تپه",
    "مخابرات",
    "گلسار",
    "امامت",
    "دانشکده"
  ],
  یزد: [
    "صفائیه",
    "اطلسی",
    "آزادشهر",
    "کاشانی",
    "بلوار جمهوری",
    "امام‌شهر",
    "تیمسار فلاحی",
    "ملاصدرا",
    "بلوار دانشجو",
    "رحمت‌آباد"
  ],
  کرمان: [
    "هزار و یک شب",
    "جمهوری",
    "هوانیروز",
    "آزادی",
    "شفا",
    "الماس",
    "بهشتی",
    "بلوار جهاد",
    "پارادیس",
    "بلوار حمزه"
  ],
  همدان: [
    "سعیدیه",
    "اعتمادیه",
    "استادان",
    "متخصصین",
    "فرهنگ",
    "مهدیه",
    "میدان دانشگاه",
    "بعثت",
    "شهرک مدنی",
    "هنرستان"
  ],
  بندرعباس: [
    "گلشهر شمالی",
    "گلشهر جنوبی",
    "رسالت شمالی",
    "داماهی",
    "سورو",
    "آزادگان",
    "دانشگاه",
    "ساحلی",
    "فروزان",
    "چهارراه مرادی"
  ],
  کیش: [
    "صدف",
    "نوبنیاد",
    "مرجان",
    "دامون",
    "میرداماد",
    "فاز F",
    "فاز G",
    "مرکز شهر کیش",
    "ساحل مرجان",
    "اسکله تفریحی"
  ],
  ساری: [
    "فرهنگ",
    "پیوندی",
    "بلوار خزر",
    "پانزده خرداد",
    "امیرمازندرانی",
    "قارن",
    "فرح‌آباد",
    "میارکلا",
    "بلوار آزادی"
  ],
  گرگان: [
    "ناهارخوران",
    "عدالت",
    "صیاد شیرازی",
    "گلشهر",
    "شالیکوبی",
    "انجیراب",
    "ملل",
    "جانبازان"
  ],
  قزوین: [
    "پونک قزوین",
    "مینودر",
    "نوروزیان",
    "دانشگاه",
    "خیام",
    "ملاصدرا",
    "فردوسی",
    "فلسطین"
  ],
  اراک: [
    "جهانپناه",
    "خرم",
    "ملک",
    "عباس‌آباد",
    "هپکو",
    "گردو",
    "شهرک صنعتی",
    "امیرکبیر"
  ],
  زنجان: [
    "انصاریه",
    "اعتمادیه",
    "گلشهر کاظمیه",
    "پونک زنجان",
    "کوچمشکی",
    "سعدی",
    "کارمندان"
  ],
  اردبیل: [
    "حافظ",
    "کارشناسان",
    "شهرک آزادی",
    "شوراییل",
    "عطایی",
    "سعدی",
    "نادری"
  ],
  سنندج: [
    "مبارک‌آباد",
    "آبیدر",
    "بهاران",
    "پاسداران",
    "شهرک سعدی",
    "شالمان",
    "فیض‌آباد"
  ],
  خرم‌آباد: [
    "کیو",
    "علوی",
    "گلدشت",
    "مطهری",
    "شریعتی",
    "انقلاب",
    "قاضی‌آباد"
  ],
  بوشهر: [
    "عاشوری",
    "سنگی",
    "بهمنی",
    "تنگک",
    "باغ زهرا",
    "صلح‌آباد",
    "ریشهر"
  ],
  زاهدان: [
    "زیباشهر",
    "دانشگاه",
    "معلم",
    "بلوار پرستار",
    "بزرگمهر",
    "امیرالمومنین",
    "جمهوری"
  ],
  پردیس: [
    "فاز ۱",
    "فاز ۲",
    "فاز ۳",
    "فاز ۴",
    "فاز ۵",
    "فاز ۸",
    "فاز ۹",
    "فاز ۱۱"
  ],
  پرند: [
    "فاز ۰",
    "فاز ۱",
    "فاز ۲",
    "فاز ۳",
    "فاز ۴",
    "فاز ۵",
    "فاز ۶"
  ],
  اندیشه: ["فاز ۱", "فاز ۲", "فاز ۳", "فاز ۴", "فاز ۵"]
};

export function getCitiesByProvince(provinceName: string): string[] {
  const found = IRAN_PROVINCES.find((p) => p.name === provinceName);
  return found ? Array.from(new Set(found.cities)) : IRAN_PROVINCES[0].cities;
}

export function getProvinceByCity(cityName: string): string {
  const found = IRAN_PROVINCES.find((p) => p.cities.includes(cityName));
  return found ? found.name : DEFAULT_PROVINCE;
}

export function getCityCenter(provinceName?: string, cityName?: string): { lat: number; lng: number } {
  if (cityName && IRAN_CITY_CENTERS[cityName]) {
    return IRAN_CITY_CENTERS[cityName];
  }
  const prov = IRAN_PROVINCES.find((p) => p.name === provinceName);
  if (prov) return prov.center;
  if (cityName) {
    const byCity = IRAN_PROVINCES.find((p) => p.cities.includes(cityName));
    if (byCity) return byCity.center;
  }
  return IRAN_PROVINCES[0].center;
}

export function isValidIranProvinceCity(province: string, city: string): boolean {
  const prov = IRAN_PROVINCES.find((p) => p.name === province);
  if (!prov) return false;
  return prov.cities.includes(city);
}

/**
 * Converts Persian/Arabic digits to ASCII digits and strips whitespace/dashes.
 * Supports 09XXXXXXXXX, +989XXXXXXXXX, 00989XXXXXXXXX, 989XXXXXXXXX -> 09XXXXXXXXX.
 */
export function normalizeIranMobile(raw: string): string {
  const ascii = raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\s\-_()]/g, "")
    .trim();

  if (/^\+989\d{9}$/.test(ascii)) return `0${ascii.slice(3)}`;
  if (/^00989\d{9}$/.test(ascii)) return `0${ascii.slice(4)}`;
  if (/^989\d{9}$/.test(ascii)) return `0${ascii.slice(2)}`;
  return ascii;
}

export function isValidIranMobile(raw: string): boolean {
  const input = String(raw || "").trim();
  if (!input || input.includes("@")) return false;
  const normalized = normalizeIranMobile(input);
  if (!/^09\d{9}$/.test(normalized)) return false;

  // Enforce real Iranian mobile operator prefixes
  const p = Number(normalized.slice(1, 4));
  const validOperator =
    (p >= 910 && p <= 919) ||
    (p >= 990 && p <= 996) ||
    (p >= 900 && p <= 905) ||
    p === 930 ||
    p === 933 ||
    (p >= 935 && p <= 939) ||
    p === 941 ||
    (p >= 920 && p <= 923) ||
    p === 998 ||
    p === 999 ||
    p === 932 ||
    p === 934;
  if (!validOperator) return false;

  // Reject obvious dummy/fake patterns
  const subscriber = normalized.slice(1);
  const tail = subscriber.slice(3);
  if (
    /^9(\d)\1{8}$/.test(subscriber) ||
    /^9\d(\d)\1{7}$/.test(subscriber) ||
    /(\d)\1{5,}/.test(tail) ||
    subscriber.slice(1) === "123456789" ||
    subscriber.slice(1) === "987654321" ||
    [
      "1234567",
      "2345678",
      "3456789",
      "0123456",
      "7654321",
      "9876543",
      "8765432",
      "6543210"
    ].includes(tail) ||
    /^(\d)(\d)\1\2\1\2\1$/.test(tail)
  ) {
    return false;
  }

  return true;
}

export const POPULAR_IRAN_CITIES: Array<{ province: string; city: string }> = [
  { province: "تهران", city: "تهران" },
  { province: "خراسان رضوی", city: "مشهد" },
  { province: "اصفهان", city: "اصفهان" },
  { province: "پارس", city: "شیراز" },
  { province: "آذربایجان شرقی", city: "تبریز" },
  { province: "البرز", city: "کرج" },
  { province: "گیلان", city: "رشت" },
  { province: "خوزستان", city: "اهواز" },
  { province: "قم", city: "قم" },
  { province: "هرمزگان", city: "کیش" },
  { province: "مازندران", city: "ساری" },
  { province: "یزد", city: "یزد" }
];

function normalizePersianSearch(text: string): string {
  return text
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Live search across all 31 provinces and 460+ Iranian cities/counties.
 */
export function searchIranCities(
  query: string,
  limit = 16
): Array<{ province: string; city: string }> {
  const q = normalizePersianSearch(query);
  if (!q) return POPULAR_IRAN_CITIES.slice(0, limit);

  const exactStarts: Array<{ province: string; city: string }> = [];
  const partialMatches: Array<{ province: string; city: string }> = [];
  const seen = new Set<string>();

  for (const prov of IRAN_PROVINCES) {
    const provNorm = normalizePersianSearch(prov.name);
    for (const city of prov.cities) {
      const key = `${prov.name}|${city}`;
      if (seen.has(key)) continue;
      const cityNorm = normalizePersianSearch(city);

      if (cityNorm.startsWith(q)) {
        seen.add(key);
        exactStarts.push({ province: prov.name, city });
      } else if (cityNorm.includes(q) || provNorm.includes(q)) {
        seen.add(key);
        partialMatches.push({ province: prov.name, city });
      }
    }
  }

  return [...exactStarts, ...partialMatches].slice(0, limit);
}

export function isInsideIranBounds(lat: number, lng: number): boolean {
  return lat >= 24.5 && lat <= 40.2 && lng >= 43.5 && lng <= 64.0;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Exact Haversine nearest-city matcher across all Iranian cities & provincial capitals.
 */
export function findNearestIranCity(
  lat: number,
  lng: number
): { province: string; city: string; distanceKm: number; insideIran: boolean } {
  const insideIran = isInsideIranBounds(lat, lng);
  let best = {
    province: DEFAULT_PROVINCE,
    city: DEFAULT_CITY,
    distanceKm: Number.POSITIVE_INFINITY
  };

  // 1. Check all explicit city coordinate entries
  for (const [cityName, coords] of Object.entries(IRAN_CITY_CENTERS)) {
    const dist = haversineKm(lat, lng, coords.lat, coords.lng);
    if (dist < best.distanceKm) {
      best = {
        province: getProvinceByCity(cityName),
        city: cityName,
        distanceKm: dist
      };
    }
  }

  // 2. Also check all 31 provincial capitals
  for (const prov of IRAN_PROVINCES) {
    const dist = haversineKm(lat, lng, prov.center.lat, prov.center.lng);
    if (dist < best.distanceKm) {
      best = {
        province: prov.name,
        city: prov.capital,
        distanceKm: dist
      };
    }
  }

  return {
    ...best,
    distanceKm: Math.round(best.distanceKm * 10) / 10,
    insideIran
  };
}

const GEOIP_ENGLISH_TO_IRAN: Array<{
  keywords: string[];
  province: string;
  city: string;
}> = [
  { keywords: ["tehran", "تهران"], province: "تهران", city: "تهران" },
  { keywords: ["karaj", "alborz", "کرج", "البرز"], province: "البرز", city: "کرج" },
  { keywords: ["mashhad", "mashad", "razavi khorasan", "مشهد"], province: "خراسان رضوی", city: "مشهد" },
  { keywords: ["isfahan", "esfahan", "اصفهان"], province: "اصفهان", city: "اصفهان" },
  { keywords: ["shiraz", "fars", "pars", "شیراز", "پارس", "فارس"], province: "پارس", city: "شیراز" },
  { keywords: ["tabriz", "east azerbaijan", "تبریز"], province: "آذربایجان شرقی", city: "تبریز" },
  { keywords: ["ahvaz", "ahwaz", "khuzestan", "اهواز"], province: "خوزستان", city: "اهواز" },
  { keywords: ["qom", "ghom", "قم"], province: "قم", city: "قم" },
  { keywords: ["kermanshah", "کرمانشاه"], province: "کرمانشاه", city: "کرمانشاه" },
  { keywords: ["urmia", "orumiyeh", "orumiye", "west azerbaijan", "ارومیه"], province: "آذربایجان غربی", city: "ارومیه" },
  { keywords: ["rasht", "gilan", "رشت"], province: "گیلان", city: "رشت" },
  { keywords: ["zahedan", "sistan", "زاهدان"], province: "سیستان و بلوچستان", city: "زاهدان" },
  { keywords: ["hamadan", "hamedan", "همدان"], province: "همدان", city: "همدان" },
  { keywords: ["kerman", "کرمان"], province: "کرمان", city: "کرمان" },
  { keywords: ["yazd", "یزد"], province: "یزد", city: "یزد" },
  { keywords: ["ardabil", "ardebil", "اردبیل"], province: "اردبیل", city: "اردبیل" },
  { keywords: ["bandar abbas", "hormozgan", "بندرعباس"], province: "هرمزگان", city: "بندرعباس" },
  { keywords: ["kish", "کیش"], province: "هرمزگان", city: "کیش" },
  { keywords: ["qeshm", "قشم"], province: "هرمزگان", city: "قشم" },
  { keywords: ["arak", "markazi", "اراک"], province: "مرکزی", city: "اراک" },
  { keywords: ["qazvin", "قزوین"], province: "قزوین", city: "قزوین" },
  { keywords: ["zanjan", "زنجان"], province: "زنجان", city: "زنجان" },
  { keywords: ["sanandaj", "kurdistan", "سنندج"], province: "کردستان", city: "سنندج" },
  { keywords: ["khorramabad", "lorestan", "خرم‌آباد", "خرم آباد"], province: "لرستان", city: "خرم‌آباد" },
  { keywords: ["gorgan", "golestan", "گرگان"], province: "گلستان", city: "گرگان" },
  { keywords: ["sari", "mazandaran", "ساری"], province: "مازندران", city: "ساری" },
  { keywords: ["babol", "بابل"], province: "مازندران", city: "بابل" },
  { keywords: ["amol", "آمل"], province: "مازندران", city: "آمل" },
  { keywords: ["bushehr", "بوشهر"], province: "بوشهر", city: "بوشهر" },
  { keywords: ["shahrekord", "shahr-e kord", "chaharmahal", "شهرکرد"], province: "چهارمحال و بختیاری", city: "شهرکرد" },
  { keywords: ["semnan", "سمنان"], province: "سمنان", city: "سمنان" },
  { keywords: ["bojnord", "bojnurd", "north khorasan", "بجنورد"], province: "خراسان شمالی", city: "بجنورد" },
  { keywords: ["birjand", "south khorasan", "بیرجند"], province: "خراسان جنوبی", city: "بیرجند" },
  { keywords: ["yasuj", "yasouj", "kohgiluyeh", "یاسوج"], province: "کهگیلویه و بویراحمد", city: "یاسوج" },
  { keywords: ["ilam", "ایلام"], province: "ایلام", city: "ایلام" },
  { keywords: ["kashan", "کاشان"], province: "اصفهان", city: "کاشان" },
  { keywords: ["neyshabur", "nishapur", "نیشابور"], province: "خراسان رضوی", city: "نیشابور" },
  { keywords: ["dezful", "دزفول"], province: "خوزستان", city: "دزفول" },
  { keywords: ["abadan", "آبادان"], province: "خوزستان", city: "آبادان" },
  { keywords: ["chabahar", "چابهار"], province: "سیستان و بلوچستان", city: "چابهار" }
];

/**
 * Maps GeoIP or Nominatim city/region text (English or Persian) into our canonical Iranian province/city.
 */
export function matchGeoIpToIranCity(
  cityRaw?: string | null,
  regionRaw?: string | null
): { province: string; city: string } | null {
  const c = normalizePersianSearch(cityRaw || "");
  const r = normalizePersianSearch(regionRaw || "");

  // 1. Direct Persian match across all 460+ cities
  if (c) {
    for (const prov of IRAN_PROVINCES) {
      for (const cityName of prov.cities) {
        const cn = normalizePersianSearch(cityName);
        if (cn === c || c.includes(cn)) {
          return { province: prov.name, city: cityName };
        }
      }
    }
  }

  // 2. English/Persian alias map
  for (const entry of GEOIP_ENGLISH_TO_IRAN) {
    if (c && entry.keywords.some((kw) => c.includes(kw))) {
      return { province: entry.province, city: entry.city };
    }
  }
  for (const entry of GEOIP_ENGLISH_TO_IRAN) {
    if (r && entry.keywords.some((kw) => r.includes(kw))) {
      return { province: entry.province, city: entry.city };
    }
  }

  // 3. Direct Persian province fallback
  if (r) {
    for (const prov of IRAN_PROVINCES) {
      const pn = normalizePersianSearch(prov.name);
      if (r.includes(pn)) {
        return { province: prov.name, city: prov.capital };
      }
    }
  }

  return null;
}

export interface ProvinceHeroArtwork {
  src: string;
  alt: string;
  landmark: string;
  ready: boolean;
}

const DEFAULT_HERO_ARTWORK: ProvinceHeroArtwork = {
  src: "/tehran-night-hero.jpg",
  alt: "نمای هنری شبانه تهران با برج میلاد و رشته‌کوه البرز",
  landmark: "برج میلاد، رشته‌کوه البرز و اتوبان‌های شبانه",
  ready: true
};

/**
 * Unique night-hero background artwork mapping for all 31 Iranian provinces.
 * Provinces whose custom illustration is not yet generated safely fall back
 * to the default Tehran night artwork so there are never broken images.
 */
export const PROVINCE_HERO_IMAGES: Record<string, ProvinceHeroArtwork> = {
  "تهران": DEFAULT_HERO_ARTWORK,
  "پارس": {
    src: "/province-heroes/pars.jpg",
    alt: "نمای هنری شبانه استان پارس با تخت جمشید و آرامگاه کوروش بزرگ در پاسارگاد",
    landmark: "تخت جمشید (پرسپولیس) و آرامگاه کوروش بزرگ در پاسارگاد",
    ready: true
  },
  "خراسان رضوی": {
    src: "/province-heroes/khorasan-razavi.jpg",
    alt: "نمای هنری شبانه خراسان رضوی با آرامگاه عمر خیام نیشابور زیر آسمان کهکشانی",
    landmark: "آرامگاه عمر خیام نیشابور زیر آسمان کهکشانی",
    ready: true
  },
  "اصفهان": {
    src: "/province-heroes/isfahan.jpg",
    alt: "نمای هنری شبانه اصفهان با سی‌وسه‌پل و پل خواجو روی زاینده‌رود",
    landmark: "سی‌وسه‌پل و پل خواجو روی زاینده‌رود با نورپردازی طلایی شب",
    ready: true
  },
  "البرز": {
    src: "/province-heroes/alborz.jpg",
    alt: "نمای هنری شبانه البرز با سد امیرکبیر کرج، جاده چالوس و قله‌های برفی البرز",
    landmark: "سد امیرکبیر (کرج)، جاده چالوس و قله‌های برفی البرز",
    ready: true
  },
  "آذربایجان شرقی": {
    src: "/province-heroes/east-azerbaijan.jpg",
    alt: "نمای هنری شبانه آذربایجان شرقی با عمارت ساعت شهرداری تبریز",
    landmark: "عمارت ساعت شهرداری تبریز و افق شبانه شهر",
    ready: true
  },
  "آذربایجان غربی": {
    src: "/province-heroes/west-azerbaijan.jpg",
    alt: "نمای هنری شبانه آذربایجان غربی با پل میان‌گذر و دریاچه ارومیه",
    landmark: "پل میان‌گذر و دریاچه ارومیه زیر آسمان پرستاره",
    ready: true
  },
  "گیلان": {
    src: "/province-heroes/gilan.jpg",
    alt: "نمای هنری شبانه گیلان با روستای پلکانی ماسوله در شب مه‌آلود",
    landmark: "روستای پلکانی ماسوله با پنجره‌های روشن در شب مه‌آلود",
    ready: true
  },
  "مازندران": {
    src: "/province-heroes/mazandaran.jpg",
    alt: "نمای هنری شبانه مازندران — ساحل شبانه خزر و جنگل‌های ابر هیرکانی",
    landmark: "ساحل شبانه خزر و جنگل‌های ابر هیرکانی",
    ready: true
  },
  "گلستان": {
    src: "/province-heroes/golestan.jpg",
    alt: "نمای هنری شبانه گلستان — برج آجری گنبد قابوس و جنگل ناهارخوران",
    landmark: "برج آجری گنبد قابوس و جنگل ناهارخوران",
    ready: true
  },
  "خوزستان": {
    src: "/province-heroes/khuzestan.jpg",
    alt: "نمای هنری شبانه خوزستان — پل سفید اهواز روی کارون",
    landmark: "پل سفید (پل معلق اهواز) روی کارون با انعکاس نور طلایی",
    ready: true
  },
  "قم": {
    src: "/province-heroes/qom.jpg",
    alt: "نمای هنری شبانه قم — کاروانسرای تاریخی دیر گچین و دریاچه نمک حوض سلطان",
    landmark: "کاروانسرای تاریخی دیر گچین و دریاچه نمک حوض سلطان",
    ready: true
  },
  "کرمانشاه": {
    src: "/province-heroes/kermanshah.jpg",
    alt: "نمای هنری شبانه کرمانشاه — ستون‌های باستانی معبد آناهیتا در کنگاور",
    landmark: "ستون‌های باستانی معبد آناهیتا در کنگاور",
    ready: true
  },
  "کرمان": {
    src: "/province-heroes/kerman.jpg",
    alt: "نمای هنری شبانه کرمان — ارگ تاریخی بم و کلوت‌های شهداد",
    landmark: "ارگ تاریخی بم و کلوت‌های افسانه‌ای شهداد زیر کهکشان کویر لوت",
    ready: true
  },
  "یزد": {
    src: "/province-heroes/yazd.jpg",
    alt: "نمای هنری شبانه یزد — بافت تاریخی بادگیرهای خشتی و باغ دولت‌آباد",
    landmark: "بافت تاریخی بادگیرهای خشتی یزد و باغ دولت‌آباد",
    ready: true
  },
  "هرمزگان": {
    src: "/province-heroes/hormozgan.jpg",
    alt: "نمای هنری شبانه هرمزگان — ساحل شبانه خلیج پارس و کشتی یونانی کیش",
    landmark: "ساحل شبانه خلیج پارس و کشتی یونانی کیش",
    ready: true
  },
  "بوشهر": {
    src: "/province-heroes/bushehr.jpg",
    alt: "نمای هنری شبانه بوشهر — عمارت‌های ساحلی بافت قدیم بوشهر و خلیج پارس",
    landmark: "عمارت‌های ساحلی بافت قدیم بوشهر با پنجره‌های رنگی و لنج‌ها روی خلیج پارس",
    ready: true
  },
  "سیستان و بلوچستان": {
    src: "/province-heroes/sistan-baluchestan.jpg",
    alt: "نمای هنری شبانه سیستان و بلوچستان — قله تفتان و قلعه تاریخی ناصری",
    landmark: "قله آتشفشانی تفتان و قلعه تاریخی ناصری",
    ready: true
  },
  "همدان": {
    src: "/province-heroes/hamedan.jpg",
    alt: "نمای هنری شبانه همدان — آرامگاه بوعلی‌سینا و رشته‌کوه الوند",
    landmark: "آرامگاه بوعلی‌سینا با نورپردازی طلایی و رشته‌کوه الوند",
    ready: true
  },
  "اردبیل": {
    src: "/province-heroes/ardabil.jpg",
    alt: "نمای هنری شبانه اردبیل — دریاچه شورابیل و انعکاس قله سبلان",
    landmark: "دریاچه شورابیل با انعکاس قله سبلان در شب",
    ready: true
  },
  "مرکزی": {
    src: "/province-heroes/markazi.jpg",
    alt: "نمای هنری شبانه مرکزی — ستون‌های باستانی خورهه محلات",
    landmark: "ستون‌های باستانی خورهه محلات و کوهستان سرچشمه",
    ready: true
  },
  "قزوین": {
    src: "/province-heroes/qazvin.jpg",
    alt: "نمای هنری شبانه قزوین — قلعه افسانه‌ای الموت بر فراز کوهستان پرستاره",
    landmark: "قلعه افسانه‌ای الموت بر فراز کوهستان پرستاره",
    ready: true
  },
  "زنجان": {
    src: "/province-heroes/zanjan.jpg",
    alt: "نمای هنری شبانه زنجان — عمارت تاریخی رختشوی‌خانه و کوه‌های آلاداغ‌لار",
    landmark: "عمارت تاریخی رختشوی‌خانه و کوه‌های رنگین‌کمانی آلاداغ‌لار",
    ready: true
  },
  "کردستان": {
    src: "/province-heroes/kurdistan.jpg",
    alt: "نمای هنری شبانه کردستان — روستای پلکانی اورامانات در شب",
    landmark: "روستای پلکانی اورامانات با پنجره‌های طلایی در شب",
    ready: true
  },
  "لرستان": {
    src: "/province-heroes/lorestan.jpg",
    alt: "نمای هنری شبانه لرستان — قلعه فلک‌الافلاک خرم‌آباد در شب",
    landmark: "قلعه باشکوه فلک‌الافلاک خرم‌آباد بر فراز تپه با نورپردازی شب",
    ready: true
  },
  "چهارمحال و بختیاری": {
    src: "/province-heroes/chaharmahal-bakhtiari.jpg",
    alt: "نمای هنری شبانه چهارمحال و بختیاری — پل زمان‌خان و قله‌های زردکوه",
    landmark: "پل تاریخی زمان‌خان روی زاینده‌رود و قله‌های برفی زردکوه",
    ready: true
  },
  "سمنان": {
    src: "/province-heroes/semnan.jpg",
    alt: "نمای هنری شبانه سمنان — دروازه ارگ سمنان و جنگل ابر شاهرود",
    landmark: "دروازه ارگ تاریخی سمنان و جنگل ابر شاهرود زیر آسمان پرستاره",
    ready: true
  },
  "خراسان شمالی": {
    src: "/province-heroes/north-khorasan.jpg",
    alt: "نمای هنری شبانه خراسان شمالی — عمارت آینه‌خانه مفخم بجنورد و آلاداغ",
    landmark: "عمارت آینه‌خانه مفخم بجنورد و کوهستان آلاداغ",
    ready: true
  },
  "خراسان جنوبی": {
    src: "/province-heroes/south-khorasan.jpg",
    alt: "نمای هنری شبانه خراسان جنوبی — باغ اکبریه و قلعه بیرجند",
    landmark: "باغ تاریخی اکبریه بیرجند (ثبت جهانی یونسکو) و قلعه بیرجند",
    ready: true
  },
  "کهگیلویه و بویراحمد": {
    src: "/province-heroes/kohgiluyeh-boyer-ahmad.jpg",
    alt: "نمای هنری شبانه کهگیلویه و بویراحمد — قله دنا و آبشار یاسوج",
    landmark: "قله باشکوه دنا با قلل برفی زیر کهکشان شب و آبشار یاسوج",
    ready: true
  },
  "ایلام": {
    src: "/province-heroes/ilam.jpg",
    alt: "نمای هنری شبانه ایلام — تنگه کافرین و دریاچه دوقلوی سیاهگاو",
    landmark: "تنگه کافرین و دریاچه دوقلوی سیاهگاو",
    ready: true
  }
};

/**
 * Resolves the hero background artwork for an Iranian province (normalizing legacy aliases like "فارس" -> "پارس").
 */
export function getProvinceHeroImage(province?: string | null): ProvinceHeroArtwork {
  const normalized = (province || "").trim();
  if (!normalized) return DEFAULT_HERO_ARTWORK;
  if (normalized === "فارس") return PROVINCE_HERO_IMAGES["پارس"] || DEFAULT_HERO_ARTWORK;
  return PROVINCE_HERO_IMAGES[normalized] || DEFAULT_HERO_ARTWORK;
}
