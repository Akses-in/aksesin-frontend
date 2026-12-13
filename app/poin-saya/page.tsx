import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Award, Trophy } from "lucide-react";
import { cardBackendRequest, formatDateId } from "@/lib/digital-card";
import {
  REPORT_BASE_POINTS,
  REPORT_PHOTO_BONUS_POINTS,
  type UserPointsSummary,
} from "@/lib/location-reports";
import { accountName, verifiedAccount } from "@/lib/supabase";
import { Site } from "../_components/site";

export const metadata: Metadata = { title: "Poin saya" };

async function MyPointsContent() {
  const { supabase, user } = await verifiedAccount();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let summary: UserPointsSummary = {
    totalPoints: 0,
    totalReports: 0,
    approvedReports: 0,
    rejectedReports: 0,
    pendingReports: 0,
    revisionRequiredReports: 0,
    transactions: [],
    leaderboard: [],
  };
  let loadError = "";

  if (session?.access_token) {
    const response = await cardBackendRequest("/api/me/points", session.access_token);
    if (!response) {
      loadError = "Server data belum dapat dihubungi. Pastikan backend berjalan.";
    } else {
      const body = (await response.json().catch(() => null)) as {
        data?: UserPointsSummary;
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.data) {
        loadError = body?.error?.message ?? "Gagal memuat data poin.";
      } else {
        summary = body.data;
      }
    }
  } else {
    loadError = "Sesi login tidak ditemukan.";
  }

  return (
    <Site name={accountName(user) || "Akun"} variant="summary" activePage="points">
      <main id="konten" className="site-width user-page" tabIndex={-1}>
        <div className="page-stack">
          <h1>Poin saya</h1>

          {loadError && <p className="error" role="alert">{loadError}</p>}

          {/* Hero Total Points */}
          <section className="points-hero-card" aria-label="Total Poin Pengguna">
            <div>
              <p className="small muted">Total poin</p>
              <p className="points-hero-val">{summary.totalPoints} Poin</p>
              <p className="small muted">
                Dari {summary.approvedReports} laporan yang disetujui admin
              </p>
            </div>
            <div className="button-row">
              <Link className="button secondary" href="/laporan-saya">
                Lihat laporan
              </Link>
              <Link className="button secondary" href="/beranda">
                Buka peta
              </Link>
            </div>
          </section>

          {/* Statistik Laporan */}
          <section className="activity-summary-grid" aria-label="Statistik laporan">
            <div className="activity-stat-card">
              <span className="activity-stat-val">{summary.totalReports}</span>
              <span className="activity-stat-label">Laporan Dikirim</span>
            </div>
            <div className="activity-stat-card">
              <span className="activity-stat-val">{summary.approvedReports}</span>
              <span className="activity-stat-label">Laporan Disetujui</span>
            </div>
            <div className="activity-stat-card">
              <span className="activity-stat-val">{summary.rejectedReports}</span>
              <span className="activity-stat-label">Laporan Ditolak</span>
            </div>
            <div className="activity-stat-card">
              <span className="activity-stat-val">{summary.pendingReports + summary.revisionRequiredReports}</span>
              <span className="activity-stat-label">Pending / Revisi</span>
            </div>
          </section>

          {/* Aturan Sistem Poin */}
          <section className="panel profile-sheet">
            <div className="profile-block">
              <h2 className="profile-block-title">
                <Award size={20} className="green" aria-hidden="true" />
                Skema Perolehan Poin
              </h2>
              <div className="osm-table-wrap">
                <table className="osm-table" style={{ minWidth: "400px" }}>
                  <thead>
                    <tr>
                      <th>Aktivitas</th>
                      <th>Poin</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Report lokasi valid dan disetujui admin</td>
                      <td><span className="report-points-pill">+{REPORT_BASE_POINTS} Poin</span></td>
                    </tr>
                    <tr>
                      <td>Bonus tambahan untuk report dengan bukti foto valid</td>
                      <td><span className="report-points-pill">+{REPORT_PHOTO_BONUS_POINTS} Bonus</span></td>
                    </tr>
                    <tr>
                      <td>Report ditolak / masih Pending / Revision Required</td>
                      <td><span className="report-points-pill zero">0 Poin</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Riwayat poin */}
            <div className="profile-block">
              <h2 className="profile-block-title">Riwayat poin</h2>
              {summary.transactions.length === 0 ? (
                <p className="muted">
                  Belum ada poin yang diperoleh. Kirim laporan lokasi melalui halaman Peta dan dapatkan +{REPORT_BASE_POINTS} poin setelah disetujui admin!
                </p>
              ) : (
                <ol className="activity-list" aria-label="Daftar transaksi poin">
                  {summary.transactions.map((tx) => (
                    <li key={tx.id} className="activity-item">
                      <div className="status-heading">
                        <p className="activity-time">{formatDateId(tx.createdAt)}</p>
                        <span className="report-points-pill">+{tx.totalPoints} Poin</span>
                      </div>
                      <p className="activity-title">{tx.placeName}</p>
                      <p className="activity-message">{tx.description}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          {/* Leaderboard Sederhana */}
          <section className="panel profile-sheet">
            <div className="profile-block">
              <div className="profile-block-head">
                <h2 className="profile-block-title">
                  <Trophy size={20} className="green" aria-hidden="true" />
                  Leaderboard Kontributor
                </h2>
                <span className="small muted">Top 10 pengguna dengan poin tertinggi</span>
              </div>
              {summary.leaderboard.length === 0 ? (
                <p className="muted">Belum ada kontributor.</p>
              ) : (
                <ol className="leaderboard-list" aria-label="Leaderboard poin tertinggi">
                  {summary.leaderboard.map((entry) => (
                    <li
                      key={entry.userId}
                      className={`leaderboard-row ${entry.isCurrentUser ? "current-user" : ""}`}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <span className="leaderboard-rank">{entry.rank}</span>
                        <div>
                          <p style={{ fontWeight: 700, margin: 0 }}>
                            {entry.displayName} {entry.isCurrentUser && <span className="small green">(Anda)</span>}
                          </p>
                          <p className="small muted" style={{ margin: 0 }}>
                            {entry.approvedReports} laporan disetujui
                          </p>
                        </div>
                      </div>
                      <span className="report-points-pill">{entry.totalPoints} Poin</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </div>
      </main>
    </Site>
  );
}

export default function MyPointsPage() {
  return (
    <Suspense fallback={<p className="loading" role="status">Memuat poin…</p>}>
      <MyPointsContent />
    </Suspense>
  );
}
