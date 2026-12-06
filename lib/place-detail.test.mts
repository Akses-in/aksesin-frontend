import assert from "node:assert/strict";
import { test } from "node:test";
import {
  backendErrorMessage,
  facilityGroups,
  formatDateTimeWib,
  groupNotesByFacility,
  isSafePhotoSrc,
  latestUpdateSummary,
  photoAlt,
  placeNoteActivity,
  relativeTimeId,
  validateNoteInput,
  type PlaceNote,
} from "./place-detail.ts";

const PLACE = "44444444-4444-4444-8444-444444444444";
const REVIEW = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

test("facilityGroups: atribut OSM dikelompokkan per fasilitas dan yang kosong tidak ditampilkan", () => {
  const groups = facilityGroups({
    wheelchair: "limited",
    "wheelchair:description": "Pintu samping punya ramp",
    elevator: "yes",
    "toilets:wheelchair": "  ",
  });
  assert.deepEqual(groups.map((group) => group.facility), ["entrance", "toilet", "ramp_elevator", "parking", "tactile_path", "other"]);
  const entrance = groups[0];
  assert.equal(entrance.label, "Pintu masuk dan akses kursi roda");
  assert.deepEqual(entrance.info.map(({ label, value }) => [label, value]), [
    ["Akses kursi roda", "Terbatas"],
    ["Keterangan kursi roda", "Pintu samping punya ramp"],
  ]);
  assert.deepEqual(groups[1].info, [], "nilai kosong dianggap belum ada informasi");
  assert.deepEqual(groups[2].info.map(({ value }) => value), ["Ya"]);
  assert.equal(groups[5].hasOsmFields, false);
  assert.ok(facilityGroups(null).every((group) => group.info.length === 0));
});

test("groupNotesByFacility: catatan masuk ke kelompok fasilitasnya", () => {
  const note = (id: string, facility: PlaceNote["facility"]): PlaceNote => ({
    id, placeId: PLACE, facility, note: "Catatan uji yang cukup panjang.", authorName: "Naufal P.",
    createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z", isMine: false,
  });
  const groups = groupNotesByFacility([note("1", "toilet"), note("2", "other"), note("3", "toilet")]);
  assert.deepEqual(groups.toilet.map((item) => item.id), ["1", "3"]);
  assert.deepEqual(groups.other.map((item) => item.id), ["2"]);
  assert.deepEqual(groups.parking, []);
});

test("validateNoteInput: pesan sama dengan backend", () => {
  assert.deepEqual(validateNoteInput("", "Catatan yang cukup panjang"), { field: "facility", message: "Pilih fasilitas." });
  assert.deepEqual(validateNoteInput("lift", "Catatan yang cukup panjang"), { field: "facility", message: "Fasilitas tidak dikenal." });
  assert.equal(validateNoteInput("toilet", "   ")?.message, "Catatan tidak boleh kosong.");
  assert.equal(validateNoteInput("toilet", "Pendek")?.message, "Catatan minimal 10 karakter.");
  assert.equal(validateNoteInput("toilet", "\u{1F44D}".repeat(5))?.message, "Catatan minimal 10 karakter.");
  assert.equal(validateNoteInput("toilet", "a".repeat(1001))?.message, "Catatan maksimal 1000 karakter.");
  assert.equal(validateNoteInput("toilet", null)?.message, "Catatan wajib diisi.");
  assert.equal(validateNoteInput("parking", "  Parkir difabel ada di dekat lobi.  "), null);
});

test("relativeTimeId: waktu pembaruan dalam Bahasa Indonesia", () => {
  const now = Date.parse("2026-12-06T12:00:00.000Z");
  assert.equal(relativeTimeId("2026-12-06T11:59:30.000Z", now), "baru saja");
  assert.equal(relativeTimeId("2026-12-06T11:15:00.000Z", now), "45 menit lalu");
  assert.equal(relativeTimeId("2026-12-06T07:00:00.000Z", now), "5 jam lalu");
  assert.equal(relativeTimeId("2026-12-03T12:00:00.000Z", now), "3 hari lalu");
  assert.equal(relativeTimeId("2026-09-01T12:00:00.000Z", now), "3 bulan lalu");
  assert.equal(relativeTimeId("2024-11-01T12:00:00.000Z", now), "2 tahun lalu");
  assert.equal(relativeTimeId("2026-12-07T12:00:00.000Z", now), "baru saja", "waktu di masa depan tidak negatif");
  assert.equal(relativeTimeId("bukan tanggal", now), "");
  assert.equal(formatDateTimeWib("2026-12-06T03:05:00.000Z"), "6 Desember 2026 pukul 10.05 WIB");
});

