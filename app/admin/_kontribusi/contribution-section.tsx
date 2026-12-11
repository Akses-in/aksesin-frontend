import Link from "next/link";
import { formatDateId } from "@/lib/digital-card";
import { contributionStatuses, type ContributionStatus, type ContributionSummary } from "@/lib/place-contributions";
import { adminAccessToken, adminApi } from "../_impor-osm/backend";
import { ReviewForms } from "./review-forms";

type QueueItem = Pick<ContributionSummary, "id" | "name" | "category" | "address" | "status" | "submitted_at">;
type Detail = ContributionSummary & {
  latitude: number;
  longitude: number;
  photos: string[];
};

export async function ContributionSection({ searchParams }: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const token = await adminAccessToken();
  const filter = searchParams.status;
  const status = filter === "approved" || filter === "rejected" ? filter : "pending";
  const pageNumber = Number(searchParams.page);
  const page = Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 100000 ? pageNumber : 1;
  const path = "/api/admin/place-contributions";
  const href = `/admin/kontribusi?status=${status}&page=${page}`;
  const id = searchParams.id;

  if (typeof id === "string") {
    const result = await adminApi<Detail>(`${path}/${encodeURIComponent(id)}`, token);
    if (!result.ok) return <><p className="error" role="alert">{result.message}</p><Link href={href}>Kembali ke daftar</Link></>;
    const item = result.data;
    const { label, badge } = contributionStatuses[item.status];
    return (
      <section className="panel page-stack contribution-form">
        <Link className="inline-link" href={href}>Kembali ke daftar</Link>
        <div className="status-heading"><h2>{item.name}</h2><span className={badge}>{label}</span></div>
        <p>{item.category} · {item.address}</p>
        <p className="muted">Diajukan {formatDateId(item.submitted_at)}</p>
        <a className="inline-link" href={`https://www.openstreetmap.org/?mlat=${item.latitude}&mlon=${item.longitude}#map=18/${item.latitude}/${item.longitude}`}>
          Lihat titik di OpenStreetMap ({item.latitude}, {item.longitude})
        </a>
        <p className="activity-message">{item.notes}</p>
        <div className="contribution-evidence">
          {item.photos.map((photo, index) => (
            // Database menyimpan foto bukti sebagai data URL dengan format gambar terbatas.
            // eslint-disable-next-line @next/next/no-img-element
            <img key={index} src={photo} alt={`Foto lokasi ${index + 1}`} />
          ))}
        </div>
        {item.rejection_reason && <p>Alasan penolakan: {item.rejection_reason}</p>}
        {item.status === "pending" && <ReviewForms id={id} />}
      </section>
    );
  }

  const result = await adminApi<{ items: QueueItem[]; hasMore: boolean }>(`${path}?status=${status}&page=${page}`, token);
  return (
    <section className="panel page-stack contribution-form" aria-label="Daftar kontribusi lokasi">
      <nav className="notification-actions" aria-label="Filter status kontribusi">
        {(Object.keys(contributionStatuses) as ContributionStatus[]).map((value) => (
          <Link key={value} href={`/admin/kontribusi?status=${value}`}
            className={`button ${status === value ? "primary" : "secondary"}`}
            aria-current={status === value ? "page" : undefined}>
            {contributionStatuses[value].label}
          </Link>
        ))}
      </nav>
      {!result.ok ? <p className="error" role="alert">{result.message}</p> : (
        <>
          {result.data.items.length === 0 && <p role="status">Belum ada pengajuan pada halaman ini.</p>}
          <ul className="activity-list">
            {result.data.items.map((item) => (
              <li className="activity-item" key={item.id}>
                <p className="activity-time">{formatDateId(item.submitted_at)}</p>
                <h2 className="activity-title">{item.name}</h2>
                <p>{item.category} · {item.address}</p>
                <Link className="button secondary" prefetch={false} href={`${href}&id=${item.id}`}>Lihat pengajuan</Link>
              </li>
            ))}
          </ul>
          <nav className="notification-actions" aria-label="Halaman pengajuan">
            {page > 1 && <Link className="button secondary" href={`/admin/kontribusi?status=${status}&page=${page - 1}`}>Sebelumnya</Link>}
            {result.data.hasMore && page < 100000 && <Link className="button secondary" href={`/admin/kontribusi?status=${status}&page=${page + 1}`}>Berikutnya</Link>}
          </nav>
        </>
      )}
    </section>
  );
}
