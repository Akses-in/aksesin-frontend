import type { Metadata } from "next";
import { Suspense } from "react";
import { cardBackendRequest } from "@/lib/digital-card";
import type { LocationReport } from "@/lib/location-reports";
import { accountName, verifiedAccount } from "@/lib/supabase";
import { Site } from "../_components/site";
import { ReportsClient } from "./reports-client";

export const metadata: Metadata = { title: "Laporan saya" };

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
      <main id="konten" className="site-width user-page" tabIndex={-1}>
        <div className="page-stack">
          <h1>Laporan saya</h1>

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
