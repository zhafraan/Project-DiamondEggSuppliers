import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  type Unsubscribe,
} from "firebase/firestore";
import {
  demoGetStoreSettingsOnce,
  demoSubscribeStoreSettings,
  demoUpdateStoreSettings,
  isDemoSessionActive,
} from "@/lib/demo/ui-testing-store";
import { normalizeIndonesianPhone } from "@/lib/domain/phone";
import {
  canEditStoreIdentityAndPolicies,
  canManageStoreSettings,
} from "@/lib/domain/roles";
import { roundKg } from "@/lib/domain/stock";
import {
  updateStoreSettingsAdminSchema,
  updateStoreSettingsOwnerSchema,
} from "@/types/api";
import {
  STORE_SETTINGS_DOC_ID,
  type StoreSettings,
  type UserProfile,
} from "@/types/domain";
import { getFirebaseDb, toIsoDateString } from "./client";
import {
  reportFirestoreSyncError,
  reportFirestoreSyncHealthy,
} from "./network-status";

export const FALLBACK_STORE_SETTINGS: StoreSettings = {
  id: STORE_SETTINGS_DOC_ID,
  storeName: "Diamond Egg Suppliers",
  storeAddress: "",
  storeWhatsapp: "",
  defaultDeliveryFee: 0,
  freeDeliveryMinKg: 0,
  allowManualDeliveryFee: false,
  bankName: "",
  bankAccountNumber: "",
  bankAccountHolder: "",
  qrisImageUrl: "",
  bootstrapped: false,
  updatedAt: "",
};

export function parseStoreSettings(
  id: string,
  data: Record<string, unknown>,
): StoreSettings {
  return {
    id,
    storeName:
      typeof data.storeName === "string" && data.storeName.trim().length > 0
        ? data.storeName.trim()
        : "Diamond Egg Suppliers",
    storeAddress:
      typeof data.storeAddress === "string" ? data.storeAddress.trim() : "",
    storeWhatsapp:
      typeof data.storeWhatsapp === "string" ? data.storeWhatsapp.trim() : "",
    defaultDeliveryFee:
      typeof data.defaultDeliveryFee === "number" &&
      Number.isFinite(data.defaultDeliveryFee) &&
      data.defaultDeliveryFee >= 0
        ? Math.round(data.defaultDeliveryFee)
        : 0,
    freeDeliveryMinKg:
      typeof data.freeDeliveryMinKg === "number" &&
      Number.isFinite(data.freeDeliveryMinKg) &&
      data.freeDeliveryMinKg >= 0
        ? data.freeDeliveryMinKg
        : 0,
    allowManualDeliveryFee: data.allowManualDeliveryFee === true,
    bankName: typeof data.bankName === "string" ? data.bankName.trim() : "",
    bankAccountNumber:
      typeof data.bankAccountNumber === "string"
        ? data.bankAccountNumber.trim()
        : "",
    bankAccountHolder:
      typeof data.bankAccountHolder === "string"
        ? data.bankAccountHolder.trim()
        : "",
    qrisImageUrl:
      typeof data.qrisImageUrl === "string" ? data.qrisImageUrl.trim() : "",
    bootstrapped: data.bootstrapped === true,
    updatedAt: toIsoDateString(data.updatedAt),
  };
}

export function subscribeStoreSettings(
  onData: (settings: StoreSettings | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeStoreSettings(onData);
  }
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, "settings", STORE_SETTINGS_DOC_ID),
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(
        parseStoreSettings(
          snapshot.id,
          snapshot.data() as Record<string, unknown>,
        ),
      );
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(
        new Error(
          error.message || "Gagal memuat pengaturan toko.",
        ),
      );
    },
  );
}

export async function getStoreSettingsOnce(): Promise<StoreSettings | null> {
  if (isDemoSessionActive()) {
    return demoGetStoreSettingsOnce();
  }
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "settings", STORE_SETTINGS_DOC_ID));
  if (!snap.exists()) {
    return null;
  }
  return parseStoreSettings(snap.id, snap.data() as Record<string, unknown>);
}

export interface UpdateStoreSettingsInput {
  actor: Pick<UserProfile, "id" | "role">;
  storeName: string;
  storeAddress: string;
  storeWhatsapp: string;
  defaultDeliveryFee: number;
  freeDeliveryMinKg: number;
  allowManualDeliveryFee: boolean;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  qrisImageUrl: string;
  reason: string;
}

