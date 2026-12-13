import type { Metadata } from "next";
import { Suspense } from "react";
import { cardBackendRequest } from "@/lib/digital-card";
import type { ReportNotification } from "@/lib/location-reports";
import { accountName, verifiedAccount } from "@/lib/supabase";
import { Site } from "../_components/site";
import { NotificationsClient } from "./notifications-client";

export const metadata: Metadata = { title: "Notifikasi" };

async function NotificationsContent() {
  const { supabase, user } = await verifiedAccount();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let items: ReportNotification[] = [];
  let loadError = "";

  if (session?.access_token) {
    const response = await cardBackendRequest("/api/me/notifications", session.access_token);
    if (!response) {
      loadError = "Server data belum dapat dihubungi. Pastikan backend berjalan.";
    } else {
      const body = (await response.json().catch(() => null)) as {
        data?: { items?: ReportNotification[] };
        error?: { message?: string };
      } | null;
      if (!response.ok || !Array.isArray(body?.data?.items)) {
        loadError = body?.error?.message ?? "Gagal memuat notifikasi.";
      } else {
        items = body.data.items;
      }
    }
  } else {
    loadError = "Sesi login tidak ditemukan.";
  }

  return (
    <Site name={accountName(user) || "Akun"} variant="summary" activePage="notifications">
      <main id="konten" className="site-width user-page" tabIndex={-1}>
        <div className="page-stack">
          <h1>Notifikasi</h1>

          <NotificationsClient initialItems={items} loadError={loadError} />
        </div>
      </main>
    </Site>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<p className="loading" role="status">Memuat notifikasi…</p>}>
      <NotificationsContent />
    </Suspense>
  );
}
