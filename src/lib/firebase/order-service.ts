import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import {
  demoAdjustOrderDeliveryFee,
  demoCreateOnlineOrder,
  demoCreatePosTransaction,
  demoSubscribeCustomerOrders,
  demoSubscribeOrders,
  demoSubscribeOrdersForWibDate,
  demoUpdateOrderProgress,
  demoVoidOrderTransaction,
  isDemoSessionActive,
} from "@/lib/demo/ui-testing-store";
import { getPeriodKeys, getWibDayIsoBounds } from "@/lib/domain/date";
import {
  buildSalesSummaryDelta,
  calculateCashChange,
  canAdjustDeliveryFee,
  canVoidOrder,
  generateOrderNumber,
  generateReceiptAccessToken,
  generateReceiptNumber,
  getAllowedNextStatuses,
  getOrderStatusLabel,
} from "@/lib/domain/orders";
import { normalizeIndonesianPhone } from "@/lib/domain/phone";
import { calculateDeliveryFee, calculateItemSubtotal } from "@/lib/domain/pricing";
import {
  canPlaceOnlineOrder,
  canVoidTransactions,
  isStaffRole,
} from "@/lib/domain/roles";
import {
  CRATE_WEIGHT_KG,
  canPurchaseUnit,
  formatStockDisplay,
  isLowStock,
  roundKg,
} from "@/lib/domain/stock";
import {
  adjustDeliveryFeeSchema,
  onlineOrderSchema,
  posCheckoutSchema,
  voidOrderSchema,
} from "@/types/api";
import {
  MAIN_PRODUCT_ID,
  STORE_SETTINGS_DOC_ID,
  type DeliveryAddress,
  type DeliveryMethod,
  type Order,
  type OrderChannel,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type Product,
  type Receipt,
  type UnitType,
  type UserProfile,
} from "@/types/domain";
import { getFirebaseDb, toIsoDateString } from "./client";
import {
  reportFirestoreSyncError,
  reportFirestoreSyncHealthy,
} from "./network-status";
import {
  FALLBACK_STORE_SETTINGS,
  parseStoreSettings,
} from "./settings-service";

