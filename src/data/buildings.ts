export type UnitStatus = "rent" | "sale" | "occupied" | "unlisted";

export interface BuildingUnit {
  id: string;
  unitNumber: string; // e.g. "واحد ۵ - شرقی"
  floor: number;
  meters: number;
  bedrooms: number;
  status: UnitStatus;
  propertyId?: number;
  deposit?: number;    // Tomans
  rent?: number;       // Tomans
  totalPrice?: number; // Tomans
  hasVirtualTour?: boolean;
  notes?: string;
}

export interface BuildingFloor {
  floorNumber: number;
  floorLabel: string; // e.g. "طبقه پنجم (پنت‌هاوس)"
  units: BuildingUnit[];
}

export interface TehranBuilding {
  id: string;
  name: string;
  district: string;
  street: string;
  plaque: string;
  fullAddress: string;
  totalFloors: number;
  unitsCount: number;
  age: number; // Building age
  architecturalStyle: "modern-glass" | "classic-travertine" | "luxury-terrace" | "minimalist-brick" | "highrise-tower";
  amenities: {
    hasElevator: boolean;
    hasParking: boolean;
    hasStorage: boolean;
    hasLobby: boolean;
    hasLobbyMan: boolean;
    hasRoofGarden: boolean;
    hasPool: boolean;
    hasGym: boolean;
  };
  coordinates: {
    lat: number;
    lng: number;
  };
  worldPosition: {
    x: number;
    z: number;
  };
  dimensions: {
    width: number;
    depth: number;
    height: number;
  };
  colorTheme?: {
    facadeColor: string;
    windowColor: string;
    roofColor: string;
    accentColor: string;
  };
  listingType?: string | null;
  isBarter?: boolean;
  isPartnership?: boolean;
  floors: BuildingFloor[];
}

export interface DistrictShortcut {
  id: string;
  name: string;
  nameEn: string;
  centerCoordinates: { lat: number; lng: number };
  zoom: number;
  pitch: number;
  bearing: number;
  worldCenter: { x: number; z: number };
  cameraTarget: { x: number; y: number; z: number };
  cameraPosition: { x: number; y: number; z: number };
  activeListingsCount: number;
  description: string;
}

