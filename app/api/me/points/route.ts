import { proxyAuthenticatedSearchRequest } from "../_search-proxy";

export async function GET() {
  return proxyAuthenticatedSearchRequest("/api/me/points", {
    fallback: "Data poin reward belum bisa dimuat.",
  });
}
