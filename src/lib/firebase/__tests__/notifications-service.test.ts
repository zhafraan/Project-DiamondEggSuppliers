import { describe, expect, it } from "vitest";
import {
  createNotificationStreamTracker,
  detectFreshUnreadNotifications,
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

  it("suppresses false alerts across staggered multi-stream staff hydration and alerts only on truly new unread items", () => {
    const tracker = createNotificationStreamTracker(
      ["personal", "staff", "role"],
      30,
    );
    const seenIds = new Set<string>();
    let hydrated = false;

    const oldUnread = parseNotification("old-1", {
      recipientRole: "staff",
      type: "new_order",
      title: "Pesanan Lama",
      isRead: false,
      createdAt: "2026-12-25T01:00:00.000Z",
    });
    const freshUnread = parseNotification("new-1", {
      recipientRole: "staff",
      type: "low_stock",
      title: "Stok Menipis",
      isRead: false,
      createdAt: "2026-12-25T04:00:00.000Z",
    });

    // 1. personal resolves first with empty list
    const step1 = tracker.updateStream("personal", []);
    expect(step1.initialHydrationComplete).toBe(false);
    const d1 = detectFreshUnreadNotifications(
      seenIds,
      step1.items,
      step1.initialHydrationComplete,
      hydrated,
    );
    hydrated = d1.nextHydrated;
    expect(d1.freshUnread).toEqual([]);
    expect(hydrated).toBe(false);

    // 2. staff broadcast resolves second with existing unread notification -> must NOT trigger alert
    const step2 = tracker.updateStream("staff", [oldUnread]);
    expect(step2.initialHydrationComplete).toBe(false);
    const d2 = detectFreshUnreadNotifications(
      seenIds,
      step2.items,
      step2.initialHydrationComplete,
      hydrated,
    );
    hydrated = d2.nextHydrated;
    expect(d2.freshUnread).toEqual([]);
    expect(hydrated).toBe(false);

    // 3. role stream resolves (or errors) -> completes initial hydration without chiming on oldUnread
    const step3 = tracker.markStreamError("role");
    expect(step3.initialHydrationComplete).toBe(true);
    const d3 = detectFreshUnreadNotifications(
      seenIds,
      step3.items,
      step3.initialHydrationComplete,
      hydrated,
    );
    hydrated = d3.nextHydrated;
    expect(d3.freshUnread).toEqual([]);
    expect(hydrated).toBe(true);

    // 4. genuinely new unread notification arrives after hydration -> triggers alert ONLY for freshUnread
    const step4 = tracker.updateStream("staff", [freshUnread, oldUnread]);
    const d4 = detectFreshUnreadNotifications(
      seenIds,
      step4.items,
      step4.initialHydrationComplete,
      hydrated,
    );
    expect(d4.freshUnread.map((item) => item.id)).toEqual(["new-1"]);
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
