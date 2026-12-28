"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserCheck,
  Users,
} from "lucide-react";
import { BottomNav } from "@/components/layout/BottomNav";
import { useAuth } from "@/components/providers/AuthProvider";
import type { DemoRole } from "@/lib/demo/ui-testing-store";
import { getRoleLabel, isStaffRole } from "@/lib/domain/roles";
import {
  completeCustomerProfile,
  mapFirebaseAuthError,
  signInCustomerWithGoogle,
  signInWithEmailUnified,
} from "@/lib/firebase/auth-service";

const UI_TEST_ROLES: {
  role: DemoRole;
  title: string;
  targetLabel: string;
  description: string;
  icon: typeof ShieldCheck;
  badgeClass: string;
}[] = [
  {
    role: "owner",
    title: "Masuk sebagai Owner",
    targetLabel: "Akses Penuh",
    description:
      "Ringkasan operasional, kasir kios, antrean pesanan, manajemen stok, laporan keuangan, kelola pengguna, dan pengaturan toko.",
    icon: ShieldCheck,
    badgeClass: "bg-deep-dark text-canvas",
  },
  {
    role: "karyawan",
    title: "Masuk sebagai Karyawan",
    targetLabel: "Operasional Harian",
    description:
      "Kasir kios, antrean pesanan, pencatatan stok masuk, pencatatan telur susut, dan ringkasan penjualan harian.",
    icon: Store,
    badgeClass: "bg-primary text-white",
  },
  {
    role: "customer",
    title: "Masuk sebagai Pembeli",
    targetLabel: "Belanja dan Riwayat",
    description:
      "Pemesanan telur online, pemantauan status pengantaran, dan akses nota digital.",
    icon: ShoppingBag,
    badgeClass: "bg-accent text-deep-dark",
  },
];

