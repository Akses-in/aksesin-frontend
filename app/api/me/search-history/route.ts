import type { NextRequest } from "next/server";
import { privateJsonError, proxyAuthenticatedSearchRequest } from "../_search-proxy";

export async function GET(request: NextRequest) {
  const limit = request.nextUrl.searchParams.get("limit")?.trim();
  const query = limit ? `?limit=${encodeURIComponent(limit)}` : "";
  return proxyAuthenticatedSearchRequest(`/api/me/search-history${query}`, {
    method: "GET",
    fallback: "Riwayat pencarian belum bisa dimuat.",
  });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateJsonError(400, "BAD_REQUEST", "Format permintaan tidak valid.");
  }

  return proxyAuthenticatedSearchRequest("/api/me/search-history", {
    method: "POST",
    body,
    fallback: "Riwayat pencarian belum bisa disimpan.",
  });
}

export async function DELETE() {
  return proxyAuthenticatedSearchRequest("/api/me/search-history", {
    method: "DELETE",
    fallback: "Riwayat pencarian belum bisa dihapus.",
  });
}
