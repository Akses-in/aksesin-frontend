import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/place";

function errorResponse(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

// PBI-12: perantara daftar foto galeri. Data publik, jadi tidak ada token yang diteruskan.
export async function GET(request: NextRequest, { params }: RouteContext<"/api/places/[id]/photos">) {
  const { id } = await params;
  const limit = request.nextUrl.searchParams.get("limit") ?? "12";
  const cursor = request.nextUrl.searchParams.get("cursor");
  if (!isUuid(id) || !/^\d{1,2}$/.test(limit) || (cursor !== null && !/^\d{1,6}$/.test(cursor))) {
    return errorResponse(400, "VALIDATION_ERROR", "Permintaan galeri foto tidak valid.");
  }

  const query = new URLSearchParams({ limit });
  if (cursor) query.set("cursor", cursor);
  const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:3000";

  try {
    const response = await fetch(new URL(`/api/places/${id}/photos?${query}`, backend), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.data) {
      return errorResponse(response.ok ? 502 : response.status, body?.error?.code ?? "GALLERY_UNAVAILABLE",
        body?.error?.message ?? "Galeri foto belum bisa dimuat.");
    }
    return Response.json(body, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch {
    return errorResponse(502, "BACKEND_UNAVAILABLE", "Galeri foto belum bisa dimuat. Coba lagi beberapa saat lagi.");
  }
}
