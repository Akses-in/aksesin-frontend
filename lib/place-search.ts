import {
  accessibilityStatusMeta,
  attributeLabels,
  type AccessibilityAttributes,
  type AccessibilityStatus,
} from "./accessibility.ts";

export const searchCategoryOptions = [
  ["kesehatan", "Kesehatan"],
  ["pendidikan", "Pendidikan"],
  ["transportasi", "Transportasi"],
  ["perbelanjaan", "Perbelanjaan"],
  ["taman", "Taman"],
  ["layanan publik", "Layanan Publik"],
  ["keuangan", "Keuangan"],
  ["wisata dan budaya", "Wisata dan Budaya"],
  ["tempat ibadah", "Tempat Ibadah"],
  ["lainnya", "Lainnya"],
] as const;

export type SearchCategory = (typeof searchCategoryOptions)[number][0];

export const searchFeatureOptions = [
  ["wheelchair", attributeLabels.wheelchair],
  ["toilets:wheelchair", attributeLabels["toilets:wheelchair"]],
  ["ramp", attributeLabels.ramp],
  ["elevator", attributeLabels.elevator],
  ["tactile_paving", attributeLabels.tactile_paving],
  ["capacity:disabled", attributeLabels["capacity:disabled"]],
] as const;

export type SearchFeature = (typeof searchFeatureOptions)[number][0];

export const searchSortOptions = [
  ["relevance", "Relevansi pencarian"],
  ["distance", "Jarak terdekat"],
  ["status", "Status aksesibilitas"],
] as const;

export type SearchSortOption = (typeof searchSortOptions)[number][0];

export interface SearchCriteria {
  query: string;
  category: SearchCategory | null;
  features: SearchFeature[];
  status: AccessibilityStatus | null;
  sortBy: SearchSortOption;
}

export const EMPTY_SEARCH_CRITERIA: SearchCriteria = {
  query: "",
  category: null,
  features: [],
  status: null,
  sortBy: "relevance",
};

export interface SavedSearchFilter extends SearchCriteria {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface SearchHistoryEntry extends SearchCriteria {
  id: string;
  resultCount: number;
  searchedAt: string;
}

export interface PublicSearchPlace {
  id: string;
  name: string;
  category: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  accessibilityStatus: AccessibilityStatus;
  accessibilityAttributes: AccessibilityAttributes;
  dataSource: "manual" | "osm";
  osmType: string | null;
  osmId: number | null;
  distanceMeters: number | null;
}

export interface PlaceSearchResponseData {
  items: PublicSearchPlace[];
  total: number;
  appliedSort: SearchSortOption;
  distanceFallback: boolean;
  notice: string | null;
}

const categoryLabelMap = new Map<string, string>(searchCategoryOptions);
const featureLabelMap = new Map<string, string>(searchFeatureOptions);

export function categoryDisplayLabel(category: string | null | undefined): string {
  if (!category) return "";
  const key = category.trim().toLowerCase();
  if (key === "pusat perbelanjaan") return "Perbelanjaan";
  return categoryLabelMap.get(key) ?? category;
}

export function featureDisplayLabel(feature: SearchFeature): string {
  return featureLabelMap.get(feature) ?? feature;
}

export function sortDisplayLabel(sort: SearchSortOption): string {
  return searchSortOptions.find(([value]) => value === sort)?.[1] ?? "Relevansi pencarian";
}

export function hasActiveSearchCriteria(
  criteria: Pick<SearchCriteria, "query" | "category" | "features" | "status">,
): boolean {
  return (
    criteria.query.trim().length > 0 ||
    criteria.category !== null ||
    criteria.features.length > 0 ||
    criteria.status !== null
  );
}

export function countActiveFilters(
  criteria: Pick<SearchCriteria, "category" | "features" | "status">,
): number {
  return (criteria.category ? 1 : 0) + criteria.features.length + (criteria.status ? 1 : 0);
}

export function criteriaSignature(criteria: SearchCriteria): string {
  return JSON.stringify({
    query: criteria.query.trim().toLowerCase(),
    category: criteria.category,
    features: [...criteria.features].sort(),
    status: criteria.status,
    sortBy: criteria.sortBy,
  });
}

export function buildPlaceSearchParams(
  criteria: SearchCriteria,
  coords: { lat: number; lng: number } | null = null,
  limit = 20,
): URLSearchParams {
  const params = new URLSearchParams();
  const trimmed = criteria.query.trim();
  if (trimmed) params.set("q", trimmed);
  if (criteria.category) params.set("category", criteria.category);
  if (criteria.features.length > 0) params.set("features", criteria.features.join(","));
  if (criteria.status) params.set("status", criteria.status);
  params.set("sort", criteria.sortBy);
  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    params.set("lat", coords.lat.toFixed(6));
    params.set("lng", coords.lng.toFixed(6));
  }
  params.set("limit", String(limit));
  return params;
}

export function validateSavedFilterDraft(
  name: string,
  criteria: Pick<SearchCriteria, "query" | "category" | "features" | "status">,
): string {
  const trimmed = name.trim();
  const length = Array.from(trimmed).length;
  if (!trimmed) return "Nama filter wajib diisi.";
  if (length < 2) return "Nama filter minimal 2 karakter.";
  if (length > 80) return "Nama filter maksimal 80 karakter.";
  if (!hasActiveSearchCriteria(criteria)) {
    return "Masukkan kata kunci atau pilih minimal satu filter sebelum menyimpan.";
  }
  return "";
}

export function formatDistanceMeters(meters: number | null | undefined): string | null {
  if (meters === null || meters === undefined || !Number.isFinite(meters) || meters < 0) {
    return null;
  }
  if (meters < 1000) return `${Math.round(meters)} m`;
  if (meters < 10_000) {
    const rounded = Math.round(meters / 100) / 10;
    return `${rounded.toFixed(1).replace(".", ",")} km`;
  }
  return `${Math.round(meters / 1000)} km`;
}

function isAvailableFlag(value: string | undefined): boolean {
  if (!value) return false;
  const lower = value.trim().toLowerCase();
  return lower === "yes" || lower === "designated";
}

export function availableFacilityLabels(attributes: AccessibilityAttributes): string[] {
  const labels: string[] = [];
  if (isAvailableFlag(attributes.wheelchair)) labels.push(attributeLabels.wheelchair);
  if (isAvailableFlag(attributes["toilets:wheelchair"])) {
    labels.push(attributeLabels["toilets:wheelchair"]);
  }
  if (isAvailableFlag(attributes.ramp) || isAvailableFlag(attributes["ramp:wheelchair"])) {
    labels.push(attributeLabels.ramp);
  }
  if (isAvailableFlag(attributes.elevator)) labels.push(attributeLabels.elevator);
  if (isAvailableFlag(attributes.tactile_paving)) labels.push(attributeLabels.tactile_paving);
  const parking = attributes["capacity:disabled"]?.trim();
  if (parking && (isAvailableFlag(parking) || (/^\d+$/.test(parking) && Number(parking) > 0))) {
    labels.push(attributeLabels["capacity:disabled"]);
  }
  return labels;
}

export function summarizeCriteriaLabels(criteria: SearchCriteria): string[] {
  const pills: string[] = [];
  if (criteria.category) pills.push(categoryDisplayLabel(criteria.category));
  for (const feature of criteria.features) {
    pills.push(featureDisplayLabel(feature));
  }
  if (criteria.status) pills.push(accessibilityStatusMeta[criteria.status].label);
  if (criteria.sortBy === "distance") pills.push("Urut: Jarak terdekat");
  if (criteria.sortBy === "status") pills.push("Urut: Status aksesibilitas");
  return pills;
}
