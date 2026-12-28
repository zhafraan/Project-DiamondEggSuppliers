"use client";

import Link from "next/link";
import { AlertTriangle, Lock, LogIn, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { getRoleLabel } from "@/lib/domain/roles";
import type { UserRole } from "@/types/domain";
import type { ReactNode } from "react";

interface RoleGuardProps {
  allowedRoles: readonly UserRole[];
  children: ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const {
    firebaseUser,
    profile,
    loading,
    error,
    isConfigured,
    isDemoMode,
    switchDemoRole,
    signOut,
  } = useAuth();

  const isAuthenticated = Boolean(profile && (firebaseUser || isDemoMode));

  if (!isConfigured && !isDemoMode) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-warning-wash text-warning">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Masuk ke Dashboard
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Silakan masuk terlebih dahulu untuk mengakses halaman pengelolaan
            toko.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Masuk
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-16 text-center"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
        <p className="mt-4 text-sm font-medium text-ink">
          Memeriksa akses akun...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-[24px] border border-danger/30 bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-red-50 text-danger">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Gagal Memuat Profil
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{error}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Ke Halaman Masuk
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !profile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-surface-subtle text-primary">
            <LogIn className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Masuk Diperlukan
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Masuk menggunakan akun Owner atau Karyawan untuk membuka dashboard
            pengelolaan toko.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Masuk
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profile.isActive) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-[24px] border border-danger/30 bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-red-50 text-danger">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Akun Nonaktif
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Akun <span className="font-semibold text-ink">{profile.email}</span>{" "}
            saat ini tidak aktif. Hubungi Owner atau Admin untuk bantuan
            aktivasi.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-warning-wash text-warning">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Akses Terbatas
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Halaman ini khusus untuk peran{" "}
            {allowedRoles.map(getRoleLabel).join(" atau ")}. Saat ini Anda masuk
            sebagai{" "}
            <span className="font-semibold text-ink">
              {getRoleLabel(profile.role)}
            </span>
            .
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {isDemoMode && allowedRoles.includes("owner") && (
              <button
                type="button"
                onClick={() => switchDemoRole("owner")}
                className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                Beralih ke Owner
              </button>
            )}
            {profile.role === "customer" ? (
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                Kembali ke Beranda
              </Link>
            ) : (
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                Kembali ke Ringkasan
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
