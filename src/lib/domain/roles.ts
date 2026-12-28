import type { UserProfile, UserRole } from "@/types/domain";

export const STAFF_ROLES: readonly UserRole[] = [
  "owner",
  "admin",
  "karyawan",
] as const;

export const ADMIN_ROLES: readonly UserRole[] = ["owner", "admin"] as const;

export const ALL_USER_ROLES: readonly UserRole[] = [
  "owner",
  "admin",
  "karyawan",
  "customer",
] as const;

export function isStaffRole(role: UserRole | null | undefined): boolean {
  return Boolean(role && STAFF_ROLES.includes(role));
}

export function isAdminOrOwnerRole(role: UserRole | null | undefined): boolean {
  return Boolean(role && ADMIN_ROLES.includes(role));
}

export function canEditProductPrices(
  role: UserRole | null | undefined,
): boolean {
  return isAdminOrOwnerRole(role);
}

export function canAdjustStockManually(
  role: UserRole | null | undefined,
): boolean {
  return isAdminOrOwnerRole(role);
}

export function canManageUsers(role: UserRole | null | undefined): boolean {
  return isAdminOrOwnerRole(role);
}

export function canVoidTransactions(
  role: UserRole | null | undefined,
): boolean {
  return isAdminOrOwnerRole(role);
}

export function canPlaceOnlineOrder(
  role: UserRole | null | undefined,
): boolean {
  return role === "customer" || role === "owner" || role === "admin";
}

export function canViewFinancialReports(
  role: UserRole | null | undefined,
): boolean {
  return isAdminOrOwnerRole(role);
}

export function canViewShiftSummary(
  role: UserRole | null | undefined,
): boolean {
  return isStaffRole(role);
}

export function canExportReportsCsv(
  role: UserRole | null | undefined,
): boolean {
  return isAdminOrOwnerRole(role);
}

export function canViewAuditLogs(role: UserRole | null | undefined): boolean {
  return isAdminOrOwnerRole(role);
}

export function canManageStoreSettings(
  role: UserRole | null | undefined,
): boolean {
  return isAdminOrOwnerRole(role);
}

export function canEditStoreIdentityAndPolicies(
  role: UserRole | null | undefined,
): boolean {
  return role === "owner";
}

export function getAssignableRolesForActor(actorRole: UserRole): UserRole[] {
  if (actorRole === "owner") {
    return ["owner", "admin", "karyawan", "customer"];
  }
  if (actorRole === "admin") {
    return ["karyawan", "customer"];
  }
  return [];
}

export interface ManageUserPermission {
  ok: boolean;
  reason?: string;
}

export function canManageTargetUser(
  actorRole: UserRole,
  actorId: string,
  target: Pick<UserProfile, "id" | "role">,
  nextRole: UserRole = target.role,
): ManageUserPermission {
  if (!isAdminOrOwnerRole(actorRole)) {
    return {
      ok: false,
      reason: "Peran Anda tidak memiliki izin untuk mengelola daftar pengguna.",
    };
  }

  if (actorId === target.id) {
    return {
      ok: false,
      reason:
        "Anda tidak dapat mengubah peran atau menonaktifkan akun sendiri.",
    };
  }

  if (actorRole === "owner") {
    return { ok: true };
  }

  const adminEditableRoles: UserRole[] = ["karyawan", "customer"];
  if (!adminEditableRoles.includes(target.role)) {
    return {
      ok: false,
      reason: "Admin hanya dapat mengelola akun Karyawan dan Pembeli.",
    };
  }

  if (!adminEditableRoles.includes(nextRole)) {
    return {
      ok: false,
      reason: "Admin hanya dapat menetapkan peran Karyawan atau Pembeli.",
    };
  }

  return { ok: true };
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case "owner":
      return "Owner";
    case "admin":
      return "Admin";
    case "karyawan":
      return "Karyawan";
    case "customer":
      return "Pembeli";
  }
}