function parseProductDoc(id: string, data: Record<string, unknown>): Product {
  return {
    id,
    name: typeof data.name === "string" ? data.name : "Telur Ayam Negeri",
    sku: typeof data.sku === "string" ? data.sku : "TELUR-NEGERI-01",
    stockInKg: typeof data.stockInKg === "number" ? roundKg(data.stockInKg) : 0,
    crateWeightKg:
      typeof data.crateWeightKg === "number" && data.crateWeightKg > 0
        ? data.crateWeightKg
        : CRATE_WEIGHT_KG,
    pricePerKg:
      typeof data.pricePerKg === "number" ? Math.round(data.pricePerKg) : 0,
    pricePerCrate:
      typeof data.pricePerCrate === "number"
        ? Math.round(data.pricePerCrate)
        : 0,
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

function parseOrderItem(raw: unknown): OrderItem {
  const item = (raw && typeof raw === "object"
    ? raw
    : {}) as Record<string, unknown>;
  return {
    productId:
      typeof item.productId === "string" ? item.productId : MAIN_PRODUCT_ID,
    name: typeof item.name === "string" ? item.name : "Telur Ayam Negeri",
    unitType: item.unitType === "crate" ? "crate" : "kg",
    qty: typeof item.qty === "number" ? item.qty : 0,
    weightKg: typeof item.weightKg === "number" ? roundKg(item.weightKg) : 0,
    unitPrice:
      typeof item.unitPrice === "number" ? Math.round(item.unitPrice) : 0,
    costPerKgAtSale:
      typeof item.costPerKgAtSale === "number"
        ? Math.round(item.costPerKgAtSale)
        : 0,
    subtotal: typeof item.subtotal === "number" ? Math.round(item.subtotal) : 0,
  };
}

function parseDeliveryAddress(raw: unknown): DeliveryAddress | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const address = typeof obj.address === "string" ? obj.address.trim() : "";
  if (!address) {
    return undefined;
  }
  const result: DeliveryAddress = {
    address,
    recipientPhone:
      typeof obj.recipientPhone === "string" ? obj.recipientPhone.trim() : "",
  };
  if (typeof obj.landmark === "string" && obj.landmark.trim()) {
    result.landmark = obj.landmark.trim();
  }
  if (typeof obj.notes === "string" && obj.notes.trim()) {
    result.notes = obj.notes.trim();
  }
  return result;
}

export function parseOrder(id: string, data: Record<string, unknown>): Order {
  const channel: OrderChannel =
    data.channel === "kios_pos" ? "kios_pos" : "online";
  const rawDelivery = String(data.deliveryMethod ?? "walk_in");
  const deliveryMethod: DeliveryMethod =
    rawDelivery === "pickup" || rawDelivery === "delivery"
      ? rawDelivery
      : "walk_in";
  const rawPayment = String(data.paymentMethod ?? "cash");
  const paymentMethod: PaymentMethod =
    rawPayment === "transfer" ||
    rawPayment === "qris_store" ||
    rawPayment === "cod"
      ? rawPayment
      : "cash";
  const rawPayStatus = String(data.paymentStatus ?? "pending");
  const paymentStatus: PaymentStatus =
    rawPayStatus === "paid" || rawPayStatus === "voided"
      ? rawPayStatus
      : "pending";
  const rawOrderStatus = String(data.orderStatus ?? "confirmed");
  const validStatuses: OrderStatus[] = [
    "confirmed",
    "processing",
    "ready",
    "out_for_delivery",
    "completed",
    "cancelled",
  ];
  const orderStatus: OrderStatus = validStatuses.includes(
    rawOrderStatus as OrderStatus,
  )
    ? (rawOrderStatus as OrderStatus)
    : "confirmed";

  const itemsRaw = Array.isArray(data.items) ? data.items : [];

  const order: Order = {
    id,
    orderNumber:
      typeof data.orderNumber === "string" ? data.orderNumber : id,
    channel,
    customerId: typeof data.customerId === "string" ? data.customerId : "",
    customerName:
      typeof data.customerName === "string"
        ? data.customerName
        : "Pelanggan Kios",
    customerPhone:
      typeof data.customerPhone === "string" ? data.customerPhone : "",
    items: itemsRaw.map(parseOrderItem),
    totalWeightKg:
      typeof data.totalWeightKg === "number" ? roundKg(data.totalWeightKg) : 0,
    subtotalAmount:
      typeof data.subtotalAmount === "number"
        ? Math.round(data.subtotalAmount)
        : 0,
    totalCogs:
      typeof data.totalCogs === "number" ? Math.round(data.totalCogs) : 0,
    deliveryFee:
      typeof data.deliveryFee === "number" ? Math.round(data.deliveryFee) : 0,
    totalAmount:
      typeof data.totalAmount === "number" ? Math.round(data.totalAmount) : 0,
    deliveryMethod,
    paymentMethod,
    paymentStatus,
    orderStatus,
    createdAt: toIsoDateString(data.createdAt),
    updatedAt: toIsoDateString(data.updatedAt),
  };

  const deliveryAddress = parseDeliveryAddress(data.deliveryAddress);
  if (deliveryAddress) {
    order.deliveryAddress = deliveryAddress;
  }
  if (typeof data.cashierId === "string" && data.cashierId) {
    order.cashierId = data.cashierId;
  }
  if (typeof data.receiptId === "string" && data.receiptId) {
    order.receiptId = data.receiptId;
  }
  if (typeof data.voidReason === "string" && data.voidReason) {
    order.voidReason = data.voidReason;
  }
  if (typeof data.voidedBy === "string" && data.voidedBy) {
    order.voidedBy = data.voidedBy;
  }

  return order;
}

export function subscribeOrders(
  maxItems: number,
  onData: (orders: Order[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeOrders(maxItems, onData);
  }
  const db = getFirebaseDb();
  const ordersQuery = query(
    collection(db, "orders"),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );

  return onSnapshot(
    ordersQuery,
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      const orders = snapshot.docs.map((item) =>
        parseOrder(item.id, item.data() as Record<string, unknown>),
      );
      onData(orders);
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(
        new Error(error.message || "Gagal memuat daftar pesanan terkini."),
      );
    },
  );
}

export function subscribeOrdersForWibDate(
  dateKey: string,
  onData: (orders: Order[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeOrdersForWibDate(dateKey, onData);
  }
  const bounds = getWibDayIsoBounds(dateKey);
  if (!bounds) {
    onError(new Error("Tanggal laporan tidak valid."));
    return () => {};
  }

  const db = getFirebaseDb();
  const dailyOrdersQuery = query(
    collection(db, "orders"),
    where("createdAt", ">=", bounds.startIso),
    where("createdAt", "<=", bounds.endIso),
    orderBy("createdAt", "desc"),
  );

  return onSnapshot(
    dailyOrdersQuery,
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      const orders = snapshot.docs.map((item) =>
        parseOrder(item.id, item.data() as Record<string, unknown>),
      );
      onData(orders);
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(
        new Error(error.message || "Gagal memuat transaksi hari ini."),
      );
    },
  );
}

export function subscribeCustomerOrders(
  customerId: string,
  maxItems: number,
  onData: (orders: Order[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  if (isDemoSessionActive()) {
    return demoSubscribeCustomerOrders(customerId, maxItems, onData);
  }
  const db = getFirebaseDb();
  const customerOrdersQuery = query(
    collection(db, "orders"),
    where("customerId", "==", customerId),
    orderBy("createdAt", "desc"),
    limit(maxItems),
  );

  return onSnapshot(
    customerOrdersQuery,
    (snapshot) => {
      if (!snapshot.metadata.fromCache) {
        reportFirestoreSyncHealthy();
      }
      const orders = snapshot.docs.map((item) =>
        parseOrder(item.id, item.data() as Record<string, unknown>),
      );
      onData(orders);
    },
    (error) => {
      reportFirestoreSyncError(error);
      onError(
        new Error(error.message || "Gagal memuat riwayat pesanan Anda."),
      );
    },
  );
}

export interface CreatePosTransactionInput {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  unitType: UnitType;
  quantity: number;
  paymentMethod: "cash" | "transfer" | "qris_store";
  cashReceived?: number;
  customerName?: string;
  customerPhone?: string;
}

export interface CreatePosTransactionResult {
  order: Order;
  receipt: Receipt;
  cashReceived: number;
  cashChange: number;
  stockAfterKg: number;
}

export async function createPosTransaction(
  input: CreatePosTransactionInput,
): Promise<CreatePosTransactionResult> {
  if (isDemoSessionActive()) {
    return demoCreatePosTransaction(input);
  }
  if (!isStaffRole(input.actor.role)) {
    throw new Error("Hanya staf aktif yang dapat mencatat transaksi kasir kios.");
  }

  const parsed = posCheckoutSchema.safeParse({
    unitType: input.unitType,
    quantity: input.quantity,
    paymentMethod: input.paymentMethod,
    cashReceived: input.cashReceived,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
  });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Input transaksi kasir tidak valid.",
    );
  }

  const normalizedPhone = parsed.data.customerPhone?.trim()
    ? normalizeIndonesianPhone(parsed.data.customerPhone)
    : "";
  const customerName = parsed.data.customerName?.trim() || "Pelanggan Kios";

  const db = getFirebaseDb();
  const productRef = doc(db, "products", MAIN_PRODUCT_ID);
  const orderRef = doc(collection(db, "orders"));
  const receiptRef = doc(collection(db, "receipts"));
  const stockLogRef = doc(collection(db, "stock_logs"));

  const now = new Date();
  const nowIso = now.toISOString();
  const { dailyId, dailyKey, monthlyId, monthlyKey } = getPeriodKeys(now);
  const dailySummaryRef = doc(db, "sales_summaries", dailyId);
  const monthlySummaryRef = doc(db, "sales_summaries", monthlyId);

  const orderNumber = generateOrderNumber(now);
  const receiptNumber = generateReceiptNumber(now);
  const accessToken = generateReceiptAccessToken();

  return runTransaction(db, async (tx) => {
    const productSnap = await tx.get(productRef);
    if (!productSnap.exists()) {
      throw new Error(
        "Data produk utama belum tersedia.",
      );
    }

    const product = parseProductDoc(
      productSnap.id,
      productSnap.data() as Record<string, unknown>,
    );

    if (!product.isAvailable) {
      throw new Error(
        "Produk sedang ditandai tidak tersedia. Aktifkan ketersediaan di menu Stok terlebih dahulu.",
      );
    }

    const eligibility = canPurchaseUnit(
      product.stockInKg,
      parsed.data.unitType,
      parsed.data.quantity,
      product.crateWeightKg,
    );
    if (!eligibility.ok) {
      throw new Error(eligibility.reason ?? "Stok tidak mencukupi.");
    }

    const pricing = calculateItemSubtotal({
      unitType: parsed.data.unitType,
      quantity: parsed.data.quantity,
      pricePerKg: product.pricePerKg,
      pricePerCrate: product.pricePerCrate,
      crateWeightKg: product.crateWeightKg,
      costPerKg: product.latestCostPerKg,
    });

    const totalAmount = pricing.subtotal;
    const cashReceived =
      parsed.data.paymentMethod === "cash"
        ? (parsed.data.cashReceived ?? totalAmount)
        : totalAmount;

    let cashChange = 0;
    if (parsed.data.paymentMethod === "cash") {
      const cashResult = calculateCashChange(totalAmount, cashReceived);
      if (!cashResult.isSufficient) {
        throw new Error(
          `Uang tunai kurang Rp ${new Intl.NumberFormat("id-ID").format(cashResult.shortage)} dari total belanja.`,
        );
      }
      cashChange = cashResult.change;
    }

    const stockBeforeKg = product.stockInKg;
    const stockAfterKg = roundKg(stockBeforeKg - pricing.weightKg);

    const normalizedQty =
      parsed.data.unitType === "kg" ? pricing.weightKg : parsed.data.quantity;

    const item: OrderItem = {
      productId: product.id,
      name: product.name,
      unitType: parsed.data.unitType,
      qty: normalizedQty,
      weightKg: pricing.weightKg,
      unitPrice: pricing.unitPrice,
      costPerKgAtSale: product.latestCostPerKg,
      subtotal: pricing.subtotal,
    };

    const orderDoc: Order = {
      id: orderRef.id,
      orderNumber,
      channel: "kios_pos",
      customerId: "",
      customerName,
      customerPhone: normalizedPhone,
      items: [item],
      totalWeightKg: pricing.weightKg,
      subtotalAmount: pricing.subtotal,
      totalCogs: pricing.cogs,
      deliveryFee: 0,
      totalAmount,
      deliveryMethod: "walk_in",
      paymentMethod: parsed.data.paymentMethod,
      paymentStatus: "paid",
      orderStatus: "completed",
      cashierId: input.actor.id,
      receiptId: receiptRef.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const receiptDoc: Receipt = {
      id: receiptRef.id,
      receiptNumber,
      orderId: orderRef.id,
      customerId: "",
      accessToken,
      channel: "kios_pos",
      customerName,
      customerPhone: normalizedPhone,
      itemsSnapshot: [item],
      totalWeightKg: pricing.weightKg,
      deliveryFee: 0,
      totalAmount,
      paymentMethod: parsed.data.paymentMethod,
      paymentStatus: "paid",
      issuedBy: input.actor.name || input.actor.role,
      sentToCustomer: false,
      createdAt: nowIso,
    };

    tx.update(productRef, {
      stockInKg: stockAfterKg,
      updatedAt: nowIso,
    });

    tx.set(orderRef, orderDoc);
    tx.set(receiptRef, receiptDoc);

    tx.set(stockLogRef, {
      id: stockLogRef.id,
      productId: product.id,
      productName: product.name,
      type: "OUT_SALE_KIOS",
      unitInput: parsed.data.unitType,
      quantityInput: normalizedQty,
      costPerKg: product.latestCostPerKg,
      stockBeforeKg,
      changeKg: -pricing.weightKg,
      stockAfterKg,
      referenceOrderId: orderRef.id,
      note: `Penjualan kasir kios (${orderNumber})`,
      actorId: input.actor.id,
      actorName: input.actor.name || input.actor.role,
      createdAt: nowIso,
    });

    const delta = buildSalesSummaryDelta(orderDoc, 1);
    const summaryUpdate = {
      totalRevenue: increment(delta.totalRevenue),
      totalCogs: increment(delta.totalCogs),
      grossProfit: increment(delta.grossProfit),
      totalDamagedKg: increment(0),
      totalDamageLoss: increment(0),
      netProfitAfterDamage: increment(delta.netProfitAfterDamage),
      totalOrders: increment(delta.totalOrders),
      totalKgSold: increment(delta.totalKgSold),
      kiosRevenue: increment(delta.kiosRevenue),
      onlineRevenue: increment(delta.onlineRevenue),
      breakdownByPaymentMethod: {
        [delta.paymentMethod]: increment(delta.paymentAmountDelta),
      },
      updatedAt: nowIso,
    };

    tx.set(
      dailySummaryRef,
      {
        id: dailyId,
        periodType: "daily",
        periodKey: dailyKey,
        ...summaryUpdate,
      },
      { merge: true },
    );

    tx.set(
      monthlySummaryRef,
      {
        id: monthlyId,
        periodType: "monthly",
        periodKey: monthlyKey,
        ...summaryUpdate,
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
        message: `Stok ${product.name} tersisa ${formatStockDisplay(stockAfterKg, product.crateWeightKg)} setelah transaksi ${orderNumber}.`,
        referenceId: product.id,
        isRead: false,
        createdAt: nowIso,
      });
    }

    return {
      order: orderDoc,
      receipt: receiptDoc,
      cashReceived,
      cashChange,
      stockAfterKg,
    };
  });
}

export interface CreateOnlineOrderInput {
  actor: Pick<UserProfile, "id" | "name" | "phone" | "role">;
  unitType: UnitType;
  quantity: number;
  deliveryMethod: "pickup" | "delivery";
  paymentMethod: "cod" | "transfer" | "qris_store";
  customerName: string;
  customerPhone: string;
  address?: string;
  landmark?: string;
  notes?: string;
  recipientPhone?: string;
}

export interface CreateOnlineOrderResult {
  order: Order;
  receipt: Receipt;
}

export async function createOnlineOrder(
  input: CreateOnlineOrderInput,
): Promise<CreateOnlineOrderResult> {
  if (isDemoSessionActive()) {
    return demoCreateOnlineOrder(input);
  }
  if (!canPlaceOnlineOrder(input.actor.role)) {
    throw new Error(
      "Akun Karyawan tidak dapat membuat pesanan online pembeli. Gunakan Menu Kasir Kios.",
    );
  }

  const parsed = onlineOrderSchema.safeParse({
    unitType: input.unitType,
    quantity: input.quantity,
    deliveryMethod: input.deliveryMethod,
    paymentMethod: input.paymentMethod,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    address: input.address,
    landmark: input.landmark,
    notes: input.notes,
    recipientPhone: input.recipientPhone,
  });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Data pesanan online tidak valid.",
    );
  }

  const normalizedCustomerPhone = normalizeIndonesianPhone(
    parsed.data.customerPhone,
  );
  const normalizedRecipientPhone =
    parsed.data.deliveryMethod === "delivery"
      ? normalizeIndonesianPhone(
          parsed.data.recipientPhone?.trim() || parsed.data.customerPhone,
        )
      : "";

  const db = getFirebaseDb();
  const productRef = doc(db, "products", MAIN_PRODUCT_ID);
  const settingsRef = doc(db, "settings", STORE_SETTINGS_DOC_ID);
  const orderRef = doc(collection(db, "orders"));
  const receiptRef = doc(collection(db, "receipts"));
  const stockLogRef = doc(collection(db, "stock_logs"));
  const newOrderNotifRef = doc(collection(db, "notifications"));

  const now = new Date();
  const nowIso = now.toISOString();
  const orderNumber = generateOrderNumber(now);
  const receiptNumber = generateReceiptNumber(now);
  const accessToken = generateReceiptAccessToken();

  return runTransaction(db, async (tx) => {
    const [productSnap, settingsSnap] = await Promise.all([
      tx.get(productRef),
      tx.get(settingsRef),
    ]);

    if (!productSnap.exists()) {
      throw new Error(
        "Produk utama belum tersedia di sistem. Hubungi toko melalui WhatsApp.",
      );
    }

    const product = parseProductDoc(
      productSnap.id,
      productSnap.data() as Record<string, unknown>,
    );

    if (!product.isAvailable) {
      throw new Error(
        "Pemesanan online untuk Telur Ayam Negeri sedang ditutup sementara.",
      );
    }

    const eligibility = canPurchaseUnit(
      product.stockInKg,
      parsed.data.unitType,
      parsed.data.quantity,
      product.crateWeightKg,
    );
    if (!eligibility.ok) {
      throw new Error(eligibility.reason ?? "Stok telur tidak mencukupi.");
    }

    const settings = settingsSnap.exists()
      ? parseStoreSettings(
          settingsSnap.id,
          settingsSnap.data() as Record<string, unknown>,
        )
      : FALLBACK_STORE_SETTINGS;

    const pricing = calculateItemSubtotal({
      unitType: parsed.data.unitType,
      quantity: parsed.data.quantity,
      pricePerKg: product.pricePerKg,
      pricePerCrate: product.pricePerCrate,
      crateWeightKg: product.crateWeightKg,
      costPerKg: product.latestCostPerKg,
    });

    const deliveryFee = calculateDeliveryFee({
      deliveryMethod: parsed.data.deliveryMethod,
      totalWeightKg: pricing.weightKg,
      defaultDeliveryFee: settings.defaultDeliveryFee,
      freeDeliveryMinKg: settings.freeDeliveryMinKg,
    });

    const totalAmount = pricing.subtotal + deliveryFee;
    const stockBeforeKg = product.stockInKg;
    const stockAfterKg = roundKg(stockBeforeKg - pricing.weightKg);

    const normalizedQty =
      parsed.data.unitType === "kg" ? pricing.weightKg : parsed.data.quantity;

    const item: OrderItem = {
      productId: product.id,
      name: product.name,
      unitType: parsed.data.unitType,
      qty: normalizedQty,
      weightKg: pricing.weightKg,
      unitPrice: pricing.unitPrice,
      costPerKgAtSale: product.latestCostPerKg,
      subtotal: pricing.subtotal,
    };

    const orderDoc: Order = {
      id: orderRef.id,
      orderNumber,
      channel: "online",
      customerId: input.actor.id,
      customerName: parsed.data.customerName.trim(),
      customerPhone: normalizedCustomerPhone,
      items: [item],
      totalWeightKg: pricing.weightKg,
      subtotalAmount: pricing.subtotal,
      totalCogs: pricing.cogs,
      deliveryFee,
      totalAmount,
      deliveryMethod: parsed.data.deliveryMethod,
      paymentMethod: parsed.data.paymentMethod,
      paymentStatus: "pending",
      orderStatus: "confirmed",
      receiptId: receiptRef.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (parsed.data.deliveryMethod === "delivery" && parsed.data.address) {
      const deliveryAddress: DeliveryAddress = {
        address: parsed.data.address.trim(),
        recipientPhone: normalizedRecipientPhone,
      };
      if (parsed.data.landmark?.trim()) {
        deliveryAddress.landmark = parsed.data.landmark.trim();
      }
      if (parsed.data.notes?.trim()) {
        deliveryAddress.notes = parsed.data.notes.trim();
      }
      orderDoc.deliveryAddress = deliveryAddress;
    }

    const receiptDoc: Receipt = {
      id: receiptRef.id,
      receiptNumber,
      orderId: orderRef.id,
      customerId: input.actor.id,
      accessToken,
      channel: "online",
      customerName: parsed.data.customerName.trim(),
      customerPhone: normalizedCustomerPhone,
      itemsSnapshot: [item],
      totalWeightKg: pricing.weightKg,
      deliveryFee,
      totalAmount,
      paymentMethod: parsed.data.paymentMethod,
      paymentStatus: "pending",
      issuedBy: "Pesanan Online",
      sentToCustomer: false,
      createdAt: nowIso,
    };

    tx.update(productRef, {
      stockInKg: stockAfterKg,
      updatedAt: nowIso,
    });

    tx.set(orderRef, orderDoc);
    tx.set(receiptRef, receiptDoc);

    tx.set(stockLogRef, {
      id: stockLogRef.id,
      productId: product.id,
      productName: product.name,
      type: "OUT_SALE_ONLINE",
      unitInput: parsed.data.unitType,
      quantityInput: normalizedQty,
      costPerKg: product.latestCostPerKg,
      stockBeforeKg,
      changeKg: -pricing.weightKg,
      stockAfterKg,
      referenceOrderId: orderRef.id,
      note: `Pesanan online (${orderNumber})`,
      actorId: input.actor.id,
      actorName: parsed.data.customerName.trim(),
      createdAt: nowIso,
    });

    tx.set(newOrderNotifRef, {
      id: newOrderNotifRef.id,
      recipientRole: "staff",
      type: "new_order",
      title: "Pesanan Online Baru",
      message: `${orderDoc.customerName} memesan ${item.qty} ${item.unitType === "crate" ? "peti" : "kg"} (${orderNumber}).`,
      referenceId: orderRef.id,
      isRead: false,
      createdAt: nowIso,
    });

    if (isLowStock(stockAfterKg, product.minStockThresholdKg)) {
      const lowStockNotifRef = doc(collection(db, "notifications"));
      tx.set(lowStockNotifRef, {
        id: lowStockNotifRef.id,
        recipientRole: "staff",
        type: "low_stock",
        title: "Stok Telur Menipis",
        message: `Stok ${product.name} tersisa ${formatStockDisplay(stockAfterKg, product.crateWeightKg)} setelah pesanan ${orderNumber}.`,
        referenceId: product.id,
        isRead: false,
        createdAt: nowIso,
      });
    }

    return { order: orderDoc, receipt: receiptDoc };
  });
}

