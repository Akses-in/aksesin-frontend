import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cardBackendRequest } from "@/lib/digital-card";
import type { LocationReport } from "@/lib/location-reports";
import { accountName, verifiedAccount } from "@/lib/supabase";
import { Icon, Site } from "../_components/site";
import { ReportsClient } from "./reports-client";

export const metadata: Metadata = { title: "My Reports - Laporan Lokasi Saya" };

async function MyReportsContent() {
  const { supabase, user } = await verifiedAccount();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let initialReports: LocationReport[] = [];
  let loadError = "";

  if (session?.access_token) {
    const response = await cardBackendRequest("/api/me/reports", session.access_token);
    if (!response) {
      loadError = "Server data belum dapat dihubungi. Pastikan backend berjalan.";
    } else {
      const body = (await response.json().catch(() => null)) as {
        data?: { items?: LocationReport[] };
        error?: { message?: string };
      } | null;
      if (!response.ok || !Array.isArray(body?.data?.items)) {
        loadError = body?.error?.message ?? "Gagal memuat daftar laporan lokasi.";
      } else {
        initialReports = body.data.items;
      }
    }
  } else {
    loadError = "Sesi login tidak ditemukan. Silakan masuk ulang.";
  }

  return (
    <Site name={accountName(user) || "Akun"} variant="summary" activePage="reports">
      <main id="konten" className="site-width account-main" tabIndex={-1}>
        <aside className="account-sidebar">
          <p className="eyebrow muted">Navigasi</p>
          <nav aria-label="Menu pengguna">
            <Link className="icon-line" href="/akun">
              <Icon name="summary-user-round" size={20} />
              Profil saya
            </Link>
            <Link className="icon-line current" aria-current="page" href="/laporan-saya">
              <Icon name="preferences-info" size={20} />
              My Reports
            </Link>
            <Link className="icon-line" href="/poin-saya">
              <Icon name="summary-circle-check" size={20} />
              My Points
            </Link>
            <Link className="icon-line" href="/notifikasi">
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
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
              <h1 className="profile-title">My Reports</h1>
              <Link className="button secondary" href="/poin-saya">
                Lihat Poin Reward
              </Link>
            </div>
            <p className="profile-meta">
              <span>Pantau status laporan lokasi Anda, perbaiki jika ada revisi admin, dan cek perolehan poin reward.</span>
            </p>
          </div>

          <ReportsClient initialReports={initialReports} loadError={loadError} />
        </div>
      </main>
    </Site>
  );
}

export default function MyReportsPage() {
  return (
    <Suspense fallback={<p className="loading" role="status">Memuat laporan saya…</p>}>
      <MyReportsContent />
    </Suspense>
  );
}
