"use client";

import Link from "next/link";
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
      <nav aria-label="Navigasi utama" className="hidden items-center gap-3 md:flex">
        <Link
          href="/dashboard/stok"
          className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
        >
          Stok Real-Time
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-primary-hover"
        >
          Dashboard ({getRoleLabel(profile.role)})
        </Link>
      </nav>
    );
  }

  if (profile && profile.role === "customer") {
    return (
      <nav aria-label="Navigasi utama" className="hidden items-center gap-3 md:flex">
        <Link
          href="/staff/login"
          className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
        >
          Portal Staff
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-primary-hover"
        >
          {profile.phoneCompleted ? profile.name || "Akun Pembeli" : "Lengkapi Profil"}
        </Link>
      </nav>
    );
  }

  return (
    <nav aria-label="Navigasi utama" className="hidden items-center gap-3 md:flex">
      <Link
        href="/staff/login"
        className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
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
