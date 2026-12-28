import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  type Unsubscribe,
} from "firebase/firestore";
import {
  demoAdjustStockManually,
  demoRecordDamagedStock,
  demoRecordStockIn,
  demoSubscribeMainProduct,
  demoSubscribeStockLogs,
  demoUpdateProductPricingAndSettings,
  isDemoSessionActive,
} from "@/lib/demo/ui-testing-store";
import { getPeriodKeys } from "@/lib/domain/date";
import {
  canAdjustStockManually,
  canEditProductPrices,
  isStaffRole,
} from "@/lib/domain/roles";
import {
  CRATE_WEIGHT_KG,
  computeDamagedStockResult,
  computeRestockResult,
  computeStockAdjustmentResult,
  formatStockDisplay,
  isLowStock,
  roundKg,
} from "@/lib/domain/stock";
import {
  damagedStockInputSchema,
  restockInputSchema,
  stockAdjustmentInputSchema,
  updateProductPricingSchema,
} from "@/types/api";
import {
  MAIN_PRODUCT_ID,
  type Product,
  type StockLog,
  type StockLogType,
  type UnitType,
  type UserProfile,
} from "@/types/domain";
import { getFirebaseDb, toIsoDateString } from "./client";
import {
  reportFirestoreSyncError,
  reportFirestoreSyncHealthy,
} from "./network-status";

function parseProduct(id: string, data: Record<string, unknown>): Product {
  return {
    id,
    name: typeof data.name === "string" ? data.name : "Telur Ayam Negeri",
    sku: typeof data.sku === "string" ? data.sku : "TELUR-NEGERI-01",
    stockInKg: typeof data.stockInKg === "number" ? roundKg(data.stockInKg) : 0,
    crateWeightKg:
      typeof data.crateWeightKg === "number" && data.crateWeightKg > 0
        ? data.crateWeightKg
        : CRATE_WEIGHT_KG,
    pricePerKg: typeof data.pricePerKg === "number" ? Math.round(data.pricePerKg) : 0,
    pricePerCrate:
      typeof data.pricePerCrate === "number" ? Math.round(data.pricePerCrate) : 0,
    latestCostPerKg:
      typeof data.latestCostPerKg === "number"
        ? Math.round(data.latestCostPerKg)
        : 0,
    minStockThresholdKg:
      typeof data.minStockThresholdKg === "number"
        ? roundKg(data.minStockThresholdKg)
        : 20,
    isAvailable: data.isAvailable !== false,
    updatedAt: toIsoDateString(data.updatedAt),
  };
}

function parseStockLog(id: string, data: Record<string, unknown>): StockLog {
  const rawType = String(data.type ?? "IN");
  const validTypes: StockLogType[] = [
    "IN",
    "OUT_SALE_KIOS",
    "OUT_SALE_ONLINE",
    "DAMAGED",
    "ADJUSTMENT",
  ];
  const type: StockLogType = validTypes.includes(rawType as StockLogType)
    ? (rawType as StockLogType)
    : "IN";

  return {
    id,
    productId:
      typeof data.productId === "string" ? data.productId : MAIN_PRODUCT_ID,
    productName:
      typeof data.productName === "string"
        ? data.productName
        : "Telur Ayam Negeri",
    type,
    unitInput: data.unitInput === "crate" ? "crate" : "kg",
    quantityInput:
      typeof data.quantityInput === "number" ? data.quantityInput : 0,
    costPerKg:
      typeof data.costPerKg === "number" ? Math.round(data.costPerKg) : undefined,
    lossAmount:
      typeof data.lossAmount === "number"
        ? Math.round(data.lossAmount)
        : undefined,
    stockBeforeKg:
      typeof data.stockBeforeKg === "number" ? roundKg(data.stockBeforeKg) : 0,
    changeKg: typeof data.changeKg === "number" ? roundKg(data.changeKg) : 0,
    stockAfterKg:
      typeof data.stockAfterKg === "number" ? roundKg(data.stockAfterKg) : 0,
    referenceOrderId:
      typeof data.referenceOrderId === "string"
        ? data.referenceOrderId
        : undefined,
    note: typeof data.note === "string" ? data.note : "",
    actorId: typeof data.actorId === "string" ? data.actorId : "",
    actorName: typeof data.actorName === "string" ? data.actorName : "Petugas",
    createdAt: toIsoDateString(data.createdAt),
  };
}

