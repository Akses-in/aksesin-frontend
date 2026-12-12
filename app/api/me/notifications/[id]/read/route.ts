import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/place";
import { privateJsonError, proxyAuthenticatedSearchRequest } from "../../../_search-proxy";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (id !== "all" && !isUuid(id)) {
    return privateJsonError(400, "VALIDATION_ERROR", "ID notifikasi tidak valid.");
  }

  return proxyAuthenticatedSearchRequest(`/api/me/notifications/${id}/read`, {
    method: "PATCH",
    fallback: "Gagal memperbarui status notifikasi.",
  });
}