export const TEHRAN_DISTRICTS: DistrictShortcut[] = [
  {
    id: "saadat-abad",
    name: "سعادت‌آباد",
    nameEn: "Sa'adat Abad",
    centerCoordinates: { lat: 35.7876, lng: 51.3734 },
    zoom: 16.5,
    pitch: 0,
    bearing: 0,
    worldCenter: { x: -60, z: -80 },
    cameraTarget: { x: -60, y: 15, z: -80 },
    cameraPosition: { x: -30, y: 70, z: -20 },
    activeListingsCount: 0,
    description: "بلوار علامه، میدان کاج، خیابان‌های دنج مروارید و سرو غربی"
  },
  {
    id: "shahrak-gharb",
    name: "شهرک غرب",
    nameEn: "Shahrak-e Gharb",
    centerCoordinates: { lat: 35.7592, lng: 51.3654 },
    zoom: 16.2,
    pitch: 0,
    bearing: 0,
    worldCenter: { x: -70, z: 40 },
    cameraTarget: { x: -70, y: 15, z: 40 },
    cameraPosition: { x: -40, y: 80, z: 110 },
    activeListingsCount: 0,
    description: "بلوار ایران‌زمین، خیابان مهستان، گلستان و فازهای ویلایی دیپلمات‌نشین"
  },
  {
    id: "niavaran",
    name: "نیاوران و شمیرانات",
    nameEn: "Niavaran",
    centerCoordinates: { lat: 35.8198, lng: 51.4682 },
    zoom: 16.4,
    pitch: 0,
    bearing: 0,
    worldCenter: { x: 70, z: -160 },
    cameraTarget: { x: 70, y: 25, z: -160 },
    cameraPosition: { x: 100, y: 95, z: -100 },
    activeListingsCount: 0,
    description: "خیابان گل‌سنگ، بوکان، یاسر، عمار و برج‌باغ‌های مشرف به کوهستان"
  },
  {
    id: "marzdaran",
    name: "مرزداران",
    nameEn: "Marzdaran",
    centerCoordinates: { lat: 35.7381, lng: 51.3542 },
    zoom: 16.3,
    pitch: 0,
    bearing: 0,
    worldCenter: { x: -40, z: 120 },
    cameraTarget: { x: -40, y: 15, z: 120 },
    cameraPosition: { x: -10, y: 75, z: 190 },
    activeListingsCount: 0,
    description: "بلوار اصلی مرزداران، ابراهیمی، بوستان، ناهید و دسترسی عالی به یادگار"
  },
  {
    id: "punak",
    name: "پونک و سردار جنگل",
    nameEn: "Punak",
    centerCoordinates: { lat: 35.7689, lng: 51.3321 },
    zoom: 16.2,
    pitch: 0,
    bearing: 0,
    worldCenter: { x: -140, z: -20 },
    cameraTarget: { x: -140, y: 15, z: -20 },
    cameraPosition: { x: -110, y: 75, z: 50 },
    activeListingsCount: 0,
    description: "سردار جنگل شمالی، خیابان شقایق، مخبری و میرزابابایی"
  },
  {
    id: "sadeghiyeh",
    name: "صادقیه و ستارخان",
    nameEn: "Sadeghiyeh",
    centerCoordinates: { lat: 35.7205, lng: 51.3392 },
    zoom: 16.5,
    pitch: 0,
    bearing: 0,
    worldCenter: { x: -80, z: 190 },
    cameraTarget: { x: -80, y: 15, z: 190 },
    cameraPosition: { x: -50, y: 70, z: 255 },
    activeListingsCount: 0,
    description: "فلکه اول صادقیه، خیابان سازمان آب، گلناز و دسترسی سریع به مترو"
  },
  {
    id: "tajrish",
    name: "تجریش و الهیه",
    nameEn: "Tajrish & Elahieh",
    centerCoordinates: { lat: 35.8050, lng: 51.4320 },
    zoom: 16.4,
    pitch: 0,
    bearing: 0,
    worldCenter: { x: 30, z: -130 },
    cameraTarget: { x: 30, y: 20, z: -130 },
    cameraPosition: { x: 60, y: 85, z: -70 },
    activeListingsCount: 0,
    description: "میدان تجریش، خیابان فرشته، الهیه و برج‌های مارک‌دار شمال شهر"
  },
  {
    id: "jordan",
    name: "جردن و ولیعصر",
    nameEn: "Jordan / Valiasr",
    centerCoordinates: { lat: 35.7750, lng: 51.4220 },
    zoom: 16.3,
    pitch: 0,
    bearing: 0,
    worldCenter: { x: 20, z: -50 },
    cameraTarget: { x: 20, y: 20, z: -50 },
    cameraPosition: { x: 50, y: 85, z: 10 },
    activeListingsCount: 0,
    description: "بلوار نلسون ماندلا (جردن)، پارک ملت، خیابان ولیعصر و اسفندیار"
  }
];

// No hardcoded sample buildings — map pins are loaded live from SQLite via /api/properties
export const TEHRAN_BUILDINGS: TehranBuilding[] = [];

// Helper functions
export function getBuildingById(id: string): TehranBuilding | undefined {
  return TEHRAN_BUILDINGS.find((b) => b.id === id);
}

export function getBuildingByPropertyId(propertyId: number): TehranBuilding | undefined {
  for (const bldg of TEHRAN_BUILDINGS) {
    for (const floor of bldg.floors) {
      for (const unit of floor.units) {
        if (unit.propertyId === propertyId) {
          return bldg;
        }
      }
    }
  }
  return undefined;
}

export function getActiveUnitsInBuilding(building: TehranBuilding): {
  rentUnits: BuildingUnit[];
  saleUnits: BuildingUnit[];
} {
  const rentUnits: BuildingUnit[] = [];
  const saleUnits: BuildingUnit[] = [];

  for (const floor of building.floors) {
    for (const unit of floor.units) {
      if (unit.status === "rent" && unit.propertyId) {
        rentUnits.push(unit);
      } else if (unit.status === "sale" && unit.propertyId) {
        saleUnits.push(unit);
      }
    }
  }

  return { rentUnits, saleUnits };
}