export function subscribeMainProduct(
  onData: (product: Product | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeMainProduct(onData);
  }
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, "products", MAIN_PRODUCT_ID),
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(
        parseProduct(snapshot.id, snapshot.data() as Record<string, unknown>),
      );
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(
        new Error(
          error.message || "Gagal memuat data stok produk terkini.",
        ),
      );
    },
  );
}

export function subscribeStockLogs(
  maxItems: number,
  onData: (logs: StockLog[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeStockLogs(maxItems, onData);
  }
  const db = getFirebaseDb();
  const logsQuery = query(
    collection(db, "stock_logs"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );

  return onSnapshot(
    logsQuery,
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      const logs = snapshot.docs.map((item) =>
        parseStockLog(item.id, item.data() as Record<string, unknown>),
      );
      onData(logs);
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(
        new Error(
          error.message || "Gagal memuat riwayat mutasi stok.",
        ),
      );
    },
  );
}

export interface RecordStockInInput {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  unitType: UnitType;
  quantity: number;
  costPerKg: number;
  note?: string;
}

export async function recordStockIn({
  actor,
  unitType,
  quantity,
  costPerKg,
  note,
}: RecordStockInInput): Promise<{ stockAfterKg: number; addedKg: number }> {
  if (isDemoSessionActive()) {
    return demoRecordStockIn({ actor, unitType, quantity, costPerKg, note });
  }
  if (!isStaffRole(actor.role)) {
    throw new Error("Hanya staf aktif yang dapat mencatat stok masuk.");
  }

  const parsed = restockInputSchema.safeParse({
    unitType,
    quantity,
    costPerKg,
    note,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Data stok masuk tidak valid.");
  }

  const db = getFirebaseDb();
  const productRef = doc(db, "products", MAIN_PRODUCT_ID);
  const logRef = doc(collection(db, "stock_logs"));
  const nowIso = new Date().toISOString();

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(productRef);
    if (!snap.exists()) {
      throw new Error(
        "Data produk utama belum tersedia.",
      );
    }

    const product = parseProduct(
      snap.id,
      snap.data() as Record<string, unknown>,
    );
    const { addedKg, stockBeforeKg, stockAfterKg } = computeRestockResult(
      product.stockInKg,
      parsed.data.unitType,
      parsed.data.quantity,
      product.crateWeightKg,
    );

    const roundedCost = Math.round(parsed.data.costPerKg);

    tx.update(productRef, {
      stockInKg: stockAfterKg,
      latestCostPerKg: roundedCost,
      updatedAt: nowIso,
    });

    tx.set(logRef, {
      id: logRef.id,
      productId: product.id,
      productName: product.name,
      type: "IN",
      unitInput: parsed.data.unitType,
      quantityInput: parsed.data.quantity,
      costPerKg: roundedCost,
      stockBeforeKg,
      changeKg: addedKg,
      stockAfterKg,
      note: parsed.data.note?.trim() || "Penambahan stok masuk",
      actorId: actor.id,
      actorName: actor.name || actor.role,
      createdAt: nowIso,
    });

    return { stockAfterKg, addedKg };
  });
}

export interface RecordDamagedStockInput {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  damagedKg: number;
  note: string;
}

