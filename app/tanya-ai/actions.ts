"use server";

import { revalidatePath } from "next/cache";
import {
  aiBackendRequest,
  type AiChatMessage,
  type AiChatSearchResult,
  type AiChatSession,
  type AiChatSessionDetail,
} from "@/lib/ai-chat";
import { verifiedAccount } from "@/lib/supabase";

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

async function getAuthToken() {
  const { supabase, user } = await verifiedAccount(true);
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Sesi pengguna tidak valid. Silakan masuk kembali.");
  }

  return { token: session.access_token, user };
}

export async function listSessionsAction(): Promise<{
  data?: AiChatSession[];
  error?: string;
}> {
  try {
    const { token } = await getAuthToken();
    const resp = await aiBackendRequest("/api/ai-chat/sessions", token);
    if (!resp || !resp.ok) {
      return { error: "Gagal memuat daftar percakapan." };
    }
    const json = (await resp.json()) as { data: AiChatSession[] };
    return { data: json.data };
  } catch (err: unknown) {
    return { error: getErrorMessage(err, "Terjadi kesalahan saat memuat percakapan.") };
  }
}

export async function createSessionAction(title?: string): Promise<{
  data?: AiChatSession;
  error?: string;
}> {
  try {
    const { token } = await getAuthToken();
    const resp = await aiBackendRequest("/api/ai-chat/sessions", token, {
      method: "POST",
      body: { title: title?.trim() || undefined },
    });
    if (!resp || !resp.ok) {
      const errJson = await resp?.json().catch(() => ({}));
      return { error: errJson?.message || "Gagal membuat sesi percakapan baru." };
    }
    const json = (await resp.json()) as { data: AiChatSession };
    revalidatePath("/tanya-ai");
    return { data: json.data };
  } catch (err: unknown) {
    return { error: getErrorMessage(err, "Gagal membuat sesi percakapan baru.") };
  }
}

export async function getSessionDetailAction(sessionId: string): Promise<{
  data?: AiChatSessionDetail;
  error?: string;
}> {
  try {
    const { token } = await getAuthToken();
    const resp = await aiBackendRequest(`/api/ai-chat/sessions/${sessionId}`, token);
    if (!resp || !resp.ok) {
      const errJson = await resp?.json().catch(() => ({}));
      return { error: errJson?.message || "Gagal memuat isi percakapan." };
    }
    const json = (await resp.json()) as { data: AiChatSessionDetail };
    return { data: json.data };
  } catch (err: unknown) {
    return { error: getErrorMessage(err, "Gagal memuat isi percakapan.") };
  }
}

export async function renameSessionAction(
  sessionId: string,
  newTitle: string,
): Promise<{
  data?: AiChatSession;
  error?: string;
}> {
  const trimmed = newTitle.trim();
  if (!trimmed) {
    return { error: "Judul percakapan tidak boleh kosong." };
  }
  if (trimmed.length > 100) {
    return { error: "Judul percakapan maksimal 100 karakter." };
  }

  try {
    const { token } = await getAuthToken();
    const resp = await aiBackendRequest(`/api/ai-chat/sessions/${sessionId}`, token, {
      method: "PATCH",
      body: { title: trimmed },
    });
    if (!resp || !resp.ok) {
      const errJson = await resp?.json().catch(() => ({}));
      return { error: errJson?.message || "Gagal mengubah judul percakapan." };
    }
    const json = (await resp.json()) as { data: AiChatSession };
    revalidatePath("/tanya-ai");
    return { data: json.data };
  } catch (err: unknown) {
    return { error: getErrorMessage(err, "Gagal mengubah judul percakapan.") };
  }
}

export async function deleteSessionAction(sessionId: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  try {
    const { token } = await getAuthToken();
    const resp = await aiBackendRequest(`/api/ai-chat/sessions/${sessionId}`, token, {
      method: "DELETE",
    });
    if (!resp || !resp.ok) {
      const errJson = await resp?.json().catch(() => ({}));
      return { error: errJson?.message || "Gagal menghapus percakapan." };
    }
    revalidatePath("/tanya-ai");
    return { success: true };
  } catch (err: unknown) {
    return { error: getErrorMessage(err, "Gagal menghapus percakapan.") };
  }
}

export async function sendMessageAction(
  sessionId: string,
  message: string,
): Promise<{
  data?: {
    userMessage: AiChatMessage;
    assistantMessage: AiChatMessage;
  };
  error?: string;
}> {
  const trimmed = message.trim();
  if (!trimmed) {
    return { error: "Pertanyaan tidak boleh kosong." };
  }
  if (trimmed.length > 4000) {
    return { error: "Pertanyaan maksimal 4000 karakter." };
  }

  try {
    const { token } = await getAuthToken();
    const resp = await aiBackendRequest(`/api/ai-chat/sessions/${sessionId}/messages`, token, {
      method: "POST",
      body: { message: trimmed },
    });
    if (!resp || !resp.ok) {
      const errJson = await resp?.json().catch(() => ({}));
      return {
        error:
          errJson?.message ||
          "Layanan AI sedang tidak dapat dijangkau. Silakan coba sesaat lagi.",
      };
    }
    const json = (await resp.json()) as {
      data: { userMessage: AiChatMessage; assistantMessage: AiChatMessage };
    };
    revalidatePath("/tanya-ai");
    return { data: json.data };
  } catch (err: unknown) {
    return {
      error: getErrorMessage(
        err,
        "Layanan AI sedang tidak dapat dijangkau. Silakan periksa koneksi Anda.",
      ),
    };
  }
}

export async function editMessageAction(
  sessionId: string,
  messageId: string,
  message: string,
): Promise<{
  data?: {
    userMessage: AiChatMessage;
    assistantMessage: AiChatMessage;
  };
  error?: string;
}> {
  const trimmed = message.trim();
  if (!trimmed) {
    return { error: "Pertanyaan tidak boleh kosong." };
  }
  if (trimmed.length > 4000) {
    return { error: "Pertanyaan maksimal 4000 karakter." };
  }

  try {
    const { token } = await getAuthToken();
    const resp = await aiBackendRequest(
      `/api/ai-chat/sessions/${sessionId}/messages/${messageId}`,
      token,
      {
        method: "PATCH",
        body: { message: trimmed },
      },
    );
    if (!resp || !resp.ok) {
      const errJson = await resp?.json().catch(() => ({}));
      return {
        error:
          errJson?.message ||
          "Gagal memperbarui pertanyaan. Silakan coba sesaat lagi.",
      };
    }
    const json = (await resp.json()) as {
      data: { userMessage: AiChatMessage; assistantMessage: AiChatMessage };
    };
    revalidatePath("/tanya-ai");
    return { data: json.data };
  } catch (err: unknown) {
    return {
      error: getErrorMessage(
        err,
        "Layanan sedang tidak dapat dijangkau. Silakan periksa koneksi Anda.",
      ),
    };
  }
}

export async function searchSessionsAction(query: string): Promise<{
  data?: AiChatSearchResult[];
  error?: string;
}> {
  try {
    const { token } = await getAuthToken();
    const encoded = encodeURIComponent(query.trim());
    const resp = await aiBackendRequest(`/api/ai-chat/search?q=${encoded}`, token);
    if (!resp || !resp.ok) {
      return { error: "Gagal melakukan pencarian riwayat obrolan." };
    }
    const json = (await resp.json()) as { data: AiChatSearchResult[] };
    return { data: json.data };
  } catch (err: unknown) {
    return { error: getErrorMessage(err, "Terjadi kesalahan saat mencari percakapan.") };
  }
}


