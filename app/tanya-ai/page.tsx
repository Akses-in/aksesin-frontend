import type { Metadata } from "next";
import { Suspense } from "react";
import { accountName, verifiedAccount } from "@/lib/supabase";
import { Site } from "../_components/site";
import { aiBackendRequest, type AiChatSession } from "@/lib/ai-chat";
import { ChatView } from "./chat-view";
import "./chat.css";

export const metadata: Metadata = {
  title: "Tanya Asisten AI - Aksesin",
  description: "Konsultasi dan tanya jawab informasi aksesibilitas fasilitas publik dengan Asisten AI Aksesin",
};

async function AiChatContent() {
  const { supabase, user } = await verifiedAccount();
  const name = accountName(user);

  let initialSessions: AiChatSession[] = [];
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.access_token) {
    const resp = await aiBackendRequest("/api/ai-chat/sessions", session.access_token);
    if (resp?.ok) {
      const json = (await resp.json()) as { data?: AiChatSession[] };
      initialSessions = json.data ?? [];
    }
  }

  return (
    <Site name={name || "Akun"} activePage="ai-chat">
      <main id="konten" className="site-width" tabIndex={-1}>
        <ChatView initialSessions={initialSessions} userName={name} />
      </main>
    </Site>
  );
}

export default function TanyaAiPage() {
  return (
    <Suspense fallback={<p className="loading" role="status">Memuat layanan AI Aksesin…</p>}>
      <AiChatContent />
    </Suspense>
  );
}

