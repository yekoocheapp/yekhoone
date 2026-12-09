export type PropertyCategory =
  | "آپارتمان"
  | "ویلایی"
  | "زمین"
  | "باغ"
  | "کلنگی"
  | "آپارتمان مسکونی"
  | "ویلایی / خانه"
  | "مستغلات"
  | "اداری و تجاری";

export type DealType = "rent" | "sale" | "barter" | "partnership";

export interface BarterTerms {
  targetAsset: "apartment" | "land" | "villa" | "car" | "demolition" | "other" | "any";
  targetAssetLabel: string; // e.g. "معاوضه با ۲ یا ۳ واحد آپارتمان نوساز" یا "معاوضه با خودروهای خارجی"
  cashDeltaTomans?: number; // سقف دریافت سرک نقدی (به تومان)
  isDirectSwap?: boolean;   // تهاتر سر به سر
  notes?: string;
}

export interface PartnershipTerms {
  ownerSharePercent: number;      // درصد سهم مالک (مثلاً ۶۰٪)
  builderSharePercent: number;    // درصد سهم سازنده (مثلاً ۴۰٪)
  belaAvazTomans?: number;        // مبلغ بلاعوض به تومان
  projectDurationMonths?: number; // مدت زمان ساخت به ماه
  permitStatus?: string;          // وضعیت دستور نقشه یا پروانه
  builderReputationNotes?: string;// شرایط رزومه و متریال
}

export interface Property {
  id: number;
  title: string;
  slug: string;
  district: string;
  address: string;
  type: DealType;
  propertyType: PropertyCategory;
  meters: number;
  bedrooms: number;
  floor: number;
  totalFloors: number;
  unitsPerFloor: number;
  age: number; // Building age in years (0 = نوساز)
  orientation: "شمالی" | "جنوبی" | "دوکله" | "شرقی-غربی" | "شمالی-جنوبی" | "چهارجهت";
  hasParking: boolean;
  hasElevator: boolean;
  hasStorage: boolean;
  hasBalcony: boolean;
  hasRoofGarden?: boolean;
  hasPoolSaunaJacuzzi?: boolean;
  hasFiberInternet?: boolean;
  hasCentralAntenna?: boolean;
  hasWaterPumpTank?: boolean;
  coolingSystem: string;
  heatingSystem: string;
  flooring: string;
  deedStatus: string; // e.g. سند تک‌برگ شخصی
  deposit: number; // in Tomans
  rent: number;    // in Tomans
  totalPrice?: number;
  pricePerMeter?: number;
  agencyName: string;
  agencyPhone: string;
  agentName: string;
  agentRole: string;
  agentPhone: string;
  agentRating: number;
  agentDealsCount: number;
  isVerified: boolean;
  images: string[];
  tags: string[];
  description: string;
  coordinates: { lat: number; lng: number };
  locationVisibility?: "exact" | "approximate" | "hidden";
  locationRadiusMeters?: number;
  contactPreference?: "both" | "phone_only" | "chat_only";
  callHoursAllDay?: boolean;
  callStartHour?: number;
  callEndHour?: number;
  chatHoursAllDay?: boolean;
  chatStartHour?: number;
  chatEndHour?: number;
  userId?: string | null;
  createdAt: string;
  lastAlgorithmicBump?: string;
  nextAlgorithmicBump?: string;
  bumpIntervalHours?: number; // dynamic merit-weighted rotation cycle in hours
  viewsCount?: number;
  favoritesCount?: number;
  isFreshShield?: boolean;
  freshShieldRemainingLabel?: string | null;
  meritScore?: number;
  meritTier?: "gold" | "fair" | "medium" | "low";
  meritTierLabel?: string;
  priceDiffPercent?: number | null;
  meritTips?: string[];
  meritBreakdown?: {
    priceFairness: number;
    completeness: number;
    engagement: number;
    trust: number;
  };
  hasVirtualTour?: boolean;
  videoUrl?: string;
  virtualTour?: VirtualTourData;
  // فیلدهای تخصصی تهاتر و معاوضه
  isBarter?: boolean;
  barterTerms?: BarterTerms;
  // فیلدهای تخصصی مشارکت در ساخت
  isPartnership?: boolean;
  partnershipTerms?: PartnershipTerms;
  // فیلدهای تخصصی زمین، باغ و کلنگی
  frontageMeters?: number; // طول بر زمین / گذر
  streetWidth?: number;    // عرض کوچه یا خیابان (گذر)
  densityPermit?: string;  // تراکم مصوب / جواز ساخت / دستور نقشه
  waterQuota?: string;     // سهمیه آب چاه یا قنات (برای باغ)
  buildingArea?: number;   // متراژ ویلا یا بنای احداثی در باغ
  treesCount?: number;     // تعداد درختان مثمر
}

export interface TourHotspot {
  id: string;
  title: string;
  description: string;
  type: "info" | "portal";
  targetRoomId?: string;
  pitch: number; // vertical angle (-85 to +85)
  yaw: number;   // horizontal angle (-180 to +180)
}

export interface TourRoom {
  id: string;
  name: string;
  panoramaUrl: string;
  thumbnail?: string;
  description: string;
  hotspots: TourHotspot[];
}

