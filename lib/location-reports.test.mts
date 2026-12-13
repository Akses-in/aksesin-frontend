import assert from "node:assert/strict";
import { test } from "node:test";
import {
  REPORT_BASE_POINTS,
  REPORT_PHOTO_BONUS_POINTS,
  canUserEditReport,
  reportCategories,
  reportCategoryLabels,
  reportStatusMeta,
} from "./location-reports.ts";

test("location-reports: kategori dan status memiliki label serta badge warna yang lengkap", () => {
  assert.equal(reportCategories.length, 7);
  for (const cat of reportCategories) {
    assert.ok(reportCategoryLabels[cat].length > 0);
  }

  assert.equal(reportStatusMeta.pending.badgeClass, "badge report-status-pending");
  assert.equal(reportStatusMeta.approved.badgeClass, "badge report-status-approved");
  assert.equal(reportStatusMeta.rejected.badgeClass, "badge report-status-rejected");
  assert.equal(reportStatusMeta.revision_required.badgeClass, "badge report-status-revision");
});

test("location-reports: aturan edit hanya untuk status pending dan revision_required", () => {
  assert.equal(canUserEditReport("pending"), true);
  assert.equal(canUserEditReport("revision_required"), true);
  assert.equal(canUserEditReport("approved"), false);
  assert.equal(canUserEditReport("rejected"), false);
});

test("location-reports: konstanta poin reward sesuai ketentuan", () => {
  assert.equal(REPORT_BASE_POINTS, 50);
  assert.equal(REPORT_PHOTO_BONUS_POINTS, 10);
});
