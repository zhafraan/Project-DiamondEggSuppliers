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

export function subscribeUserNotifications(
  user: Pick<UserProfile, "id" | "role">,
  maxItems: number,
  onData: (items: NotificationItem[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const staffUser = isStaffRole(user.role);

  let personalItems: NotificationItem[] = [];
  let staffItems: NotificationItem[] = [];
  let roleItems: NotificationItem[] = [];

  const emitMerged = () => {
    const groups = staffUser
      ? [staffItems, roleItems, personalItems]
      : [personalItems];
    onData(mergeAndSortNotifications(groups, maxItems));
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
        personalItems = snapshot.docs.map((item) =>
          parseNotification(item.id, item.data() as Record<string, unknown>),
        );
        emitMerged();
      },
      (error) => {
        reportFirestoreSyncError(error);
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
          staffItems = snapshot.docs.map((item) =>
            parseNotification(item.id, item.data() as Record<string, unknown>),
          );
          emitMerged();
        },
        (error) => {
          reportFirestoreSyncError(error);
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
          roleItems = snapshot.docs.map((item) =>
            parseNotification(item.id, item.data() as Record<string, unknown>),
          );
          emitMerged();
        },
        (error) => {
          reportFirestoreSyncError(error);
          onError(
            new Error(error.message || "Gagal memuat notifikasi role staff."),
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
  const db = getFirebaseDb();
  const batch = writeBatch(db);
  for (const id of unreadIds.slice(0, 100)) {
    batch.update(doc(db, "notifications", id), { isRead: true });
  }
  await batch.commit();
}