export interface UpdateOrderProgressInput {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  orderId: string;
  nextOrderStatus?: OrderStatus;
  markAsPaid?: boolean;
}

export async function updateOrderProgress({
  actor,
  orderId,
  nextOrderStatus,
  markAsPaid = false,
}: UpdateOrderProgressInput): Promise<Order> {
  if (isDemoSessionActive()) {
    return demoUpdateOrderProgress({
      actor,
      orderId,
      nextOrderStatus,
      markAsPaid,
    });
  }
  if (!isStaffRole(actor.role)) {
    throw new Error("Hanya staf aktif yang dapat memperbarui status pesanan.");
  }

  if (nextOrderStatus === "cancelled") {
    throw new Error(
      "Gunakan menu Batalkan Transaksi khusus Owner atau Admin untuk membatalkan pesanan.",
    );
  }

  const db = getFirebaseDb();
  const orderRef = doc(db, "orders", orderId);
  const nowIso = new Date().toISOString();

  return runTransaction(db, async (tx) => {
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists()) {
      throw new Error("Pesanan tidak ditemukan.");
    }

    const before = parseOrder(
      orderSnap.id,
      orderSnap.data() as Record<string, unknown>,
    );

    if (
      before.orderStatus === "cancelled" ||
      before.paymentStatus === "voided"
    ) {
      throw new Error("Pesanan yang telah dibatalkan tidak dapat diubah lagi.");
    }

    if (before.orderStatus === "completed" && before.paymentStatus === "paid") {
      throw new Error("Pesanan ini sudah selesai dan lunas.");
    }

    const receiptRef = before.receiptId
      ? doc(db, "receipts", before.receiptId)
      : null;
    const receiptSnap = receiptRef ? await tx.get(receiptRef) : null;

    const targetOrderStatus: OrderStatus =
      nextOrderStatus ?? before.orderStatus;
    const targetPaymentStatus: PaymentStatus =
      markAsPaid || before.paymentStatus === "paid" ? "paid" : "pending";

    if (targetOrderStatus !== before.orderStatus) {
      const allowedNext = getAllowedNextStatuses(before);
      if (!allowedNext.includes(targetOrderStatus)) {
        throw new Error(
          `Perubahan status dari "${getOrderStatusLabel(before.orderStatus)}" ke "${getOrderStatusLabel(targetOrderStatus)}" tidak diizinkan.`,
        );
      }
    }

    if (targetOrderStatus === "completed" && targetPaymentStatus !== "paid") {
      throw new Error(
        "Pesanan tidak dapat ditandai Selesai sebelum pembayaran dilunasi.",
      );
    }

    const transitionedToPaid =
      before.paymentStatus !== "paid" && targetPaymentStatus === "paid";

    if (targetOrderStatus === before.orderStatus && !transitionedToPaid) {
      throw new Error("Tidak ada perubahan status atau pembayaran pada pesanan ini.");
    }

    tx.update(orderRef, {
      orderStatus: targetOrderStatus,
      paymentStatus: targetPaymentStatus,
      updatedAt: nowIso,
    });

    if (receiptRef && receiptSnap?.exists() && transitionedToPaid) {
      tx.update(receiptRef, {
        paymentStatus: "paid",
      });
    }

    if (transitionedToPaid) {
      const orderDate = new Date(before.createdAt);
      const { dailyId, dailyKey, monthlyId, monthlyKey } = getPeriodKeys(
        Number.isNaN(orderDate.getTime()) ? new Date() : orderDate,
      );
      const dailySummaryRef = doc(db, "sales_summaries", dailyId);
      const monthlySummaryRef = doc(db, "sales_summaries", monthlyId);
      const delta = buildSalesSummaryDelta(before, 1);

      const summaryUpdate = {
        totalRevenue: increment(delta.totalRevenue),
        totalCogs: increment(delta.totalCogs),
        grossProfit: increment(delta.grossProfit),
        totalDamagedKg: increment(0),
        totalDamageLoss: increment(0),
        netProfitAfterDamage: increment(delta.netProfitAfterDamage),
        totalOrders: increment(delta.totalOrders),
        totalKgSold: increment(delta.totalKgSold),
        kiosRevenue: increment(delta.kiosRevenue),
        onlineRevenue: increment(delta.onlineRevenue),
        breakdownByPaymentMethod: {
          [delta.paymentMethod]: increment(delta.paymentAmountDelta),
        },
        updatedAt: nowIso,
      };

      tx.set(
        dailySummaryRef,
        {
          id: dailyId,
          periodType: "daily",
          periodKey: dailyKey,
          ...summaryUpdate,
        },
        { merge: true },
      );

      tx.set(
        monthlySummaryRef,
        {
          id: monthlyId,
          periodType: "monthly",
          periodKey: monthlyKey,
          ...summaryUpdate,
        },
        { merge: true },
      );
    }

    if (before.channel === "online" && before.customerId) {
      const notifRef = doc(collection(db, "notifications"));
      tx.set(notifRef, {
        id: notifRef.id,
        recipientId: before.customerId,
        recipientRole: "customer",
        type: "order_status",
        title: `Status Pesanan ${before.orderNumber}`,
        message:
          targetOrderStatus === "completed"
            ? "Pesanan Anda telah selesai dan pembayaran lunas. Terima kasih."
            : targetOrderStatus === "out_for_delivery"
              ? "Pesanan Anda sedang dalam perjalanan pengantaran kurir."
              : targetOrderStatus === "ready"
                ? "Pesanan Anda sudah siap diambil di kios."
                : transitionedToPaid
                  ? "Pembayaran Anda telah dikonfirmasi lunas oleh toko."
                  : "Pesanan Anda sedang diproses oleh tim kios.",
        referenceId: before.id,
        isRead: false,
        createdAt: nowIso,
      });
    }

    return {
      ...before,
      orderStatus: targetOrderStatus,
      paymentStatus: targetPaymentStatus,
      updatedAt: nowIso,
    };
  });
}

