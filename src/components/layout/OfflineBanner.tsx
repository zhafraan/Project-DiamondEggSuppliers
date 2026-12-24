"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Wifi, WifiOff, X } from "lucide-react";
import {
  getFirestoreSyncIssueSnapshot,
  getServerFirestoreSyncIssueSnapshot,
  subscribeFirestoreSyncIssue,
} from "@/lib/firebase/network-status";

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

export function OfflineBanner() {
  const browserOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const firestoreSyncIssue = useSyncExternalStore(
    subscribeFirestoreSyncIssue,
    getFirestoreSyncIssueSnapshot,
    getServerFirestoreSyncIssueSnapshot,
  );
  const isConnected = browserOnline && !firestoreSyncIssue;
  const wasDisconnectedRef = useRef(false);
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    if (!isConnected) {
      wasDisconnectedRef.current = true;
      return;
    }

    if (wasDisconnectedRef.current) {
      wasDisconnectedRef.current = false;
      const showTimer = window.setTimeout(() => {
        setShowReconnected(true);
      }, 0);
      const hideTimer = window.setTimeout(() => {
        setShowReconnected(false);
      }, 4500);
      return () => {
        window.clearTimeout(showTimer);
        window.clearTimeout(hideTimer);
      };
    }
  }, [isConnected]);

  if (!isConnected) {
    return (
      <div
        role="status"
        aria-live="assertive"
        className="sticky top-0 z-50 border-b border-accent bg-warning-wash text-warning"
      >
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2.5 text-sm font-medium sm:px-6">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="leading-snug">
            {!browserOnline
              ? "Koneksi internet terputus. Data stok real-time dan penyimpanan akan disinkronkan kembali saat sinyal tersedia."
              : "Sinkronisasi ke server Firebase terganggu. Periksa koneksi internet Anda sebelum menyimpan transaksi."}
          </p>
        </div>
      </div>
    );
  }

  if (showReconnected) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="sticky top-0 z-50 border-b border-border bg-surface-subtle text-primary"
      >
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-1.5 text-sm font-medium sm:px-6">
          <div className="flex items-center gap-2.5">
            <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
            <p>Koneksi internet kembali terhubung. Sinkronisasi data aktif.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowReconnected(false)}
            aria-label="Tutup pemberitahuan koneksi"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] text-primary transition-colors hover:bg-primary/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return null;
}
