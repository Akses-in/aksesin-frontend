import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cardBackendRequest } from "@/lib/digital-card";
import type { ReportNotification } from "@/lib/location-reports";
import { accountName, verifiedAccount } from "@/lib/supabase";
import { Icon, Site } from "../_components/site";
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
      <main id="konten" className="site-width account-main" tabIndex={-1}>
        <aside className="account-sidebar">
          <p className="eyebrow muted">Navigasi</p>
          <nav aria-label="Menu pengguna">
            <Link className="icon-line" href="/akun">
              <Icon name="summary-user-round" size={20} />
              Profil saya
            </Link>
            <Link className="icon-line" href="/laporan-saya">
              <Icon name="preferences-info" size={20} />
              My Reports
            </Link>
            <Link className="icon-line" href="/poin-saya">
              <Icon name="summary-circle-check" size={20} />
              My Points
            </Link>
            <Link className="icon-line current" aria-current="page" href="/notifikasi">
              <Icon name="preferences-circle-check" size={20} />
              Notifikasi
            </Link>
            <Link className="icon-line" href="/riwayat-aktivitas">
              <Icon name="summary-sliders-horizontal" size={20} />
              Riwayat aktivitas
            </Link>
          </nav>
        </aside>

        <div className="page-stack">
          <div className="page-heading">
            <h1 className="profile-title">Notifikasi</h1>
            <p className="profile-meta">
              <span>Pembaruan status laporan lokasi dan reward poin akun Anda.</span>
            </p>
          </div>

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