export interface AdjustOrderDeliveryFeeInput {
  actor: Pick<UserProfile, "id" | "role">;
  orderId: string;
  deliveryFee: number;
  reason: string;
}

export async function adjustOrderDeliveryFee({
  actor,
  orderId,
  deliveryFee,
  reason,
}: AdjustOrderDeliveryFeeInput): Promise<Order> {
  if (isDemoSessionActive()) {
    return demoAdjustOrderDeliveryFee({ actor, orderId, deliveryFee, reason });
  }
  const parsed = adjustDeliveryFeeSchema.safeParse({ deliveryFee, reason });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Data penyesuaian ongkos kirim tidak valid.",
    );
  }

  const db = getFirebaseDb();
  const orderRef = doc(db, "orders", orderId);
  const settingsRef = doc(db, "settings", STORE_SETTINGS_DOC_ID);
  const auditRef = doc(collection(db, "audit_logs"));
  const nowIso = new Date().toISOString();

  return runTransaction(db, async (tx) => {
    const [orderSnap, settingsSnap] = await Promise.all([
      tx.get(orderRef),
      tx.get(settingsRef),
    ]);

    if (!orderSnap.exists()) {
      throw new Error("Pesanan tidak ditemukan.");
    }

    const before = parseOrder(
      orderSnap.id,
      orderSnap.data() as Record<string, unknown>,
    );
    const settings = settingsSnap.exists()
      ? parseStoreSettings(
          settingsSnap.id,
          settingsSnap.data() as Record<string, unknown>,
        )
      : FALLBACK_STORE_SETTINGS;

    if (
      !canAdjustDeliveryFee(
        actor.role,
        before,
        settings.allowManualDeliveryFee,
      )
    ) {
      throw new Error(
        "Ongkos kirim tidak dapat diubah pada status atau peran saat ini.",
      );
    }

    const receiptRef = before.receiptId
      ? doc(db, "receipts", before.receiptId)
      : null;
    const receiptSnap = receiptRef ? await tx.get(receiptRef) : null;

    const nextFee = Math.round(parsed.data.deliveryFee);
    const nextTotal = before.subtotalAmount + nextFee;

    tx.update(orderRef, {
      deliveryFee: nextFee,
      totalAmount: nextTotal,
      updatedAt: nowIso,
    });

    if (receiptRef && receiptSnap?.exists()) {
      tx.update(receiptRef, {
        deliveryFee: nextFee,
        totalAmount: nextTotal,
      });
    }

    tx.set(auditRef, {
      id: auditRef.id,
      actorId: actor.id,
      actorRole: actor.role,
      action: "ADJUST_DELIVERY_FEE",
      targetCollection: "orders",
      targetId: before.id,
      beforeData: {
        orderNumber: before.orderNumber,
        deliveryFee: before.deliveryFee,
        totalAmount: before.totalAmount,
      },
      afterData: {
        orderNumber: before.orderNumber,
        deliveryFee: nextFee,
        totalAmount: nextTotal,
      },
      reason: parsed.data.reason.trim(),
      createdAt: nowIso,
    });

    return {
      ...before,
      deliveryFee: nextFee,
      totalAmount: nextTotal,
      updatedAt: nowIso,
    };
  });
}

