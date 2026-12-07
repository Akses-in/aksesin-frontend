import { backendErrorMessage } from "@/lib/place-detail";
import { accountName, serverSupabase } from "@/lib/supabase";

export type BackendResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

// Dipanggil hanya dari server Next.js. Token sesi diteruskan ke Express lewat header
// Authorization dan tidak pernah dikirim ke browser.
export async function placeBackend<T>(
  path: string,
  options: { fallback: string; token?: string | null; method?: string; body?: unknown },
): Promise<BackendResult<T>> {
  const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:3000";
  let response: Response;
  try {
    response = await fetch(new URL(path, backend), {
      method: options.method ?? "GET",
      headers: {
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { ok: false, status: 0, code: "BACKEND_UNAVAILABLE", message: "Server Aksesin belum bisa dihubungi. Coba lagi beberapa saat lagi." };
  }

  const body = (await response.json().catch(() => null)) as { data?: T; error?: { code?: unknown; message?: unknown } } | null;
  if (!response.ok || body?.data === undefined) {
    const code = typeof body?.error?.code === "string" ? body.error.code : "REQUEST_FAILED";
    // Pesan dari backend sudah aman dan berbahasa Indonesia. Error server tak terduga memakai pesan cadangan.
    const message = response.status >= 500 && response.status !== 503 ? options.fallback : backendErrorMessage(body, options.fallback);
    return { ok: false, status: response.status, code, message };
  }
  return { ok: true, data: body.data };
}

// Halaman detail terbuka untuk pengunjung. Sesi hanya dibaca untuk menandai catatan milik sendiri.
// getUser mengembalikan error tanpa melempar, jadi kegagalan Supabase Auth membuat halaman tampil
// sebagai pengunjung. Jangan bungkus dengan try/catch: cookies() dan connection() harus bebas melempar.
export async function optionalViewer() {
  const supabase = await serverSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || (!user.email_confirmed_at && !user.phone_confirmed_at)) return null;
  const { data: { session } } = await supabase.auth.getSession();
  return { name: accountName(user) || "Akun", token: session?.access_token ?? null };
}
