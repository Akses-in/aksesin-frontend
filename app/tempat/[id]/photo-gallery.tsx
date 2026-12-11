"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import {
  formatDateTimeWib,
  formatDateWib,
  isSafePhotoSrc,
  photoAlt,
  photoPageSize,
  type PhotoPage,
  type PlacePhoto,
} from "@/lib/place-detail";
import { RetryButton } from "../../_components/retry-button";

// Data foto berasal dari review pengguna. Hanya path foto internal tempat ini atau URL https yang dirender.
function safeItems(items: unknown, placeId: string): PlacePhoto[] {
  if (!Array.isArray(items)) return [];
  return items.filter((photo): photo is PlacePhoto =>
    Boolean(photo) && typeof photo.id === "string" && typeof photo.src === "string" && isSafePhotoSrc(photo.src, placeId));
}

function PhotoImage({
  photo, alt, failed, onFail, className, lazy,
}: {
  photo: PlacePhoto;
  alt: string;
  failed: boolean;
  onFail: () => void;
  className: string;
  lazy: boolean;
}) {
  if (failed) return <span className={`${className} photo-fallback`} role="img" aria-label={alt}>Foto tidak dapat dimuat.</span>;
  return (
    // Foto review bisa berasal dari path internal atau URL luar, jadi tidak lewat optimasi next/image.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={photo.src}
      alt={alt}
      loading={lazy ? "lazy" : "eager"}
      decoding="async"
      referrerPolicy={photo.external ? "no-referrer" : undefined}
      // Gambar yang gagal sebelum hidrasi tidak memicu onError, jadi diperiksa saat elemen terpasang.
      // currentSrc kosong berarti gambar lazy belum diminta, bukan gagal.
      ref={(element) => {
        if (element?.complete && element.currentSrc && element.naturalWidth === 0) onFail();
      }}
      onError={onFail}
    />
  );
}

