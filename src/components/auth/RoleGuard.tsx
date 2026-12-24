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
  const { firebaseUser, profile, loading, error, isConfigured, signOut } =
    useAuth();

  if (!isConfigured) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-warning-wash text-warning">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Firebase Client Belum Dikonfigurasi
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Lengkapi variabel{" "}
            <code className="rounded-[6px] bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-primary">
              NEXT_PUBLIC_FIREBASE_*
            </code>{" "}
            di file .env sesuai panduan SETUP_FIREBASE.md untuk mengaktifkan
            login dan akses dashboard.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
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
          Memverifikasi sesi dan hak akses akun Anda...
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Membaca profil pengguna dari Firebase Firestore.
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
            Gagal Memverifikasi Profil Akun
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{error}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/staff/login"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Ke Halaman Login Staff
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
            >
              Keluar Sesi
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-surface-subtle text-primary">
            <LogIn className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Masuk Sebagai Staff Diperlukan
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Halaman operasional toko hanya dapat diakses oleh akun Owner, Admin,
            atau Karyawan yang aktif.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/staff/login"
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Masuk Portal Staff
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
            >
              Ke Etalase Publik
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
            Akun Sedang Nonaktif
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Akun <span className="font-semibold text-ink">{profile.email}</span>{" "}
            dinonaktifkan oleh pengelola toko. Hubungi Owner atau Admin untuk
            mengaktifkan kembali akses Anda.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Keluar dari Akun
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
            Akses Terbatas untuk Role {getRoleLabel(profile.role)}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Halaman ini hanya tersedia untuk role{" "}
            {allowedRoles.map(getRoleLabel).join(" atau ")}. Akun Anda saat ini
            masuk sebagai{" "}
            <span className="font-semibold text-ink">
              {getRoleLabel(profile.role)}
            </span>
            .
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {profile.role === "customer" ? (
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                Kembali ke Etalase
              </Link>
            ) : (
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                Kembali ke Ringkasan Dashboard
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