export async function recordDamagedStock({
  actor,
  damagedKg,
  note,
}: RecordDamagedStockInput): Promise<{
  stockAfterKg: number;
  lossAmount: number;
}> {
  if (isDemoSessionActive()) {
    return demoRecordDamagedStock({ actor, damagedKg, note });
  }
  if (!isStaffRole(actor.role)) {
    throw new Error("Hanya staf aktif yang dapat mencatat telur pecah atau susut.");
  }

  const parsed = damagedStockInputSchema.safeParse({ damagedKg, note });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Input telur pecah/susut tidak valid.",
    );
  }

  const db = getFirebaseDb();
  const productRef = doc(db, "products", MAIN_PRODUCT_ID);
  const logRef = doc(collection(db, "stock_logs"));
  const now = new Date();
  const nowIso = now.toISOString();
  const { dailyId, dailyKey, monthlyId, monthlyKey } = getPeriodKeys(now);
  const dailySummaryRef = doc(db, "sales_summaries", dailyId);
  const monthlySummaryRef = doc(db, "sales_summaries", monthlyId);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(productRef);
    if (!snap.exists()) {
      throw new Error(
        "Data produk utama belum tersedia.",
      );
    }

    const product = parseProduct(
      snap.id,
      snap.data() as Record<string, unknown>,
    );
    const {
      damagedKg: normalizedDamagedKg,
      stockBeforeKg,
      stockAfterKg,
      lossAmount,
    } = computeDamagedStockResult(
      product.stockInKg,
      parsed.data.damagedKg,
      product.latestCostPerKg,
    );

    tx.update(productRef, {
      stockInKg: stockAfterKg,
      updatedAt: nowIso,
    });

    tx.set(logRef, {
      id: logRef.id,
      productId: product.id,
      productName: product.name,
      type: "DAMAGED",
      unitInput: "kg",
      quantityInput: normalizedDamagedKg,
      costPerKg: product.latestCostPerKg,
      lossAmount,
      stockBeforeKg,
      changeKg: -normalizedDamagedKg,
      stockAfterKg,
      note: parsed.data.note.trim(),
      actorId: actor.id,
      actorName: actor.name || actor.role,
      createdAt: nowIso,
    });

    const summaryDelta = {
      totalRevenue: increment(0),
      totalCogs: increment(0),
      grossProfit: increment(0),
      totalDamagedKg: increment(normalizedDamagedKg),
      totalDamageLoss: increment(lossAmount),
      netProfitAfterDamage: increment(-lossAmount),
      totalOrders: increment(0),
      totalKgSold: increment(0),
      kiosRevenue: increment(0),
      onlineRevenue: increment(0),
      updatedAt: nowIso,
    };

    tx.set(
      dailySummaryRef,
      {
        id: dailyId,
        periodType: "daily",
        periodKey: dailyKey,
        ...summaryDelta,
      },
      { merge: true },
    );

    tx.set(
      monthlySummaryRef,
      {
        id: monthlyId,
        periodType: "monthly",
        periodKey: monthlyKey,
        ...summaryDelta,
      },
      { merge: true },
    );

    if (isLowStock(stockAfterKg, product.minStockThresholdKg)) {
      const notifRef = doc(collection(db, "notifications"));
      tx.set(notifRef, {
        id: notifRef.id,
        recipientRole: "staff",
        type: "low_stock",
        title: "Stok Telur Menipis",
        message: `Stok ${product.name} tersisa ${formatStockDisplay(stockAfterKg, product.crateWeightKg)} setelah pencatatan susut.`,
        referenceId: product.id,
        isRead: false,
        createdAt: nowIso,
      });
    }

    return { stockAfterKg, lossAmount };
  });
}

export interface UpdateProductPricingInput {
  actor: Pick<UserProfile, "id" | "role">;
  pricePerKg: number;
  pricePerCrate: number;
  minStockThresholdKg: number;
  isAvailable: boolean;
  reason: string;
}

export async function updateProductPricingAndSettings({
  actor,
  pricePerKg,
  pricePerCrate,
  minStockThresholdKg,
  isAvailable,
  reason,
}: UpdateProductPricingInput): Promise<void> {
  if (isDemoSessionActive()) {
    demoUpdateProductPricingAndSettings({
      actor,
      pricePerKg,
      pricePerCrate,
      minStockThresholdKg,
      isAvailable,
      reason,
    });
    return;
  }
  if (!canEditProductPrices(actor.role)) {
    throw new Error("Hanya Owner dan Admin yang boleh mengubah harga jual.");
  }

  const parsed = updateProductPricingSchema.safeParse({
    pricePerKg,
    pricePerCrate,
    minStockThresholdKg,
    isAvailable,
    reason,
  });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Data harga atau batas stok tidak valid.",
    );
  }

  const db = getFirebaseDb();
  const productRef = doc(db, "products", MAIN_PRODUCT_ID);
  const auditRef = doc(collection(db, "audit_logs"));
  const nowIso = new Date().toISOString();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(productRef);
    if (!snap.exists()) {
      throw new Error(
        "Data produk utama belum tersedia.",
      );
    }

    const before = parseProduct(
      snap.id,
      snap.data() as Record<string, unknown>,
    );
    const nextPricePerKg = Math.round(parsed.data.pricePerKg);
    const nextPricePerCrate = Math.round(parsed.data.pricePerCrate);
    const nextThreshold = roundKg(parsed.data.minStockThresholdKg);

    tx.update(productRef, {
      pricePerKg: nextPricePerKg,
      pricePerCrate: nextPricePerCrate,
      minStockThresholdKg: nextThreshold,
      isAvailable: parsed.data.isAvailable,
      updatedAt: nowIso,
    });

    tx.set(auditRef, {
      id: auditRef.id,
      actorId: actor.id,
      actorRole: actor.role,
      action: "UPDATE_PRODUCT_PRICING",
      targetCollection: "products",
      targetId: MAIN_PRODUCT_ID,
      beforeData: {
        pricePerKg: before.pricePerKg,
        pricePerCrate: before.pricePerCrate,
        minStockThresholdKg: before.minStockThresholdKg,
        isAvailable: before.isAvailable,
      },
      afterData: {
        pricePerKg: nextPricePerKg,
        pricePerCrate: nextPricePerCrate,
        minStockThresholdKg: nextThreshold,
        isAvailable: parsed.data.isAvailable,
      },
      reason: parsed.data.reason.trim(),
      createdAt: nowIso,
    });
  });
}

