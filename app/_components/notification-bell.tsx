"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { formatDateId } from "@/lib/digital-card";
import type { ReportNotification } from "@/lib/location-reports";

export function NotificationBell() {
  const [items, setItems] = useState<ReportNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchAndApply = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/me/notifications", { cache: "no-store", signal });
      if (!res.ok) return;
      const body = (await res.json().catch(() => null)) as {
        data?: { items?: ReportNotification[]; unreadCount?: number };
      } | null;
      if (body?.data?.items) {
        setItems(body.data.items.slice(0, 8));
        setUnreadCount(body.data.unreadCount ?? 0);
      }
    } catch {
      // ignore transient network errors on background bell poll
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetch("/api/me/notifications", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const body = (await res.json().catch(() => null)) as {
          data?: { items?: ReportNotification[]; unreadCount?: number };
        } | null;
        if (active && body?.data?.items) {
          setItems(body.data.items.slice(0, 8));
          setUnreadCount(body.data.unreadCount ?? 0);
        }
      })
      .catch(() => {
        // ignore transient network errors on background bell poll
      });

    const handler = () => {
      void fetchAndApply();
    };
    window.addEventListener("aksesin:notifications-updated", handler);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("aksesin:notifications-updated", handler);
    };
  }, [fetchAndApply]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" &&
        containerRef.current?.querySelector(".notif-dropdown")?.contains(document.activeElement)) {
        containerRef.current.querySelector("button")?.focus();
      }
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function markRead(id: string | "all") {
    try {
      const res = await fetch(`/api/me/notifications/${id}/read`, { method: "PATCH" });
      if (!res.ok) return;
      if (id === "all") {
        setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      } else {
        setItems((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch {
      // ignore
    }
  }

  return (
    <div className="notif-bell-wrap" ref={containerRef}>
      <button
        type="button"
        className="notif-bell-btn"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            setLoading(true);
            void fetchAndApply();
          }
        }}
        aria-expanded={open}
        aria-label={unreadCount > 0 ? `Notifikasi (${unreadCount} belum dibaca)` : "Notifikasi"}
      >
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="notif-bell-badge" aria-hidden="true">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-dropdown" role="region" aria-label="Daftar notifikasi terbaru">
          <div className="notif-dropdown-head">
            <strong>Notifikasi</strong>
            {unreadCount > 0 && (
              <button
                type="button"
                className="text-button small"
                onClick={() => markRead("all")}
              >
                <CheckCheck size={14} aria-hidden="true" style={{ marginRight: "4px", verticalAlign: "text-bottom" }} />
                Tandai semua dibaca
              </button>
            )}
          </div>

          {loading && items.length === 0 ? (
            <p className="small muted notif-dropdown-empty">Memuat notifikasi…</p>
          ) : items.length === 0 ? (
            <p className="small muted notif-dropdown-empty">
              Belum ada notifikasi.
            </p>
          ) : (
            <ul className="notif-dropdown-list">
              {items.map((item) => (
                <li key={item.id} className={`notif-dropdown-item ${item.isRead ? "" : "unread"}`}>
                  <Link
                    href={item.deepLink || "/laporan-saya"}
                    onClick={() => {
                      if (!item.isRead) void markRead(item.id);
                      setOpen(false);
                    }}
                  >
                    <div className="notif-dropdown-item-head">
                      <span className="notif-dropdown-item-title">{item.title}</span>
                      {!item.isRead && <span className="notif-unread-dot" aria-label="Belum dibaca" />}
                    </div>
                    <p className="small muted notif-dropdown-item-msg">{item.message}</p>
                    <span className="notif-dropdown-item-time">{formatDateId(item.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="notif-dropdown-footer">
            <Link href="/notifikasi" className="inline-link small" onClick={() => setOpen(false)}>
              Lihat semua notifikasi
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
