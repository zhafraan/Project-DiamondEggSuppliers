"use client";

import Link from "next/link";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useAuth } from "@/components/providers/AuthProvider";
import { getRoleLabel, isStaffRole } from "@/lib/domain/roles";

export function HeaderAuthActions() {
  const { profile, loading } = useAuth();

  if (loading) {
    return (
      <nav aria-label="Navigasi utama" className="hidden items-center gap-3 md:flex">
        <span className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-xs font-medium text-ink-muted">
          Memeriksa sesi...
        </span>
      </nav>
    );
  }

  if (profile && isStaffRole(profile.role) && profile.isActive) {
    return (
      <div className="flex items-center gap-2.5">
        <NotificationBell />
        <nav aria-label="Navigasi utama" className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/dashboard/kasir"
            className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
          >
            Kasir Kios
          </Link>
          <Link
            href="/dashboard/pesanan"
            className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
          >
            Pesanan
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-primary-hover"
          >
            Dashboard ({getRoleLabel(profile.role)})
          </Link>
        </nav>
      </div>
    );
  }

  if (profile && profile.role === "customer") {
    return (
      <div className="flex items-center gap-2.5">
        {profile.isActive && <NotificationBell />}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/pesan"
            className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
          >
            Pesan Online
          </Link>
          <Link
            href="/riwayat"
            className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
          >
            Riwayat &amp; Nota
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-primary-hover"
          >
            {profile.phoneCompleted ? profile.name || "Akun Pembeli" : "Lengkapi Profil"}
          </Link>
        </nav>
      </div>
    );
  }

  return (
    <nav aria-label="Navigasi utama" className="hidden items-center gap-2.5 md:flex">
      <Link
        href="/pesan"
        className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
      >
        Pesan Online
      </Link>
      <Link
        href="/staff/login"
        className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
      >
        Login Staff
      </Link>
      <Link
        href="/login"
        className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-primary-hover"
      >
        Masuk Pembeli
      </Link>
    </nav>
  );
}