test("latestUpdateSummary: teks pembaruan terakhir lengkap dengan sumbernya", () => {
  const now = Date.parse("2026-12-06T12:00:00.000Z");
  assert.deepEqual(latestUpdateSummary({ at: "2026-12-03T12:00:00.000Z", source: "review" }, now), {
    at: "2026-12-03T12:00:00.000Z",
    relative: "3 hari lalu",
    full: "3 Desember 2026 pukul 19.00 WIB",
    source: "dari review pengguna",
  });
  assert.equal(latestUpdateSummary({ at: "2026-12-06T11:59:59.000Z", source: "osm" }, now)?.source, "dari data OpenStreetMap");
  assert.equal(latestUpdateSummary(null, now), null);
  assert.equal(latestUpdateSummary({ at: "bukan tanggal", source: "note" }, now), null);
});

test("isSafePhotoSrc: hanya path foto internal tempat ini atau https", () => {
  assert.equal(isSafePhotoSrc(`/api/places/${PLACE}/photos/${REVIEW}/0`, PLACE), true);
  assert.equal(isSafePhotoSrc("https://images.example.org/a.jpg", PLACE), true);
  assert.equal(isSafePhotoSrc("http://images.example.org/a.jpg", PLACE), false);
  assert.equal(isSafePhotoSrc("javascript:alert(1)", PLACE), false);
  assert.equal(isSafePhotoSrc("data:image/png;base64,AAAA", PLACE), false);
  assert.equal(isSafePhotoSrc("https://user:rahasia@example.org/a.jpg", PLACE), false);
  assert.equal(isSafePhotoSrc(`/api/places/${PLACE}/photos/../../admin`, PLACE), false);
  assert.equal(photoAlt({ authorName: "Naufal P." }, "Museum Nasional", 2), "Foto fasilitas 2 di Museum Nasional, dari ulasan Naufal P.");
});

test("backendErrorMessage: memakai pesan detail, lalu pesan umum, lalu cadangan", () => {
  assert.equal(backendErrorMessage({ error: { message: "Input tidak valid.", details: [{ message: "Catatan minimal 10 karakter." }] } }, "x"), "Catatan minimal 10 karakter.");
  assert.equal(backendErrorMessage({ error: { message: "Tempat tidak ditemukan." } }, "x"), "Tempat tidak ditemukan.");
  assert.equal(backendErrorMessage(null, "Coba lagi."), "Coba lagi.");
});

test("placeNoteActivity: catatan milik sendiri tampil sebagai aktivitas", () => {
  const item = placeNoteActivity({
    id: "n1", placeId: PLACE, placeName: "Museum Nasional", placeCategory: "wisata dan budaya", placeAddress: "Jl. Medan Merdeka Barat",
    facility: "toilet", note: "Toilet difabel ada di lantai dasar.", createdAt: "2026-12-05T02:00:00.000Z", updatedAt: "2026-12-05T02:00:00.000Z",
  });
  assert.deepEqual(item, {
    id: "n1",
    type: "note",
    title: "Menulis catatan pengalaman di Museum Nasional",
    subtitle: "Toilet difabel · wisata dan budaya · Jl. Medan Merdeka Barat",
    message: "Toilet difabel ada di lantai dasar.",
    badge: "Catatan pengalaman",
    badgeClass: "badge",
    created_at: "2026-12-05T02:00:00.000Z",
  });
  const bare = placeNoteActivity({ ...{ id: "n2", placeId: PLACE, placeName: "", placeCategory: "", placeAddress: "" },
    facility: "other", note: "Catatan lain yang cukup panjang.", createdAt: "2026-12-05T02:00:00.000Z", updatedAt: "2026-12-05T02:00:00.000Z" });
  assert.equal(bare.title, "Menulis catatan pengalaman di sebuah tempat");
  assert.equal(bare.subtitle, "Lainnya");
});
