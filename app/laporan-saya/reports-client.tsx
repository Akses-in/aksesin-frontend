"use client";

import Link from "next/link";
import { useState } from "react";
import { Award, CheckCircle2, Edit3, Loader2, MapPin, Upload, X } from "lucide-react";
import { formatDateId } from "@/lib/digital-card";
import {
  MAX_REPORT_IMAGES,
  canUserEditReport,
  reportCategories,
  reportCategoryLabels,
  reportStatusMeta,
  reportStatuses,
  validateAndReadReportImage,
  type LocationReport,
  type ReportCategory,
  type ReportStatus,
} from "@/lib/location-reports";
import "../beranda/location-reports.css";

export function ReportsClient({
  initialReports,
  loadError,
}: {
  initialReports: LocationReport[];
  loadError: string;
}) {
  const [reports, setReports] = useState<LocationReport[]>(initialReports);
  const [filter, setFilter] = useState<ReportStatus | "all">("all");
  const [activePhoto, setActivePhoto] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  // Edit modal state
  const [editing, setEditing] = useState<LocationReport | null>(null);
  const [editCategory, setEditCategory] = useState<ReportCategory>("inaccurate_info");
  const [editReason, setEditReason] = useState("");
  const [keepImageIds, setKeepImageIds] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<Array<{ fileName: string; dataUrl: string }>>([]);
  const [editError, setEditError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const counts = {
    all: reports.length,
    pending: reports.filter((r) => r.status === "pending").length,
    revision_required: reports.filter((r) => r.status === "revision_required").length,
    approved: reports.filter((r) => r.status === "approved").length,
    rejected: reports.filter((r) => r.status === "rejected").length,
  };

  const filtered = filter === "all" ? reports : reports.filter((r) => r.status === filter);

  function openEdit(report: LocationReport) {
    setEditing(report);
    setEditCategory(report.category);
    setEditReason(report.reason);
    setKeepImageIds(report.images.map((img) => img.id));
    setNewPhotos([]);
    setEditError("");
    setPhotoError("");
  }

  function closeEdit() {
    if (isSaving) return;
    setEditing(null);
  }

  async function handleNewPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0 || !editing) return;
    setPhotoError("");

    const totalCurrent = keepImageIds.length + newPhotos.length;
    const remaining = MAX_REPORT_IMAGES - totalCurrent;
    if (remaining <= 0) {
      setPhotoError(`Maksimal ${MAX_REPORT_IMAGES} foto bukti.`);
      event.target.value = "";
      return;
    }

    const selected = Array.from(fileList).slice(0, remaining);
    const parsedList: Array<{ fileName: string; dataUrl: string }> = [];
    for (const file of selected) {
      try {
        parsedList.push(await validateAndReadReportImage(file));
      } catch (err) {
        setPhotoError(err instanceof Error ? err.message : "File foto tidak valid.");
      }
    }
    if (parsedList.length > 0) {
      setNewPhotos((prev) => [...prev, ...parsedList]);
    }
    event.target.value = "";
  }

  async function handleSubmitEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setEditError("");

    const trimmed = editReason.trim();
    if (trimmed.length < 10) {
      setEditError("Alasan pelaporan minimal 10 karakter.");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`/api/me/reports/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: editCategory,
          reason: trimmed,
          keepImageIds,
          newPhotos,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: LocationReport;
        error?: { message?: string; details?: { message?: string }[] };
      } | null;

      if (!response.ok || !body?.data) {
        setEditError(
          body?.error?.details?.[0]?.message ??
            body?.error?.message ??
            "Perubahan laporan gagal disimpan.",
        );
        return;
      }

      const updated = body.data;
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setNotice(`Laporan untuk "${updated.placeName}" berhasil diperbarui dan dikirim ulang (status: Pending).`);
      setEditing(null);
      window.dispatchEvent(new Event("aksesin:notifications-updated"));
    } catch {
      setEditError("Terjadi gangguan koneksi. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="page-stack">
      {activePhoto && (
        <div
          className="photo-lightbox-backdrop"
          onClick={() => setActivePhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Preview foto bukti laporan"
        >
          <div className="photo-lightbox-content" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={activePhoto} alt="Foto bukti laporan lokasi" className="photo-lightbox-img" />
            <button
              type="button"
              className="photo-lightbox-close"
              onClick={() => setActivePhoto(null)}
            >
              ✕ Tutup
            </button>
          </div>
        </div>
      )}

      {notice && (
        <p className="notice icon-line" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <span>{notice}</span>
        </p>
      )}

      {loadError && (
        <p className="error" role="alert">
          {loadError}
        </p>
      )}

      {/* Filter Status Interaktif */}
      <section className="activity-summary-grid" aria-label="Filter status laporan">
        <button
          type="button"
          className={`activity-stat-card ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          <span className="activity-stat-val">{counts.all}</span>
          <span className="activity-stat-label">Semua Laporan</span>
        </button>

        {reportStatuses.map((status) => (
          <button
            key={status}
            type="button"
            className={`activity-stat-card ${filter === status ? "active" : ""}`}
            onClick={() => setFilter(status)}
          >
            <span className="activity-stat-val">{counts[status]}</span>
            <span className="activity-stat-label">{reportStatusMeta[status].label}</span>
          </button>
        ))}
      </section>

      {/* Daftar Laporan */}
      <section className="panel profile-sheet">
        <div className="profile-block">
          <div className="profile-block-head">
            <h2 className="profile-block-title">
              {filter === "all" ? "Daftar Laporan Lokasi Saya" : `Laporan Status: ${reportStatusMeta[filter].label}`}
            </h2>
            <Link className="profile-action" href="/beranda">
              Buat laporan dari Peta
            </Link>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-activity-card" role="status">
              <p className="empty-activity-title">
                {filter === "all"
                  ? "Belum ada laporan lokasi yang dikirim."
                  : `Tidak ada laporan dengan status ${reportStatusMeta[filter].label}.`}
              </p>
              <p className="muted">
                Pilih lokasi pada halaman Peta lalu tekan tombol &ldquo;Report Location&rdquo; untuk melaporkan masalah lokasi dan raih poin reward.
              </p>
              <Link className="button primary" href="/beranda">
                Buka Peta Beranda
              </Link>
            </div>
          ) : (
            <div className="report-card-list">
              {filtered.map((report) => {
                const statusInfo = reportStatusMeta[report.status];
                const editable = canUserEditReport(report.status);
                return (
                  <article key={report.id} className="report-card">
                    <div className="report-card-head">
                      <div style={{ display: "grid", gap: "4px" }}>
                        <div className="icon-line" style={{ alignItems: "center" }}>
                          <MapPin size={16} className="green" aria-hidden="true" />
                          <h3 style={{ margin: 0, fontSize: "17px" }}>{report.placeName}</h3>
                        </div>
                        <div className="report-card-meta">
                          <span><strong>Kategori:</strong> {report.categoryLabel}</span>
                          <span>·</span>
                          <span>{formatDateId(report.createdAt)}</span>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span className={statusInfo.badgeClass}>{statusInfo.label}</span>
                        <span className={`report-points-pill ${report.pointsAwarded > 0 ? "" : "zero"}`}>
                          <Award size={14} aria-hidden="true" />
                          {report.pointsAwarded > 0 ? `+${report.pointsAwarded} Poin` : "0 Poin"}
                        </span>
                      </div>
                    </div>

                    <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{report.reason}</p>

                    {/* Foto bukti */}
                    {report.images.length > 0 && (
                      <div className="report-photo-grid" aria-label="Foto bukti laporan">
                        {report.images.map((img, idx) => (
                          <button
                            key={img.id}
                            type="button"
                            className="report-photo-item"
                            onClick={() => setActivePhoto(img.imageData)}
                            title="Klik untuk memperbesar foto"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={img.imageData} alt={`Bukti ${idx + 1}: ${img.fileName}`} />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Catatan / Alasan dari Admin */}
                    {report.status === "revision_required" && report.adminNote && (
                      <div className="report-admin-note revision" role="note">
                        <strong>Catatan Revisi dari Admin:</strong>
                        <span>{report.adminNote}</span>
                      </div>
                    )}

                    {report.status === "rejected" && report.adminNote && (
                      <div className="report-admin-note rejected" role="note">
                        <strong>Alasan Penolakan:</strong>
                        <span>{report.adminNote}</span>
                      </div>
                    )}

                    {report.status === "approved" && report.adminNote && (
                      <div className="report-admin-note approved" role="note">
                        <strong>Catatan Admin:</strong>
                        <span>{report.adminNote}</span>
                      </div>
                    )}

                    <div className="notification-footer">
                      <Link className="inline-link small" href={`/tempat/${report.placeId}`}>
                        Lihat detail lokasi
                      </Link>
                      {editable ? (
                        <button
                          type="button"
                          className="button secondary"
                          style={{ minHeight: "40px", padding: "6px 14px" }}
                          onClick={() => openEdit(report)}
                        >
                          <Edit3 size={15} aria-hidden="true" />
                          {report.status === "revision_required" ? "Perbaiki & Kirim Ulang" : "Edit Laporan"}
                        </button>
                      ) : (
                        <span className="small muted">
                          Laporan final tidak dapat diedit
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Modal Edit / Perbaiki Laporan */}
      {editing && (
        <div
          className="report-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-report-title"
          onClick={closeEdit}
        >
          <div className="report-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="report-modal-head">
              <div>
                <h3 id="edit-report-title">
                  {editing.status === "revision_required" ? "Perbaiki Laporan Lokasi" : "Edit Laporan Lokasi"}
                </h3>
                <p className="small muted">Setelah dikirim ulang, status laporan kembali menjadi Pending.</p>
              </div>
              <button
                type="button"
                className="report-modal-close"
                onClick={closeEdit}
                disabled={isSaving}
                aria-label="Tutup modal edit"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {editing.status === "revision_required" && editing.adminNote && (
              <div className="report-admin-note revision">
                <strong>Catatan Revisi Admin:</strong>
                <span>{editing.adminNote}</span>
              </div>
            )}

            <form onSubmit={handleSubmitEdit} className="page-stack" style={{ gap: "14px" }}>
              <div className="field">
                <label>Nama Lokasi</label>
                <div className="report-readonly-box">{editing.placeName}</div>
              </div>

              <div className="field">
                <label htmlFor="edit-report-category">Kategori Report</label>
                <select
                  id="edit-report-category"
                  className="report-select"
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as ReportCategory)}
                >
                  {reportCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {reportCategoryLabels[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="edit-report-reason">Alasan Report</label>
                <textarea
                  id="edit-report-reason"
                  className="report-textarea"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  minLength={10}
                  maxLength={2000}
                  required
                />
              </div>

              <div className="field">
                <label>Foto Bukti ({keepImageIds.length + newPhotos.length}/{MAX_REPORT_IMAGES})</label>
                <label className="file-upload-shell" htmlFor="edit-report-photos" style={{ gap: "8px", cursor: "pointer" }}>
                  <Upload size={16} aria-hidden="true" />
                  <input
                    id="edit-report-photos"
                    type="file"
                    accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                    multiple
                    onChange={handleNewPhotos}
                    disabled={keepImageIds.length + newPhotos.length >= MAX_REPORT_IMAGES || isSaving}
                  />
                </label>

                {photoError && <p className="error small" role="alert">{photoError}</p>}

                {(keepImageIds.length > 0 || newPhotos.length > 0) && (
                  <div className="report-photo-grid">
                    {editing.images
                      .filter((img) => keepImageIds.includes(img.id))
                      .map((img) => (
                        <div key={img.id} className="report-photo-item">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.imageData} alt={img.fileName} />
                          <button
                            type="button"
                            className="report-photo-remove"
                            onClick={() => setKeepImageIds((prev) => prev.filter((id) => id !== img.id))}
                            title="Hapus foto ini"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    {newPhotos.map((photo, idx) => (
                      <div key={`new-${idx}`} className="report-photo-item">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photo.dataUrl} alt={photo.fileName} />
                        <button
                          type="button"
                          className="report-photo-remove"
                          onClick={() => setNewPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          title="Hapus foto baru"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {editError && <p className="error small" role="alert">{editError}</p>}

              <div className="report-modal-footer">
                <button type="button" className="button secondary" onClick={closeEdit} disabled={isSaving}>
                  Batal
                </button>
                <button type="submit" className="button primary" disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <Loader2 size={16} className="place-search-spinner" aria-hidden="true" />
                      Menyimpan…
                    </>
                  ) : (
                    "Simpan & Kirim Ulang"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
