import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/place";
import { privateJsonError, proxyAuthenticatedSearchRequest } from "../../_search-proxy";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return privateJsonError(400, "VALIDATION_ERROR", "ID laporan tidak valid.");
  }
  return proxyAuthenticatedSearchRequest(`/api/me/reports/${id}`, {
    fallback: "Detail laporan belum bisa dimuat.",
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return privateJsonError(400, "VALIDATION_ERROR", "ID laporan tidak valid.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateJsonError(400, "BAD_REQUEST", "Data pembaruan laporan tidak valid.");
  }

  return proxyAuthenticatedSearchRequest(`/api/me/reports/${id}`, {
    method: "PATCH",
    body,
    fallback: "Perubahan laporan belum dapat disimpan. Coba lagi.",
  });
}
