import {
  attributeLabels,
  attributeValueLabel,
  type AccessibilityAttributeKey,
  type AccessibilityAttributes,
  type AccessibilityStatus,
} from "./accessibility.ts";

// PBI-11 dan PBI-12: tipe data dan helper murni untuk halaman detail tempat.
// Bentuk data mengikuti respons backend Express (/api/places/:id, /notes, /photos).

export type LatestUpdateSource = "osm" | "place" | "review" | "note";
export type LatestUpdate = { at: string; source: LatestUpdateSource };

export type PlaceDetail = {
  id: string;
  name: string;
  category: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  accessibilityStatus: AccessibilityStatus;
  accessibilityAttributes: AccessibilityAttributes;
  dataSource: "manual" | "osm";
  osmType: "node" | "way" | "relation" | null;
  osmId: number | null;
  sourceUpdatedAt: string | null;
  updatedAt: string;
  latestUpdate: LatestUpdate | null;
};

export const noteFacilityKeys = ["entrance", "toilet", "ramp_elevator", "parking", "tactile_path", "other"] as const;
export type NoteFacility = (typeof noteFacilityKeys)[number];

export type PlaceNote = {
  id: string;
  placeId: string;
  facility: NoteFacility;
  note: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  isMine: boolean;
};

export type PlacePhoto = {
  id: string;
  reviewId: string;
  index: number;
  src: string;
  external: boolean;
  authorName: string;
  reviewedAt: string;
};

export type PhotoPage = { items: PlacePhoto[]; nextCursor: string | null };

