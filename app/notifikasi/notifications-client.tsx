"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { formatDateId } from "@/lib/digital-card";
import type { ReportNotification, ReportNotificationType } from "@/lib/location-reports";

const notifBadge: Record<ReportNotificationType, { label: string; className: string }> = {
  report_submitted: { label: "Dikirim", className: "badge report-status-pending" },
  report_approved: { label: "Disetujui", className: "badge report-status-approved" },
  report_rejected: { label: "Ditolak", className: "badge report-status-rejected" },
  report_revision_required: { label: "Perlu Revisi", className: "badge report-status-revision" },
  points_awarded: { label: "Poin Reward", className: "badge active" },
};

export function NotificationsClient({
  initialItems,
  loadError,
}: {
  initialItems: ReportNotification[];
  loadError: string;
}) {
  const [items, setItems] = useState<ReportNotification[]>(initialItems);
  const [busy, setBusy] = useState(false);

  const unreadCount = items.filter((n) => !n.isRead).length;

  async function markRead(id: string | "all") {
    setBusy(true);
    try {
      const res = await fetch(`/api/me/notifications/${id}/read`, { method: "PATCH" });
      if (!res.ok) return;
      if (id === "all") {
        setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      } else {
        setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      }
      window.dispatchEvent(new Event("aksesin:notifications-updated"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="status-card" aria-labelledby="notif-page-heading">
      <div className="status-heading">
        <div>
          <p className="small muted">PUSAT PEMBERITAHUAN</p>
          <h2 id="notif-page-heading">Notifikasi Laporan & Poin</h2>
        </div>
        <span className={unreadCount > 0 ? "badge active" : "badge"} role="status">
          {unreadCount > 0 ? `${unreadCount} belum dibaca` : "Semua terbaca"}
        </span>
      </div>

      {loadError && <p className="error" role="alert">{loadError}</p>}

      {unreadCount > 0 && (
        <div>
          <button
            type="button"
            className="text-button icon-line"
            style={{ alignItems: "center" }}
            onClick={() => markRead("all")}
            disabled={busy}
          >
            <CheckCheck size={16} aria-hidden="true" />
            Tandai semua sudah dibaca
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="empty-activity-card" role="status">
          <Bell size={28} className="green" aria-hidden="true" />
          <p className="empty-activity-title">Belum ada notifikasi.</p>
          <p className="muted">
            Notifikasi akan muncul otomatis saat Anda mengirim laporan lokasi, menerima keputusan admin, atau memperoleh poin reward.
          </p>
        </div>
      ) : (
        <ol className="notification-list" aria-label="Daftar notifikasi pengguna">
          {items.map((notif) => {
            const meta = notifBadge[notif.type] ?? notifBadge.report_submitted;
            return (
              <li key={notif.id} className={notif.isRead ? "notification-item" : "notification-item unread"}>
                <div className="status-heading">
                  <strong>{notif.title}</strong>
                  <span className={meta.className}>{meta.label}</span>
                </div>
                <p>{notif.message}</p>
                <div className="notification-footer">
                  <span className="small muted">{formatDateId(notif.createdAt)}</span>
                  <div className="notification-actions">
                    <Link className="inline-link" href={notif.deepLink || "/laporan-saya"}>
                      Buka halaman terkait
                    </Link>
                    {!notif.isRead && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => markRead(notif.id)}
                        disabled={busy}
                      >
                        Tandai dibaca
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
