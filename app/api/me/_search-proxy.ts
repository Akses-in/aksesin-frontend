import { serverSupabase } from "@/lib/supabase";

export function privateJsonError(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

// Perantara server-side untuk endpoint /api/me/search-* agar token Bearer tidak pernah dikirim ke browser.
export async function proxyAuthenticatedSearchRequest(
  path: string,
  options: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown; fallback: string },
): Promise<Response> {
  const supabase = await serverSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || (!user.email_confirmed_at && !user.phone_confirmed_at)) {
    return privateJsonError(401, "UNAUTHORIZED", "Sesi tidak valid. Silakan masuk terlebih dahulu.");
  }
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) {
    return privateJsonError(401, "UNAUTHORIZED", "Sesi tidak valid. Silakan masuk terlebih dahulu.");
  }

  const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:3000";
  try {
    const response = await fetch(new URL(path, backend), {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });

    const body = (await response.json().catch(() => null)) as {
      data?: unknown;
      error?: { code?: string; message?: string; details?: { message?: string }[] };
    } | null;

    if (!response.ok || body?.data === undefined) {
      const code = body?.error?.code ?? "REQUEST_FAILED";
      const message =
        response.status >= 500 && response.status !== 503
          ? options.fallback
          : (body?.error?.details?.[0]?.message ?? body?.error?.message ?? options.fallback);
      return privateJsonError(response.ok ? 502 : response.status, code, message);
    }

    return Response.json(body, {
      status: response.status,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return privateJsonError(
      502,
      "BACKEND_UNAVAILABLE",
      "Server Aksesin belum bisa dihubungi. Coba lagi beberapa saat lagi.",
    );
  }
}