export type MyPlaceNote = {
  id: string;
  placeId: string;
  placeName: string;
  placeCategory: string;
  placeAddress: string;
  facility: NoteFacility;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export const noteMinLength = 10;
export const noteMaxLength = 1000;
export const photoPageSize = 12;

export const facilityLabels: Record<NoteFacility, string> = {
  entrance: "Pintu masuk dan akses kursi roda",
  toilet: "Toilet difabel",
  ramp_elevator: "Ramp dan lift",
  parking: "Parkir difabel",
  tactile_path: "Jalur pemandu (tactile paving)",
  other: "Lainnya",
};

// Atribut OSM yang ditampilkan di setiap kelompok fasilitas. "Lainnya" tidak punya atribut OSM.
const facilityAttributes: Record<NoteFacility, AccessibilityAttributeKey[]> = {
  entrance: ["wheelchair", "wheelchair:description"],
  toilet: ["toilets:wheelchair"],
  ramp_elevator: ["ramp", "ramp:wheelchair", "elevator"],
  parking: ["capacity:disabled"],
  tactile_path: ["tactile_paving"],
  other: [],
};

export type FacilityInfo = { key: AccessibilityAttributeKey; label: string; value: string };
export type FacilityGroup = { facility: NoteFacility; label: string; hasOsmFields: boolean; info: FacilityInfo[] };

function cleanValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function facilityGroups(attributes: AccessibilityAttributes | null | undefined): FacilityGroup[] {
  const source = attributes ?? {};
  return noteFacilityKeys.map((facility) => ({
    facility,
    label: facilityLabels[facility],
    hasOsmFields: facilityAttributes[facility].length > 0,
    info: facilityAttributes[facility].flatMap((key) => {
      const value = cleanValue(source[key]);
      if (!value) return [];
      // Keterangan bebas dari OSM ditampilkan apa adanya, nilai lain diterjemahkan.
      return [{ key, label: attributeLabels[key], value: key === "wheelchair:description" ? value : attributeValueLabel(value) }];
    }),
  }));
}

export function groupNotesByFacility(notes: PlaceNote[]) {
  const groups = Object.fromEntries(noteFacilityKeys.map((key) => [key, [] as PlaceNote[]])) as Record<NoteFacility, PlaceNote[]>;
  for (const note of notes) groups[note.facility]?.push(note);
  return groups;
}

export function isNoteFacility(value: unknown): value is NoteFacility {
  return typeof value === "string" && (noteFacilityKeys as readonly string[]).includes(value);
}

// Pesan sama dengan validasi backend supaya pengguna melihat pesan yang konsisten.
export function validateNoteInput(facility: unknown, note: unknown) {
  if (typeof facility !== "string" || !facility) return { field: "facility" as const, message: "Pilih fasilitas." };
  if (!isNoteFacility(facility)) return { field: "facility" as const, message: "Fasilitas tidak dikenal." };
  if (typeof note !== "string") return { field: "note" as const, message: "Catatan wajib diisi." };
  const length = Array.from(note.trim()).length;
  if (!length) return { field: "note" as const, message: "Catatan tidak boleh kosong." };
  if (length < noteMinLength) return { field: "note" as const, message: `Catatan minimal ${noteMinLength} karakter.` };
  if (length > noteMaxLength) return { field: "note" as const, message: `Catatan maksimal ${noteMaxLength} karakter.` };
  return null;
}

export const latestUpdateSourceLabels: Record<LatestUpdateSource, string> = {
  osm: "dari data OpenStreetMap",
  place: "dari data tempat Aksesin",
  review: "dari review pengguna",
  note: "dari catatan pengguna",
};

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

export function relativeTimeId(iso: string, now: number) {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return "";
  const diff = Math.max(0, now - time);
  if (diff < minute) return "baru saja";
  if (diff < hour) return `${Math.floor(diff / minute)} menit lalu`;
  if (diff < day) return `${Math.floor(diff / hour)} jam lalu`;
  if (diff < 30 * day) return `${Math.floor(diff / day)} hari lalu`;
  if (diff < 365 * day) return `${Math.floor(diff / (30 * day))} bulan lalu`;
  return `${Math.floor(diff / (365 * day))} tahun lalu`;
}

// Dipanggil sekali per request oleh Server Component, jadi waktu sekarang diambil di sini.
export function latestUpdateSummary(latest: LatestUpdate | null, now = Date.now()) {
  const relative = latest ? relativeTimeId(latest.at, now) : "";
  if (!latest || !relative) return null;
  return { at: latest.at, relative, full: formatDateTimeWib(latest.at), source: latestUpdateSourceLabels[latest.source] };
}

const wibDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const wibDateTime = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

export function formatDateWib(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : wibDate.format(date);
}

export function formatDateTimeWib(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : `${wibDateTime.format(date)} WIB`;
}

export function photoAlt(photo: Pick<PlacePhoto, "authorName">, placeName: string, position: number) {
  return `Foto fasilitas ${position} di ${placeName}, dari ulasan ${photo.authorName}`;
}

// Hanya path foto internal atau URL https yang boleh dipakai sebagai src gambar.
export function isSafePhotoSrc(src: string, placeId: string) {
  if (src.startsWith(`/api/places/${placeId}/photos/`)) return /^\/api\/places\/[0-9a-f-]{36}\/photos\/[0-9a-f-]{36}\/\d{1,2}$/i.test(src);
  try {
    const url = new URL(src);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

type BackendErrorBody = { error?: { message?: unknown; details?: { message?: unknown }[] } } | null;

export function backendErrorMessage(body: BackendErrorBody, fallback: string) {
  const detail = body?.error?.details?.[0]?.message;
  if (typeof detail === "string" && detail) return detail;
  const message = body?.error?.message;
  return typeof message === "string" && message ? message : fallback;
}

// Bentuk item untuk halaman riwayat aktivitas (type "note").
export function placeNoteActivity(note: MyPlaceNote) {
  return {
    id: note.id,
    type: "note" as const,
    title: `Menulis catatan pengalaman di ${note.placeName || "sebuah tempat"}`,
    subtitle: [facilityLabels[note.facility], note.placeCategory, note.placeAddress].filter(Boolean).join(" · "),
    message: note.note,
    badge: "Catatan pengalaman",
    badgeClass: "badge",
    created_at: note.createdAt,
  };
}
