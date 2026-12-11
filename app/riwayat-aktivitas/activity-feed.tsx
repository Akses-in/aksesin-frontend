"use client";

import { useState } from "react";
import { formatDateId } from "@/lib/digital-card";
import type { SavedPlace } from "@/lib/saved-places";
import { SavedPlaces } from "../lokasi-tersimpan/saved-places";

export type ActivityItem = {
  id: string;
  type: "comment" | "contribution" | "saved" | "review" | "location-submission" | "note";
  title: string;
  subtitle?: string;
  message: string;
  detail?: string;
  badge: string;
  badgeClass: string;
  created_at: string;
  photos?: string[];
  rating?: number;
};

export function ActivityFeed({
  items,
  savedPlaces,
  initialFilter = "all",
}: {
  items: ActivityItem[];
  savedPlaces: SavedPlace[];
  initialFilter?: "all" | "location-submission";
}) {
  const [filter, setFilter] = useState<"all" | "comment" | "review" | "saved" | "location-submission" | "note">(initialFilter);
  const [activePhoto, setActivePhoto] = useState<string | null>(null);

  const commentCount = items.filter((i) => i.type === "comment").length;
  const reviewCount = items.filter((i) => i.type === "review" || i.type === "contribution").length;
  const noteCount = items.filter((i) => i.type === "note").length;

  const filteredActivities = items.filter((item) => {
    if (filter === "location-submission") return item.type === "location-submission";
    if (filter === "comment") return item.type === "comment";
    if (filter === "review") return item.type === "review" || item.type === "contribution";
    if (filter === "saved") return item.type === "saved";
    if (filter === "note") return item.type === "note";
    return true;
  });

  return (
    <div className="page-stack">
      {/* Modal Lightbox Foto jika diklik */}
      {activePhoto && (
        <div
          className="photo-lightbox-backdrop"
          onClick={() => setActivePhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Tampilan foto bukti aksesibilitas"
        >
          <div className="photo-lightbox-content" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={activePhoto} alt="Foto kondisi aksesibilitas" className="photo-lightbox-img" />
            <button
              type="button"
              className="photo-lightbox-close"
              onClick={() => setActivePhoto(null)}
              aria-label="Tutup foto"
            >
              ✕ Tutup
            </button>
          </div>
        </div>
      )}

      {/* Kartu Statistik Interaktif sebagai Tombol Filter */}
      <section className="activity-summary-grid" aria-label="Rangkuman dan filter aktivitas">
        <button
          type="button"
          className={`activity-stat-card ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
          aria-pressed={filter === "all"}
        >
          <span className="activity-stat-val">{items.length}</span>
          <span className="activity-stat-label">Total Aktivitas</span>
        </button>

        <button
          type="button"
          className={`activity-stat-card ${filter === "review" ? "active" : ""}`}
          onClick={() => setFilter("review")}
          aria-pressed={filter === "review"}
        >
          <span className="activity-stat-val">{reviewCount}</span>
          <span className="activity-stat-label">Review Lokasi</span>
        </button>

        <button
          type="button"
          className={`activity-stat-card ${filter === "note" ? "active" : ""}`}
          onClick={() => setFilter("note")}
          aria-pressed={filter === "note"}
        >
          <span className="activity-stat-val">{noteCount}</span>
          <span className="activity-stat-label">Catatan Pengalaman</span>
        </button>

        <button
          type="button"
          className={`activity-stat-card ${filter === "saved" ? "active" : ""}`}
          onClick={() => setFilter("saved")}
          aria-pressed={filter === "saved"}
        >
          <span className="activity-stat-val">{savedPlaces.length}</span>
          <span className="activity-stat-label">Simpan Lokasi</span>
        </button>

        <button
          type="button"
          className={`activity-stat-card ${filter === "comment" ? "active" : ""}`}
          onClick={() => setFilter("comment")}
          aria-pressed={filter === "comment"}
        >
          <span className="activity-stat-val">{commentCount}</span>
          <span className="activity-stat-label">Komentar Postingan</span>
        </button>
        <button type="button" className={`activity-stat-card ${filter === "location-submission" ? "active" : ""}`}
          onClick={() => setFilter("location-submission")} aria-pressed={filter === "location-submission"}>
          <span className="activity-stat-val">{items.filter((item) => item.type === "location-submission").length}</span>
          <span className="activity-stat-label">Kontribusi Lokasi</span>
        </button>
      </section>

      {/* Konten Riwayat Berdasarkan Filter */}
      <section className="panel profile-sheet">
        <div className="profile-block">
          <div className="profile-block-head">
            <h2 className="profile-block-title">
              {filter === "all" && "Semua Aktivitas Saya"}
              {filter === "location-submission" && "Status Kontribusi Lokasi"}
              {filter === "review" && "Review Lokasi Saya"}
              {filter === "saved" && "Lokasi Tersimpan"}
              {filter === "comment" && "Komentar Postingan"}
              {filter === "note" && "Catatan Pengalaman Saya"}
            </h2>
          </div>

          {filter === "saved" ? (
            <SavedPlaces places={savedPlaces} showSearch={false} />
          ) : (
            filteredActivities.length === 0 ? (
              <div className="empty-activity-card" role="status">
                <p className="empty-activity-title">
                  {filter === "all" && "Belum ada aktivitas."}
                  {filter === "location-submission" && "Belum ada kontribusi lokasi."}
                  {filter === "review" && "Belum ada review lokasi. Kunjungi tempat di peta untuk memberikan ulasan aksesibilitas."}
                  {filter === "comment" && "Belum ada komentar."}
                  {filter === "note" && "Belum ada catatan pengalaman. Buka detail tempat dari peta untuk menulis catatan."}
                </p>
              </div>
            ) : (
              <ol className="activity-list" aria-label="Daftar aktivitas saya">
                {filteredActivities.map((item) => (
                  <li className={`activity-item ${item.type === "review" ? "activity-item-review" : ""}`} key={`${item.type}:${item.id}`}>
                    <div className="status-heading">
                      <p className="activity-time">{formatDateId(item.created_at)}</p>
                      <span className={item.badgeClass}>{item.badge}</span>
                    </div>
                    <p className="activity-title">{item.title}</p>
                    {item.subtitle && <p className="place-meta">{item.subtitle}</p>}
                    {item.message && <p className="activity-message">{item.message}</p>}
                    {item.detail && <p className="activity-message">{item.detail}</p>}

                    {/* Foto-foto pendukung jika ada */}
                    {item.photos && item.photos.length > 0 && (
                      <div className="activity-photos-preview" aria-label="Foto pendukung review">
                        {item.photos.map((src, index) => (
                          <button
                            key={index}
                            type="button"
                            className="activity-photo-thumb-btn"
                            onClick={() => setActivePhoto(src)}
                            title="Klik untuk memperbesar foto"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={src}
                              alt={`Foto bukti aksesibilitas ${index + 1}`}
                              className="activity-photo-thumb"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )
          )}
        </div>
      </section>
    </div>
  );
}
