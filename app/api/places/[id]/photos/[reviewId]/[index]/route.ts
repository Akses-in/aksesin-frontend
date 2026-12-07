import { isUuid } from "@/lib/place";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

// Isi foto berasal dari pengguna. nosniff dan sandbox mencegah browser menjalankannya sebagai dokumen.
const safeHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};

function textResponse(status: number, message: string) {
  return new Response(message, {
    status,
    headers: { ...safeHeaders, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// PBI-12: perantara file foto galeri dari backend. Tidak pernah mengambil URL foto dari luar (tanpa SSRF).
export async function GET(_request: Request, { params }: RouteContext<"/api/places/[id]/photos/[reviewId]/[index]">) {
  const { id, reviewId, index } = await params;
  if (!isUuid(id) || !isUuid(reviewId) || !/^\d{1,2}$/.test(index)) {
    return textResponse(404, "Foto tidak ditemukan.");
  }

  const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:3000";
  try {
    const response = await fetch(new URL(`/api/places/${id}/photos/${reviewId}/${index}`, backend), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404) return textResponse(404, "Foto tidak ditemukan.");
    const type = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!response.ok || !imageTypes.has(type)) return textResponse(502, "Foto belum bisa dimuat.");

    return new Response(response.body, {
      headers: { ...safeHeaders, "Content-Type": type, "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return textResponse(502, "Foto belum bisa dimuat.");
  }
}
