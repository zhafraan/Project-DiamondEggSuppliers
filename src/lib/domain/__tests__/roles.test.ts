import { describe, expect, it } from "vitest";
import {
  canAdjustStockManually,
  canEditProductPrices,
  canEditStoreIdentityAndPolicies,
  canExportReportsCsv,
  canManageStoreSettings,
  canManageTargetUser,
  canManageUsers,
  canPlaceOnlineOrder,
  canViewAuditLogs,
  canViewFinancialReports,
  canViewShiftSummary,
  canVoidTransactions,
  getAssignableRolesForActor,
  getRoleLabel,
  isAdminOrOwnerRole,
  isStaffRole,
} from "../roles";

describe("RBAC role helpers", () => {
  it("classifies staff and admin/owner roles strictly", () => {
    expect(isStaffRole("owner")).toBe(true);
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("karyawan")).toBe(true);
    expect(isStaffRole("customer")).toBe(false);
    expect(isStaffRole(null)).toBe(false);

    expect(isAdminOrOwnerRole("owner")).toBe(true);
    expect(isAdminOrOwnerRole("admin")).toBe(true);
    expect(isAdminOrOwnerRole("karyawan")).toBe(false);
    expect(isAdminOrOwnerRole("customer")).toBe(false);
  });

  it("locks price edits, stock adjustments, and user management away from karyawan", () => {
    expect(canEditProductPrices("owner")).toBe(true);
    expect(canEditProductPrices("admin")).toBe(true);
    expect(canEditProductPrices("karyawan")).toBe(false);

    expect(canAdjustStockManually("owner")).toBe(true);
    expect(canAdjustStockManually("admin")).toBe(true);
    expect(canAdjustStockManually("karyawan")).toBe(false);

    expect(canManageUsers("owner")).toBe(true);
    expect(canManageUsers("admin")).toBe(true);
    expect(canManageUsers("karyawan")).toBe(false);

    expect(canVoidTransactions("owner")).toBe(true);
    expect(canVoidTransactions("admin")).toBe(true);
    expect(canVoidTransactions("karyawan")).toBe(false);
    expect(canVoidTransactions("customer")).toBe(false);

    expect(canPlaceOnlineOrder("customer")).toBe(true);
    expect(canPlaceOnlineOrder("owner")).toBe(true);
    expect(canPlaceOnlineOrder("admin")).toBe(true);
    expect(canPlaceOnlineOrder("karyawan")).toBe(false);

    expect(canViewFinancialReports("owner")).toBe(true);
    expect(canViewFinancialReports("admin")).toBe(true);
    expect(canViewFinancialReports("karyawan")).toBe(false);
    expect(canViewFinancialReports("customer")).toBe(false);

    expect(canViewShiftSummary("owner")).toBe(true);
    expect(canViewShiftSummary("admin")).toBe(true);
    expect(canViewShiftSummary("karyawan")).toBe(true);
    expect(canViewShiftSummary("customer")).toBe(false);

    expect(canExportReportsCsv("owner")).toBe(true);
    expect(canExportReportsCsv("admin")).toBe(true);
    expect(canExportReportsCsv("karyawan")).toBe(false);

    expect(canViewAuditLogs("owner")).toBe(true);
    expect(canViewAuditLogs("admin")).toBe(true);
    expect(canViewAuditLogs("karyawan")).toBe(false);

    expect(canManageStoreSettings("owner")).toBe(true);
    expect(canManageStoreSettings("admin")).toBe(true);
    expect(canManageStoreSettings("karyawan")).toBe(false);

    expect(canEditStoreIdentityAndPolicies("owner")).toBe(true);
    expect(canEditStoreIdentityAndPolicies("admin")).toBe(false);
    expect(canEditStoreIdentityAndPolicies("karyawan")).toBe(false);
  });

  it("enforces owner vs admin hierarchy and blocks self-modification", () => {
    expect(
      canManageTargetUser("owner", "u1", { id: "u1", role: "owner" }, "admin"),
    ).toMatchObject({ ok: false });

    expect(
      canManageTargetUser("owner", "u1", { id: "u2", role: "admin" }, "karyawan"),
    ).toEqual({ ok: true });

    expect(
      canManageTargetUser("admin", "u2", { id: "u1", role: "owner" }, "karyawan"),
    ).toMatchObject({ ok: false });

    expect(
      canManageTargetUser("admin", "u2", { id: "u3", role: "admin" }, "karyawan"),
    ).toMatchObject({ ok: false });

    expect(
      canManageTargetUser("admin", "u2", { id: "u4", role: "karyawan" }, "admin"),
    ).toMatchObject({ ok: false });

    expect(
      canManageTargetUser("admin", "u2", { id: "u4", role: "karyawan" }, "customer"),
    ).toEqual({ ok: true });

    expect(
      canManageTargetUser("karyawan", "u4", { id: "u5", role: "customer" }, "customer"),
    ).toMatchObject({ ok: false });
  });

  it("returns assignable roles and Indonesian labels", () => {
    expect(getAssignableRolesForActor("owner")).toEqual([
      "owner",
      "admin",
      "karyawan",
      "customer",
    ]);
    expect(getAssignableRolesForActor("admin")).toEqual(["karyawan", "customer"]);
    expect(getAssignableRolesForActor("karyawan")).toEqual([]);

    expect(getRoleLabel("owner")).toBe("Owner");
    expect(getRoleLabel("admin")).toBe("Admin");
    expect(getRoleLabel("karyawan")).toBe("Karyawan");
    expect(getRoleLabel("customer")).toBe("Pembeli");
  });
});