export default function UnifiedLoginPage() {
  const router = useRouter();
  const {
    firebaseUser,
    profile,
    loading,
    error: authError,
    isConfigured,
    isDemoMode,
    enterDemoMode,
    signOut,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isAuthenticated = Boolean(profile && (firebaseUser || isDemoMode));
  const isStaff = Boolean(profile && isStaffRole(profile.role));
  const isInactiveAccount = Boolean(isAuthenticated && profile && !profile.isActive);
  const needsProfileCompletion = Boolean(
    isAuthenticated &&
      !isInactiveAccount &&
      !isStaff &&
      (!profile || !profile.phoneCompleted || editingProfile),
  );

  const effectiveNameInput =
    nameDraft ?? profile?.name ?? firebaseUser?.displayName ?? "";
  const effectivePhoneInput = phoneDraft ?? profile?.phone ?? "";
  const activeErrorMessage = errorMessage ?? authError;

  function handleQuickDemoRole(role: DemoRole) {
    setErrorMessage(null);
    setSuccessMessage(null);
    enterDemoMode(role);
    if (role === "customer") {
      router.push("/pesan");
    } else {
      router.push("/dashboard");
    }
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setEmailBusy(true);
    try {
      const signedProfile = await signInWithEmailUnified(email, password);
      if (isStaffRole(signedProfile.role)) {
        router.push("/dashboard");
      } else if (signedProfile.phoneCompleted) {
        router.push("/pesan");
      } else {
        setNameDraft(signedProfile.name);
        setPhoneDraft(signedProfile.phone);
        setSuccessMessage(
          "Berhasil masuk. Lengkapi nama dan nomor WhatsApp Anda untuk melanjutkan.",
        );
      }
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleGoogleLogin() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setGoogleBusy(true);
    try {
      const signedProfile = await signInCustomerWithGoogle();
      setNameDraft(signedProfile.name);
      setPhoneDraft(signedProfile.phone);
      if (isStaffRole(signedProfile.role)) {
        router.push("/dashboard");
      } else if (signedProfile.phoneCompleted) {
        router.push("/pesan");
      } else {
        setSuccessMessage(
          "Berhasil masuk dengan Google. Lengkapi nama dan nomor WhatsApp Anda.",
        );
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
    const uid = profile?.id ?? firebaseUser?.uid;
    if (!uid) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setSavingProfile(true);
    try {
      await completeCustomerProfile(uid, {
        name: effectiveNameInput,
        phone: effectivePhoneInput,
        email: profile?.email ?? firebaseUser?.email ?? "",
      });
      setNameDraft(null);
      setPhoneDraft(null);
      setEditingProfile(false);
      setSuccessMessage(
        "Profil berhasil disimpan. Nomor WhatsApp Anda siap digunakan untuk konfirmasi pesanan dan nota digital.",
      );
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setSavingProfile(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas pb-24 text-ink md:pb-12">
      <header className="sticky top-0 z-40 border-b border-border bg-surface shadow-[0_2px_12px_rgba(0,64,36,0.06)]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-2.5 sm:gap-4 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-h-[44px] min-w-0 items-center gap-2.5 sm:gap-3">
            <Image
              src="/images/diamond-egg-mark.jpg"
              alt="Logo Diamond Egg Suppliers"
              width={40}
              height={40}
              priority
              className="h-9 w-9 shrink-0 rounded-[8px] object-cover sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold leading-tight text-primary sm:text-base">
                Diamond Egg Suppliers
              </p>
              <p className="truncate text-[11px] text-ink-muted sm:text-xs">
                Masuk ke Akun
              </p>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle sm:px-4 sm:text-sm"
          >
            <span className="sm:hidden">Beranda</span>
            <span className="hidden sm:inline">Kembali ke Beranda</span>
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1060px] flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12"
      >
        <div className="mb-8 max-w-2xl">
          <h1 className="font-display text-[30px] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[38px]">
            Masuk ke Diamond Egg Suppliers
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
            Pilih peran untuk membuka aplikasi secara langsung, atau masuk
            menggunakan akun terdaftar Anda.
          </p>
        </div>

        {activeErrorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-[12px] border border-danger/30 bg-red-50 p-4 text-sm text-danger"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <p>{activeErrorMessage}</p>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="mb-6 flex items-start gap-2.5 rounded-[12px] border border-primary/25 bg-surface-subtle p-4 text-sm text-primary"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <p>{successMessage}</p>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Kolom Kiri: Akses Cepat Berdasarkan Peran */}
          <section
            aria-label="Akses cepat berdasarkan peran"
            className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 lg:col-span-7"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-accent text-deep-dark">
                <Users className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-ink">
                  Akses Cepat Berdasarkan Peran
                </h2>
                <p className="text-xs text-ink-muted">
                  Pilih peran untuk membuka tampilan aplikasi secara langsung
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {UI_TEST_ROLES.map((item) => {
                const Icon = item.icon;
                const isCurrentDemo =
                  isDemoMode && profile?.role === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleQuickDemoRole(item.role)}
                    className={`flex w-full items-start gap-4 rounded-[16px] border p-4 text-left transition-colors ${
                      isCurrentDemo
                        ? "border-primary bg-surface-subtle/70"
                        : "border-border bg-canvas/45 hover:border-primary/40 hover:bg-surface-subtle/40"
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] ${item.badgeClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-base font-bold text-ink">
                          {item.title}
                        </span>
                        <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                          {isCurrentDemo ? "Sedang Aktif" : item.targetLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="text-xs text-ink-muted">
                Ingin melihat katalog produk terlebih dahulu?
              </p>
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Lihat Etalase</span>
              </Link>
            </div>
          </section>

          {/* Kolom Kanan: Masuk dengan Akun atau Status Sesi */}
          <section
            aria-label="Masuk dengan akun"
            className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 lg:col-span-5"
          >
            {loading ? (
              <div
                role="status"
                className="flex flex-col items-center justify-center py-12 text-center text-sm text-ink-muted"
              >
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
                <p className="mt-3">Memeriksa sesi akun...</p>
              </div>
            ) : isInactiveAccount && profile ? (
              <div className="space-y-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-red-50 text-danger">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold text-ink">
                  Akun Nonaktif
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Akun {profile.email || profile.name} saat ini tidak aktif.
                  Silakan hubungi pengelola toko untuk bantuan aktivasi.
                </p>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : isAuthenticated && profile && needsProfileCompletion ? (
              <div>
                <h2 className="font-display text-xl font-bold text-ink">
                  Lengkapi Profil Pembeli
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                  Nomor WhatsApp diperlukan untuk pengiriman nota digital dan
                  koordinasi pesanan.
                </p>

                <form
                  onSubmit={(event) => void handleSaveProfile(event)}
                  className="mt-5 space-y-4"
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
                      Nomor HP / WhatsApp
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
                  </div>

                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
                    >
                      {savingProfile ? "Menyimpan..." : "Simpan Profil"}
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
              </div>
            ) : isAuthenticated && profile ? (
              <div className="space-y-5">
                <div>
                  <span className="inline-flex rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-primary">
                    Aktif · {getRoleLabel(profile.role)}
                  </span>
                  <h2 className="mt-3 font-display text-xl font-bold text-ink">
                    {profile.name || profile.email}
                  </h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    {profile.email}
                    {profile.phone ? ` · +${profile.phone}` : ""}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {isStaff ? (
                    <Link
                      href="/dashboard"
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                    >
                      Buka Dashboard ({getRoleLabel(profile.role)})
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/pesan"
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                      >
                        Pesan Telur
                      </Link>
                      <Link
                        href="/riwayat"
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                      >
                        Riwayat Pesanan
                      </Link>
                      <button
                        type="button"
                        onClick={startEditProfile}
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                      >
                        Ubah Profil
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[8px] border border-border bg-canvas px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h2 className="font-display text-xl font-bold text-ink">
                  Masuk dengan Akun
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  Anda akan diarahkan ke halaman yang sesuai dengan peran akun
                  terdaftar.
                </p>

                {!isConfigured ? (
                  <div
                    role="status"
                    className="mt-5 rounded-[14px] border border-border bg-canvas p-4 text-xs text-ink-muted"
                  >
                    <p className="font-semibold text-ink">
                      Masuk dengan email belum diaktifkan
                    </p>
                    <p className="mt-1 leading-relaxed">
                      Silakan pilih peran pada kolom Akses Cepat di samping
                      untuk membuka aplikasi.
                    </p>
                  </div>
                ) : (
                  <>
                    <form
                      onSubmit={(event) => void handleEmailSubmit(event)}
                      className="mt-5 space-y-4"
                      noValidate
                    >
                      <div>
                        <label
                          htmlFor="login-email"
                          className="block text-xs font-semibold text-ink"
                        >
                          Email
                        </label>
                        <div className="relative mt-1.5">
                          <Mail
                            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                            aria-hidden="true"
                          />
                          <input
                            id="login-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="nama@email.com"
                            className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface pr-3.5 pl-10 text-sm text-ink placeholder:text-ink-muted/70"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="login-password"
                          className="block text-xs font-semibold text-ink"
                        >
                          Kata Sandi
                        </label>
                        <div className="relative mt-1.5">
                          <Lock
                            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                            aria-hidden="true"
                          />
                          <input
                            id="login-password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(event) =>
                              setPassword(event.target.value)
                            }
                            placeholder="Masukkan kata sandi"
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
                        disabled={emailBusy || googleBusy}
                        className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-60"
                      >
                        {emailBusy ? "Memeriksa Akun..." : "Masuk"}
                      </button>
                    </form>

                    <div className="my-5 flex items-center gap-3">
                      <div className="h-px flex-1 bg-border" />
                      <span className="text-xs font-medium text-ink-muted">
                        atau
                      </span>
                      <div className="h-px flex-1 bg-border" />
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleGoogleLogin()}
                      disabled={googleBusy || emailBusy}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors hover:bg-surface-subtle disabled:opacity-60"
                    >
                      <UserCheck
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        {googleBusy
                          ? "Membuka Google..."
                          : "Masuk dengan Google"}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      <BottomNav variant="public" />
    </div>
  );
}