export interface AdjustStockInput {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  targetStockKg: number;
  reason: string;
}

export async function adjustStockManually({
  actor,
  targetStockKg,
  reason,
}: AdjustStockInput): Promise<{ stockAfterKg: number; changeKg: number }> {
  if (isDemoSessionActive()) {
    return demoAdjustStockManually({ actor, targetStockKg, reason });
  }
  if (!canAdjustStockManually(actor.role)) {
    throw new Error(
      "Hanya Owner dan Admin yang boleh melakukan penyesuaian stok manual (opname).",
    );
  }

  const parsed = stockAdjustmentInputSchema.safeParse({
    targetStockKg,
    reason,
  });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Input penyesuaian stok tidak valid.",
    );
  }

  const db = getFirebaseDb();
  const productRef = doc(db, "products", MAIN_PRODUCT_ID);
  const logRef = doc(collection(db, "stock_logs"));
  const auditRef = doc(collection(db, "audit_logs"));
  const nowIso = new Date().toISOString();

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(productRef);
    if (!snap.exists()) {
      throw new Error(
        "Data produk utama belum tersedia.",
      );
    }

    const product = parseProduct(
      snap.id,
      snap.data() as Record<string, unknown>,
    );
    const { stockBeforeKg, changeKg, stockAfterKg } =
      computeStockAdjustmentResult(product.stockInKg, parsed.data.targetStockKg);

    tx.update(productRef, {
      stockInKg: stockAfterKg,
      updatedAt: nowIso,
    });

    tx.set(logRef, {
      id: logRef.id,
      productId: product.id,
      productName: product.name,
      type: "ADJUSTMENT",
      unitInput: "kg",
      quantityInput: Math.abs(changeKg),
      stockBeforeKg,
      changeKg,
      stockAfterKg,
      note: parsed.data.reason.trim(),
      actorId: actor.id,
      actorName: actor.name || actor.role,
      createdAt: nowIso,
    });

    tx.set(auditRef, {
      id: auditRef.id,
      actorId: actor.id,
      actorRole: actor.role,
      action: "STOCK_ADJUSTMENT",
      targetCollection: "products",
      targetId: MAIN_PRODUCT_ID,
      beforeData: { stockInKg: stockBeforeKg },
      afterData: { stockInKg: stockAfterKg, changeKg },
      reason: parsed.data.reason.trim(),
      createdAt: nowIso,
    });

    if (changeKg < 0 && isLowStock(stockAfterKg, product.minStockThresholdKg)) {
      const notifRef = doc(collection(db, "notifications"));
      tx.set(notifRef, {
        id: notifRef.id,
        recipientRole: "staff",
        type: "low_stock",
        title: "Stok Telur Menipis",
        message: `Stok ${product.name} tersisa ${formatStockDisplay(stockAfterKg, product.crateWeightKg)} setelah penyesuaian opname.`,
        referenceId: product.id,
        isRead: false,
        createdAt: nowIso,
      });
    }

    return { stockAfterKg, changeKg };
  });
}
