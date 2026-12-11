"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Loader2, Star, Edit3, X } from "lucide-react";
import { formatDateId } from "@/lib/digital-card";
import {
  aspectKeys,
  aspectLabels,
  type AspectRatings,
  type PlaceReview,
  type ReviewSummary,
} from "@/lib/place-reviews";
import {
  deletePlaceReview,
  fetchPlaceReviews,
  submitPlaceReview,
} from "../actions/place-reviews";
import "./place-reviews.css";

function StarRating({
  value,
  onChange,
  size = 22,
  interactive = true,
}: {
  value: number;
  onChange?: (val: number) => void;
  size?: number;
  interactive?: boolean;
}) {
  const [hoverVal, setHoverVal] = useState<number | null>(null);
  const displayVal = hoverVal ?? value;

  return (
    <div className="star-rating-selector" role={interactive ? "radiogroup" : "img"} aria-label={`Rating ${value} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const isFilled = star <= displayVal;
        return (
          <button
            key={star}
            type="button"
            className={`star-rating-btn ${isFilled ? "filled" : ""}`}
            style={{ fontSize: `${size}px` }}
            onClick={() => interactive && onChange?.(star)}
            onMouseEnter={() => interactive && setHoverVal(star)}
            onMouseLeave={() => interactive && setHoverVal(null)}
            disabled={!interactive}
            aria-label={`${star} bintang`}
            tabIndex={interactive ? 0 : -1}
          >
            ★
          </button>
        );
      })}
    </div>
  );
}

export function PlaceReviewsView({
  placeId,
  placeName,
}: {
  placeId: string;
  placeName: string;
}) {
  const [reviews, setReviews] = useState<PlaceReview[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({
    averageRating: 0,
    totalReviews: 0,
    ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    aspectAverages: {
      wheelchair: null,
      tactilePath: null,
      rampElevator: null,
      toilet: null,
      entrance: null,
      facilities: null,
    },
  });
  const [currentUserId, setCurrentUserId] = useState<string | undefined>();
  const [sort, setSort] = useState<"newest" | "highest" | "lowest">("newest");
  const [isLoading, setIsLoading] = useState(true);
  const [reviewVersion, setReviewVersion] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const reviewDialogRef = useRef<HTMLDialogElement>(null);
  const [activePhoto, setActivePhoto] = useState<string | null>(null);

  // Form states
  const [formRating, setFormRating] = useState(5);
  const [formAspects, setFormAspects] = useState<AspectRatings>({});
  const [formComment, setFormComment] = useState("");
  const [formPhotos, setFormPhotos] = useState<string[]>([]);
  const [formError, setFormError] = useState("");
  const [isPending, startTransition] = useTransition();

  useLayoutEffect(() => {
    const dialog = reviewDialogRef.current;
    if (!isModalOpen || !dialog) return;

    dialog.showModal();
    return () => dialog.close();
  }, [isModalOpen]);

  useEffect(() => {
    let active = true;
    fetchPlaceReviews(placeId, sort)
      .then((result) => {
        if (!active) return;
        setReviews(result.items);
        setSummary(result.summary);
        setCurrentUserId(result.currentUserId);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [placeId, sort, reviewVersion]);

  function refreshReviews() {
    setIsLoading(true);
    setReviewVersion((version) => version + 1);
  }

  const userReview = reviews.find((r) => r.userId === currentUserId);

  function openCreateOrEditModal() {
    if (userReview) {
      setFormRating(userReview.rating);
      setFormAspects(userReview.aspectRatings || {});
      setFormComment(userReview.comment);
      setFormPhotos(userReview.photos || []);
    } else {
      setFormRating(5);
      setFormAspects({});
      setFormComment("");
      setFormPhotos([]);
    }
    setFormError("");
    setIsModalOpen(true);
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = 5 - formPhotos.length;
    if (remainingSlots <= 0) {
      setFormError("Maksimal 5 foto per review.");
      return;
    }

    const selectedFiles = Array.from(files).slice(0, remainingSlots);

    for (const file of selectedFiles) {
      if (!file.type.startsWith("image/")) continue;
      if (file.size > 5 * 1024 * 1024) {
        setFormError("Ukuran foto maksimal 5MB per file.");
        continue;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        if (base64) {
          // Compress using canvas to ensure payload stays light
          const img = new Image();
          img.src = base64;
          img.onload = () => {
            const canvas = document.createElement("canvas");
            const maxDim = 800;
            let width = img.width;
            let height = img.height;
            if (width > height && width > maxDim) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else if (height > maxDim) {
              width = Math.round((width * maxDim) / height);
              width = maxDim;
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            ctx?.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL("image/jpeg", 0.7);
            setFormPhotos((prev) => [...prev, compressed]);
          };
        }
      };
      reader.readAsDataURL(file);
    }
  }

  function removePhoto(index: number) {
    setFormPhotos((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!formComment.trim()) {
      setFormError("Tuliskan ulasan atau komentar Anda mengenai aksesibilitas lokasi ini.");
      return;
    }

    setFormError("");
    startTransition(async () => {
      const res = await submitPlaceReview(placeId, {
        rating: formRating,
        aspectRatings: formAspects,
        comment: formComment,
        photos: formPhotos,
      });

      if (!res.success) {
        setFormError(res.error || "Gagal menyimpan review. Coba lagi.");
        return;
      }

      setIsModalOpen(false);
      refreshReviews();
    });
  }

  function handleDeleteReview(reviewId: string) {
    if (!confirm("Apakah Anda yakin ingin menghapus review ini?")) return;
    startTransition(async () => {
      const res = await deletePlaceReview(reviewId);
      if (res.success) {
        refreshReviews();
      }
    });
  }

  return (
    <section className="place-reviews-section" aria-label={`Ulasan dan Rating Aksesibilitas ${placeName}`}>
      {/* Lightbox Foto */}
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
            >
              ✕ Tutup
            </button>
          </div>
        </div>
      )}

      {/* Header Bagian Review */}
      <div className="place-reviews-header">
        <h3 className="place-reviews-title">Ulasan Aksesibilitas</h3>
        {summary.totalReviews > 0 && (
          <span className="place-rating-badge">
            ★ {summary.averageRating} ({summary.totalReviews})
          </span>
        )}
      </div>

      {/* Rangkuman Review & Multi-Aspek (Requirement 2 & 5) */}
      <div className="place-reviews-summary-card">
        <div className="place-reviews-score-box">
          <span className="place-reviews-big-score">
            {summary.totalReviews > 0 ? summary.averageRating : "-"}
          </span>
          <div className="place-reviews-stars-row">
            <StarRating value={Math.round(summary.averageRating)} interactive={false} size={15} />
          </div>
          <p className="place-reviews-total-text">
            {summary.totalReviews > 0 ? `${summary.totalReviews} ulasan` : "Belum ada ulasan"}
          </p>
        </div>

        <div className="place-reviews-aspects-list">
          {aspectKeys.map((key) => {
            const avg = summary.aspectAverages[key];
            return (
              <div key={key} className="place-reviews-aspect-row">
                <span className="place-reviews-aspect-label" title={aspectLabels[key]}>
                  {aspectLabels[key]}
                </span>
                <span className="place-reviews-aspect-score">
                  {avg ? `★ ${avg}` : "-"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tombol Tulis / Edit Review (Requirement 1) */}
      <button
        type="button"
        className="place-write-review-btn"
        onClick={openCreateOrEditModal}
      >
        {userReview ? (
          <>
            <Edit3 size={15} aria-hidden="true" />
            Edit Review Saya
          </>
        ) : (
          <>
            <Star size={15} aria-hidden="true" />
            Beri Rating & Review Aksesibilitas
          </>
        )}
      </button>

      {/* Toolbar Pengurutan (Requirement 5) */}
      {reviews.length > 1 && (
        <div className="place-reviews-toolbar">
          <span className="place-reviews-sort-label">Urutkan:</span>
          <select
            className="place-reviews-sort-select"
            value={sort}
            onChange={(event) => {
              setIsLoading(true);
              setSort(event.target.value as typeof sort);
            }}
            aria-label="Urutkan review"
          >
            <option value="newest">Terbaru</option>
            <option value="highest">Rating Tertinggi</option>
            <option value="lowest">Rating Terendah</option>
          </select>
        </div>
      )}

      {/* Daftar Review Pengguna (Requirement 1, 3, 4) */}
      {isLoading ? (
        <p className="small muted">Memuat ulasan…</p>
      ) : reviews.length === 0 ? (
        <p className="small muted">
          Belum ada ulasan aksesibilitas untuk tempat ini. Jadilah yang pertama memberikan ulasan!
        </p>
      ) : (
        <ul className="place-reviews-list">
          {reviews.map((rev) => {
            const isOwner = rev.userId === currentUserId;
            return (
              <li key={rev.id} className="place-review-card">
                <div className="place-review-card-head">
                  <div className="place-review-user-info">
                    <div className="place-review-avatar">
                      {(rev.userName || "U")[0]?.toUpperCase()}
                    </div>
                    <div>
                      <p className="place-review-user-name">
                        {rev.userName || "Pengguna Aksesin"}
                        {isOwner && <span className="small muted"> (Anda)</span>}
                      </p>
                      <p className="place-review-date">{formatDateId(rev.createdAt)}</p>
                    </div>
                  </div>
                  <div className="place-review-rating-stars">
                    <StarRating value={rev.rating} interactive={false} size={14} />
                  </div>
                </div>

                {/* Komentar (Requirement 3) */}
                <p className="place-review-comment">{rev.comment}</p>

                {/* Aspek-aspek dinilai (Requirement 2) */}
                {Object.entries(rev.aspectRatings).some(([, val]) => val && val > 0) && (
                  <div className="place-review-aspects-chips">
                    {aspectKeys.map((key) => {
                      const val = rev.aspectRatings[key];
                      if (!val) return null;
                      return (
                        <span key={key} className="place-review-aspect-chip">
                          {aspectLabels[key]}: ★{val}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Foto Pendukung (Requirement 4) */}
                {rev.photos && rev.photos.length > 0 && (
                  <div className="place-review-photos-grid">
                    {rev.photos.map((photoSrc, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="place-review-photo-btn"
                        onClick={() => setActivePhoto(photoSrc)}
                        title="Klik untuk memperbesar foto"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photoSrc}
                          alt={`Foto aksesibilitas ${idx + 1}`}
                          className="place-review-photo-thumb"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* Edit & Hapus Milik Sendiri (Requirement 1) */}
                {isOwner && (
                  <div className="place-review-actions">
                    <button
                      type="button"
                      className="place-review-action-btn"
                      onClick={openCreateOrEditModal}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="place-review-action-btn delete"
                      onClick={() => handleDeleteReview(rev.id)}
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal Tulis / Edit Review */}
      <dialog
        ref={reviewDialogRef}
        className="place-review-modal-backdrop"
        onClick={(event) => {
          if (event.target === event.currentTarget && !isPending) setIsModalOpen(false);
        }}
        onCancel={(event) => {
          event.preventDefault();
          if (!isPending) setIsModalOpen(false);
        }}
        aria-labelledby="review-modal-title"
      >
        {isModalOpen && (
          <div className="place-review-modal-box">
            <div className="place-review-modal-head">
              <h4 id="review-modal-title" className="place-review-modal-title">
                {userReview ? "Edit Review Aksesibilitas" : `Review ${placeName}`}
              </h4>
              <button
                type="button"
                className="text-button"
                onClick={() => setIsModalOpen(false)}
                disabled={isPending}
                aria-label="Tutup form ulasan"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="page-stack">
              {/* Rating Keseluruhan */}
              <div className="place-review-form-field">
                <label className="place-review-form-label">
                  Rating Keseluruhan Aksesibilitas <span aria-hidden="true">*</span>
                </label>
                <StarRating value={formRating} onChange={setFormRating} size={28} />
              </div>

              {/* Rating Multi-Aspek (Requirement 2) */}
              <div className="place-review-form-field">
                <label className="place-review-form-label">Penilaian Fasilitas Aksesibilitas (Opsional)</label>
                <div className="page-stack" style={{ gap: "4px" }}>
                  {aspectKeys.map((key) => {
                    const currentVal = formAspects[key] ?? 0;
                    return (
                      <div key={key} className="aspect-star-row">
                        <span className="aspect-star-label">{aspectLabels[key]}</span>
                        <div className="aspect-star-buttons">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              className={`aspect-star-btn ${s <= currentVal ? "filled" : ""}`}
                              onClick={() =>
                                setFormAspects((prev) => ({
                                  ...prev,
                                  [key]: prev[key] === s ? null : s,
                                }))
                              }
                              title={`${s} bintang`}
                            >
                              ★
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kolom Komentar (Requirement 3) */}
              <div className="place-review-form-field">
                <label htmlFor="review-comment-input" className="place-review-form-label">
                  Ulasan & Pengalaman Kunjungan <span aria-hidden="true">*</span>
                </label>
                <textarea
                  id="review-comment-input"
                  className="place-review-textarea"
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                  placeholder="Ceritakan kondisi aksesibilitas, ramp, lift, toilet ramah disabilitas, atau bantuan petugas di lokasi..."
                  rows={4}
                  maxLength={2000}
                  required
                />
                <span className="small muted" style={{ textAlign: "right" }}>
                  {formComment.length}/2000 karakter
                </span>
              </div>

              {/* Unggah Foto Pendukung (Requirement 4) */}
              <div className="place-review-form-field">
                <label className="place-review-form-label">
                  Foto Pendukung (Maksimal 5 foto)
                </label>
                <div className="place-review-upload-box">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="place-review-file-input"
                    onChange={handlePhotoUpload}
                    disabled={formPhotos.length >= 5 || isPending}
                  />

                  {formPhotos.length > 0 && (
                    <div className="place-review-previews">
                      {formPhotos.map((photoSrc, idx) => (
                        <div key={idx} className="place-review-preview-item">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photoSrc} alt={`Pratinjau ${idx + 1}`} className="place-review-preview-img" />
                          <button
                            type="button"
                            className="place-review-preview-remove"
                            onClick={() => removePhoto(idx)}
                            title="Hapus foto"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {formError && (
                <p className="error small" role="alert">
                  {formError}
                </p>
              )}

              <div className="place-review-modal-footer">
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isPending}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="button primary"
                  disabled={isPending}
                >
                  {isPending ? (
                    <>
                      <Loader2 size={16} className="place-search-spinner" />
                      Menyimpan…
                    </>
                  ) : userReview ? (
                    "Simpan Perubahan"
                  ) : (
                    "Kirim Review"
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </dialog>
    </section>
  );
}
