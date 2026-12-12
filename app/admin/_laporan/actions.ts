"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/place";
import { adminAccessToken, adminApi } from "../_impor-osm/backend";

export async function reviewLocationReport(
  reportId: string,
  payload:
    | { decision: "approve"; adminNote?: string }
    | { decision: "reject"; reason: string }
    | { decision: "request_revision"; note: string },
): Promise<{ ok: boolean; error?: string }> {
  if (!isUuid(reportId)) {
    return { ok: false, error: "ID laporan tidak valid." };
  }

  const token = await adminAccessToken(true);
  const result = await adminApi(
    `/api/admin/reports/${encodeURIComponent(reportId)}/decision`,
    token,
    {
      method: "PATCH",
      body: payload,
    },
  );

  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  revalidatePath("/admin/laporan");
  revalidatePath("/laporan-saya");
  revalidatePath("/poin-saya");
  revalidatePath("/notifikasi");
  return { ok: true };
}
