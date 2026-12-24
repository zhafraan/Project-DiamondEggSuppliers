"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  LogOut,
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { BottomNav } from "@/components/layout/BottomNav";
import { useAuth } from "@/components/providers/AuthProvider";
import { getRoleLabel, isStaffRole } from "@/lib/domain/roles";
import {
  completeCustomerProfile,
  mapFirebaseAuthError,
  signInCustomerWithGoogle,
} from "@/lib/firebase/auth-service";

export default function CustomerLoginPage() {
  const {
    firebaseUser,
    profile,
    loading,
    error: authError,
    isConfigured,
    signOut,
  } = useAuth();
  const [googleBusy, setGoogleBusy] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isStaff = Boolean(profile && isStaffRole(profile.role));
  const isInactiveAccount = Boolean(firebaseUser && profile && !profile.isActive);
  const needsProfileCompletion = Boolean(
    firebaseUser &&
      !isInactiveAccount &&
      !isStaff &&
      (!profile || !profile.phoneCompleted || editingProfile),
  );
  const effectiveNameInput =
    nameDraft ?? profile?.name ?? firebaseUser?.displayName ?? "";
  const effectivePhoneInput = phoneDraft ?? profile?.phone ?? "";
  const activeErrorMessage = errorMessage ?? authError;

  async function handleGoogleLogin() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setGoogleBusy(true);
    try {
      const signedProfile = await signInCustomerWithGoogle();
      setNameDraft(signedProfile.name);
      setPhoneDraft(signedProfile.phone);
      if (signedProfile.phoneCompleted) {
        setSuccessMessage("Berhasil masuk dengan akun Google Anda.");
      }
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setGoogleBusy(false);
    }
  }

  function startEditProfile() {
    if (!profile) return;
    setNameDraft(profile.name);
    setPhoneDraft(profile.phone);
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingProfile(true);
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!firebaseUser) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setSavingProfile(true);
    try {
      await completeCustomerProfile(firebaseUser.uid, {
        name: effectiveNameInput,
        phone: effectivePhoneInput,
        email: firebaseUser.email ?? "",
      });
      setNameDraft(null);
      setPhoneDraft(null);
      setEditingProfile(false);
      setSuccessMessage(
        "Profil pembeli tersimpan. Nomor WhatsApp Anda siap dipakai untuk pengiriman nota dan pesanan.",
      );
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setSavingProfile(false);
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
              <p className="text-xs text-ink-muted">Akun Pembeli</p>
            </div>
          </Link>

          <Link
            href="/staff/login"
            className="hidden min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle md:inline-flex"
          >
            Login Staff
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12"
      >
        <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8">
          <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink">
            {isInactiveAccount
              ? "Akun Sedang Nonaktif"
              : needsProfileCompletion
                ? "Lengkapi Nama & No. WhatsApp"
                : firebaseUser && profile
                  ? "Profil Akun Pembeli"
                  : "Masuk Pembeli dengan Google"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {isInactiveAccount
              ? "Akun Anda saat ini dinonaktifkan oleh pengelola toko. Hubungi admin toko untuk bantuan aktivasi."
              : needsProfileCompletion
                ? "Nomor HP Indonesia dibutuhkan untuk pengiriman nota digital PDF dan koordinasi pengantaran pesanan."
                : "Cukup 1 klik menggunakan akun Google untuk memesan telur online dan menyimpan riwayat nota Anda."}
          </p>

          {!isConfigured && (
            <div
              role="alert"
              className="mt-6 rounded-[16px] border border-accent bg-warning-wash p-4 text-sm text-warning"
            >
              <p className="font-semibold">Firebase Client belum dikonfigurasi</p>
              <p className="mt-1 text-xs leading-relaxed">
                Lengkapi file .env sesuai panduan di SETUP_FIREBASE.md terlebih
                dahulu sebelum mencoba login Google.
              </p>
            </div>
          )}

          {activeErrorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-[12px] border border-danger/30 bg-red-50 p-3.5 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{activeErrorMessage}</p>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-[12px] border border-primary/25 bg-surface-subtle p-3.5 text-sm text-primary"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{successMessage}</p>
            </div>
          )}

          {isConfigured && loading && (
            <div role="status" className="mt-6 flex items-center gap-3 py-4 text-sm text-ink-muted">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
              <span>Memeriksa status login Google Anda...</span>
            </div>
          )}

          {isConfigured && !loading && !firebaseUser && (
            <div className="mt-6 space-y-4">
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={googleBusy}
                className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {googleBusy
                    ? "Membuka Login Google..."
                    : "Lanjutkan dengan Google"}
                </span>
              </button>

              <div className="border-t border-border pt-4 text-center">
                <p className="text-xs text-ink-muted">
                  Pengelola atau karyawan kios?{" "}
                  <Link
                    href="/staff/login"
                    className="font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
                  >
                    Masuk melalui Portal Staff
                  </Link>
                </p>
              </div>
            </div>
          )}

          {isConfigured && !loading && isInactiveAccount && profile && (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-3 rounded-[16px] border border-danger/30 bg-red-50 p-4 text-sm text-danger">
                <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Akses Akun Dinonaktifkan</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Akun {profile.email || profile.name} tidak dapat digunakan
                    untuk pemesanan sampai diaktifkan kembali oleh Owner atau
                    Admin.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Keluar dari Akun</span>
              </button>
            </div>
          )}

          {isConfigured &&
            !loading &&
            !isInactiveAccount &&
            firebaseUser &&
            profile &&
            isStaff && (
            <div className="mt-6 space-y-4">
              <div className="rounded-[16px] bg-surface-subtle p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Anda masuk sebagai {getRoleLabel(profile.role)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {profile.name} ({profile.email})
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                >
                  Buka Dashboard Staff
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>
          )}

          {isConfigured &&
            !loading &&
            !isInactiveAccount &&
            firebaseUser &&
            !isStaff &&
            needsProfileCompletion && (
              <form
                onSubmit={(event) => void handleSaveProfile(event)}
                className="mt-6 space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="customer-name"
                    className="block text-sm font-semibold text-ink"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="customer-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    value={effectiveNameInput}
                    onChange={(event) => setNameDraft(event.target.value)}
                    placeholder="Masukkan nama lengkap Anda"
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
                  />
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="block text-sm font-semibold text-ink"
                  >
                    Nomor HP / WhatsApp Indonesia
                  </label>
                  <div className="relative mt-1.5">
                    <Phone
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="customer-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      value={effectivePhoneInput}
                      onChange={(event) => setPhoneDraft(event.target.value)}
                      placeholder="Contoh: 0812xxxxxxxx"
                      className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface pr-3.5 pl-10 text-sm text-ink placeholder:text-ink-muted/70"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-ink-muted">
                    Otomatis disimpan dalam format internasional 628... untuk
                    tautan WhatsApp nota.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-60"
                  >
                    {savingProfile ? "Menyimpan..." : "Simpan Profil Pembeli"}
                  </button>
                  {editingProfile ? (
                    <button
                      type="button"
                      onClick={() => setEditingProfile(false)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                    >
                      Batal
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  )}
                </div>
              </form>
            )}

          {isConfigured &&
            !loading &&
            !isInactiveAccount &&
            firebaseUser &&
            profile &&
            !isStaff &&
            !needsProfileCompletion && (
              <div className="mt-6 space-y-5">
                <dl className="divide-y divide-border rounded-[16px] border border-border bg-canvas/50 px-4">
                  <div className="flex items-center justify-between gap-3 py-3 text-sm">
                    <dt className="text-ink-muted">Nama</dt>
                    <dd className="font-semibold text-ink">{profile.name}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3 text-sm">
                    <dt className="text-ink-muted">Email Google</dt>
                    <dd className="truncate font-medium text-ink">
                      {profile.email}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3 text-sm">
                    <dt className="text-ink-muted">WhatsApp</dt>
                    <dd className="font-mono text-xs font-semibold text-primary">
                      +{profile.phone}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/pesan"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                  >
                    Pesan Telur Online
                  </Link>
                  <Link
                    href="/riwayat"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                  >
                    Riwayat &amp; Nota
                  </Link>
                  <button
                    type="button"
                    onClick={startEditProfile}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                  >
                    Ubah No. HP
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>
            )}
        </div>
      </main>

      <BottomNav variant="public" />
    </div>
  );
}
