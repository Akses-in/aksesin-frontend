export type AiChatSession = {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type AiChatMessage = {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

export type AiChatSessionDetail = AiChatSession & {
  messages: AiChatMessage[];
};

export type AiChatSearchResult = {
  id: string;
  title: string;
  updatedAt: string;
  matchedSnippet?: string | undefined;
};

export async function aiBackendRequest(
  path: string,
  accessToken: string,
  options?: { method?: string; body?: unknown },
): Promise<Response | null> {
  const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:3000";
  try {
    return await fetch(new URL(path, backend), {
      method: options?.method ?? "GET",
      headers: {
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${accessToken}`,
      },
      body: options?.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(60000), // Panggilan AI beserta fallback model butuh waktu
    });
  } catch (err) {
    console.error("AI backend request error:", err);
    return null;
  }
}

