"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, RotateCcw, XCircle } from "lucide-react";
import {
  REPORT_BASE_POINTS,
  REPORT_PHOTO_BONUS_POINTS,
} from "@/lib/location-reports";
import { reviewLocationReport } from "./actions";

export function ReportDecisionForms({
  reportId,
  hasPhotos,
}: {
  reportId: string;
  hasPhotos: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [approveNote, setApproveNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [revisionNote, setRevisionNote] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const potentialPoints =
    REPORT_BASE_POINTS + (hasPhotos ? REPORT_PHOTO_BONUS_POINTS : 0);

  function submitDecision(
    payload:
      | { decision: "approve"; adminNote?: string }
      | { decision: "reject"; reason: string }
      | { decision: "request_revision"; note: string },
    successMessage: string,
  ) {
    setError("");
    setSuccess("");
    startTransition(async () => {
      const res = await reviewLocationReport(reportId, payload);
      if (!res.ok) {
        setError(res.error ?? "Keputusan gagal diproses.");
        return;
      }
      setSuccess(successMessage);
      router.refresh();
    });
  }

  return (
    <div className="page-stack" style={{ gap: "18px" }}>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="notice icon-line" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{success}</span>
        </p>
      )}

      <div className="card-admin-lifecycle-grid">
        {/* 1. Approve Report */}
        <form
          className="status-card"
          style={{ gap: "12px", background: "#f0fdf4", borderColor: "#bbf7d0" }}
          onSubmit={(e) => {
            e.preventDefault();
            submitDecision(
              { decision: "approve", adminNote: approveNote.trim() || undefined },
              `Laporan disetujui! Pengguna otomatis memperoleh +${potentialPoints} poin.`,
            );
          }}
        >
          <div className="icon-line" style={{ alignItems: "center", color: "#166534" }}>
            <CheckCircle2 size={18} aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: "16px" }}>1. Approve Report</h3>
          </div>
          <p className="small" style={{ color: "#166534" }}>
            Menyetujui laporan dan memberikan otomatis{" "}
            <strong>
              +{potentialPoints} poin
            </strong>{" "}
            ({REPORT_BASE_POINTS} dasar{hasPhotos ? ` + ${REPORT_PHOTO_BONUS_POINTS} bonus foto` : ""}) kepada pengguna.
          </p>
          <label className="field">
            <span className="small">Catatan Admin (Opsional)</span>
            <div className="input-shell" style={{ background: "white" }}>
              <textarea
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                maxLength={1000}
                placeholder="Catatan tindak lanjut atau verifikasi..."
                disabled={isPending}
              />
            </div>
          </label>
          <button type="submit" className="button primary" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 size={16} className="place-search-spinner" aria-hidden="true" />
                Memproses…
              </>
            ) : (
              `Approve Report (+${potentialPoints} Poin)`
            )}
          </button>
        </form>

        {/* 2. Request Revision */}
        <form
          className="status-card"
          style={{ gap: "12px", background: "#fff7ed", borderColor: "#fed7aa" }}
          onSubmit={(e) => {
            e.preventDefault();
            if (revisionNote.trim().length < 5) {
              setError("Catatan revisi wajib diisi minimal 5 karakter.");
              return;
            }
            submitDecision(
              { decision: "request_revision", note: revisionNote.trim() },
              "Permintaan revisi telah dikirim ke pengguna.",
            );
          }}
        >
          <div className="icon-line" style={{ alignItems: "center", color: "#c2410c" }}>
            <RotateCcw size={18} aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: "16px" }}>2. Request Revision</h3>
          </div>
          <p className="small" style={{ color: "#9a3412" }}>
            Meminta pengguna melengkapi detail atau foto bukti. Pengguna tidak mendapatkan poin sebelum disetujui.
          </p>
          <label className="field">
            <span className="small">Catatan Revisi (Wajib)</span>
            <div className="input-shell" style={{ background: "white" }}>
              <textarea
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                minLength={5}
                maxLength={1000}
                required
                placeholder="Contoh: Mohon unggah foto papan nama lokasi agar lebih jelas."
                disabled={isPending}
              />
            </div>
          </label>
          <button
            type="submit"
            className="button secondary"
            style={{ borderColor: "#fb923c", color: "#c2410c" }}
            disabled={isPending}
          >
            Request Revision
          </button>
        </form>

        {/* 3. Reject Report */}
        <form
          className="status-card"
          style={{
            gap: "12px",
            background: "#fef2f2",
            borderColor: "#fecaca",
            gridColumn: "1 / -1",
          }}
          onSubmit={(e) => {
            e.preventDefault();
            if (rejectReason.trim().length < 5) {
              setError("Alasan penolakan wajib diisi minimal 5 karakter.");
              return;
            }
            submitDecision(
              { decision: "reject", reason: rejectReason.trim() },
              "Laporan ditolak dan notifikasi alasan penolakan dikirim ke pengguna.",
            );
          }}
        >
          <div className="icon-line" style={{ alignItems: "center", color: "#991b1b" }}>
            <XCircle size={18} aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: "16px" }}>3. Reject Report</h3>
          </div>
          <p className="small" style={{ color: "#991b1b" }}>
            Tolak laporan jika bukti tidak valid atau tidak sesuai ketentuan. Pengguna tidak mendapatkan poin.
          </p>
          <label className="field">
            <span className="small">Alasan Penolakan (Wajib)</span>
            <div className="input-shell" style={{ background: "white" }}>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                minLength={5}
                maxLength={1000}
                required
                placeholder="Contoh: Foto yang diunggah tidak sesuai dengan lokasi yang dilaporkan."
                disabled={isPending}
              />
            </div>
          </label>
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <button type="submit" className="button danger" disabled={isPending}>
              Reject Report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