export function buildStoreSettingsAuditSnapshots(
  before: Pick<
    StoreSettings,
    | "storeName"
    | "storeAddress"
    | "storeWhatsapp"
    | "defaultDeliveryFee"
    | "freeDeliveryMinKg"
    | "allowManualDeliveryFee"
    | "bankName"
    | "bankAccountNumber"
    | "bankAccountHolder"
    | "qrisImageUrl"
  >,
  after: Pick<
    StoreSettings,
    | "storeName"
    | "storeAddress"
    | "storeWhatsapp"
    | "defaultDeliveryFee"
    | "freeDeliveryMinKg"
    | "allowManualDeliveryFee"
    | "bankName"
    | "bankAccountNumber"
    | "bankAccountHolder"
    | "qrisImageUrl"
  >,
  scope: "owner" | "admin",
): {
  beforeData: Record<string, unknown>;
  afterData: Record<string, unknown>;
} {
  if (scope === "owner") {
    return {
      beforeData: {
        storeName: before.storeName,
        storeAddress: before.storeAddress,
        storeWhatsapp: before.storeWhatsapp,
        defaultDeliveryFee: before.defaultDeliveryFee,
        freeDeliveryMinKg: before.freeDeliveryMinKg,
        allowManualDeliveryFee: before.allowManualDeliveryFee,
        bankName: before.bankName ?? "",
        bankAccountNumber: before.bankAccountNumber ?? "",
        bankAccountHolder: before.bankAccountHolder ?? "",
        qrisImageUrl: before.qrisImageUrl ?? "",
      },
      afterData: {
        storeName: after.storeName,
        storeAddress: after.storeAddress,
        storeWhatsapp: after.storeWhatsapp,
        defaultDeliveryFee: after.defaultDeliveryFee,
        freeDeliveryMinKg: after.freeDeliveryMinKg,
        allowManualDeliveryFee: after.allowManualDeliveryFee,
        bankName: after.bankName ?? "",
        bankAccountNumber: after.bankAccountNumber ?? "",
        bankAccountHolder: after.bankAccountHolder ?? "",
        qrisImageUrl: after.qrisImageUrl ?? "",
      },
    };
  }

  return {
    beforeData: {
      defaultDeliveryFee: before.defaultDeliveryFee,
      freeDeliveryMinKg: before.freeDeliveryMinKg,
      bankName: before.bankName ?? "",
      bankAccountNumber: before.bankAccountNumber ?? "",
      bankAccountHolder: before.bankAccountHolder ?? "",
      qrisImageUrl: before.qrisImageUrl ?? "",
    },
    afterData: {
      defaultDeliveryFee: after.defaultDeliveryFee,
      freeDeliveryMinKg: after.freeDeliveryMinKg,
      bankName: after.bankName ?? "",
      bankAccountNumber: after.bankAccountNumber ?? "",
      bankAccountHolder: after.bankAccountHolder ?? "",
      qrisImageUrl: after.qrisImageUrl ?? "",
    },
  };
}

