import { describe, expect, it } from "vitest";
import {
  getNotificationTargetHref,
  mergeAndSortNotifications,
  parseNotification,
} from "../notifications-service";

describe("notifications-service helpers", () => {
  it("parses notification docs defensively", () => {
    const parsed = parseNotification("n1", {
      recipientRole: "staff",
      type: "new_order",
      title: "Pesanan Online Baru",
      message: "Budi memesan 1 peti.",
      referenceId: "ord-1",
      isRead: false,
      createdAt: "2026-12-25T01:00:00.000Z",
    });

    expect(parsed).toMatchObject({
      id: "n1",
      recipientRole: "staff",
      type: "new_order",
      isRead: false,
    });
    expect(parsed.recipientId).toBeUndefined();
  });

  it("merges, deduplicates, sorts descending by createdAt, and caps length", () => {
    const n1 = parseNotification("n1", {
      type: "low_stock",
      title: "Stok Menipis",
      createdAt: "2026-12-25T01:00:00.000Z",
    });
    const n2 = parseNotification("n2", {
      type: "new_order",
      title: "Order Baru",
      createdAt: "2026-12-25T03:00:00.000Z",
    });
    const n3 = parseNotification("n3", {
      type: "order_status",
      title: "Status Update",
      createdAt: "2026-12-25T02:00:00.000Z",
    });

    const merged = mergeAndSortNotifications([[n1, n2], [n2, n3]], 2);
    expect(merged.map((x) => x.id)).toEqual(["n2", "n3"]);
  });

  it("routes notification clicks to the appropriate page by type and viewer role", () => {
    expect(getNotificationTargetHref({ type: "low_stock" }, "karyawan")).toBe(
      "/dashboard/stok",
    );
    expect(getNotificationTargetHref({ type: "new_order" }, "admin")).toBe(
      "/dashboard/pesanan",
    );
    expect(getNotificationTargetHref({ type: "order_status" }, "customer")).toBe(
      "/riwayat",
    );
    expect(getNotificationTargetHref({ type: "order_status" }, "owner")).toBe(
      "/dashboard/pesanan",
    );
  });
});
