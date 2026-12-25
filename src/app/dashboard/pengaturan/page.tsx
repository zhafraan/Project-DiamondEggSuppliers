"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  RefreshCw,
  Save,
  Settings2,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { TransferInstructionCard } from "@/components/orders/TransferInstructionCard";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  ADMIN_ROLES,
  canEditStoreIdentityAndPolicies,
} from "@/lib/domain/roles";
import {
  parseDecimalInput,
  parseWholeNumberInput,
} from "@/lib/domain/stock";
import {
  FALLBACK_STORE_SETTINGS,
  subscribeStoreSettings,
  updateStoreSettings,
} from "@/lib/firebase/settings-service";
import { isSafeQrisImageUrl } from "@/types/api";
import type { StoreSettings } from "@/types/domain";

interface SettingsFormState {
  storeName: string;
  storeAddress: string;
  storeWhatsapp: string;
  defaultDeliveryFee: string;
  freeDeliveryMinKg: string;
  allowManualDeliveryFee: boolean;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  qrisImageUrl: string;
  reason: string;
}

function toFormState(settings: StoreSettings): SettingsFormState {
  return {
    storeName: settings.storeName,
    storeAddress: settings.storeAddress,
    storeWhatsapp: settings.storeWhatsapp,
    defaultDeliveryFee: String(settings.defaultDeliveryFee),
    freeDeliveryMinKg: String(settings.freeDeliveryMinKg),
    allowManualDeliveryFee: settings.allowManualDeliveryFee,
    bankName: settings.bankName ?? "",
    bankAccountNumber: settings.bankAccountNumber ?? "",
    bankAccountHolder: settings.bankAccountHolder ?? "",
    qrisImageUrl: settings.qrisImageUrl ?? "",
    reason: "",
  };
}