export async function updateStoreSettings(
  input: UpdateStoreSettingsInput,
): Promise<StoreSettings> {
  if (isDemoSessionActive()) {
    return demoUpdateStoreSettings(input);
  }
  if (!canManageStoreSettings(input.actor.role)) {
    throw new Error(
      "Hanya Owner dan Admin yang berwenang mengubah pengaturan toko.",
    );
  }

  const isOwner = canEditStoreIdentityAndPolicies(input.actor.role);
  const db = getFirebaseDb();
  const settingsRef = doc(db, "settings", STORE_SETTINGS_DOC_ID);
  const auditRef = doc(collection(db, "audit_logs"));
  const nowIso = new Date().toISOString();

  if (isOwner) {
    const parsed = updateStoreSettingsOwnerSchema.safeParse({
      storeName: input.storeName,
      storeAddress: input.storeAddress,
      storeWhatsapp: input.storeWhatsapp,
      defaultDeliveryFee: input.defaultDeliveryFee,
      freeDeliveryMinKg: input.freeDeliveryMinKg,
      allowManualDeliveryFee: input.allowManualDeliveryFee,
      bankName: input.bankName,
      bankAccountNumber: input.bankAccountNumber,
      bankAccountHolder: input.bankAccountHolder,
      qrisImageUrl: input.qrisImageUrl,
      reason: input.reason,
    });
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Input pengaturan toko tidak valid.",
      );
    }

    const normalizedWa = parsed.data.storeWhatsapp
      ? normalizeIndonesianPhone(parsed.data.storeWhatsapp)
      : "";

    const nextPayload: Omit<StoreSettings, "id"> = {
      storeName: parsed.data.storeName.trim(),
      storeAddress: parsed.data.storeAddress.trim(),
      storeWhatsapp: normalizedWa,
      defaultDeliveryFee: Math.round(parsed.data.defaultDeliveryFee),
      freeDeliveryMinKg: roundKg(parsed.data.freeDeliveryMinKg),
      allowManualDeliveryFee: parsed.data.allowManualDeliveryFee,
      bankName: parsed.data.bankName.trim(),
      bankAccountNumber: parsed.data.bankAccountNumber.trim(),
      bankAccountHolder: parsed.data.bankAccountHolder.trim(),
      qrisImageUrl: parsed.data.qrisImageUrl.trim(),
      bootstrapped: true,
      updatedAt: nowIso,
    };

    return runTransaction(db, async (tx) => {
      const snap = await tx.get(settingsRef);
      const before = snap.exists()
        ? parseStoreSettings(
            snap.id,
            snap.data() as Record<string, unknown>,
          )
        : FALLBACK_STORE_SETTINGS;

      tx.set(settingsRef, {
        id: STORE_SETTINGS_DOC_ID,
        ...nextPayload,
      });

      const { beforeData, afterData } = buildStoreSettingsAuditSnapshots(
        before,
        nextPayload,
        "owner",
      );

      tx.set(auditRef, {
        id: auditRef.id,
        actorId: input.actor.id,
        actorRole: input.actor.role,
        action: "UPDATE_STORE_SETTINGS",
        targetCollection: "settings",
        targetId: STORE_SETTINGS_DOC_ID,
        beforeData,
        afterData,
        reason: parsed.data.reason.trim(),
        createdAt: nowIso,
      });

      return {
        id: STORE_SETTINGS_DOC_ID,
        ...nextPayload,
      };
    });
  }

  // Admin: restricted to delivery fee rules & bank/QRIS info only
  const parsedAdmin = updateStoreSettingsAdminSchema.safeParse({
    defaultDeliveryFee: input.defaultDeliveryFee,
    freeDeliveryMinKg: input.freeDeliveryMinKg,
    bankName: input.bankName,
    bankAccountNumber: input.bankAccountNumber,
    bankAccountHolder: input.bankAccountHolder,
    qrisImageUrl: input.qrisImageUrl,
    reason: input.reason,
  });
  if (!parsedAdmin.success) {
    throw new Error(
      parsedAdmin.error.issues[0]?.message ??
        "Data pengaturan ongkos kirim atau pembayaran tidak valid.",
    );
  }

  const adminPatch = {
    defaultDeliveryFee: Math.round(parsedAdmin.data.defaultDeliveryFee),
    freeDeliveryMinKg: roundKg(parsedAdmin.data.freeDeliveryMinKg),
    bankName: parsedAdmin.data.bankName.trim(),
    bankAccountNumber: parsedAdmin.data.bankAccountNumber.trim(),
    bankAccountHolder: parsedAdmin.data.bankAccountHolder.trim(),
    qrisImageUrl: parsedAdmin.data.qrisImageUrl.trim(),
    updatedAt: nowIso,
  };

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(settingsRef);
    if (!snap.exists()) {
      throw new Error(
        "Pengaturan awal toko belum dibuat. Hubungi Owner untuk menyimpannya terlebih dahulu.",
      );
    }

    const before = parseStoreSettings(
      snap.id,
      snap.data() as Record<string, unknown>,
    );

    tx.update(settingsRef, adminPatch);

    const nextSettings: StoreSettings = {
      ...before,
      ...adminPatch,
    };
    const { beforeData, afterData } = buildStoreSettingsAuditSnapshots(
      before,
      nextSettings,
      "admin",
    );

    tx.set(auditRef, {
      id: auditRef.id,
      actorId: input.actor.id,
      actorRole: input.actor.role,
      action: "UPDATE_STORE_SETTINGS",
      targetCollection: "settings",
      targetId: STORE_SETTINGS_DOC_ID,
      beforeData,
      afterData,
      reason: parsedAdmin.data.reason.trim(),
      createdAt: nowIso,
    });

    return nextSettings;
  });
}
