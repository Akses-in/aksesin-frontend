import type { NextRequest } from "next/server";
import { privateJsonError, proxyAuthenticatedSearchRequest } from "../_search-proxy";

export async function GET() {
  return proxyAuthenticatedSearchRequest("/api/me/search-filters", {
    method: "GET",
    fallback: "Filter favorit belum bisa dimuat.",
  });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateJsonError(400, "BAD_REQUEST", "Format permintaan tidak valid.");
  }

  return proxyAuthenticatedSearchRequest("/api/me/search-filters", {
    method: "POST",
    body,
    fallback: "Filter favorit belum bisa disimpan.",
  });
}
