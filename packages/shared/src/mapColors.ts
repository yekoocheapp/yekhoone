export type MapPinCategory = "sale" | "rent" | "partnership" | "barter";

export interface MapPinCategoryMeta {
  key: MapPinCategory;
  label: string;
  shortLabel: string;
  color: string;
  ringColor: string;
  glowColor: string;
}

/**
 * Single source of truth for map listing dot colors across Web & Mobile.
 */
export const MAP_PIN_LEGEND: readonly MapPinCategoryMeta[] = [
  {
    key: "sale",
    label: "فروش",
    shortLabel: "فروش",
    color: "#22c55e",
    ringColor: "#86efac",
    glowColor: "rgba(34, 197, 94, 0.36)",
  },
  {
    key: "rent",
    label: "رهن و اجاره",
    shortLabel: "رهن و اجاره",
    color: "#facc15",
    ringColor: "#fef08a",
    glowColor: "rgba(250, 204, 21, 0.38)",
  },
  {
    key: "partnership",
    label: "مشارکت",
    shortLabel: "مشارکت",
    color: "#a855f7",
    ringColor: "#d8b4fe",
    glowColor: "rgba(168, 85, 247, 0.38)",
  },
  {
    key: "barter",
    label: "معاوضه و تهاتر",
    shortLabel: "تهاتر",
    color: "#ec4899",
    ringColor: "#f9a8d4",
    glowColor: "rgba(236, 72, 153, 0.38)",
  },
] as const;

export function resolveMapPinCategory(item: {
  type?: string | null;
  isPartnership?: boolean | null;
  isBarter?: boolean | null;
}): MapPinCategory {
  if (item.isPartnership) return "partnership";
  if (item.isBarter) return "barter";
  if (item.type === "rent") return "rent";
  return "sale";
}

export function getMapPinMeta(item: {
  type?: string | null;
  isPartnership?: boolean | null;
  isBarter?: boolean | null;
}): MapPinCategoryMeta {
  const cat = resolveMapPinCategory(item);
  return MAP_PIN_LEGEND.find((entry) => entry.key === cat) ?? MAP_PIN_LEGEND[0];
}
