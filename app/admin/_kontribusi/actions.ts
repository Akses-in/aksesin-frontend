"use server";

import { revalidatePath } from "next/cache";
import { adminAccessToken, adminApi } from "../_impor-osm/backend";

export async function reviewContribution(id: string, form: FormData) {
  const token = await adminAccessToken(true);
  const status = form.get("status");
  const result = await adminApi(
    `/api/admin/place-contributions/${encodeURIComponent(id)}`,
    token,
    {
      method: "PATCH",
      body: status === "approved"
        ? { status, accessibilityStatus: form.get("accessibilityStatus") }
        : { status, reason: form.get("reason") },
    },
  );
  if (!result.ok) return result.message;
  revalidatePath("/admin/kontribusi");
  return "";
}
