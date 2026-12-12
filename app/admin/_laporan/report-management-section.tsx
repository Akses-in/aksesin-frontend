import Form from "next/form";
import Link from "next/link";
import { formatDateId } from "@/lib/digital-card";
import {
  reportCategories,
  reportCategoryLabels,
  reportStatusMeta,
  reportStatuses,
  type AdminReportListResult,
  type LocationReport,
  type ReportStatus,
} from "@/lib/location-reports";
import { RetryButton } from "../../_components/retry-button";
import { adminAccessToken, adminApi } from "../_impor-osm/backend";
import { ReportDecisionForms } from "./report-decision-forms";

const BASE_PATH = "/admin/laporan";
const PAGE_SIZE = 20;
type SearchParams = Record<string, string | string[] | undefined>;

function readParam(params: SearchParams, key: string): string {
  const value = params[key];
  return typeof value === "string" ? value.trim() : "";
}

function readFilters(params: SearchParams) {
  const status = readParam(params, "status");
  const category = readParam(params, "category");
  const page = Number(readParam(params, "page"));
  return {
    q: readParam(params, "q").slice(0, 100),
    status: (reportStatuses as readonly string[]).includes(status) ? status : "all",
    category: (reportCategories as readonly string[]).includes(category) ? category : "all",
    page: Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1,
  };
}

function listHref(filters: ReturnType<typeof readFilters>, overrides?: Partial<ReturnType<typeof readFilters>>) {
  const merged = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (merged.q) params.set("q", merged.q);
  if (merged.status && merged.status !== "all") params.set("status", merged.status);
  if (merged.category && merged.category !== "all") params.set("category", merged.category);
  if (merged.page > 1) params.set("page", String(merged.page));
  const query = params.toString();
  return `${BASE_PATH}${query ? `?${query}` : ""}`;
}

