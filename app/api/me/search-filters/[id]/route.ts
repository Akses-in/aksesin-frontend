import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/place";
import { privateJsonError, proxyAuthenticatedSearchRequest } from "../../_search-proxy";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return privateJsonError(400, "VALIDATION_ERROR", "ID filter tidak valid.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateJsonError(400, "BAD_REQUEST", "Format permintaan tidak valid.");
  }

  return proxyAuthenticatedSearchRequest(`/api/me/search-filters/${id}`, {
    method: "PATCH",
    body,
    fallback: "Filter favorit belum bisa diperbarui.",
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return privateJsonError(400, "VALIDATION_ERROR", "ID filter tidak valid.");
  }

  return proxyAuthenticatedSearchRequest(`/api/me/search-filters/${id}`, {
    method: "DELETE",
    fallback: "Filter favorit belum bisa dihapus.",
  });
}
