import { placeNoteActivity, type MyPlaceNote } from "./place-detail";

// Tabel catatan pengalaman tidak dibuka untuk Supabase client, jadi riwayat catatan dibaca lewat
// backend Express dengan token sesi. Dipanggil hanya dari Server Component.
export async function readMyPlaceNoteActivities(accessToken: string | null) {
  if (!accessToken) return { items: [], error: true };
  const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:3000";
  try {
    const response = await fetch(new URL("/api/me/place-notes?limit=30", backend), {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json().catch(() => null)) as {
      data?: { items?: MyPlaceNote[] };
      error?: { code?: string };
    } | null;
    // Migration catatan belum diterapkan: diperlakukan seperti tabel lain yang belum ada, tanpa pesan error.
    if (response.status === 503 && body?.error?.code === "NOTES_UNAVAILABLE") return { items: [], error: false };
    if (!response.ok || !Array.isArray(body?.data?.items)) return { items: [], error: true };
    return { items: body.data.items.map(placeNoteActivity), error: false };
  } catch {
    return { items: [], error: true };
  }
}