function StoreSettingsContent() {
  const { profile: actor } = useAuth();
  const [settingsDoc, setSettingsDoc] = useState<StoreSettings | null>(null);
  const [hasDoc, setHasDoc] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [form, setForm] = useState<SettingsFormState>(() =>
    toFormState(FALLBACK_STORE_SETTINGS),
  );
  const [hasRemoteUpdate, setHasRemoteUpdate] = useState(false);
  const [previewMethod, setPreviewMethod] = useState<"transfer" | "qris_store">(
    "transfer",
  );

  const hasInitializedRef = useRef(false);
  const isDirtyRef = useRef(false);

  const isOwner = canEditStoreIdentityAndPolicies(actor?.role);

  function updateField<K extends keyof SettingsFormState>(
    key: K,
    value: SettingsFormState[K],
  ) {
    isDirtyRef.current = true;
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleReloadLatest() {
    const source = settingsDoc ?? FALLBACK_STORE_SETTINGS;
    isDirtyRef.current = false;
    setHasRemoteUpdate(false);
    setForm(toFormState(source));
  }

  useEffect(() => {
    const unsubscribe = subscribeStoreSettings(
      (nextSettings) => {
        if (nextSettings) {
          setSettingsDoc(nextSettings);
          setHasDoc(true);
          if (!hasInitializedRef.current || !isDirtyRef.current) {
            setForm(toFormState(nextSettings));
            hasInitializedRef.current = true;
            setHasRemoteUpdate(false);
          } else {
            setHasRemoteUpdate(true);
          }
        } else {
          setSettingsDoc(null);
          setHasDoc(false);
          if (!hasInitializedRef.current || !isDirtyRef.current) {
            setForm(toFormState(FALLBACK_STORE_SETTINGS));
            hasInitializedRef.current = true;
            setHasRemoteUpdate(false);
          } else {
            setHasRemoteUpdate(true);
          }
        }
        setLoadError(null);
        setLoading(false);
      },
      (err) => {
        setLoadError(err.message);
        setLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!actor || saving) {
      return;
    }

    setFeedback(null);

    const parsedFee = parseWholeNumberInput(form.defaultDeliveryFee);
    const parsedFreeMinKg = parseDecimalInput(form.freeDeliveryMinKg);

    if (parsedFee === null || parsedFee < 0) {
      setFeedback({
        type: "error",
        text: "Tarif ongkos kirim standar harus berupa bilangan bulat 0 atau lebih.",
      });
      return;
    }
    if (parsedFreeMinKg === null || parsedFreeMinKg < 0) {
      setFeedback({
        type: "error",
        text: "Minimal berat gratis ongkir harus berupa angka 0 atau lebih (boleh desimal dengan koma/titik).",
      });
      return;
    }

    setSaving(true);
    try {
      const updated = await updateStoreSettings({
        actor: { id: actor.id, role: actor.role },
        storeName: form.storeName,
        storeAddress: form.storeAddress,
        storeWhatsapp: form.storeWhatsapp,
        defaultDeliveryFee: parsedFee,
        freeDeliveryMinKg: parsedFreeMinKg,
        allowManualDeliveryFee: form.allowManualDeliveryFee,
        bankName: form.bankName,
        bankAccountNumber: form.bankAccountNumber,
        bankAccountHolder: form.bankAccountHolder,
        qrisImageUrl: form.qrisImageUrl,
        reason: form.reason,
      });

      setSettingsDoc(updated);
      setHasDoc(true);
      isDirtyRef.current = false;
      setHasRemoteUpdate(false);
      setForm(toFormState(updated));
      setFeedback({
        type: "success",
        text: "Pengaturan toko berhasil disimpan dan tercatat pada Log Sensitif (audit_logs).",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan pengaturan toko.",
      });
    } finally {
      setSaving(false);
    }
  }

  const qrisUrlTrimmed = form.qrisImageUrl.trim();
  const qrisUrlValid = isSafeQrisImageUrl(qrisUrlTrimmed);

  const draftPreviewSettings: StoreSettings = {
    id: "store_config",
    storeName: form.storeName.trim() || "Diamond Egg Suppliers",
    storeAddress: form.storeAddress.trim(),
    storeWhatsapp: form.storeWhatsapp.trim(),
    defaultDeliveryFee: parseWholeNumberInput(form.defaultDeliveryFee) ?? 0,
    freeDeliveryMinKg: parseDecimalInput(form.freeDeliveryMinKg) ?? 0,
    allowManualDeliveryFee: form.allowManualDeliveryFee,
    bankName: form.bankName.trim(),
    bankAccountNumber: form.bankAccountNumber.trim(),
    bankAccountHolder: form.bankAccountHolder.trim(),
    qrisImageUrl: qrisUrlValid ? qrisUrlTrimmed : "",
    bootstrapped: true,
    updatedAt: settingsDoc?.updatedAt ?? "",
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
            Pengaturan Toko, Ongkir &amp; Rekening/QRIS
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Kelola identitas kios, aturan ongkos kirim, nomor rekening bank, dan
            gambar QRIS statis toko untuk checkout pembeli.
          </p>
        </div>

        {settingsDoc?.updatedAt && (
          <p className="font-mono text-xs text-ink-muted">
            Terakhir diubah: {formatIndonesianDateTime(settingsDoc.updatedAt)}{" "}
            WIB
          </p>
        )}
      </section>

      {!isOwner && (
        <div className="flex items-start gap-3 rounded-[16px] border border-border bg-surface-subtle/60 p-4 text-xs text-ink">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="leading-relaxed">
            <span className="font-semibold">Akses Admin (Terbatas):</span> Anda
            dapat mengatur tarif ongkir standar, syarat gratis ongkir, nomor
            rekening bank, dan tautan QRIS toko. Identitas utama toko dan
            kebijakan izin ubah ongkir manual oleh Karyawan hanya dapat diubah
            oleh Owner.
          </p>
        </div>
      )}

      {!loading && !hasDoc && (
        <div className="rounded-[16px] border border-warning/30 bg-warning-wash p-4 text-sm text-warning">
          {isOwner ? (
            <p>
              Dokumen{" "}
              <code className="font-mono text-xs">settings/store_config</code>{" "}
              belum ditemukan di Firestore. Lengkapi formulir di bawah lalu
              simpan untuk membuat konfigurasi awal toko.
            </p>
          ) : (
            <p>
              Dokumen{" "}
              <code className="font-mono text-xs">settings/store_config</code>{" "}
              belum diinisialisasi. Minta Owner menyimpan pengaturan awal
              terlebih dahulu sebelum Admin dapat mengubah tarif ongkir atau
              rekening.
            </p>
          )}
        </div>
      )}

      {hasRemoteUpdate && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-warning/30 bg-warning-wash p-4 text-sm text-warning"
        >
          <p>
            Pengaturan toko diperbarui dari sesi lain. Perubahan yang sedang
            Anda ketik tetap dipertahankan.
          </p>
          <button
            type="button"
            onClick={handleReloadLatest}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-warning/30 bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Muat Nilai Terbaru</span>
          </button>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-start gap-2.5 rounded-[12px] border p-4 text-sm ${
            feedback.type === "error"
              ? "border-danger/30 bg-red-50 text-danger"
              : "border-primary/25 bg-surface-subtle text-primary"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          )}
          <p>{feedback.text}</p>
        </div>
      )}

      {loading && (
        <div
          role="status"
          className="rounded-[20px] border border-border bg-surface p-10 text-center text-sm text-ink-muted"
        >
          Memuat pengaturan toko dari Firestore...
        </div>
      )}

      {!loading && loadError && (
        <div
          role="alert"
          className="rounded-[20px] border border-danger/30 bg-red-50 p-5 text-sm text-danger"
        >
          {loadError}
        </div>
      )}

      {!loading && !loadError && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-6 lg:col-span-7"
          >
            <section className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-ink">
                  Identitas &amp; Kontak WhatsApp Toko
                </h2>
                {!isOwner && (
                  <span className="rounded-full bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                    Khusus Owner
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="store-name"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Nama Toko
                  </label>
                  <input
                    id="store-name"
                    type="text"
                    required
                    disabled={!isOwner || saving}
                    value={form.storeName}
                    onChange={(e) => updateField("storeName", e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink disabled:bg-canvas disabled:text-ink-muted"
                  />
                </div>

                <div>
                  <label
                    htmlFor="store-whatsapp"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Nomor WhatsApp Resmi Toko (untuk Pesan Cepat &amp; Bukti Transfer)
                  </label>
                  <input
                    id="store-whatsapp"
                    type="tel"
                    disabled={!isOwner || saving}
                    value={form.storeWhatsapp}
                    onChange={(e) =>
                      updateField("storeWhatsapp", e.target.value)
                    }
                    placeholder="Contoh: 081234567890 atau 6281234567890"
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-mono text-sm text-ink disabled:bg-canvas disabled:text-ink-muted"
                  />
                </div>

                <div>
                  <label
                    htmlFor="store-address"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Alamat Kios (tampil pada Nota PDF)
                  </label>
                  <textarea
                    id="store-address"
                    rows={2}
                    disabled={!isOwner || saving}
                    value={form.storeAddress}
                    onChange={(e) =>
                      updateField("storeAddress", e.target.value)
                    }
                    placeholder="Jl. Raya Pasar Induk No. 10, Jakarta"
                    className="mt-1.5 w-full rounded-[8px] border border-border bg-surface p-3 text-sm text-ink disabled:bg-canvas disabled:text-ink-muted"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-ink">
                Aturan Ongkos Kirim
              </h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="default-delivery-fee"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Tarif Ongkir Flat Standar (Rp)
                  </label>
                  <input
                    id="default-delivery-fee"
                    type="number"
                    min={0}
                    step={500}
                    disabled={saving || (!isOwner && !hasDoc)}
                    value={form.defaultDeliveryFee}
                    onChange={(e) =>
                      updateField("defaultDeliveryFee", e.target.value)
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-mono text-sm text-ink tabular-nums disabled:bg-canvas"
                  />
                </div>

                <div>
                  <label
                    htmlFor="free-delivery-min-kg"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Minimal Berat Gratis Ongkir (kg, 0 = nonaktif)
                  </label>
                  <input
                    id="free-delivery-min-kg"
                    type="text"
                    inputMode="decimal"
                    disabled={saving || (!isOwner && !hasDoc)}
                    value={form.freeDeliveryMinKg}
                    onChange={(e) =>
                      updateField("freeDeliveryMinKg", e.target.value)
                    }
                    placeholder="Contoh: 20 (2 peti)"
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-mono text-sm text-ink tabular-nums disabled:bg-canvas"
                  />
                </div>
              </div>

              <div className="mt-4 rounded-[12px] border border-border bg-canvas/45 p-4">
                <label
                  htmlFor="allow-manual-fee"
                  className="flex min-h-[44px] items-start gap-3"
                >
                  <input
                    id="allow-manual-fee"
                    type="checkbox"
                    disabled={!isOwner || saving}
                    checked={form.allowManualDeliveryFee}
                    onChange={(e) =>
                      updateField("allowManualDeliveryFee", e.target.checked)
                    }
                    className="mt-1 h-5 w-5 shrink-0 rounded border-border accent-primary"
                  />
                  <span className="text-sm text-ink">
                    <span className="font-semibold">
                      Izinkan Karyawan mengubah ongkir manual sebelum lunas/kirim
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-muted">
                      Kebijakan kontrol internal (khusus Owner). Setiap
                      penyesuaian ongkir oleh Karyawan tetap tercatat pada Log
                      Sensitif.
                    </span>
                  </span>
                </label>
              </div>
            </section>

            <section className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-ink">
                Rekening Bank &amp; QRIS Toko (Rp 0 Potongan)
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Ditampilkan otomatis kepada pembeli saat memilih Transfer Bank
                atau QRIS Toko di checkout dan riwayat pesanan.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="bank-name"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Nama Bank
                  </label>
                  <input
                    id="bank-name"
                    type="text"
                    disabled={saving || (!isOwner && !hasDoc)}
                    value={form.bankName}
                    onChange={(e) => updateField("bankName", e.target.value)}
                    placeholder="Contoh: BCA / BRI / Mandiri"
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink disabled:bg-canvas"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bank-account-number"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Nomor Rekening
                  </label>
                  <input
                    id="bank-account-number"
                    type="text"
                    inputMode="numeric"
                    disabled={saving || (!isOwner && !hasDoc)}
                    value={form.bankAccountNumber}
                    onChange={(e) =>
                      updateField("bankAccountNumber", e.target.value)
                    }
                    placeholder="Contoh: 1234567890"
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-mono text-sm text-ink tabular-nums disabled:bg-canvas"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="bank-account-holder"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Atas Nama Rekening
                  </label>
                  <input
                    id="bank-account-holder"
                    type="text"
                    disabled={saving || (!isOwner && !hasDoc)}
                    value={form.bankAccountHolder}
                    onChange={(e) =>
                      updateField("bankAccountHolder", e.target.value)
                    }
                    placeholder="Contoh: Diamond Egg Suppliers"
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink disabled:bg-canvas"
                  />
                </div>

                <div>
                  <label
                    htmlFor="qris-image-url"
                    className="block text-xs font-semibold text-ink-muted"
                  >
                    Tautan Gambar QRIS Statis (HTTPS atau file di /images/...)
                  </label>
                  <input
                    id="qris-image-url"
                    type="text"
                    disabled={saving || (!isOwner && !hasDoc)}
                    value={form.qrisImageUrl}
                    onChange={(e) =>
                      updateField("qrisImageUrl", e.target.value)
                    }
                    placeholder="Contoh: /images/qris-toko.png atau https://..."
                    className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 font-mono text-xs text-ink disabled:bg-canvas"
                  />
                  {!qrisUrlValid && (
                    <p role="alert" className="mt-1 text-xs text-danger">
                      Tautan QRIS tidak valid. Gunakan awalan{" "}
                      <code className="font-mono">https://</code> atau path
                      lokal <code className="font-mono">/images/...</code>.
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-ink-muted">
                    Mode Spark Gratis tanpa Firebase Storage: simpan gambar QRIS
                    di folder{" "}
                    <code className="font-mono">public/images/</code> atau tautan
                    HTTPS statis yang dapat diakses publik.
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-[20px] border border-border bg-surface p-5 sm:p-6">
              <label
                htmlFor="settings-reason"
                className="block text-xs font-semibold text-ink-muted"
              >
                Alasan Perubahan Pengaturan (Wajib untuk Audit Log)
              </label>
              <input
                id="settings-reason"
                type="text"
                required
                minLength={3}
                disabled={saving || (!isOwner && !hasDoc)}
                value={form.reason}
                onChange={(e) => updateField("reason", e.target.value)}
                placeholder="Contoh: Pembaruan nomor rekening BCA dan tarif ongkir"
                className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-border bg-surface px-3.5 text-sm text-ink disabled:bg-canvas"
              />

              <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={saving || (!isOwner && !hasDoc)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover disabled:opacity-50"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {saving ? "Menyimpan Pengaturan..." : "Simpan Pengaturan"}
                  </span>
                </button>
              </div>
            </section>
          </form>

          <aside
            aria-label="Pratinjau instruksi pembayaran pembeli"
            className="space-y-4 lg:col-span-5"
          >
            <div className="rounded-[20px] border border-border bg-surface p-5">
              <div className="flex items-center gap-2">
                <Settings2
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-bold text-ink">
                  Pratinjau Tampilan Pembeli
                </h2>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Contoh tampilan kartu instruksi pembayaran yang akan muncul di
                halaman checkout dan riwayat pembeli.
              </p>

              <div
                className="mt-4 flex gap-2"
                role="group"
                aria-label="Pilih pratinjau metode pembayaran"
              >
                <button
                  type="button"
                  aria-pressed={previewMethod === "transfer"}
                  onClick={() => setPreviewMethod("transfer")}
                  className={`min-h-[44px] flex-1 rounded-[8px] px-3 text-xs font-semibold transition-colors ${
                    previewMethod === "transfer"
                      ? "bg-primary text-white"
                      : "border border-border bg-canvas text-ink hover:bg-surface-subtle"
                  }`}
                >
                  Transfer Bank
                </button>
                <button
                  type="button"
                  aria-pressed={previewMethod === "qris_store"}
                  onClick={() => setPreviewMethod("qris_store")}
                  className={`min-h-[44px] flex-1 rounded-[8px] px-3 text-xs font-semibold transition-colors ${
                    previewMethod === "qris_store"
                      ? "bg-primary text-white"
                      : "border border-border bg-canvas text-ink hover:bg-surface-subtle"
                  }`}
                >
                  QRIS Toko
                </button>
              </div>

              <div className="mt-4">
                <TransferInstructionCard
                  order={{
                    orderNumber: "ORD-CONTOH-0001",
                    customerName: "Pembeli Contoh",
                    totalAmount: 295000,
                    paymentMethod: previewMethod,
                    totalWeightKg: 10,
                  }}
                  storeSettings={draftPreviewSettings}
                />
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default function PengaturanPage() {
  return (
    <DashboardShell allowedRoles={ADMIN_ROLES}>
      <StoreSettingsContent />
    </DashboardShell>
  );
}