export function PhotoGallery({
  placeId, placeName, initial, error,
}: {
  placeId: string;
  placeName: string;
  initial: PhotoPage | null;
  error: string;
}) {
  const [items, setItems] = useState(() => safeItems(initial?.items, placeId));
  const [nextCursor, setNextCursor] = useState<string | null>(initial?.nextCursor ?? null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const thumbs = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  const current = openIndex === null ? null : items[openIndex] ?? null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openIndex !== null && !dialog.open) dialog.showModal();
    if (openIndex === null && dialog.open) dialog.close();
  }, [openIndex]);

  // Fokus dipindah setelah render, misalnya ke foto pertama yang baru dimuat.
  useEffect(() => {
    const id = pendingFocus.current;
    const target = id ? thumbs.current.get(id) : undefined;
    if (target) {
      target.focus();
      pendingFocus.current = null;
    }
  });

  function markFailed(id: string) {
    setFailed((previous) => (previous.has(id) ? previous : new Set(previous).add(id)));
  }

  async function loadMore() {
    if (!nextCursor || loading) return null;
    setLoading(true);
    setLoadError("");
    try {
      const query = new URLSearchParams({ limit: String(photoPageSize), cursor: nextCursor });
      const response = await fetch(`/api/places/${placeId}/photos?${query}`, { cache: "no-store" });
      const body = (await response.json().catch(() => null)) as { data?: { items?: unknown; nextCursor?: unknown } } | null;
      if (!response.ok || !body?.data) throw new Error("Galeri gagal dimuat");
      const known = new Set(items.map((photo) => photo.id));
      const fresh = safeItems(body.data.items, placeId).filter((photo) => !known.has(photo.id));
      setItems((previous) => [...previous, ...fresh]);
      setNextCursor(typeof body.data.nextCursor === "string" ? body.data.nextCursor : null);
      setAnnouncement(fresh.length ? `${fresh.length} foto lagi dimuat.` : "Tidak ada foto lain.");
      return fresh;
    } catch {
      setLoadError("Foto berikutnya belum bisa dimuat. Coba lagi.");
      return null;
    } finally {
      setLoading(false);
    }
  }

  async function loadMoreFromGrid() {
    const fresh = await loadMore();
    if (fresh?.length) pendingFocus.current = fresh[0].id;
  }

  // Setelah ditutup (tombol, Esc, atau klik latar), fokus kembali ke thumbnail foto yang terakhir dilihat.
  function closeLightbox() {
    if (current) pendingFocus.current = current.id;
    setOpenIndex(null);
  }

  function showPrevious() {
    if (openIndex !== null && openIndex > 0) setOpenIndex(openIndex - 1);
  }

  async function showNext() {
    if (openIndex === null) return;
    if (openIndex < items.length - 1) {
      setOpenIndex(openIndex + 1);
      return;
    }
    const fresh = await loadMore();
    if (fresh?.length) setOpenIndex(openIndex + 1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      showPrevious();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      void showNext();
    }
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeLightbox();
  }

  const atStart = openIndex === 0;
  const atEnd = openIndex !== null && openIndex >= items.length - 1 && !nextCursor;

  return (
    <section className="panel place-detail-section" aria-labelledby="galeri-foto">
      <div className="page-heading">
        <h2 id="galeri-foto">Galeri foto fasilitas</h2>
        <p className="small">Foto diambil dari review pengguna untuk tempat ini.</p>
      </div>

      {error ? (
        <div className="place-detail-alert">
          <p className="error" role="alert">{error}</p>
          <RetryButton />
        </div>
      ) : items.length ? (
        <ul className="photo-grid" aria-label={`Foto fasilitas ${placeName}`}>
          {items.map((photo, index) => {
            const alt = photoAlt(photo, placeName, index + 1);
            return (
              <li key={photo.id}>
                <button type="button" className="photo-thumb" onClick={() => setOpenIndex(index)}
                  ref={(element) => {
                    if (element) thumbs.current.set(photo.id, element);
                    else thumbs.current.delete(photo.id);
                  }}>
                  <PhotoImage photo={photo} alt={alt} failed={failed.has(photo.id)} onFail={() => markFailed(photo.id)}
                    className="photo-thumb-image" lazy />
                  <span className="place-detail-visually-hidden">, buka ukuran besar</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">Belum ada foto fasilitas untuk tempat ini.</p>
      )}

      {!error && nextCursor && (
        <button type="button" className="button secondary place-detail-more" disabled={loading} onClick={() => void loadMoreFromGrid()}>
          {loading ? "Memuat…" : "Muat lebih banyak"}
        </button>
      )}
      {loadError && <p className="error" role="alert">{loadError}</p>}
      <div className="place-detail-visually-hidden" role="status">{announcement}</div>

      <Link className="inline-link" href="/beranda">Lihat ulasan lengkap di peta</Link>

      <dialog ref={dialogRef} className="photo-lightbox" aria-labelledby="judul-foto"
        onClose={closeLightbox} onKeyDown={handleKeyDown} onClick={handleBackdropClick}>
        {current && openIndex !== null && (
          <div className="photo-lightbox-body">
            <div className="photo-lightbox-head">
              <h2 id="judul-foto">
                Foto {openIndex + 1} dari {items.length}{nextCursor ? " yang sudah dimuat" : ""}
              </h2>
              <button type="button" className="button secondary" onClick={closeLightbox}>
                Tutup<span className="place-detail-visually-hidden"> foto</span>
              </button>
            </div>
            <figure className="photo-lightbox-figure">
              <PhotoImage photo={current} alt={photoAlt(current, placeName, openIndex + 1)}
                failed={failed.has(current.id)} onFail={() => markFailed(current.id)} className="photo-lightbox-image" lazy={false} />
              <figcaption className="small muted">
                Dari ulasan {current.authorName} ·{" "}
                <time dateTime={current.reviewedAt} title={formatDateTimeWib(current.reviewedAt)}>
                  {formatDateWib(current.reviewedAt)}
                </time>
              </figcaption>
            </figure>
            <div className="photo-lightbox-nav">
              <button type="button" className="button secondary" aria-disabled={atStart || undefined} onClick={showPrevious}>
                Foto sebelumnya
              </button>
              <button type="button" className="button secondary" aria-disabled={atEnd || loading || undefined}
                onClick={() => void showNext()}>
                {loading ? "Memuat…" : "Foto berikutnya"}
              </button>
            </div>
            <p className="small muted">Tombol panah kiri dan kanan berpindah foto. Esc menutup tampilan ini.</p>
          </div>
        )}
      </dialog>
    </section>
  );
}
