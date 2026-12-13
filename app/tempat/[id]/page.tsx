import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { accessibilityStatusMeta, osmUrl } from "@/lib/accessibility";
import { isUuid } from "@/lib/place";
import {
  facilityGroups,
  latestUpdateSummary,
  photoPageSize,
  type PhotoPage,
  type PlaceDetail,
  type PlaceNote,
} from "@/lib/place-detail";
import { RetryButton } from "../../_components/retry-button";
import { Site } from "../../_components/site";
import { optionalViewer, placeBackend } from "./backend";
import { ExperienceNotes } from "./experience-notes";
import { PhotoGallery } from "./photo-gallery";
import { PlaceDetailReportButton } from "./report-button";
import "./place-detail.css";

// generateMetadata dan halaman memakai hasil yang sama dalam satu request.
const loadPlace = cache((id: string) =>
  placeBackend<PlaceDetail>(`/api/places/${id}`, { fallback: "Detail tempat belum bisa dimuat. Coba lagi." }));

export async function generateMetadata({ params }: PageProps<"/tempat/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return { title: "Tempat tidak ditemukan" };
  const place = await loadPlace(id);
  if (place.ok) return { title: place.data.name };
  return { title: place.status === 404 ? "Tempat tidak ditemukan" : "Detail tempat" };
}

function LatestUpdateText({ summary }: { summary: ReturnType<typeof latestUpdateSummary> }) {
  if (!summary) return <p className="small muted">Belum ada informasi pembaruan.</p>;
  return (
    <p className="small muted">
      Diperbarui <time dateTime={summary.at} title={summary.full}>{summary.relative}</time> {summary.source}
    </p>
  );
}

function SourceNote({ place }: { place: PlaceDetail }) {
  const link = osmUrl(place);
  return (
    <footer className="place-detail-source small muted">
      {place.dataSource === "osm" ? (
        <p>
          Data tempat dan atribut fasilitas ©{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
            kontributor OpenStreetMap
            <span className="place-detail-visually-hidden"> (membuka tab baru)</span>
          </a>
          , tersedia di bawah lisensi ODbL.
          {link && (
            <>
              {" "}
              <a href={link} target="_blank" rel="noopener noreferrer">
                Lihat di OpenStreetMap
                <span className="place-detail-visually-hidden"> (membuka tab baru)</span>
              </a>
            </>
          )}
        </p>
      ) : (
        <p>Data tempat dikelola Admin Aksesin.</p>
      )}
      <p>
        Catatan pengalaman dan foto berasal dari pengguna Aksesin. Kondisi tempat bisa berubah, pastikan kembali sebelum
        berkunjung.
      </p>
    </footer>
  );
}

async function PlaceDetailContent({ params }: { params: PageProps<"/tempat/[id]">["params"] }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  // Detail dan foto tidak butuh sesi, jadi dimulai bersamaan dengan pembacaan sesi.
  // placeBackend tidak pernah melempar, sehingga promise yang menunggu aman dari unhandled rejection.
  const placeRequest = loadPlace(id);
  const photosRequest = placeBackend<PhotoPage>(`/api/places/${id}/photos?limit=${photoPageSize}`, {
    fallback: "Galeri foto belum bisa dimuat. Coba lagi.",
  });
  const viewer = await optionalViewer();
  const [place, notes, photos] = await Promise.all([
    placeRequest,
    placeBackend<{ items: PlaceNote[] }>(`/api/places/${id}/notes`, {
      token: viewer?.token,
      fallback: "Catatan pengalaman belum bisa dimuat. Coba lagi.",
    }),
    photosRequest,
  ]);

  if (!place.ok && place.status === 404) notFound();

  if (!place.ok) {
    return (
      <Site name={viewer?.name} variant="summary">
        <main id="konten" className="site-width place-detail" tabIndex={-1}>
          <Link className="inline-link place-detail-back" href="/beranda">Kembali ke peta</Link>
          <section className="panel page-stack" aria-labelledby="detail-gagal">
            <h1 id="detail-gagal">Detail tempat</h1>
            <p className="error" role="alert">Detail tempat belum bisa dimuat. Coba lagi.</p>
            <RetryButton />
          </section>
        </main>
      </Site>
    );
  }

  const detail = place.data;
  const status = accessibilityStatusMeta[detail.accessibilityStatus] ?? accessibilityStatusMeta.unknown;
  const latestUpdate = latestUpdateSummary(detail.latestUpdate);

  return (
    <Site name={viewer?.name} variant="summary">
      <main id="konten" className="site-width place-detail" tabIndex={-1}>
        <Link className="inline-link place-detail-back" href="/beranda">Kembali ke peta</Link>

        <header className="panel place-detail-header">
          <p className="eyebrow">{detail.category || "Tempat umum"}</p>
          <h1>{detail.name}</h1>
          <p className="muted">{detail.address || "Alamat belum tercatat."}</p>
          <div className="place-detail-meta">
            <span className={status.badge}>Status aksesibilitas: {status.label}</span>
            <LatestUpdateText summary={latestUpdate} />
            <PlaceDetailReportButton
              placeId={detail.id}
              placeName={detail.name}
              placeAddress={detail.address}
              signedIn={Boolean(viewer)}
            />
          </div>
        </header>

        <ExperienceNotes
          placeId={detail.id}
          groups={facilityGroups(detail.accessibilityAttributes)}
          notes={notes.ok ? notes.data.items : []}
          notesError={notes.ok ? "" : notes.message}
          signedIn={Boolean(viewer)}
        />

        <PhotoGallery
          placeId={detail.id}
          placeName={detail.name}
          initial={photos.ok ? photos.data : null}
          error={photos.ok ? "" : photos.message}
        />

        <SourceNote place={detail} />
      </main>
    </Site>
  );
}

export default function PlaceDetailPage({ params }: PageProps<"/tempat/[id]">) {
  return (
    <Suspense fallback={<p className="loading" role="status">Memuat detail tempat…</p>}>
      <PlaceDetailContent params={params} />
    </Suspense>
  );
}
