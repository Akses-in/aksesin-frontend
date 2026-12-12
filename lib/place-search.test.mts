import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY_SEARCH_CRITERIA,
  availableFacilityLabels,
  buildPlaceSearchParams,
  categoryDisplayLabel,
  countActiveFilters,
  formatDistanceMeters,
  hasActiveSearchCriteria,
  summarizeCriteriaLabels,
  validateSavedFilterDraft,
} from "./place-search.ts";

test("PBI-07: hasActiveSearchCriteria & countActiveFilters menghitung kriteria dengan tepat", () => {
  assert.equal(hasActiveSearchCriteria(EMPTY_SEARCH_CRITERIA), false);
  assert.equal(countActiveFilters(EMPTY_SEARCH_CRITERIA), 0);

  const active = {
    query: "RSUD",
    category: "kesehatan" as const,
    features: ["wheelchair", "ramp"] as const,
    status: "accessible" as const,
    sortBy: "distance" as const,
  };
  assert.equal(hasActiveSearchCriteria({ ...active, features: [...active.features] }), true);
  assert.equal(countActiveFilters({ ...active, features: [...active.features] }), 4);
});

test("PBI-07: buildPlaceSearchParams menyusun query parameter kombinasi filter, sort, dan koordinat", () => {
  const params = buildPlaceSearchParams(
    {
      query: "  Thamrin ",
      category: "perbelanjaan",
      features: ["wheelchair", "elevator"],
      status: "accessible",
      sortBy: "distance",
    },
    { lat: -6.194, lng: 106.8224 },
    15,
  );
  assert.equal(params.get("q"), "Thamrin");
  assert.equal(params.get("category"), "perbelanjaan");
  assert.equal(params.get("features"), "wheelchair,elevator");
  assert.equal(params.get("status"), "accessible");
  assert.equal(params.get("sort"), "distance");
  assert.equal(params.get("lat"), "-6.194000");
  assert.equal(params.get("lng"), "106.822400");
  assert.equal(params.get("limit"), "15");
});

test("PBI-07: validateSavedFilterDraft menolak nama kosong/terlalu pendek/panjang dan kriteria kosong", () => {
  assert.equal(validateSavedFilterDraft("", { ...EMPTY_SEARCH_CRITERIA, category: "taman" }), "Nama filter wajib diisi.");
  assert.equal(validateSavedFilterDraft("A", { ...EMPTY_SEARCH_CRITERIA, category: "taman" }), "Nama filter minimal 2 karakter.");
  assert.equal(
    validateSavedFilterDraft("x".repeat(81), { ...EMPTY_SEARCH_CRITERIA, category: "taman" }),
    "Nama filter maksimal 80 karakter.",
  );
  assert.equal(
    validateSavedFilterDraft("Filter Kosong", EMPTY_SEARCH_CRITERIA),
    "Masukkan kata kunci atau pilih minimal satu filter sebelum menyimpan.",
  );
  assert.equal(
    validateSavedFilterDraft("Taman Aksesibel", { ...EMPTY_SEARCH_CRITERIA, category: "taman", status: "accessible" }),
    "",
  );
});

test("PBI-08: formatDistanceMeters dan availableFacilityLabels memformat ringkasan hasil dengan benar", () => {
  assert.equal(formatDistanceMeters(null), null);
  assert.equal(formatDistanceMeters(340), "340 m");
  assert.equal(formatDistanceMeters(1450), "1,5 km");
  assert.equal(formatDistanceMeters(12300), "12 km");

  const facilities = availableFacilityLabels({
    wheelchair: "yes",
    "ramp:wheelchair": "yes",
    elevator: "no",
    "capacity:disabled": "3",
  });
  assert.deepEqual(facilities, ["Akses kursi roda", "Ramp", "Parkir disabilitas"]);
  assert.deepEqual(availableFacilityLabels({ "capacity:disabled": "0", wheelchair: "limited" }), []);
});

test("PBI-08: summarizeCriteriaLabels dan categoryDisplayLabel menghasilkan label Bahasa Indonesia", () => {
  assert.equal(categoryDisplayLabel("Pusat Perbelanjaan"), "Perbelanjaan");
  assert.equal(categoryDisplayLabel("layanan publik"), "Layanan Publik");

  const labels = summarizeCriteriaLabels({
    query: "stasiun",
    category: "transportasi",
    features: ["wheelchair", "tactile_paving"],
    status: "partial",
    sortBy: "status",
  });
  assert.deepEqual(labels, [
    "Transportasi",
    "Akses kursi roda",
    "Guiding block",
    "Partially Accessible",
    "Urut: Status aksesibilitas",
  ]);
});
