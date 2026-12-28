"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Search,
  UserCheck,
  UserX,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatIndonesianDateTime } from "@/lib/domain/date";
import {
  ADMIN_ROLES,
  ALL_USER_ROLES,
  canManageTargetUser,
  getAssignableRolesForActor,
  getRoleLabel,
} from "@/lib/domain/roles";
import {
  subscribeAllUsers,
  updateUserRoleAndStatus,
} from "@/lib/firebase/users-service";
import type { UserProfile, UserRole } from "@/types/domain";

function UsersManagementContent() {
  const { profile: actor } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmToggleId, setConfirmToggleId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeAllUsers(
      (list) => {
        setUsers(list);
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

  const filteredUsers = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    return users.filter((item) => {
      if (roleFilter !== "all" && item.role !== roleFilter) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return (
        item.name.toLowerCase().includes(keyword) ||
        item.email.toLowerCase().includes(keyword) ||
        item.phone.toLowerCase().includes(keyword)
      );
    });
  }, [users, searchQuery, roleFilter]);

  const assignableRoles = actor ? getAssignableRolesForActor(actor.role) : [];

  async function handleRoleChange(target: UserProfile, nextRole: UserRole) {
    if (!actor || target.role === nextRole) return;
    setFeedback(null);
    setBusyUserId(target.id);
    try {
      await updateUserRoleAndStatus({
        actor,
        target,
        nextRole,
        nextIsActive: target.isActive,
        reason: `Perubahan peran ${target.name} dari ${getRoleLabel(target.role)} menjadi ${getRoleLabel(nextRole)}.`,
      });
      setFeedback({
        type: "success",
        text: `Peran ${target.name} berhasil diubah menjadi ${getRoleLabel(nextRole)}.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal memperbarui peran akun.",
      });
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleActive(target: UserProfile) {
    if (!actor) return;
    setFeedback(null);
    setBusyUserId(target.id);
    const nextIsActive = !target.isActive;
    try {
      await updateUserRoleAndStatus({
        actor,
        target,
        nextRole: target.role,
        nextIsActive,
        reason: nextIsActive
          ? `Pengaktifan kembali akun ${target.name}.`
          : `Penonaktifan akun ${target.name}.`,
      });
      setConfirmToggleId(null);
      setFeedback({
        type: "success",
        text: `Akun ${target.name} sekarang berstatus ${nextIsActive ? "Aktif" : "Nonaktif"}.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal memperbarui status aktif akun.",
      });
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[32px]">
          Kelola Pengguna
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Atur peran dan status aktif akun staf maupun pembeli.{" "}
          {actor?.role === "admin"
            ? "Admin dapat mengelola akun Karyawan dan Pembeli."
            : "Owner dapat mengelola seluruh akun kecuali akun sendiri."}
        </p>
      </div>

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
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <p>{feedback.text}</p>
        </div>
      )}

      <div className="rounded-[20px] border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-sm">
            <label
              htmlFor="user-search"
              className="block text-xs font-semibold text-ink-muted"
            >
              Cari nama, email, atau nomor HP
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="user-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Ketik nama, email, atau nomor HP..."
                className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface pr-3.5 pl-10 text-sm text-ink placeholder:text-ink-muted/70"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter peran pengguna">
            <button
              type="button"
              onClick={() => setRoleFilter("all")}
              aria-pressed={roleFilter === "all"}
              className={`min-h-[44px] rounded-[8px] px-3.5 text-xs font-semibold transition-colors ${
                roleFilter === "all"
                  ? "bg-primary text-white"
                  : "border border-border bg-surface text-ink hover:bg-surface-subtle"
              }`}
            >
              Semua ({users.length})
            </button>
            {ALL_USER_ROLES.map((role) => {
              const count = users.filter((u) => u.role === role).length;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  aria-pressed={roleFilter === role}
                  className={`min-h-[44px] rounded-[8px] px-3.5 text-xs font-semibold transition-colors ${
                    roleFilter === role
                      ? "bg-primary text-white"
                      : "border border-border bg-surface text-ink hover:bg-surface-subtle"
                  }`}
                >
                  {getRoleLabel(role)} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {loading && (
          <div role="status" className="py-12 text-center text-sm text-ink-muted">
            Memuat daftar pengguna...
          </div>
        )}

        {!loading && loadError && (
          <div
            role="alert"
            className="mt-5 rounded-[12px] border border-danger/30 bg-red-50 p-4 text-sm text-danger"
          >
            <p className="font-semibold">Gagal memuat daftar pengguna</p>
            <p className="mt-1 text-xs">{loadError}</p>
          </div>
        )}

        {!loading && !loadError && users.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-sm font-semibold text-ink">
              Belum ada data pengguna
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Akun pengguna akan tampil di sini setelah terdaftar.
            </p>
          </div>
        )}

        {!loading && !loadError && users.length > 0 && filteredUsers.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-sm font-semibold text-ink">
              Tidak ada pengguna yang sesuai dengan filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setRoleFilter("all");
              }}
              className="mt-3 inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-subtle"
            >
              Atur Ulang Filter
            </button>
          </div>
        )}

        {!loading && !loadError && filteredUsers.length > 0 && (
          <div className="mt-5 space-y-3">
            {filteredUsers.map((item) => {
              const manageCheck = actor
                ? canManageTargetUser(actor.role, actor.id, item, item.role)
                : { ok: false, reason: "" };
              const isBusy = busyUserId === item.id;
              const isSelf = actor?.id === item.id;
              const confirmingToggle = confirmToggleId === item.id;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 rounded-[16px] border border-border bg-canvas/35 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-base font-bold text-ink">
                        {item.name}
                      </p>
                      <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-primary">
                        {getRoleLabel(item.role)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.isActive
                            ? "bg-surface text-primary border border-primary/20"
                            : "bg-red-50 text-danger border border-danger/20"
                        }`}
                      >
                        {item.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                      {isSelf && (
                        <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-deep-dark">
                          Akun Anda
                        </span>
                      )}
                    </div>

                    <p className="truncate text-xs text-ink-muted">
                      {item.email || "Tanpa email"} ·{" "}
                      {item.phone ? `+${item.phone}` : "Nomor HP belum diisi"} ·{" "}
                      {item.authProvider === "google" ? "Google" : "Email"}
                    </p>
                    <p className="font-mono text-[11px] text-ink-muted">
                      Diperbarui: {formatIndonesianDateTime(item.updatedAt)} WIB
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {manageCheck.ok ? (
                      <>
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`role-${item.id}`}
                            className="sr-only"
                          >
                            Ubah peran untuk {item.name}
                          </label>
                          <select
                            id={`role-${item.id}`}
                            value={item.role}
                            disabled={isBusy}
                            onChange={(event) =>
                              void handleRoleChange(
                                item,
                                event.target.value as UserRole,
                              )
                            }
                            className="min-h-[44px] rounded-[8px] border border-border bg-surface px-3 text-xs font-semibold text-ink disabled:opacity-60"
                          >
                            {assignableRoles.map((roleOpt) => (
                              <option key={roleOpt} value={roleOpt}>
                                {getRoleLabel(roleOpt)}
                              </option>
                            ))}
                          </select>
                        </div>

                        {confirmingToggle ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleActive(item)}
                              className={`inline-flex min-h-[44px] items-center rounded-[8px] px-3.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 ${
                                item.isActive
                                  ? "bg-danger hover:bg-red-800"
                                  : "bg-primary hover:bg-primary-hover"
                              }`}
                            >
                              {isBusy
                                ? "Menyimpan..."
                                : item.isActive
                                  ? "Ya, Nonaktifkan"
                                  : "Ya, Aktifkan"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmToggleId(null)}
                              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-subtle"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmToggleId(item.id)}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border px-3.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                              item.isActive
                                ? "border-danger/30 bg-surface text-danger hover:bg-red-50"
                                : "border-primary/30 bg-surface text-primary hover:bg-surface-subtle"
                            }`}
                          >
                            {item.isActive ? (
                              <>
                                <UserX className="h-4 w-4" aria-hidden="true" />
                                <span>Nonaktifkan</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-4 w-4" aria-hidden="true" />
                                <span>Aktifkan</span>
                              </>
                            )}
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-xs font-medium text-ink-muted">
                        {isSelf
                          ? "Akun aktif sendiri"
                          : "Di luar kewenangan peran Anda"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function UsersPage() {
  return (
    <DashboardShell allowedRoles={ADMIN_ROLES}>
      <UsersManagementContent />
    </DashboardShell>
  );
}