export interface VirtualTourData {
  enabled: boolean;
  startingRoomId: string;
  rooms: TourRoom[];
}

export const initialProperties: Property[] = [
  {
    id: 1,
    title: "آپارتمان ۱۲۰ متری، نورگیر فوق‌العاده، علامه شمالی",
    slug: "apartment-120m-allameh-shomali",
    district: "سعادت‌آباد",
    address: "سعادت‌آباد، خیابان علامه شمالی، کوچه هجدهم شرقی، پلاک ۲۴",
    type: "rent",
    propertyType: "آپارتمان مسکونی",
    meters: 120,
    bedrooms: 2,
    floor: 3,
    totalFloors: 5,
    unitsPerFloor: 2,
    age: 2,
    orientation: "جنوبی",
    hasParking: true,
    hasElevator: true,
    hasStorage: true,
    hasBalcony: true,
    coolingSystem: "داکت اسپلیت اینورتر",
    heatingSystem: "پکیج و رادیاتور آلمانی",
    flooring: "سنگ دهبید ۸۰×۸۰",
    deedStatus: "سند تک‌برگ شخصی ملکی",
    deposit: 600000000,
    rent: 32000000,
    agencyName: "دفتر املاک سعادت‌آباد",
    agencyPhone: "۰۲۱۲۲۰۰۱۱۰۰",
    agentName: "کارشناس تخصصی منطقه ۲",
    agentRole: "مشاور ارشد معاملات مسکن",
    agentPhone: "۰۹۱۲۰۰۰۱۱۰۰",
    agentRating: 4.9,
    agentDealsCount: 52,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["نوساز کلیدنخورده", "لابی مجلل مبله", "سرایداری ۲۴ ساعته مقیم", "سالن پرده‌خور"],
    description: "واحدی استثنایی در یکی از دنج‌ترین و عریض‌ترین کوچه‌های علامه شمالی. پلان تفکیکی بی‌نقص بدون کوچک‌ترین پرتی. سالن پذیرایی وسیع و آفتاب‌گیر با پنجره‌های قدی ترمال‌بریک رو به جنوب. آشپزخانه دلباز با کابینت‌های مدرن انزو و صفحه سنگ کورین. اتاق خواب‌های استاندارد با کمد دیواری‌های عمیق. لابی شیک، مشاعات تمیز، ۲ لاین آسانسور ویتور ایتالیا و سرایدار مقیم. تخلیه و آماده تحویل فوری.",
    coordinates: { lat: 35.7876, lng: 51.3734 },
    createdAt: "امروز",
    lastAlgorithmicBump: "۴۵ دقیقه پیش",
    nextAlgorithmicBump: "۳ ساعت و ۱۵ دقیقه دیگر",
    bumpIntervalHours: 4,
    hasVirtualTour: true,
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-modern-apartment-with-balcony-view-40742-large.mp4",
    virtualTour: {
      enabled: true,
      startingRoomId: "living-room",
      rooms: [
        {
          id: "living-room",
          name: "سالن پذیرایی و نشیمن",
          panoramaUrl: "",
          description: "سالن پرده‌خور آفتاب‌گیر با پنجره‌های قدی ترمال‌بریک و نور جنوب تهران",
          hotspots: [
            {
              id: "h-living-win",
              title: "پنجره‌های قدی دوجداره",
              description: "پنجره‌های تمام‌قد ترمال‌بریک آکپا با شیشه‌های دوجداره لمینت عایق صوتی و حرارتی کامل.",
              type: "info",
              pitch: 5,
              yaw: 40
            },
            {
              id: "h-living-floor",
              title: "سنگ کف دهبید ممتاز",
              description: "سنگ طبیعی سوپر دهبید در ابعاد ۸۰×۸۰ با ساب پولیش ضدخش ایتالیایی.",
              type: "info",
              pitch: -35,
              yaw: -20
            },
            {
              id: "h-to-kitchen",
              title: "آشپزخانه مدرن انزو",
              description: "ورود به بخش آشپزخانه و ناهارخوری",
              type: "portal",
              targetRoomId: "kitchen",
              pitch: -5,
              yaw: 120
            },
            {
              id: "h-to-bedroom",
              title: "اتاق خواب مستر",
              description: "ورود به فضای خواب اصلی و کلوزت",
              type: "portal",
              targetRoomId: "master-bed",
              pitch: 0,
              yaw: -110
            }
          ]
        },
        {
          id: "kitchen",
          name: "آشپزخانه انزو ایتالیا",
          panoramaUrl: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=2000&q=80",
          description: "کابینت‌های لوکس پلی‌اورتان انزو با صفحه یکپارچه کورین و مطبخ مخفی",
          hotspots: [
            {
              id: "h-kitchen-cabinets",
              title: "کابینت‌های پلی‌اورتان انزو",
              description: "رنگ سوپر پلی‌اورتان ضدآب با یراق‌آلات بلوم اتریش آرام‌بند و جزیره متحرک.",
              type: "info",
              pitch: 10,
              yaw: 30
            },
            {
              id: "h-kitchen-to-living",
              title: "بازگشت به سالن پذیرایی",
              description: "خروج از آشپزخانه و ورود به پذیرایی",
              type: "portal",
              targetRoomId: "living-room",
              pitch: -5,
              yaw: -60
            },
            {
              id: "h-kitchen-to-terrace",
              title: "ورود به تراس مشجر",
              description: "دسترسی مستقیم از آشپزخانه به تراس اختصاصی",
              type: "portal",
              targetRoomId: "terrace",
              pitch: 0,
              yaw: 150
            }
          ]
        },
        {
          id: "master-bed",
          name: "اتاق خواب مستر",
          panoramaUrl: "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=2000&q=80",
          description: "خواب کینگ با دیوار چوبی آکوستیک، کمد دیواری عمیق و حمام اختصاصی شیشه‌ای",
          hotspots: [
            {
              id: "h-bed-closet",
              title: "کلوزت روم با روشنایی هوشمند",
              description: "کمدهای دیواری تمام قد با سنسور حرکتی و جاکفشی اختصاصی.",
              type: "info",
              pitch: 5,
              yaw: 60
            },
            {
              id: "h-bed-to-living",
              title: "بازگشت به پذیرایی",
              description: "ورود مجدد به سالن نشیمن اصلی",
              type: "portal",
              targetRoomId: "living-room",
              pitch: -5,
              yaw: -140
            }
          ]
        },
        {
          id: "terrace",
          name: "تراس اختصاصی و باربیکیو",
          panoramaUrl: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=2000&q=80",
          description: "تراس مسقف با کفپوش ضدآب، باربیکیو سنگی و ویوی باز بدون مشرف شمال تهران",
          hotspots: [
            {
              id: "h-terrace-view",
              title: "چشم‌انداز کوه‌های البرز",
              description: "ویوی ابدی به سمت شمال تهران و آب و هوای ییلاقی دامنه البرز.",
              type: "info",
              pitch: 15,
              yaw: 20
            },
            {
              id: "h-terrace-to-kitchen",
              title: "ورود به آشپزخانه",
              description: "بازگشت از تراس به فضای آشپزخانه",
              type: "portal",
              targetRoomId: "kitchen",
              pitch: -5,
              yaw: -160
            }
          ]
        }
      ]
    }
  },
  {
    id: 2,
    title: "۱۴۵ متری دیپلمات‌نشین، فاز یک با تراس قابل چیدمان",
    slug: "apartment-145m-shahrak-gharb",
    district: "شهرک غرب",
    address: "شهرک غرب، بلوار ایران‌زمین، خیابان مهستان، کوچه گلستان",
    type: "rent",
    propertyType: "آپارتمان مسکونی",
    meters: 145,
    bedrooms: 3,
    floor: 5,
    totalFloors: 6,
    unitsPerFloor: 1,
    age: 4,
    orientation: "دوکله",
    hasParking: true,
    hasElevator: true,
    hasStorage: true,
    hasBalcony: true,
    coolingSystem: "چیلر مرکزی و فن‌کویل",
    heatingSystem: "موتورخانه مرکزی",
    flooring: "پارکت لمینت آلمانی",
    deedStatus: "سند تک‌برگ شش‌دانگ",
    deposit: 1200000000,
    rent: 45000000,
    agencyName: "دفتر املاک شهرک غرب",
    agencyPhone: "۰۲۱۸۸۰۰۲۲۰۰",
    agentName: "کارشناس تخصصی شهرک غرب",
    agentRole: "مشاور ارشد قراردادهای ملکی",
    agentPhone: "۰۹۱۲۰۰۰۲۲۰۰",
    agentRating: 4.8,
    agentDealsCount: 68,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["تک‌واحدی", "تراس رو به فضای سبز", "استخر و جکوزی فعال", "مستر روم"],
    description: "لوکس‌ترین سازه منطقه در تاپ لوکیشن ایران‌زمین. فرعی دنج و مشجر. یک خواب مستر با کلوزت روم مجهز. آشپزخانه فرنیش بوش آلمان. مشاعات آبی لوکس شامل استخر، سونا و جکوزی فعال با نگهداری هفتگی. پارکینگ باکس اختصاصی بدون مزاحم. لابی‌من سه شیفت و امنیت فوق‌العاده بالا.",
    coordinates: { lat: 35.7592, lng: 51.3654 },
    createdAt: "۲ روز پیش",
    lastAlgorithmicBump: "۲ ساعت پیش",
    nextAlgorithmicBump: "۲ ساعت دیگر",
    bumpIntervalHours: 4,
    hasVirtualTour: true,
    virtualTour: {
      enabled: true,
      startingRoomId: "living-room-2",
      rooms: [
        {
          id: "living-room-2",
          name: "سالن پذیرایی دیپلمات‌نشین",
          panoramaUrl: "",
          description: "سالن وسیع با تراس قابل چیدمان و دید به خیابان مهستان",
          hotspots: [
            {
              id: "h2-1",
              title: "تراس رو به فضای سبز",
              description: "تراس مبله ۱۵ متری با دید کامل به فضای سبز فاز ۱ شهرک غرب.",
              type: "portal",
              targetRoomId: "terrace-2",
              pitch: 5,
              yaw: 70
            },
            {
              id: "h2-2",
              title: "سیستم چیلر مرکزی",
              description: "سیستم سرمایش و گرمایش چیلر مرکزی با فن‌کویل‌های سقفی بی‌صدا.",
              type: "info",
              pitch: 30,
              yaw: -30
            }
          ]
        },
        {
          id: "terrace-2",
          name: "تراس اختصاصی رو به مهستان",
          panoramaUrl: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=2000&q=80",
          description: "تراس دل‌انگیز با چیدمان میز صبحانه‌خوری و ویوی سبز",
          hotspots: [
            {
              id: "h2-3",
              title: "بازگشت به پذیرایی",
              description: "ورود مجدد به سالن نشیمن اصلی",
              type: "portal",
              targetRoomId: "living-room-2",
              pitch: -5,
              yaw: -120
            }
          ]
        }
      ]
    }
  },
  {
    id: 3,
    title: "۸۵ متری خوش‌نقشه، سردار جنگل شمالی، رهن کامل",
    slug: "apartment-85m-punak",
    district: "پونک",
    address: "پونک، بلوار سردار جنگل شمالی، خیابان شقایق، پلاک ۱۲",
    type: "rent",
    propertyType: "آپارتمان مسکونی",
    meters: 85,
    bedrooms: 2,
    floor: 2,
    totalFloors: 5,
    unitsPerFloor: 3,
    age: 5,
    orientation: "شمالی",
    hasParking: true,
    hasElevator: true,
    hasStorage: true,
    hasBalcony: false,
    coolingSystem: "کولر گازی اسپلیت",
    heatingSystem: "پکیج",
    flooring: "سرامیک درجه یک",
    deedStatus: "سند تک‌برگ",
    deposit: 850000000,
    rent: 0,
    agencyName: "دفتر املاک پونک",
    agencyPhone: "۰۲۱۴۴۰۰۳۳۰۰",
    agentName: "کارشناس تخصصی پونک",
    agentRole: "مشاور امور ملکی منطقه ۵",
    agentPhone: "۰۹۱۲۰۰۰۳۳۰۰",
    agentRating: 4.7,
    agentDealsCount: 39,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["رهن کامل", "سالن مربع بدون پرتی", "دسترسی عالی به ستاری و همت"],
    description: "واحدی استثنایی با رهن کامل و امکان تبدیل جزئی. نقشه مهندسی با چیدمان عالی برای دو دست مبل. نورگیر عالی در طول روز. مشاعات بازسازی شده با دوربین مداربسته در کل ساختمان. همسایگان موجه و فرهیخته. دسترسی ۲ دقیقه‌ای به بی‌آر‌تی و اشرفی اصفهانی.",
    coordinates: { lat: 35.7689, lng: 51.3321 },
    createdAt: "امروز",
    lastAlgorithmicBump: "۳ ساعت پیش",
    nextAlgorithmicBump: "۱ ساعت دیگر",
    bumpIntervalHours: 4
  },
  {
    id: 4,
    title: "۹۵ متری نوساز، خیابان ابراهیمی با پارکینگ سندی",
    slug: "apartment-95m-marzdaran",
    district: "مرزداران",
    address: "مرزداران، خیابان شهید ابراهیمی، کوچه بوستان دوم",
    type: "rent",
    propertyType: "آپارتمان مسکونی",
    meters: 95,
    bedrooms: 2,
    floor: 4,
    totalFloors: 5,
    unitsPerFloor: 2,
    age: 1,
    orientation: "جنوبی",
    hasParking: true,
    hasElevator: true,
    hasStorage: true,
    hasBalcony: true,
    coolingSystem: "داکت اسپلیت",
    heatingSystem: "پکیج",
    flooring: "سنگ اسلب",
    deedStatus: "سند تک‌برگ آماده انتقال",
    deposit: 400000000,
    rent: 22000000,
    agencyName: "دفتر املاک مرزداران",
    agencyPhone: "۰۲۱۴۴۰۰۴۴۰۰",
    agentName: "کارشناس تخصصی مرزداران",
    agentRole: "مشاور امور ملکی منطقه ۲",
    agentPhone: "۰۹۱۲۰۰۰۴۴۰۰",
    agentRating: 4.8,
    agentDealsCount: 45,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["کابینت های‌گلاس ترک", "تراس کاربردی", "آسانسور ۸ نفره اتوماتیک"],
    description: "واحدی بسیار شیک و مدرن با نور مستقیم جنوب. کابینت‌های های‌گلاس سفید مات با گاز رومیزی و هود توکار. سیستم سرمایش و گرمایش مستقل داکت اسپلیت. مشاعات تمام سنگ با نورپردازی خطی. مالک بسیار منعطف با امکان تمدید چند ساله برای خانواده موجه.",
    coordinates: { lat: 35.7381, lng: 51.3542 },
    createdAt: "۳ روز پیش",
    lastAlgorithmicBump: "۳۰ دقیقه پیش",
    nextAlgorithmicBump: "۵ ساعت و ۳۰ دقیقه دیگر",
    bumpIntervalHours: 6
  },
  {
    id: 5,
    title: "۱۸۰ متری مدرن، گل‌سنگ، فول مشاعات هتلینگ و روف‌گاردن",
    slug: "apartment-180m-niavaran-sale",
    district: "نیاوران",
    address: "نیاوران، خیابان گل‌سنگ، بن‌بست مینا، عمارت یاس",
    type: "sale",
    propertyType: "آپارتمان مسکونی",
    meters: 180,
    bedrooms: 3,
    floor: 6,
    totalFloors: 8,
    unitsPerFloor: 2,
    age: 0,
    orientation: "شمالی-جنوبی",
    hasParking: true,
    hasElevator: true,
    hasStorage: true,
    hasBalcony: true,
    coolingSystem: "VRF مرکزی داایکین ژاپن",
    heatingSystem: "موتورخانه مرکزی مدرن",
    flooring: "سنگ امپرادور اسپانیا",
    deedStatus: "سند تک‌برگ شخصی بدون ریشه",
    deposit: 0,
    rent: 0,
    totalPrice: 48000000000,
    pricePerMeter: 266666000,
    agencyName: "دفتر املاک شمیرانات",
    agencyPhone: "۰۲۱۲۲۰۰۵۵۰۰",
    agentName: "کارشناس پروژه‌های لوکس نیاوران",
    agentRole: "مشاور امور ملکی منطقه ۱",
    agentPhone: "۰۹۱۲۰۰۰۵۵۰۰",
    agentRating: 5.0,
    agentDealsCount: 74,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["شاهکار معماری", "روف‌گاردن مجهز ۳۶۰ درجه", "۲ پارکینگ سندی باکس", "لابی با ارتفاع سقف ۶ متر"],
    description: "فروش استثنایی واحدی سوپرلوکس در تاپ‌ترین لوکیشن گل‌سنگ نیاوران. سازه‌ای از سازنده بنام شمیران با متریال تماماً وارداتی برند. سالن یکپارچه بدون ستون رو به کوهستان و شهر. ۳ خواب کینگ با حمام‌های مستر اختصاصی. لابی مجلل به وسعت ۴۰۰ متر همراه با لابی‌من ۲۴ ساعته، تیم خدماتی مقیم، سالن اجتماعات، سینما اختصاصی و استخر چهارفصل در طبقه منفی دو.",
    coordinates: { lat: 35.8198, lng: 51.4682 },
    createdAt: "امروز",
    lastAlgorithmicBump: "۱ ساعت پیش",
    nextAlgorithmicBump: "۳ ساعت دیگر",
    bumpIntervalHours: 4
  },
  {
    id: 6,
    title: "۷۰ متری بازسازی کامل، سازمان آب، دسترسی عالی به مترو",
    slug: "apartment-70m-sadeghiyeh",
    district: "صادقیه",
    address: "صادقیه، فلکه اول، خیابان سازمان آب، کوچه گلناز",
    type: "rent",
    propertyType: "آپارتمان مسکونی",
    meters: 70,
    bedrooms: 1,
    floor: 1,
    totalFloors: 4,
    unitsPerFloor: 2,
    age: 12,
    orientation: "جنوبی",
    hasParking: true,
    hasElevator: false,
    hasStorage: true,
    hasBalcony: true,
    coolingSystem: "کولر آبی سلولزی",
    heatingSystem: "شوفاژ مرکزی",
    flooring: "کفپوش لمینت ضدآب",
    deedStatus: "سند تک‌برگ اوقافی نیست (شخصی)",
    deposit: 250000000,
    rent: 16000000,
    agencyName: "دفتر املاک صادقیه",
    agencyPhone: "۰۲۱۴۴۰۰۶۶۰۰",
    agentName: "کارشناس تخصصی صادقیه",
    agentRole: "مشاور امور ملکی منطقه ۲ و ۵",
    agentPhone: "۰۹۱۲۰۰۰۶۶۰۰",
    agentRating: 4.6,
    agentDealsCount: 31,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["صفر تا صد بازسازی", "۲ دقیقه پیاده تا ایستگاه مترو", "تخلیه کلید در املاک"],
    description: "واحد نقلی و بسیار تمیز، بازسازی شده به سبک مینیمال مدرن. لوله‌کشی و سیم‌کشی به طور کامل تعویض شده است. مناسب زوج یا مجرد موجه. ساختمان بسیار آرام با مدیریت قوی. دسترسی فوق‌العاده سریع به ایستگاه مترو طرشت و میدان صادقیه.",
    coordinates: { lat: 35.7205, lng: 51.3392 },
    createdAt: "۴ روز پیش",
    lastAlgorithmicBump: "۴ ساعت پیش",
    nextAlgorithmicBump: "۲ ساعت دیگر",
    bumpIntervalHours: 6
  },
  {
    id: 7,
    title: "زمین مسکونی ۴۵۰ متری، بر ۱۵ متر با گذر ۱۴ متری، سعادت‌آباد",
    slug: "land-450m-saadat-abad-barter",
    district: "سعادت‌آباد",
    address: "سعادت‌آباد، بالای میدان کاج، خیابان مروارید، کوچه ششم",
    type: "barter",
    propertyType: "زمین",
    meters: 450,
    bedrooms: 0,
    floor: 0,
    totalFloors: 5,
    unitsPerFloor: 2,
    age: 0,
    orientation: "جنوبی",
    hasParking: true,
    hasElevator: false,
    hasStorage: true,
    hasBalcony: false,
    coolingSystem: "ندارد (موقعیت ساخت)",
    heatingSystem: "ندارد (موقعیت ساخت)",
    flooring: "عرصه خاکی آماده گودبرداری",
    deedStatus: "سند تک‌برگ ۶ دانگ ملکی بدون ریشه",
    deposit: 0,
    rent: 0,
    totalPrice: 85000000000,
    pricePerMeter: 188888000,
    isBarter: true,
    barterTerms: {
      targetAsset: "apartment",
      targetAssetLabel: "معاوضه با ۲ الی ۳ واحد آپارتمان نوساز در منطقه ۲ یا ۵",
      cashDeltaTomans: 20000000000,
      notes: "قابلیت تهاتر کامل یا تهاتر ترکیبی با دریافت تا ۲۰ میلیارد تومان وجه نقد."
    },
    frontageMeters: 15,
    streetWidth: 14,
    densityPermit: "تراکم مصوب R122 (۵ طبقه مسکونی روی پیلوت)",
    agencyName: "دپارتمان املاک سرمایه‌گذاری سعادت‌آباد",
    agencyPhone: "۰۲۱۲۲۱۱۴۴۰۰",
    agentName: "مهندس فرهمند",
    agentRole: "کارشناس ارشد پروژه‌های مشارکتی و تهاتر",
    agentPhone: "۰۹۱۲۱۱۱۴۴۰۰",
    agentRating: 4.9,
    agentDealsCount: 74,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["سند تک‌برگ ملکی", "گذر عریض ۱۴ متری", "آماده جواز ساخت", "قابلیت تهاتر با آپارتمان"],
    description: "زمین مسکونی ارزنده در یکی از اعیان‌نشین‌ترین کوچه‌های سعادت‌آباد. بر ۱۵ متر استاندارد مستطیلی بدون قناسی، گذر ۱۴ متری بن‌بست و خلوت. استعلامات ثبت و شهرداری به روز و بدون خلافی. آماده انعقاد قرارداد تهاتر با آپارتمان نوساز یا فروش نقدی.",
    coordinates: { lat: 35.7912, lng: 51.3789 },
    createdAt: "امروز",
    lastAlgorithmicBump: "۱ ساعت پیش",
    nextAlgorithmicBump: "۳ ساعت دیگر",
    bumpIntervalHours: 4
  },
  {
    id: 8,
    title: "ملک کلنگی ۵۰۰ متری دوکله، دارای دستور نقشه ۶ طبقه، نیاوران",
    slug: "demolition-500m-niavaran-barter",
    district: "نیاوران",
    address: "نیاوران، خیابان یاسر، کوچه مژده، پلاک ۸",
    type: "barter",
    propertyType: "کلنگی",
    meters: 500,
    bedrooms: 0,
    floor: 0,
    totalFloors: 6,
    unitsPerFloor: 2,
    age: 38,
    orientation: "دوکله",
    hasParking: true,
    hasElevator: false,
    hasStorage: true,
    hasBalcony: false,
    coolingSystem: "ندارد (کلنگی تخریبی)",
    heatingSystem: "ندارد (کلنگی تخریبی)",
    flooring: "موزاییک قدیمی",
    deedStatus: "سند تک‌برگ شش‌دانگ شاهنشاهی ریشه‌دار پاک",
    deposit: 0,
    rent: 0,
    totalPrice: 135000000000,
    pricePerMeter: 270000000,
    isBarter: true,
    barterTerms: {
      targetAsset: "any",
      targetAssetLabel: "تهاتر تا ۵۰٪ ارزش با آپارتمان منطقه ۱ یا خودروهای وارداتی صفر",
      cashDeltaTomans: 65000000000,
      notes: "امکان تهاتر بخشی از مبلغ با خودروهای لوکس پلاک ملی یا واحدهای کوچک‌تر نوساز."
    },
    frontageMeters: 18,
    streetWidth: 16,
    densityPermit: "دستور نقشه تایید شده شهرداری منطقه ۱ (۶ طبقه روی لابی)",
    agencyName: "گروه مهندسی و املاک نیاوران",
    agencyPhone: "۰۲۱۲۲۷۷۰۰۹۹",
    agentName: "مهندس شایسته",
    agentRole: "مشاور تخصصی املاک کلنگی و مشارکت",
    agentPhone: "۰۹۱۲۲۲۲۰۰۹۹",
    agentRating: 4.9,
    agentDealsCount: 88,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["موقعیت استثنایی دوکله", "دستور نقشه ۶ طبقه", "گذر ۱۶ متری", "تهاتر با ملک و خودرو"],
    description: "ملک کلنگی بی‌نظیر ۵۰۰ متری در دنج‌ترین فرعی نیاوران. دسترسی دو طرفه به دو گذر ۱۶ و ۱۲ متری. بدون ریشه اوقاف و بنیاد، سند تک‌برگ شخصی مفاصاحساب کامل. ایده‌آل برای سازندگان برند منطقه یک.",
    coordinates: { lat: 35.8145, lng: 51.4688 },
    createdAt: "دیروز",
    lastAlgorithmicBump: "۲ ساعت پیش",
    nextAlgorithmicBump: "۲ ساعت دیگر",
    bumpIntervalHours: 4
  },
  {
    id: 9,
    title: "باغ مثمر ۱۵۰۰ متری با عمارت سنگی ۲۲۰ متری، لواسانات باستی",
    slug: "garden-villa-1500m-lavasan",
    district: "لواسانات",
    address: "لواسانات، انتهای بلوار باستی، خیابان سروستان",
    type: "barter",
    propertyType: "باغ",
    meters: 1500,
    bedrooms: 3,
    floor: 1,
    totalFloors: 2,
    unitsPerFloor: 1,
    age: 6,
    orientation: "چهارجهت",
    hasParking: true,
    hasElevator: false,
    hasStorage: true,
    hasBalcony: true,
    coolingSystem: "کولر گازی و تهویه کوهستانی",
    heatingSystem: "گرمایش از کف و شومینه هیزمی",
    flooring: "سنگ لاشه طبیعی و چوب گردو",
    deedStatus: "سند شش‌دانگ منگوله‌دار ثبتی با نامه جهاد کشاورزی",
    deposit: 0,
    rent: 0,
    totalPrice: 62000000000,
    pricePerMeter: 41333000,
    isBarter: true,
    barterTerms: {
      targetAsset: "apartment",
      targetAssetLabel: "معاوضه ۵۰٪ الی ۱۰۰٪ با آپارتمان در مناطق ۲، ۳ و ۵ تهران یا خودرو",
      cashDeltaTomans: 30000000000,
      notes: "مالک منعطف؛ آماده تهاتر سر به سر با ۲ واحد مرغوب در تهران یا تهاتر ترکیبی با خودرو."
    },
    waterQuota: "سهمیه رسمی چاه ۳ ساعت در هفته با کنتور برق سه فاز",
    buildingArea: 220,
    treesCount: 45,
    agencyName: "دفتر املاک و مستغلات لواسان",
    agencyPhone: "۰۲۱۲۶۵۵۱۱۰۰",
    agentName: "حاج کمال لواسانی",
    agentRole: "کارشناس تخصصی باغات و ویلاهای شمیرانات",
    agentPhone: "۰۹۱۲۳۳۳۱۱۰۰",
    agentRating: 4.8,
    agentDealsCount: 62,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["حق‌آبه چاه ثبت‌شده", "۴۵ اصله درخت گردو و گیلاس", "عمارت سنگی مبله", "قابلیت تهاتر کامل با تهران"],
    description: "باغ رویایی با درختان کهنسال گردو، گیلاس و آلبالو. محوطه‌سازی مهندسی، آب‌نما، باربیکیو و آلاچیق سنگی. ویلای دوبلکس ۲۲۰ متری فول مبله با تراس مشرف به سد لتیان. دارای کنتور گاز، برق سه فاز و سهمیه آب چاه ثبت شده. امکان معاوضه با آپارتمان در تهران.",
    coordinates: { lat: 35.8234, lng: 51.6123 },
    createdAt: "امروز",
    lastAlgorithmicBump: "۳ ساعت پیش",
    nextAlgorithmicBump: "۱ ساعت دیگر",
    bumpIntervalHours: 4
  },
  {
    id: 10,
    title: "ویلای مستقل دوبلکس ۴۰۰ متری، شهرک غرب فاز ۲ با استخر روباز",
    slug: "luxury-villa-400m-shahrak-gharb",
    district: "شهرک غرب",
    address: "شهرک غرب، فاز ۲، خیابان هرمزان، کوچه نسترن، پلاک ۴",
    type: "sale",
    propertyType: "ویلایی",
    meters: 400,
    bedrooms: 4,
    floor: 1,
    totalFloors: 2,
    unitsPerFloor: 1,
    age: 8,
    orientation: "شمالی-جنوبی",
    hasParking: true,
    hasElevator: false,
    hasStorage: true,
    hasBalcony: true,
    coolingSystem: "داکت اسپلیت دوگانه",
    heatingSystem: "موتورخانه مرکزی و گرمایش از کف",
    flooring: "پارکت چوب بلوط کانادا",
    deedStatus: "سند تک‌برگ ملکی عرصه و اعیان",
    deposit: 0,
    rent: 0,
    totalPrice: 160000000000,
    pricePerMeter: 400000000,
    isBarter: true,
    barterTerms: {
      targetAsset: "apartment",
      targetAssetLabel: "تهاتر تا سقف ۶۰ میلیارد تومان با آپارتمان نوساز در منطقه ۲",
      cashDeltaTomans: 100000000000,
      notes: "فروش نقدی یا تهاتر تا سقف ۴۰ درصد ارزش کل."
    },
    frontageMeters: 16,
    streetWidth: 12,
    agencyName: "دپارتمان املاک ویلایی شهرک غرب",
    agencyPhone: "۰۲۱۸۸۰۸۸۸۰۰",
    agentName: "مهندس رضوانی",
    agentRole: "کارشناس تخصصی ویلاهای منطقه ۲",
    agentPhone: "۰۹۱۲۴۴۴۸۸۰۰",
    agentRating: 4.9,
    agentDealsCount: 51,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["ویلای مستقل", "استخر چهارفصل آبگرم", "حیاط مشجر اختصاصی", "امکان تهاتر جزئی"],
    description: "ویلای اصیل در اعیان‌نشین‌ترین فاز شهرک غرب. زمین ۴۰۰ متری با ۳۰۰ متر زیربنای دوبلکس بازسازی شده به سبک مدرن نئوکلاسیک. حیاط اختصاصی با استخر آب‌گرم، جکوزی و آلاچیق. ۴ اتاق خواب تماماً مستر.",
    coordinates: { lat: 35.7567, lng: 51.3712 },
    createdAt: "۳ روز پیش",
    lastAlgorithmicBump: "۵ ساعت پیش",
    nextAlgorithmicBump: "۱ ساعت دیگر",
    bumpIntervalHours: 6
  },
  {
    id: 12,
    title: "ملک کلنگی ۶۰۰ متری تجمیع شده، آماده مشارکت در ساخت با سازنده برند، سعادت‌آباد",
    slug: "demolition-600m-saadat-abad-partnership",
    district: "سعادت‌آباد",
    address: "سعادت‌آباد، خیابان صرافهای شمالی، کوچه نوزدهم",
    type: "partnership",
    propertyType: "کلنگی",
    meters: 600,
    bedrooms: 0,
    floor: 0,
    totalFloors: 6,
    unitsPerFloor: 2,
    age: 42,
    orientation: "جنوبی",
    hasParking: true,
    hasElevator: false,
    hasStorage: true,
    hasBalcony: false,
    coolingSystem: "ندارد (موقعیت تخریب و نوسازی)",
    heatingSystem: "ندارد (موقعیت تخریب و نوسازی)",
    flooring: "موزاییک قدیمی",
    deedStatus: "سند تک‌برگ ۶ دانگ ملکی بدون ریشه",
    deposit: 0,
    rent: 0,
    totalPrice: 150000000000,
    pricePerMeter: 250000000,
    isPartnership: true,
    partnershipTerms: {
      ownerSharePercent: 60,
      builderSharePercent: 40,
      belaAvazTomans: 15000000000,
      projectDurationMonths: 24,
      permitStatus: "دستور نقشه ۶ طبقه مسکونی اخذ شده با تاییدیه نظام مهندسی",
      builderReputationNotes: "سازنده الزاما دارای حداقل ۳ نمونه کار شاخص در منطقه ۲ و توان ارائه ضمانت‌نامه بانکی."
    },
    frontageMeters: 20,
    streetWidth: 16,
    densityPermit: "دستور نقشه ۶ طبقه مسکونی روی لابی و ۲ طبقه منفی",
    agencyName: "دپارتمان املاک سرمایه‌گذاری سعادت‌آباد",
    agencyPhone: "۰۲۱۲۲۱۱۴۴۰۰",
    agentName: "مهندس فرهمند",
    agentRole: "کارشناس ارشد پروژه‌های مشارکتی و تهاتر",
    agentPhone: "۰۹۱۲۱۱۱۴۴۰۰",
    agentRating: 4.9,
    agentDealsCount: 74,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80"
    ],
    tags: ["مشارکت در ساخت", "۶۰ به ۴۰ با بلاعوض", "دستور نقشه ۶ طبقه", "بر ۲۰ متر گذر ۱۶"],
    description: "فرصتی استثنایی برای سازندگان برند منطقه ۲. ملک ۶۰۰ متری تجمیع شده با بر ۲۰ متر مستطیل و گذر ۱۶ متری مشجر. دستور نقشه قطعی با سطح اشغال ۶۰٪ + ۲ متر مازاد. شرایط قرارداد ۶۰٪ به ۴۰٪ با پرداخت ۱۵ میلیارد تومان بلاعوض اسکان مالک.",
    coordinates: { lat: 35.7934, lng: 51.3745 },
    createdAt: "امروز",
    lastAlgorithmicBump: "۳۰ دقیقه پیش",
    nextAlgorithmicBump: "۳ ساعت و ۳۰ دقیقه دیگر",
    bumpIntervalHours: 4
  }
];

