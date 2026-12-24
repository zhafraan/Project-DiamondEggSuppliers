"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertCircle, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { BottomNav } from "@/components/layout/BottomNav";
import { useAuth } from "@/components/providers/AuthProvider";
import { getRoleLabel, isStaffRole } from "@/lib/domain/roles";
import {
  mapFirebaseAuthError,
  signInStaffWithEmail,
} from "@/lib/firebase/auth-service";

export default function StaffLoginPage() {
  const router = useRouter();
  const { profile, loading, isConfigured, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSignedInStaff = Boolean(
    profile && isStaffRole(profile.role) && profile.isActive,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      await signInStaffWithEmail(email, password);
      router.push("/dashboard");
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas pb-24 text-ink md:pb-12">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex min-h-[44px] items-center gap-3">
            <Image
              src="/images/diamond-egg-mark.jpg"
              alt="Logo Diamond Egg Suppliers"
              width={40}
              height={40}
              priority
              className="h-10 w-10 rounded-[8px] object-cover"
            />
            <div>
              <p className="font-display text-base font-bold leading-tight text-primary">
                Diamond Egg Suppliers
              </p>
              <p className="text-xs text-ink-muted">Portal Staff Toko</p>
            </div>
          </Link>

          <Link
            href="/login"
            className="hidden min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle md:inline-flex"
          >
            Login Pembeli
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12"
      >
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-deep-dark text-canvas">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>

          <h1 className="mt-4 font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink">
            Masuk Portal Staff
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Khusus akun Owner, Admin, dan Karyawan yang terdaftar di Firebase
            Authentication dan dokumen role Firestore.
          </p>

          {!isConfigured && (
            <div
              role="alert"
              className="mt-5 rounded-[16px] border border-accent bg-warning-wash p-4 text-sm text-warning"
            >
              <p className="font-semibold">Firebase Client belum dikonfigurasi</p>
              <p className="mt-1 text-xs leading-relaxed">
                Lengkapi variabel NEXT_PUBLIC_FIREBASE_* di file .env sesuai
                panduan SETUP_FIREBASE.md terlebih dahulu.
              </p>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-[12px] border border-danger/30 bg-red-50 p-3.5 text-sm text-danger"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p>{errorMessage}</p>
            </div>
          )}

          {isConfigured && !loading && isSignedInStaff && profile && (
            <div className="mt-6 space-y-4">
              <div className="rounded-[16px] bg-surface-subtle p-4">
                <p className="text-sm font-semibold text-primary">
                  Sesi aktif: {profile.name || profile.email} (
                  {getRoleLabel(profile.role)})
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Anda sudah masuk sebagai staff aktif.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                >
                  Lanjut ke Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                >
                  Ganti Akun
                </button>
              </div>
            </div>
          )}

          {isConfigured && !isSignedInStaff && (
            <form
              onSubmit={(event) => void handleSubmit(event)}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="staff-email"
                  className="block text-sm font-semibold text-ink"
                >
                  Email Staff
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="staff-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="email@toko.id"
                    className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface pr-3.5 pl-10 text-sm text-ink placeholder:text-ink-muted/70"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="staff-password"
                  className="block text-sm font-semibold text-ink"
                >
                  Kata Sandi
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="staff-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Masukkan kata sandi staff"
                    className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface pr-12 pl-10 text-sm text-ink placeholder:text-ink-muted/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="absolute top-1/2 right-0.5 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-[8px] text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || loading}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                {submitting ? "Memverifikasi Akun..." : "Masuk Dashboard Staff"}
              </button>
            </form>
          )}

          <div className="mt-6 rounded-[12px] bg-canvas p-4 text-xs leading-relaxed text-ink-muted">
            <p className="font-semibold text-ink">
              Catatan Pembuatan Akun Staff Baru
            </p>
            <p className="mt-1">
              Sesuai arsitektur Full Client SDK gratis, akun Owner, Admin, dan
              Karyawan baru dibuat di Firebase Console (Authentication + dokumen
              users/&#123;uid&#125;) sesuai panduan SETUP_FIREBASE.md.
            </p>
          </div>
        </div>
      </main>

      <BottomNav variant="public" />
    </div>
  );
}
