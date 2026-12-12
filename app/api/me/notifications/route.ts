import { proxyAuthenticatedSearchRequest } from "../_search-proxy";

export async function GET() {
  return proxyAuthenticatedSearchRequest("/api/me/notifications", {
    fallback: "Notifikasi belum bisa dimuat.",
  });
}
