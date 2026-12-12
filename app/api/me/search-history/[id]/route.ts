import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/place";
import { privateJsonError, proxyAuthenticatedSearchRequest } from "../../_search-proxy";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return privateJsonError(400, "VALIDATION_ERROR", "ID riwayat pencarian tidak valid.");
  }

  return proxyAuthenticatedSearchRequest(`/api/me/search-history/${id}`, {
    method: "DELETE",
    fallback: "Riwayat pencarian belum bisa dihapus.",
  });
}
