import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import {
  demoMarkAllNotificationsAsRead,
  demoMarkNotificationAsRead,
  demoSubscribeNotifications,
  isDemoSessionActive,
} from "@/lib/demo/ui-testing-store";
import { isStaffRole } from "@/lib/domain/roles";
import type { NotificationItem, UserProfile, UserRole } from "@/types/domain";
import { getFirebaseDb, toIsoDateString } from "./client";
import {
  reportFirestoreSyncError,
  reportFirestoreSyncHealthy,
} from "./network-status";

export function parseNotification(
  id: string,
  data: Record<string, unknown>,
): NotificationItem {
  const rawType = String(data.type ?? "order_status");
  const type: NotificationItem["type"] =
    rawType === "new_order" || rawType === "low_stock"
      ? rawType
      : "order_status";

  const rawRole = String(data.recipientRole ?? "staff");
  const recipientRole: UserRole | "staff" =
    rawRole === "owner" ||
    rawRole === "admin" ||
    rawRole === "karyawan" ||
    rawRole === "customer"
      ? rawRole
      : "staff";

  const item: NotificationItem = {
    id,
    recipientRole,
    type,
    title: typeof data.title === "string" ? data.title : "Notifikasi Toko",
    message: typeof data.message === "string" ? data.message : "",
    referenceId:
      typeof data.referenceId === "string" ? data.referenceId : "",
    isRead: data.isRead === true,
    createdAt: toIsoDateString(data.createdAt),
  };

  if (typeof data.recipientId === "string" && data.recipientId.trim()) {
    item.recipientId = data.recipientId.trim();
  }

  return item;
}

export function mergeAndSortNotifications(
  groups: readonly (readonly NotificationItem[])[],
  maxItems = 40,
): NotificationItem[] {
  const byId = new Map<string, NotificationItem>();
  for (const list of groups) {
    for (const item of list) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, maxItems);
}

export function getNotificationTargetHref(
  item: Pick<NotificationItem, "type">,
  viewerRole: UserRole | null | undefined,
): string {
  if (item.type === "low_stock") {
    return "/dashboard/stok";
  }
  if (item.type === "new_order") {
    return "/dashboard/pesanan";
  }
  if (viewerRole === "customer") {
    return "/riwayat";
  }
  return "/dashboard/pesanan";
}

export interface NotificationStreamUpdate {
  items: NotificationItem[];
  initialHydrationComplete: boolean;
}

export interface NotificationStreamTracker {
  updateStream: (
    streamKey: string,
    items: readonly NotificationItem[],
  ) => NotificationStreamUpdate;
  markStreamError: (streamKey: string) => NotificationStreamUpdate;
}

/**
 * Coordinates multiple Firestore notification listeners (personal, staff broadcast,
 * specific role) so initial hydration only completes after every active stream
 * has produced either its first snapshot or an error.
 */
export function createNotificationStreamTracker(
  streamKeys: readonly string[],
  maxItems = 40,
): NotificationStreamTracker {
  const expectedKeys = new Set(streamKeys);
  const settled = new Set<string>();
  const buckets = new Map<string, readonly NotificationItem[]>();

  const buildUpdate = (): NotificationStreamUpdate => ({
    items: mergeAndSortNotifications(Array.from(buckets.values()), maxItems),
    initialHydrationComplete:
      expectedKeys.size === 0 || settled.size >= expectedKeys.size,
  });

  return {
    updateStream(streamKey, items) {
      buckets.set(streamKey, items);
      if (expectedKeys.has(streamKey)) {
        settled.add(streamKey);
      }
      return buildUpdate();
    },
    markStreamError(streamKey) {
      if (expectedKeys.has(streamKey)) {
        settled.add(streamKey);
      }
      return buildUpdate();
    },
  };
}

export function detectFreshUnreadNotifications(
  seenIds: Set<string>,
  nextItems: readonly NotificationItem[],
  initialHydrationComplete: boolean,
  alreadyHydrated: boolean,
): { freshUnread: NotificationItem[]; nextHydrated: boolean } {
  if (!alreadyHydrated) {
    for (const item of nextItems) {
      seenIds.add(item.id);
    }
    return {
      freshUnread: [],
      nextHydrated: initialHydrationComplete,
    };
  }

  const freshUnread = nextItems.filter(
    (item) => !item.isRead && !seenIds.has(item.id),
  );
  for (const item of nextItems) {
    seenIds.add(item.id);
  }
  return {
    freshUnread,
    nextHydrated: true,
  };
}