export async function ReportManagementSection({ searchParams }: { searchParams: SearchParams }) {
  const token = await adminAccessToken();
  const filters = readFilters(searchParams);
  const detailId = readParam(searchParams, "id");
  const backHref = listHref(filters);

  if (detailId) {
    const detailResult = await adminApi<LocationReport>(
      `/api/admin/reports/${encodeURIComponent(detailId)}`,
      token,
    );

    if (!detailResult.ok) {
      return (
        <section className="status-card">
          <Link className="inline-link" href={backHref} prefetch={false}>
            ← Kembali ke daftar laporan
          </Link>
          <p className="error" role="alert">
            {detailResult.message}
          </p>
        </section>
      );
    }

    const report = detailResult.data;
    const statusMeta = reportStatusMeta[report.status];
    const initials = report.userName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

    return (
      <div className="page-stack">
        <Link className="inline-link" href={backHref} prefetch={false}>
          ← Kembali ke Report Management
        </Link>

        {/* Ringkasan Header Detail */}
        <section className="status-card" aria-labelledby="admin-report-detail-title">
          <div className="status-heading">
            <div>
              <p className="small muted">REPORT ID: {report.id}</p>
              <h2 id="admin-report-detail-title">{report.placeName}</h2>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <span className={statusMeta.badgeClass}>{statusMeta.label}</span>
              <span className={`report-points-pill ${report.pointsAwarded > 0 ? "" : "zero"}`}>
                {report.pointsAwarded > 0 ? `+${report.pointsAwarded} Poin Diberikan` : "0 Poin"}
              </span>
            </div>
          </div>

          {/* Info Pelapor & Foto Profil */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "12px 14px",
              borderRadius: "10px",
              background: "var(--input)",
              border: "1px solid var(--border)",
            }}
          >
            {report.userAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={report.userAvatarUrl}
                alt={`Foto profil ${report.userName}`}
                style={{ width: "44px", height: "44px", borderRadius: "50%", objectFit: "cover" }}
              />
            ) : (
              <span className="avatar" style={{ width: "44px", height: "44px", fontSize: "14px" }}>
                {initials || "U"}
              </span>
            )}
            <div>
              <p style={{ fontWeight: 700, margin: 0 }}>{report.userName}</p>
              <p className="small muted" style={{ margin: 0 }}>
                Pelapor · Dikirim {formatDateId(report.createdAt)}
              </p>
            </div>
          </div>

          {/* Detail Lokasi & Koordinat */}
          <dl className="osm-attributes">
            <div>
              <dt>Nama Lokasi</dt>
              <dd>{report.placeName}</dd>
            </div>
            <div>
              <dt>Kategori Lokasi</dt>
              <dd>{report.placeCategory || "Umum"}</dd>
            </div>
            <div>
              <dt>Alamat Lokasi</dt>
              <dd>{report.placeAddress || "Belum tercatat"}</dd>
            </div>
            <div>
              <dt>Koordinat</dt>
              <dd>
                {report.latitude != null && report.longitude != null ? (
                  <a
                    className="osm-text-link"
                    style={{ minHeight: "auto" }}
                    href={`https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=18/${report.latitude}/${report.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
                  </a>
                ) : (
                  "Tidak tersedia"
                )}
              </dd>
            </div>
            <div>
              <dt>Kategori Report</dt>
              <dd>{report.categoryLabel}</dd>
            </div>
            <div>
              <dt>Halaman Lokasi</dt>
              <dd>
                <Link className="osm-text-link" style={{ minHeight: "auto" }} href={`/tempat/${report.placeId}`}>
                  Buka detail tempat
                </Link>
              </dd>
            </div>
          </dl>

          {/* Alasan Lengkap */}
          <div>
            <p className="small muted" style={{ marginBottom: "6px" }}>Alasan Lengkap Pelaporan</p>
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "10px",
                background: "var(--input)",
                border: "1px solid var(--border)",
                whiteSpace: "pre-wrap",
              }}
            >
              {report.reason}
            </div>
          </div>

          {/* Foto Bukti */}
          <div>
            <p className="small muted" style={{ marginBottom: "8px" }}>
              Foto Bukti ({report.images.length} file)
            </p>
            {report.images.length === 0 ? (
              <p className="small muted">Pelapor tidak melampirkan foto bukti.</p>
            ) : (
              <div className="contribution-evidence">
                {report.images.map((img, index) => (
                  <div key={img.id} style={{ display: "grid", gap: "4px" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.imageData} alt={`Bukti ${index + 1}: ${img.fileName}`} />
                    <span className="small muted">{img.fileName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {report.adminNote && (
            <div className="report-admin-note revision">
              <strong>Catatan Admin Terakhir:</strong>
              <span>{report.adminNote}</span>
            </div>
          )}
        </section>

        {/* Keputusan Admin (Approve / Reject / Request Revision) */}
        {report.status === "pending" || report.status === "revision_required" ? (
          <section className="status-card" aria-labelledby="admin-decision-title">
            <h2 id="admin-decision-title">Review & Keputusan Admin</h2>
            <ReportDecisionForms reportId={report.id} hasPhotos={report.images.length > 0} />
          </section>
        ) : (
          <section className="status-card">
            <p className="small muted" style={{ margin: 0 }}>
              Laporan ini sudah berstatus final (<strong>{statusMeta.label}</strong>) dan telah ditinjau pada{" "}
              {report.reviewedAt ? formatDateId(report.reviewedAt) : formatDateId(report.updatedAt)}
              {report.adminName ? ` oleh ${report.adminName}` : ""}.
            </p>
          </section>
        )}

        {/* Riwayat Perubahan Laporan */}
        <section className="status-card" aria-labelledby="report-history-title">
          <h2 id="report-history-title">Riwayat Perubahan Laporan</h2>
          {report.history.length === 0 ? (
            <p className="small muted">Belum ada catatan riwayat perubahan.</p>
          ) : (
            <ol className="card-admin-history-list">
              {report.history.map((entry) => (
                <li key={entry.id} className="card-admin-history-item">
                  <div className="status-heading">
                    <strong>
                      {entry.actorName || "Sistem"} ({entry.actorRole})
                    </strong>
                    <span className={reportStatusMeta[entry.newStatus].badgeClass}>
                      {reportStatusMeta[entry.newStatus].label}
                    </span>
                  </div>
                  {entry.previousStatus && (
                    <p className="small muted" style={{ margin: 0 }}>
                      Perubahan status: {reportStatusMeta[entry.previousStatus].label} →{" "}
                      {reportStatusMeta[entry.newStatus].label}
                    </p>
                  )}
                  {entry.note && <p style={{ margin: 0 }}>{entry.note}</p>}
                  <span className="small muted">{formatDateId(entry.createdAt)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    );
  }

  // ==================== LIST / TABLE VIEW ====================
  const query = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(PAGE_SIZE),
    status: filters.status,
    category: filters.category,
  });
  if (filters.q) query.set("q", filters.q);

  const result = await adminApi<AdminReportListResult>(`/api/admin/reports?${query}`, token);
  const totalPages = result.ok ? Math.max(1, Math.ceil(result.data.total / result.data.pageSize)) : 1;

  return (
    <div className="page-stack">
      {result.ok && (
        <section className="status-card" aria-labelledby="report-summary-title">
          <div className="status-heading">
            <div>
              <p className="small muted">RINGKASAN LAPORAN</p>
              <h2 id="report-summary-title">Status Laporan Masuk</h2>
            </div>
            <span className="badge">
              {Object.values(result.data.statusCounts).reduce((a, b) => a + b, 0)} total
            </span>
          </div>
          <div className="badges">
            <Link
              href={listHref(filters, { status: "all", page: 1 })}
              prefetch={false}
              className={filters.status === "all" ? "badge active" : "badge"}
            >
              Semua: {Object.values(result.data.statusCounts).reduce((a, b) => a + b, 0)}
            </Link>
            {(reportStatuses as readonly ReportStatus[]).map((st) => {
              const meta = reportStatusMeta[st];
              const count = result.data.statusCounts[st] ?? 0;
              return (
                <Link
                  key={st}
                  href={listHref(filters, { status: st, page: 1 })}
                  prefetch={false}
                  className={meta.badgeClass}
                  style={filters.status === st ? { outline: "2px solid var(--green)", outlineOffset: "1px" } : undefined}
                >
                  {meta.label}: {count}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="status-card" aria-labelledby="report-table-title">
        <div className="status-heading">
          <div>
            <p className="small muted">MODERASI LAPORAN</p>
            <h2 id="report-table-title">Daftar Laporan Lokasi</h2>
          </div>
          {result.ok && <span className="badge">{result.data.total} laporan</span>}
        </div>

        <Form action={BASE_PATH} className="osm-filters" scroll={false} prefetch={false}>
          <div className="field">
            <label htmlFor="report-filter-q">Cari ID laporan, nama user, atau lokasi</label>
            <div className="input-shell">
              <input
                id="report-filter-q"
                name="q"
                type="search"
                defaultValue={filters.q}
                maxLength={100}
                placeholder="Contoh: Stasiun MRT atau Budi"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="report-filter-status">Status</label>
            <div className="input-shell">
              <select id="report-filter-status" name="status" defaultValue={filters.status}>
                <option value="all">Semua status</option>
                {reportStatuses.map((st) => (
                  <option key={st} value={st}>
                    {reportStatusMeta[st].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="report-filter-category">Kategori</label>
            <div className="input-shell">
              <select id="report-filter-category" name="category" defaultValue={filters.category}>
                <option value="all">Semua kategori</option>
                {reportCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {reportCategoryLabels[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="osm-filter-actions">
            <button type="submit" className="button primary">Terapkan Filter</button>
            {(filters.q || filters.status !== "all" || filters.category !== "all") && (
              <Link className="osm-text-link" href={BASE_PATH} prefetch={false}>
                Reset filter
              </Link>
            )}
          </div>
        </Form>

        {!result.ok ? (
          <div className="osm-load-error">
            <p className="error" role="alert">{result.message}</p>
            <RetryButton />
          </div>
        ) : result.data.items.length === 0 ? (
          <p className="muted" role="status">Belum ada laporan lokasi yang cocok dengan filter.</p>
        ) : (
          <>
            <div className="osm-table-wrap" tabIndex={0}>
              <table className="osm-table">
                <thead>
                  <tr>
                    <th>Report ID</th>
                    <th>Nama User</th>
                    <th>Nama Lokasi</th>
                    <th>Kategori Report</th>
                    <th>Tanggal Pengiriman</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.items.map((item) => {
                    const meta = reportStatusMeta[item.status];
                    const shortId = item.id.slice(0, 8);
                    return (
                      <tr key={item.id}>
                        <td title={item.id}>
                          <code>#{shortId}</code>
                        </td>
                        <td>{item.userName}</td>
                        <td className="osm-table-note">
                          <strong>{item.placeName}</strong>
                        </td>
                        <td>{item.categoryLabel}</td>
                        <td>{formatDateId(item.createdAt)}</td>
                        <td>
                          <span className={meta.badgeClass}>{meta.label}</span>
                        </td>
                        <td>
                          <Link
                            className="button secondary"
                            style={{ minHeight: "36px", padding: "4px 12px" }}
                            href={`${backHref}${backHref.includes("?") ? "&" : "?"}id=${item.id}`}
                            prefetch={false}
                          >
                            Detail
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <nav className="osm-pagination" aria-label="Navigasi halaman laporan">
                {filters.page > 1 ? (
                  <Link className="button secondary" href={listHref(filters, { page: filters.page - 1 })} prefetch={false}>
                    Sebelumnya
                  </Link>
                ) : (
                  <span />
                )}
                <span className="small muted">
                  Halaman {filters.page} dari {totalPages}
                </span>
                {filters.page < totalPages ? (
                  <Link className="button secondary" href={listHref(filters, { page: filters.page + 1 })} prefetch={false}>
                    Berikutnya
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
