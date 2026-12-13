"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Flag, Loader2, Upload, X } from "lucide-react";
import {
  MAX_REPORT_IMAGES,
  REPORT_BASE_POINTS,
  REPORT_PHOTO_BONUS_POINTS,
  reportCategories,
  reportCategoryLabels,
  validateAndReadReportImage,
  type ReportCategory,
} from "@/lib/location-reports";
import "./location-reports.css";

type UploadedPhoto = {
  fileName: string;
  dataUrl: string;
};

export function ReportLocationModal({
  placeId,
  placeName,
  placeAddress,
  isOpen,
  onClose,
}: {
  placeId: string;
  placeName: string;
  placeAddress?: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<ReportCategory>("inaccurate_info");
  const [reason, setReason] = useState("");
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [step, setStep] = useState<"form" | "confirm" | "success">("form");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [photoError, setPhotoError] = useState("");

  if (!isOpen) return null;

  function resetAndClose() {
    if (isSubmitting) return;
    setCategory("inaccurate_info");
    setReason("");
    setPhotos([]);
    setStep("form");
    setError("");
    setPhotoError("");
    onClose();
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;
    setPhotoError("");

    const remaining = MAX_REPORT_IMAGES - photos.length;
    if (remaining <= 0) {
      setPhotoError(`Maksimal ${MAX_REPORT_IMAGES} foto bukti.`);
      event.target.value = "";
      return;
    }

    const selected = Array.from(fileList).slice(0, remaining);
    const nextPhotos: UploadedPhoto[] = [];

    for (const file of selected) {
      try {
        const parsed = await validateAndReadReportImage(file);
        nextPhotos.push(parsed);
      } catch (err) {
        setPhotoError(err instanceof Error ? err.message : "File foto tidak valid.");
      }
    }

    if (nextPhotos.length > 0) {
      setPhotos((prev) => [...prev, ...nextPhotos].slice(0, MAX_REPORT_IMAGES));
    }
    event.target.value = "";
  }

  function removePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
    setPhotoError("");
  }

  function handleProceedToConfirm(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const trimmed = reason.trim();
    if (trimmed.length < 10) {
      setError("Alasan pelaporan minimal 10 karakter agar mudah diperiksa admin.");
      return;
    }
    if (trimmed.length > 2000) {
      setError("Alasan pelaporan maksimal 2000 karakter.");
      return;
    }
    setStep("confirm");
  }

  async function handleConfirmSubmit() {
    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/me/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeId,
          category,
          reason: reason.trim(),
          photos,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: { id: string };
        error?: { message?: string; details?: { message?: string }[] };
      } | null;

      if (!response.ok || !body?.data) {
        setError(
          body?.error?.details?.[0]?.message ??
            body?.error?.message ??
            "Laporan belum dapat dikirim. Coba lagi.",
        );
        setStep("form");
        return;
      }

      setStep("success");
      window.dispatchEvent(new Event("aksesin:notifications-updated"));
    } catch {
      setError("Terjadi gangguan koneksi saat mengirim laporan. Coba lagi.");
      setStep("form");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="report-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-location-modal-title"
      onClick={resetAndClose}
    >
      <div className="report-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="report-modal-head">
          <div className="report-modal-title-row">
            <span className="report-modal-icon" aria-hidden="true">
              <Flag size={18} />
            </span>
            <div>
              <h3 id="report-location-modal-title">Report Location</h3>
              <p className="small muted">Laporkan lokasi bermasalah atau informasi tidak sesuai</p>
            </div>
          </div>
          <button
            type="button"
            className="report-modal-close"
            onClick={resetAndClose}
            disabled={isSubmitting}
            aria-label="Tutup form laporan"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {step === "success" ? (
          <div className="report-success-box" role="status">
            <div className="icon-line" style={{ alignItems: "center" }}>
              <CheckCircle2 size={22} aria-hidden="true" />
              <strong>Laporan berhasil dikirim!</strong>
            </div>
            <p className="small">
              Laporan Anda untuk <strong>{placeName}</strong> telah masuk dengan status{" "}
              <strong>Pending</strong> dan sedang menunggu persetujuan admin.
            </p>
            <p className="small">
              Jika laporan disetujui, Anda berhak mendapatkan{" "}
              <strong>+{REPORT_BASE_POINTS} poin</strong>
              {photos.length > 0 ? ` (+${REPORT_PHOTO_BONUS_POINTS} bonus foto)` : ""}.
            </p>
            <div className="report-modal-footer">
              <Link className="button secondary" href="/laporan-saya" onClick={resetAndClose}>
                Lihat My Reports
              </Link>
              <button type="button" className="button primary" onClick={resetAndClose}>
                Selesai
              </button>
            </div>
          </div>
        ) : step === "confirm" ? (
          <div className="page-stack">
            <div className="report-confirm-box" role="region" aria-label="Konfirmasi pengiriman laporan">
              <div className="icon-line" style={{ alignItems: "center" }}>
                <AlertTriangle size={20} aria-hidden="true" />
                <strong>Konfirmasi Pengiriman Laporan</strong>
              </div>
              <p className="small">
                Pastikan kategori, penjelasan, dan bukti foto sudah sesuai kondisi sebenarnya sebelum mengirim laporan.
              </p>
              <div className="report-confirm-summary">
                <p><strong>Lokasi:</strong> {placeName}</p>
                <p><strong>Kategori:</strong> {reportCategoryLabels[category]}</p>
                <p><strong>Alasan:</strong> {reason.trim()}</p>
                <p><strong>Foto Bukti:</strong> {photos.length > 0 ? `${photos.length} foto dilampirkan` : "Tidak ada foto"}</p>
              </div>
            </div>

            {error && (
              <p className="error small" role="alert">
                {error}
              </p>
            )}

            <div className="report-modal-footer">
              <button
                type="button"
                className="button secondary"
                onClick={() => setStep("form")}
                disabled={isSubmitting}
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                className="button primary"
                onClick={handleConfirmSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="place-search-spinner" aria-hidden="true" />
                    Mengirim Laporan…
                  </>
                ) : (
                  "Konfirmasi & Kirim Laporan"
                )}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleProceedToConfirm} className="page-stack" style={{ gap: "16px" }}>
            <div className="report-reward-hint">
              <span>
                Dapatkan <strong>+{REPORT_BASE_POINTS} poin</strong> jika laporan valid disetujui admin
                (+{REPORT_PHOTO_BONUS_POINTS} bonus dengan foto bukti).
              </span>
            </div>

            {/* 1. Nama Lokasi (otomatis & read-only) */}
            <div className="field">
              <label htmlFor="report-place-name">Nama Lokasi</label>
              <div id="report-place-name" className="report-readonly-box">
                {placeName}
              </div>
              {placeAddress && <span className="small muted">{placeAddress}</span>}
            </div>

            {/* 2. Kategori Report */}
            <div className="field">
              <label htmlFor="report-category">Kategori Report</label>
              <select
                id="report-category"
                className="report-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
              >
                {reportCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {reportCategoryLabels[cat]}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Alasan Report */}
            <div className="field">
              <label htmlFor="report-reason">Alasan Report</label>
              <textarea
                id="report-reason"
                className="report-textarea"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Lokasi ini diduga melakukan penipuan karena informasi yang ditampilkan tidak sesuai dengan kondisi sebenarnya."
                minLength={10}
                maxLength={2000}
                required
              />
              <span className="small muted" style={{ textAlign: "right" }}>
                {reason.trim().length}/2000 karakter (minimal 10 karakter)
              </span>
            </div>

            {/* 4. Upload Foto Bukti */}
            <div className="field">
              <label htmlFor="report-photos">Upload Foto Bukti (Opsional)</label>
              <span className="small muted">
                Format JPG, JPEG, atau PNG. Maksimal {MAX_REPORT_IMAGES} foto, ukuran maksimal 2 MB per foto.
              </span>
              <label className="file-upload-shell" htmlFor="report-photos" style={{ gap: "8px", cursor: "pointer" }}>
                <Upload size={16} aria-hidden="true" />
                <input
                  id="report-photos"
                  type="file"
                  accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                  multiple
                  onChange={handleFileChange}
                  disabled={photos.length >= MAX_REPORT_IMAGES || isSubmitting}
                />
              </label>

              {photoError && (
                <p className="error small" role="alert">
                  {photoError}
                </p>
              )}

              {photos.length > 0 && (
                <div className="report-photo-grid" aria-label="Preview foto bukti">
                  {photos.map((photo, index) => (
                    <div key={`${photo.fileName}-${index}`} className="report-photo-item">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.dataUrl} alt={`Preview bukti ${index + 1}`} />
                      <button
                        type="button"
                        className="report-photo-remove"
                        onClick={() => removePhoto(index)}
                        aria-label={`Hapus foto ${photo.fileName}`}
                        title="Hapus foto"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {error && (
              <p className="error small" role="alert">
                {error}
              </p>
            )}

            <div className="report-modal-footer">
              <button
                type="button"
                className="button secondary"
                onClick={resetAndClose}
                disabled={isSubmitting}
              >
                Batal
              </button>
              <button type="submit" className="button primary" disabled={isSubmitting}>
                Submit Report
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
