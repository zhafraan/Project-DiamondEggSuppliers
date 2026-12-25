"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  ClipboardList,
  PackageCheck,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  getNotificationTargetHref,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  subscribeUserNotifications,
} from "@/lib/firebase/notifications-service";
import {
  getNotificationSoundPreference,
  playNotificationChime,
  setNotificationSoundPreference,
} from "@/lib/notifications/sound";
import type { NotificationItem } from "@/types/domain";

function getNotifVisual(type: NotificationItem["type"]) {
  switch (type) {
    case "new_order":
      return {
        icon: ClipboardList,
        badgeClass: "bg-primary text-white",
      };
    case "low_stock":
      return {
        icon: AlertTriangle,
        badgeClass: "bg-warning-wash text-warning",
      };
    default:
      return {
        icon: PackageCheck,
        badgeClass: "bg-surface-subtle text-primary",
      };
  }
}

export function NotificationBell() {
  const router = useRouter();
  const { profile, isConfigured } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    getNotificationSoundPreference(),
  );
  const [liveAlert, setLiveAlert] = useState<string>("");

  const containerRef = useRef<HTMLDivElement | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const hydratedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (!isConfigured || !profile || !profile.isActive) {
      return;
    }

    seenIdsRef.current = new Set();
    hydratedRef.current = false;

    const unsubscribe = subscribeUserNotifications(
      { id: profile.id, role: profile.role },
      30,
      (nextItems) => {
        if (!hydratedRef.current) {
          for (const item of nextItems) {
            seenIdsRef.current.add(item.id);
          }
          hydratedRef.current = true;
        } else {
          const freshUnread = nextItems.filter(
            (item) => !item.isRead && !seenIdsRef.current.has(item.id),
          );
          for (const item of nextItems) {
            seenIdsRef.current.add(item.id);
          }
          if (freshUnread.length > 0) {
            if (soundEnabledRef.current) {
              playNotificationChime();
            }
            const latest = freshUnread[0];
            if (latest) {
              setLiveAlert(`${latest.title}: ${latest.message}`);
            }
          }
        }

        setItems(nextItems);
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [isConfigured, profile]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const unreadItems = useMemo(
    () => items.filter((item) => !item.isRead),
    [items],
  );
  const unreadCount = unreadItems.length;

  if (!isConfigured || !profile || !profile.isActive) {
    return null;
  }

  function handleToggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setNotificationSoundPreference(next);
    if (next) {
      playNotificationChime();
    }
  }

  async function handleMarkAllRead() {
    if (unreadItems.length === 0 || markingAll) {
      return;
    }
    setMarkingAll(true);
    try {
      await markAllNotificationsAsRead(unreadItems.map((item) => item.id));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menandai semua notifikasi sebagai dibaca.",
      );
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleSelectItem(item: NotificationItem) {
    const href = getNotificationTargetHref(item, profile?.role);
    setOpen(false);
    if (!item.isRead) {
      try {
        await markNotificationAsRead(item.id);
      } catch {
        // Navigate even if read-receipt update fails temporarily
      }
    }
    router.push(href);
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="sr-only" role="status" aria-live="polite">
        {liveAlert}
      </div>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0
            ? `Notifikasi, ${unreadCount} belum dibaca`
            : "Notifikasi"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-border bg-surface text-ink shadow-[var(--shadow-control)] transition-colors hover:bg-surface-subtle"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 inline-flex min-h-[20px] min-w-[20px] items-center justify-center rounded-full bg-accent px-1.5 font-mono text-[11px] font-bold text-deep-dark tabular-nums">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Panel notifikasi real-time"
          className="fixed inset-x-3 top-16 z-50 rounded-[20px] border border-border bg-surface p-4 sm:absolute sm:inset-x-auto sm:top-[calc(100%+8px)] sm:right-0 sm:w-[380px]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Notifikasi Real-Time
              </h2>
              <p className="text-xs text-ink-muted">
                {unreadCount > 0
                  ? `${unreadCount} notifikasi belum dibaca`
                  : "Semua notifikasi sudah dibaca"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup panel notifikasi"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-pressed={soundEnabled}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border px-3 text-xs font-semibold transition-colors ${
                soundEnabled
                  ? "border-primary/25 bg-surface-subtle text-primary"
                  : "border-border bg-canvas text-ink-muted"
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{soundEnabled ? "Suara Alert Aktif" : "Suara Bisu"}</span>
            </button>

            <button
              type="button"
              disabled={unreadCount === 0 || markingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{markingAll ? "Menyimpan..." : "Tandai Dibaca"}</span>
            </button>
          </div>

          <div className="mt-3 max-h-[60vh] space-y-2 overflow-y-auto pr-0.5 sm:max-h-[360px]">
            {loading && (
              <p
                role="status"
                className="py-8 text-center text-xs text-ink-muted"
              >
                Memuat notifikasi dari Firestore...
              </p>
            )}

            {!loading && error && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger/30 bg-red-50 p-3 text-xs text-danger"
              >
                {error}
              </div>
            )}

            {!loading && !error && items.length === 0 && (
              <div className="rounded-[12px] bg-canvas px-4 py-8 text-center">
                <p className="text-sm font-semibold text-ink">
                  Belum ada notifikasi
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Pesanan online baru, status pesanan, dan peringatan stok
                  menipis akan muncul otomatis di sini.
                </p>
              </div>
            )}

            {!loading &&
              !error &&
              items.map((item) => {
                const visual = getNotifVisual(item.type);
                const Icon = visual.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleSelectItem(item)}
                    className={`flex w-full items-start gap-3 rounded-[12px] border p-3 text-left transition-colors ${
                      item.isRead
                        ? "border-border bg-surface hover:bg-canvas"
                        : "border-primary/25 bg-surface-subtle/55 hover:bg-surface-subtle"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] ${visual.badgeClass}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-ink">
                          {item.title}
                        </p>
                        {!item.isRead && (
                          <span
                            aria-label="Belum dibaca"
                            className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                        {item.message}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-ink-muted">
                        {formatIndonesianDateTime(item.createdAt)} WIB
                      </p>
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
