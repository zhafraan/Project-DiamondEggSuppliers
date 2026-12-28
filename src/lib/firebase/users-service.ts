import {
  collection,
  doc,
  onSnapshot,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import {
  demoSubscribeAllUsers,
  demoUpdateUserRoleAndStatus,
  isDemoSessionActive,
} from "@/lib/demo/ui-testing-store";
import { canManageTargetUser } from "@/lib/domain/roles";
import type { UserProfile, UserRole } from "@/types/domain";
import { getFirebaseDb, toIsoDateString } from "./client";
import {
  reportFirestoreSyncError,
  reportFirestoreSyncHealthy,
} from "./network-status";

function parseUserDoc(id: string, data: Record<string, unknown>): UserProfile {
  const rawRole = String(data.role ?? "customer");
  const role: UserRole =
    rawRole === "owner" ||
    rawRole === "admin" ||
    rawRole === "karyawan" ||
    rawRole === "customer"
      ? rawRole
      : "customer";

  const phone = typeof data.phone === "string" ? data.phone : "";
  const phoneCompleted =
    typeof data.phoneCompleted === "boolean"
      ? data.phoneCompleted
      : phone.trim().length > 0;

  return {
    id,
    name: typeof data.name === "string" ? data.name : "(Tanpa Nama)",
    phone,
    phoneCompleted,
    email: typeof data.email === "string" ? data.email : "",
    authProvider: data.authProvider === "password" ? "password" : "google",
    role,
    isActive: data.isActive !== false,
    createdAt: toIsoDateString(data.createdAt),
    updatedAt: toIsoDateString(data.updatedAt),
  };
}

export function subscribeAllUsers(
  onData: (users: UserProfile[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeAllUsers(onData);
  }
  const db = getFirebaseDb();
  return onSnapshot(
    collection(db, "users"),
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      const list = snapshot.docs
        .map((item) =>
          parseUserDoc(item.id, item.data() as Record<string, unknown>),
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(list);
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(
        new Error(
          error.message ||
            "Gagal memuat daftar pengguna.",
        ),
      );
    },
  );
}

export interface UpdateUserRoleStatusInput {
  actor: Pick<UserProfile, "id" | "role">;
  target: Pick<UserProfile, "id" | "role" | "isActive" | "name">;
  nextRole: UserRole;
  nextIsActive: boolean;
  reason?: string;
}

export async function updateUserRoleAndStatus({
  actor,
  target,
  nextRole,
  nextIsActive,
  reason,
}: UpdateUserRoleStatusInput): Promise<void> {
  if (isDemoSessionActive()) {
    demoUpdateUserRoleAndStatus({
      actor,
      target,
      nextRole,
      nextIsActive,
      reason,
    });
    return;
  }
  const permission = canManageTargetUser(
    actor.role,
    actor.id,
    target,
    nextRole,
  );
  if (!permission.ok) {
    throw new Error(permission.reason ?? "Anda tidak memiliki izin.");
  }

  if (target.role === nextRole && target.isActive === nextIsActive) {
    throw new Error("Tidak ada perubahan peran maupun status akun.");
  }

  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  batch.update(doc(db, "users", target.id), {
    role: nextRole,
    isActive: nextIsActive,
    updatedAt: nowIso,
  });

  const auditRef = doc(collection(db, "audit_logs"));
  batch.set(auditRef, {
    id: auditRef.id,
    actorId: actor.id,
    actorRole: actor.role,
    action: "UPDATE_USER_ROLE_OR_STATUS",
    targetCollection: "users",
    targetId: target.id,
    beforeData: {
      role: target.role,
      isActive: target.isActive,
    },
    afterData: {
      role: nextRole,
      isActive: nextIsActive,
    },
    reason:
      reason?.trim() ||
      `Pembaruan akses akun ${target.name} oleh ${actor.role}.`,
    createdAt: nowIso,
  });

  await batch.commit();
}
