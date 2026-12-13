import type { NextRequest } from "next/server";
import { privateJsonError, proxyAuthenticatedSearchRequest } from "../_search-proxy";

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get("status");
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return proxyAuthenticatedSearchRequest(`/api/me/reports${query}`, {
    fallback: "Daftar laporan belum bisa dimuat. Coba lagi.",
  });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateJsonError(400, "BAD_REQUEST", "Data laporan tidak valid.");
  }

  return proxyAuthenticatedSearchRequest("/api/me/reports", {
    method: "POST",
    body,
    fallback: "Laporan lokasi belum dapat dikirim. Coba lagi.",
  });
}