export function subscribeUserNotifications(
  user: Pick<UserProfile, "id" | "role">,
  maxItems: number,
  onData: (
    items: NotificationItem[],
    meta: { initialHydrationComplete: boolean },
  ) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeNotifications(user, maxItems, onData);
  }
  const db = getFirebaseDb();
  const staffUser = isStaffRole(user.role);
  const streamKeys = staffUser ? ["personal", "staff", "role"] : ["personal"];
  const tracker = createNotificationStreamTracker(streamKeys, maxItems);

  const emitUpdate = (update: NotificationStreamUpdate) => {
    onData(update.items, {
      initialHydrationComplete: update.initialHydrationComplete,
    });
  };

  const unsubscribers: Unsubscribe[] = [];

  const personalQuery = query(
    collection(db, "notifications"),
    where("recipientId", "==", user.id),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );

  unsubscribers.push(
    onSnapshot(
      personalQuery,
      (snapshot) => {
        if (!snapshot.metadata.fromCache) {
          reportFirestoreSyncHealthy();
        }
        const parsed = snapshot.docs.map((item) =>
          parseNotification(item.id, item.data() as Record<string, unknown>),
        );
        emitUpdate(tracker.updateStream("personal", parsed));
      },
      (error) => {
        reportFirestoreSyncError(error);
        emitUpdate(tracker.markStreamError("personal"));
        onError(
          new Error(error.message || "Gagal memuat notifikasi akun Anda."),
        );
      },
    ),
  );

  if (staffUser) {
    const staffBroadcastQuery = query(
      collection(db, "notifications"),
      where("recipientRole", "==", "staff"),
      orderBy("createdAt", "desc"),
      limit(maxItems),
    );

    unsubscribers.push(
      onSnapshot(
        staffBroadcastQuery,
        (snapshot) => {
          if (!snapshot.metadata.fromCache) {
            reportFirestoreSyncHealthy();
          }
          const parsed = snapshot.docs.map((item) =>
            parseNotification(item.id, item.data() as Record<string, unknown>),
          );
          emitUpdate(tracker.updateStream("staff", parsed));
        },
        (error) => {
          reportFirestoreSyncError(error);
          emitUpdate(tracker.markStreamError("staff"));
          onError(
            new Error(error.message || "Gagal memuat notifikasi operasional."),
          );
        },
      ),
    );

    const specificRoleQuery = query(
      collection(db, "notifications"),
      where("recipientRole", "==", user.role),
      orderBy("createdAt", "desc"),
      limit(20),
    );

    unsubscribers.push(
      onSnapshot(
        specificRoleQuery,
        (snapshot) => {
          if (!snapshot.metadata.fromCache) {
            reportFirestoreSyncHealthy();
          }
          const parsed = snapshot.docs.map((item) =>
            parseNotification(item.id, item.data() as Record<string, unknown>),
          );
          emitUpdate(tracker.updateStream("role", parsed));
        },
        (error) => {
          reportFirestoreSyncError(error);
          emitUpdate(tracker.markStreamError("role"));
          onError(
            new Error(error.message || "Gagal memuat notifikasi peran staf."),
          );
        },
      ),
    );
  }

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

export async function markNotificationAsRead(notifId: string): Promise<void> {
  if (isDemoSessionActive()) {
    demoMarkNotificationAsRead(notifId);
    return;
  }
  const db = getFirebaseDb();
  await updateDoc(doc(db, "notifications", notifId), {
    isRead: true,
  });
}

export async function markAllNotificationsAsRead(
  unreadIds: readonly string[],
): Promise<void> {
  if (unreadIds.length === 0) {
    return;
  }
  if (isDemoSessionActive()) {
    demoMarkAllNotificationsAsRead(unreadIds);
    return;
  }
  const db = getFirebaseDb();
  const batch = writeBatch(db);
  for (const id of unreadIds.slice(0, 100)) {
    batch.update(doc(db, "notifications", id), { isRead: true });
  }
  await batch.commit();
}
