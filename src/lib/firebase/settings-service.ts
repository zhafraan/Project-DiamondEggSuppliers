import { doc, getDoc, onSnapshot, type Unsubscribe } from "firebase/firestore";
import { STORE_SETTINGS_DOC_ID, type StoreSettings } from "@/types/domain";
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
    allowManualDeliveryFee: data.allowManualDeliveryFee !== false,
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
          error.message || "Gagal membaca pengaturan toko dari Firestore.",
        ),
      );
    },
  );
}

export async function getStoreSettingsOnce(): Promise<StoreSettings | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "settings", STORE_SETTINGS_DOC_ID));
  if (!snap.exists()) {
    return null;
  }
  return parseStoreSettings(snap.id, snap.data() as Record<string, unknown>);
}