export interface VoidOrderInput {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  orderId: string;
  reason: string;
}

export async function voidOrderTransaction({
  actor,
  orderId,
  reason,
}: VoidOrderInput): Promise<Order> {
  if (isDemoSessionActive()) {
    return demoVoidOrderTransaction({ actor, orderId, reason });
  }
  if (!canVoidTransactions(actor.role)) {
    throw new Error(
      "Hanya Owner dan Admin yang berwenang membatalkan transaksi.",
    );
  }

  const parsed = voidOrderSchema.safeParse({ reason });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Alasan pembatalan tidak valid.",
    );
  }

  const db = getFirebaseDb();
  const orderRef = doc(db, "orders", orderId);
  const productRef = doc(db, "products", MAIN_PRODUCT_ID);
  const stockLogRef = doc(collection(db, "stock_logs"));
  const auditRef = doc(collection(db, "audit_logs"));
  const nowIso = new Date().toISOString();

  return runTransaction(db, async (tx) => {
    const [orderSnap, productSnap] = await Promise.all([
      tx.get(orderRef),
      tx.get(productRef),
    ]);

    if (!orderSnap.exists()) {
      throw new Error("Transaksi atau pesanan tidak ditemukan.");
    }
    if (!productSnap.exists()) {
      throw new Error("Data produk utama tidak ditemukan untuk pengembalian stok.");
    }

    const before = parseOrder(
      orderSnap.id,
      orderSnap.data() as Record<string, unknown>,
    );
    if (!canVoidOrder(actor.role, before)) {
      throw new Error("Transaksi ini sudah dibatalkan sebelumnya.");
    }

    const receiptRef = before.receiptId
      ? doc(db, "receipts", before.receiptId)
      : null;
    const receiptSnap = receiptRef ? await tx.get(receiptRef) : null;

    const product = parseProductDoc(
      productSnap.id,
      productSnap.data() as Record<string, unknown>,
    );

    const stockBeforeKg = product.stockInKg;
    const restoredKg = roundKg(before.totalWeightKg);
    const stockAfterKg = roundKg(stockBeforeKg + restoredKg);
    const cleanReason = parsed.data.reason.trim();

    tx.update(productRef, {
      stockInKg: stockAfterKg,
      updatedAt: nowIso,
    });

    tx.update(orderRef, {
      orderStatus: "cancelled",
      paymentStatus: "voided",
      voidReason: cleanReason,
      voidedBy: actor.id,
      updatedAt: nowIso,
    });

    if (receiptRef && receiptSnap?.exists()) {
      tx.update(receiptRef, {
        paymentStatus: "voided",
      });
    }

    tx.set(stockLogRef, {
      id: stockLogRef.id,
      productId: product.id,
      productName: product.name,
      type: "ADJUSTMENT",
      unitInput: "kg",
      quantityInput: restoredKg,
      stockBeforeKg,
      changeKg: restoredKg,
      stockAfterKg,
      referenceOrderId: before.id,
      note: `Pembatalan ${before.orderNumber}: ${cleanReason}`,
      actorId: actor.id,
      actorName: actor.name || actor.role,
      createdAt: nowIso,
    });

    if (before.paymentStatus === "paid") {
      const orderDate = new Date(before.createdAt);
      const { dailyId, dailyKey, monthlyId, monthlyKey } = getPeriodKeys(
        Number.isNaN(orderDate.getTime()) ? new Date() : orderDate,
      );
      const dailySummaryRef = doc(db, "sales_summaries", dailyId);
      const monthlySummaryRef = doc(db, "sales_summaries", monthlyId);
      const delta = buildSalesSummaryDelta(before, -1);

      const summaryCorrection = {
        totalRevenue: increment(delta.totalRevenue),
        totalCogs: increment(delta.totalCogs),
        grossProfit: increment(delta.grossProfit),
        totalDamagedKg: increment(0),
        totalDamageLoss: increment(0),
        netProfitAfterDamage: increment(delta.netProfitAfterDamage),
        totalOrders: increment(delta.totalOrders),
        totalKgSold: increment(delta.totalKgSold),
        kiosRevenue: increment(delta.kiosRevenue),
        onlineRevenue: increment(delta.onlineRevenue),
        breakdownByPaymentMethod: {
          [delta.paymentMethod]: increment(delta.paymentAmountDelta),
        },
        updatedAt: nowIso,
      };

      tx.set(
        dailySummaryRef,
        {
          id: dailyId,
          periodType: "daily",
          periodKey: dailyKey,
          ...summaryCorrection,
        },
        { merge: true },
      );

      tx.set(
        monthlySummaryRef,
        {
          id: monthlyId,
          periodType: "monthly",
          periodKey: monthlyKey,
          ...summaryCorrection,
        },
        { merge: true },
      );
    }

    tx.set(auditRef, {
      id: auditRef.id,
      actorId: actor.id,
      actorRole: actor.role,
      action: "VOID_ORDER",
      targetCollection: "orders",
      targetId: before.id,
      beforeData: {
        orderNumber: before.orderNumber,
        channel: before.channel,
        orderStatus: before.orderStatus,
        paymentStatus: before.paymentStatus,
        totalAmount: before.totalAmount,
        totalWeightKg: before.totalWeightKg,
      },
      afterData: {
        orderStatus: "cancelled",
        paymentStatus: "voided",
        restoredStockKg: restoredKg,
      },
      reason: cleanReason,
      createdAt: nowIso,
    });

    if (before.channel === "online" && before.customerId) {
      const notifRef = doc(collection(db, "notifications"));
      tx.set(notifRef, {
        id: notifRef.id,
        recipientId: before.customerId,
        recipientRole: "customer",
        type: "order_status",
        title: `Pesanan ${before.orderNumber} Dibatalkan`,
        message: `Pesanan Anda dibatalkan oleh pengelola toko. Alasan: ${cleanReason}`,
        referenceId: before.id,
        isRead: false,
        createdAt: nowIso,
      });
    }

    return {
      ...before,
      orderStatus: "cancelled",
      paymentStatus: "voided",
      voidReason: cleanReason,
      voidedBy: actor.id,
      updatedAt: nowIso,
    };
  });
}