export function getPropertyById(id: number): Property | undefined {
  return initialProperties.find(p => p.id === id);
}

export function formatPersianNumber(num: number | string): string {
  if (num === undefined || num === null || num === "") return "۰";
  const str = String(num).trim();
  const cleaned = str.replace(/[,،]/g, "").trim();
  const parsed = Number(cleaned);
  if (isNaN(parsed)) return str;
  return new Intl.NumberFormat("fa-IR").format(parsed);
}

export function formatMillionsToPersian(millions: number): string {
  if (!Number.isFinite(millions) || millions <= 0) return "۰ تومان";
  if (millions < 1) {
    const thousands = Math.round(millions * 1000);
    if (thousands <= 0) return "۰ تومان";
    return `${formatPersianNumber(thousands)} هزار تومان`;
  }
  if (millions < 1000) {
    const rounded = Math.round(millions * 10) / 10;
    if (rounded >= 1000) return "۱ میلیارد تومان";
    return `${formatPersianNumber(rounded)} میلیون تومان`;
  }
  const roundedMillions = Math.round(millions);
  const billions = Math.floor(roundedMillions / 1000);
  const remMillions = roundedMillions % 1000;
  if (remMillions === 0) {
    return `${formatPersianNumber(billions)} میلیارد تومان`;
  }
  return `${formatPersianNumber(billions)} میلیارد و ${formatPersianNumber(remMillions)} میلیون تومان`;
}
