import type { NextRequest } from "next/server";

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

const FORWARDED_PARAMS = ["q", "category", "status", "sort", "lat", "lng", "limit"] as const;

export async function GET(request: NextRequest) {
  const incoming = request.nextUrl.searchParams;
  const query = new URLSearchParams();

  for (const key of FORWARDED_PARAMS) {
    const value = incoming.get(key)?.trim();
    if (value) query.set(key, value);
  }

  const featureValues = incoming
    .getAll("features")
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (featureValues.length > 0) {
    query.set("features", featureValues.join(","));
  }

  if (!query.has("q") && !query.has("category") && !query.has("features") && !query.has("status")) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Masukkan kata kunci pencarian atau pilih minimal satu filter.",
    );
  }

  if (!query.has("limit")) {
    query.set("limit", "20");
  }

  const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:3000";

  try {
    const response = await fetch(new URL(`/api/places/search?${query}`, backend), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.data) {
      return errorResponse(
        response.ok ? 502 : response.status,
        body?.error?.code ?? "SEARCH_UNAVAILABLE",
        body?.error?.details?.[0]?.message ?? body?.error?.message ?? "Pencarian tempat gagal.",
      );
    }
    return Response.json(body, { headers: { "Cache-Control": "public, max-age=30" } });
  } catch {
    return errorResponse(502, "BACKEND_UNAVAILABLE", "Layanan pencarian belum bisa diakses.");
  }
}
