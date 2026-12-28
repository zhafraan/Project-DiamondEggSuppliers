"use client";

import { getMonthDateBounds, getPeriodKeys, getWibDayIsoBounds, shiftDateKey } from "@/lib/domain/date";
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
  aggregateSalesSummaries,
  createEmptySalesSummary,
  normalizePaymentBreakdown,
  validateCustomDateRange,
} from "@/lib/domain/reports";
import {
  canAdjustStockManually,
  canEditProductPrices,
  canEditStoreIdentityAndPolicies,
  canManageStoreSettings,
  canManageTargetUser,
  canPlaceOnlineOrder,
  canVoidTransactions,
  isStaffRole,
} from "@/lib/domain/roles";
import {
  CRATE_WEIGHT_KG,
  canPurchaseUnit,
  computeDamagedStockResult,
  computeRestockResult,
  computeStockAdjustmentResult,
  formatStockDisplay,
  isLowStock,
  roundKg,
} from "@/lib/domain/stock";
import {
  adjustDeliveryFeeSchema,
  completeCustomerProfileSchema,
  damagedStockInputSchema,
  onlineOrderSchema,
  posCheckoutSchema,
  restockInputSchema,
  stockAdjustmentInputSchema,
  updateProductPricingSchema,
  updateStoreSettingsAdminSchema,
  updateStoreSettingsOwnerSchema,
  voidOrderSchema,
} from "@/types/api";
import {
  MAIN_PRODUCT_ID,
  STORE_SETTINGS_DOC_ID,
  type AuditLog,
  type DeliveryAddress,
  type NotificationItem,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentStatus,
  type Product,
  type Receipt,
  type SalesSummary,
  type StockLog,
  type StoreSettings,
  type UnitType,
  type UserProfile,
  type UserRole,
} from "@/types/domain";

const DEMO_ROLE_STORAGE_KEY = "diamond_egg_ui_test_role_v1";
const DEMO_DB_STORAGE_KEY = "diamond_egg_ui_test_db_v2";

export type DemoRole = "owner" | "karyawan" | "customer";

export interface DemoDatabaseState {
  product: Product;
  storeSettings: StoreSettings;
  users: UserProfile[];
  orders: Order[];
  receipts: Receipt[];
  stockLogs: StockLog[];
  salesSummaries: Record<string, SalesSummary>;
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
}

type Listener = () => void;

let memoryRole: DemoRole | null = null;
let memoryRoleLoaded = false;
let memoryDb: DemoDatabaseState | null = null;
const roleListeners = new Set<Listener>();
const dbListeners = new Set<Listener>();

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function notifyRoleListeners(): void {
  for (const listener of roleListeners) {
    listener();
  }
}

function notifyDbListeners(): void {
  for (const listener of dbListeners) {
    listener();
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildSeedDatabase(now = new Date()): DemoDatabaseState {
  const nowIso = now.toISOString();
  const { dailyKey, monthlyKey } = getPeriodKeys(now);

  const hoursAgoIso = (hours: number) =>
    new Date(now.getTime() - hours * 60 * 60 * 1000).toISOString();

  const product: Product = {
    id: MAIN_PRODUCT_ID,
    name: "Telur Ayam Negeri",
    sku: "TELUR-NEGERI-01",
    stockInKg: 145.5,
    crateWeightKg: CRATE_WEIGHT_KG,
    pricePerKg: 28000,
    pricePerCrate: 270000,
    latestCostPerKg: 24500,
    minStockThresholdKg: 20,
    isAvailable: true,
    updatedAt: hoursAgoIso(1),
  };

  const storeSettings: StoreSettings = {
    id: STORE_SETTINGS_DOC_ID,
    storeName: "Diamond Egg Suppliers",
    storeAddress:
      "Gg. III, Mulyoharjo, Kec. Pemalang, Kabupaten Pemalang, Jawa Tengah 52313",
    storeWhatsapp: "6281200000000",
    defaultDeliveryFee: 10000,
    freeDeliveryMinKg: 20,
    allowManualDeliveryFee: true,
    bankName: "BCA",
    bankAccountNumber: "0000123456",
    bankAccountHolder: "Diamond Egg Suppliers",
    qrisImageUrl: "",
    bootstrapped: true,
    updatedAt: hoursAgoIso(6),
  };

  const users: UserProfile[] = [
    {
      id: "demo-owner",
      name: "Pemilik Toko",
      phone: "6281200000001",
      phoneCompleted: true,
      email: "owner@diamondegg.id",
      authProvider: "password",
      role: "owner",
      isActive: true,
      createdAt: hoursAgoIso(240),
      updatedAt: hoursAgoIso(6),
    },
    {
      id: "demo-admin",
      name: "Admin Toko",
      phone: "6281200000002",
      phoneCompleted: true,
      email: "admin@diamondegg.id",
      authProvider: "password",
      role: "admin",
      isActive: true,
      createdAt: hoursAgoIso(200),
      updatedAt: hoursAgoIso(12),
    },
    {
      id: "demo-karyawan",
      name: "Karyawan Kios",
      phone: "6281200000003",
      phoneCompleted: true,
      email: "karyawan@diamondegg.id",
      authProvider: "password",
      role: "karyawan",
      isActive: true,
      createdAt: hoursAgoIso(180),
      updatedAt: hoursAgoIso(4),
    },
    {
      id: "demo-customer",
      name: "Pelanggan",
      phone: "6281200000004",
      phoneCompleted: true,
      email: "pelanggan@diamondegg.id",
      authProvider: "google",
      role: "customer",
      isActive: true,
      createdAt: hoursAgoIso(72),
      updatedAt: hoursAgoIso(2),
    },
  ];

  const itemCrate1: OrderItem = {
    productId: MAIN_PRODUCT_ID,
    name: product.name,
    unitType: "crate",
    qty: 1,
    weightKg: 10,
    unitPrice: 270000,
    costPerKgAtSale: 24500,
    subtotal: 270000,
  };

  const itemKg3: OrderItem = {
    productId: MAIN_PRODUCT_ID,
    name: product.name,
    unitType: "kg",
    qty: 3,
    weightKg: 3,
    unitPrice: 28000,
    costPerKgAtSale: 24500,
    subtotal: 84000,
  };

  const itemKg5: OrderItem = {
    productId: MAIN_PRODUCT_ID,
    name: product.name,
    unitType: "kg",
    qty: 5,
    weightKg: 5,
    unitPrice: 28000,
    costPerKgAtSale: 24500,
    subtotal: 140000,
  };

  const itemCrate2: OrderItem = {
    productId: MAIN_PRODUCT_ID,
    name: product.name,
    unitType: "crate",
    qty: 2,
    weightKg: 20,
    unitPrice: 270000,
    costPerKgAtSale: 24500,
    subtotal: 540000,
  };

  const orders: Order[] = [
    {
      id: "demo-ord-1",
      orderNumber: `ORD-${dailyKey.replace(/-/g, "")}-1001`,
      channel: "online",
      customerId: "demo-customer",
      customerName: "Pelanggan",
      customerPhone: "6281200000004",
      items: [itemCrate1],
      totalWeightKg: 10,
      subtotalAmount: 270000,
      totalCogs: 245000,
      deliveryFee: 10000,
      totalAmount: 280000,
      deliveryMethod: "delivery",
      deliveryAddress: {
        address: "Jl. Melati Raya No. 12, Blok B",
        landmark: "Depan Balai Warga",
        notes: "Mohon hubungi saat tiba di lokasi",
        recipientPhone: "6281200000004",
      },
      paymentMethod: "cod",
      paymentStatus: "pending",
      orderStatus: "out_for_delivery",
      receiptId: "demo-rec-1",
      createdAt: hoursAgoIso(0.5),
      updatedAt: hoursAgoIso(0.25),
    },
    {
      id: "demo-ord-2",
      orderNumber: `ORD-${dailyKey.replace(/-/g, "")}-1002`,
      channel: "online",
      customerId: "demo-customer",
      customerName: "Pelanggan",
      customerPhone: "6281200000004",
      items: [itemKg3],
      totalWeightKg: 3,
      subtotalAmount: 84000,
      totalCogs: 73500,
      deliveryFee: 0,
      totalAmount: 84000,
      deliveryMethod: "pickup",
      paymentMethod: "transfer",
      paymentStatus: "pending",
      orderStatus: "confirmed",
      receiptId: "demo-rec-2",
      createdAt: hoursAgoIso(1.2),
      updatedAt: hoursAgoIso(1.2),
    },
    {
      id: "demo-ord-3",
      orderNumber: `ORD-${dailyKey.replace(/-/g, "")}-1003`,
      channel: "kios_pos",
      customerId: "",
      customerName: "Pelanggan Kios",
      customerPhone: "6281200000009",
      items: [itemKg5],
      totalWeightKg: 5,
      subtotalAmount: 140000,
      totalCogs: 122500,
      deliveryFee: 0,
      totalAmount: 140000,
      deliveryMethod: "walk_in",
      paymentMethod: "cash",
      paymentStatus: "paid",
      orderStatus: "completed",
      cashierId: "demo-karyawan",
      receiptId: "demo-rec-3",
      createdAt: hoursAgoIso(2),
      updatedAt: hoursAgoIso(2),
    },
    {
      id: "demo-ord-4",
      orderNumber: `ORD-${dailyKey.replace(/-/g, "")}-1004`,
      channel: "online",
      customerId: "demo-customer",
      customerName: "Pelanggan",
      customerPhone: "6281200000004",
      items: [itemCrate2],
      totalWeightKg: 20,
      subtotalAmount: 540000,
      totalCogs: 490000,
      deliveryFee: 0,
      totalAmount: 540000,
      deliveryMethod: "delivery",
      deliveryAddress: {
        address: "Jl. Melati Raya No. 12, Blok B",
        landmark: "Depan Balai Warga",
        recipientPhone: "6281200000004",
      },
      paymentMethod: "qris_store",
      paymentStatus: "paid",
      orderStatus: "completed",
      receiptId: "demo-rec-4",
      createdAt: hoursAgoIso(3.5),
      updatedAt: hoursAgoIso(3),
    },
  ];

  const receipts: Receipt[] = [
    {
      id: "demo-rec-1",
      receiptNumber: `INV-${dailyKey.replace(/-/g, "")}-1001`,
      orderId: "demo-ord-1",
      customerId: "demo-customer",
      accessToken: "demo-token-1001",
      channel: "online",
      customerName: "Pelanggan",
      customerPhone: "6281200000004",
      itemsSnapshot: [itemCrate1],
      totalWeightKg: 10,
      deliveryFee: 10000,
      totalAmount: 280000,
      paymentMethod: "cod",
      paymentStatus: "pending",
      issuedBy: "Pesanan Online",
      sentToCustomer: false,
      createdAt: hoursAgoIso(0.5),
    },
    {
      id: "demo-rec-2",
      receiptNumber: `INV-${dailyKey.replace(/-/g, "")}-1002`,
      orderId: "demo-ord-2",
      customerId: "demo-customer",
      accessToken: "demo-token-1002",
      channel: "online",
      customerName: "Pelanggan",
      customerPhone: "6281200000004",
      itemsSnapshot: [itemKg3],
      totalWeightKg: 3,
      deliveryFee: 0,
      totalAmount: 84000,
      paymentMethod: "transfer",
      paymentStatus: "pending",
      issuedBy: "Pesanan Online",
      sentToCustomer: false,
      createdAt: hoursAgoIso(1.2),
    },
    {
      id: "demo-rec-3",
      receiptNumber: `INV-${dailyKey.replace(/-/g, "")}-1003`,
      orderId: "demo-ord-3",
      customerId: "",
      accessToken: "demo-token-1003",
      channel: "kios_pos",
      customerName: "Pelanggan Kios",
      customerPhone: "6281200000009",
      itemsSnapshot: [itemKg5],
      totalWeightKg: 5,
      deliveryFee: 0,
      totalAmount: 140000,
      paymentMethod: "cash",
      paymentStatus: "paid",
      issuedBy: "Karyawan Kios",
      sentToCustomer: true,
      sentAt: hoursAgoIso(1.9),
      createdAt: hoursAgoIso(2),
    },
    {
      id: "demo-rec-4",
      receiptNumber: `INV-${dailyKey.replace(/-/g, "")}-1004`,
      orderId: "demo-ord-4",
      customerId: "demo-customer",
      accessToken: "demo-token-1004",
      channel: "online",
      customerName: "Pelanggan",
      customerPhone: "6281200000004",
      itemsSnapshot: [itemCrate2],
      totalWeightKg: 20,
      deliveryFee: 0,
      totalAmount: 540000,
      paymentMethod: "qris_store",
      paymentStatus: "paid",
      issuedBy: "Pesanan Online",
      sentToCustomer: true,
      sentAt: hoursAgoIso(3),
      createdAt: hoursAgoIso(3.5),
    },
  ];

  const stockLogs: StockLog[] = [
    {
      id: "demo-log-4",
      productId: MAIN_PRODUCT_ID,
      productName: product.name,
      type: "OUT_SALE_ONLINE",
      unitInput: "crate",
      quantityInput: 1,
      costPerKg: 24500,
      stockBeforeKg: 155.5,
      changeKg: -10,
      stockAfterKg: 145.5,
      referenceOrderId: "demo-ord-1",
      note: `Pesanan online (ORD-${dailyKey.replace(/-/g, "")}-1001)`,
      actorId: "demo-customer",
      actorName: "Pelanggan",
      createdAt: hoursAgoIso(0.5),
    },
    {
      id: "demo-log-3",
      productId: MAIN_PRODUCT_ID,
      productName: product.name,
      type: "OUT_SALE_KIOS",
      unitInput: "kg",
      quantityInput: 5,
      costPerKg: 24500,
      stockBeforeKg: 160.5,
      changeKg: -5,
      stockAfterKg: 155.5,
      referenceOrderId: "demo-ord-3",
      note: `Penjualan kasir kios (ORD-${dailyKey.replace(/-/g, "")}-1003)`,
      actorId: "demo-karyawan",
      actorName: "Karyawan Kios",
      createdAt: hoursAgoIso(2),
    },
    {
      id: "demo-log-2",
      productId: MAIN_PRODUCT_ID,
      productName: product.name,
      type: "DAMAGED",
      unitInput: "kg",
      quantityInput: 0.5,
      costPerKg: 24500,
      lossAmount: 12250,
      stockBeforeKg: 161,
      changeKg: -0.5,
      stockAfterKg: 160.5,
      note: "Telur retak saat pemeriksaan pagi",
      actorId: "demo-karyawan",
      actorName: "Karyawan Kios",
      createdAt: hoursAgoIso(4),
    },
    {
      id: "demo-log-1",
      productId: MAIN_PRODUCT_ID,
      productName: product.name,
      type: "IN",
      unitInput: "crate",
      quantityInput: 10,
      costPerKg: 24500,
      stockBeforeKg: 61,
      changeKg: 100,
      stockAfterKg: 161,
      note: "Pasokan pagi dari peternakan sendiri",
      actorId: "demo-owner",
      actorName: "Pemilik Toko",
      createdAt: hoursAgoIso(6),
    },
  ];

  // Build daily sales summaries for today and the past 3 days so charts & custom ranges work out of the box
  const day0 = dailyKey;
  const day1 = shiftDateKey(dailyKey, -1);
  const day2 = shiftDateKey(dailyKey, -2);
  const day3 = shiftDateKey(dailyKey, -3);

  const summaryToday: SalesSummary = {
    id: `daily_${day0}`,
    periodType: "daily",
    periodKey: day0,
    totalRevenue: 680000,
    totalCogs: 612500,
    grossProfit: 67500,
    totalDamagedKg: 0.5,
    totalDamageLoss: 12250,
    netProfitAfterDamage: 55250,
    totalOrders: 2,
    totalKgSold: 25,
    kiosRevenue: 140000,
    onlineRevenue: 540000,
    breakdownByPaymentMethod: normalizePaymentBreakdown({
      cash: 140000,
      qris_store: 540000,
    }),
    updatedAt: nowIso,
  };

  const summaryDay1: SalesSummary = {
    id: `daily_${day1}`,
    periodType: "daily",
    periodKey: day1,
    totalRevenue: 1230000,
    totalCogs: 1078000,
    grossProfit: 152000,
    totalDamagedKg: 1,
    totalDamageLoss: 24500,
    netProfitAfterDamage: 127500,
    totalOrders: 6,
    totalKgSold: 44,
    kiosRevenue: 690000,
    onlineRevenue: 540000,
    breakdownByPaymentMethod: normalizePaymentBreakdown({
      cash: 420000,
      transfer: 270000,
      qris_store: 270000,
      cod: 270000,
    }),
    updatedAt: hoursAgoIso(24),
  };

  const summaryDay2: SalesSummary = {
    id: `daily_${day2}`,
    periodType: "daily",
    periodKey: day2,
    totalRevenue: 952000,
    totalCogs: 833000,
    grossProfit: 119000,
    totalDamagedKg: 0,
    totalDamageLoss: 0,
    netProfitAfterDamage: 119000,
    totalOrders: 5,
    totalKgSold: 34,
    kiosRevenue: 560000,
    onlineRevenue: 392000,
    breakdownByPaymentMethod: normalizePaymentBreakdown({
      cash: 560000,
      transfer: 392000,
    }),
    updatedAt: hoursAgoIso(48),
  };

  const summaryDay3: SalesSummary = {
    id: `daily_${day3}`,
    periodType: "daily",
    periodKey: day3,
    totalRevenue: 1100000,
    totalCogs: 980000,
    grossProfit: 120000,
    totalDamagedKg: 0.5,
    totalDamageLoss: 12250,
    netProfitAfterDamage: 107750,
    totalOrders: 4,
    totalKgSold: 40,
    kiosRevenue: 560000,
    onlineRevenue: 540000,
    breakdownByPaymentMethod: normalizePaymentBreakdown({
      cash: 290000,
      transfer: 270000,
      cod: 540000,
    }),
    updatedAt: hoursAgoIso(72),
  };

  const sameMonthRows = [summaryDay3, summaryDay2, summaryDay1, summaryToday].filter(
    (row) => row.periodKey.startsWith(monthlyKey),
  );
  const monthlySummary = aggregateSalesSummaries(
    sameMonthRows.length > 0 ? sameMonthRows : [summaryToday],
    monthlyKey,
    "monthly",
  );

  const salesSummaries: Record<string, SalesSummary> = {
    [summaryToday.id]: summaryToday,
    [summaryDay1.id]: summaryDay1,
    [summaryDay2.id]: summaryDay2,
    [summaryDay3.id]: summaryDay3,
    [monthlySummary.id]: monthlySummary,
  };

  const auditLogs: AuditLog[] = [
    {
      id: "demo-audit-1",
      actorId: "demo-owner",
      actorRole: "owner",
      action: "UPDATE_PRODUCT_PRICING",
      targetCollection: "products",
      targetId: MAIN_PRODUCT_ID,
      beforeData: { pricePerKg: 27500, pricePerCrate: 265000 },
      afterData: { pricePerKg: 28000, pricePerCrate: 270000 },
      reason: "Penyesuaian harga harian telur",
      createdAt: hoursAgoIso(5),
    },
    {
      id: "demo-audit-2",
      actorId: "demo-owner",
      actorRole: "owner",
      action: "UPDATE_STORE_SETTINGS",
      targetCollection: "settings",
      targetId: STORE_SETTINGS_DOC_ID,
      beforeData: { defaultDeliveryFee: 12000, freeDeliveryMinKg: 25 },
      afterData: { defaultDeliveryFee: 10000, freeDeliveryMinKg: 20 },
      reason: "Pembaruan tarif ongkos kirim standar",
      createdAt: hoursAgoIso(6),
    },
  ];

  const ord1Number = `ORD-${dailyKey.replace(/-/g, "")}-1001`;
  const ord2Number = `ORD-${dailyKey.replace(/-/g, "")}-1002`;

  const notifications: NotificationItem[] = [
    {
      id: "demo-notif-1",
      recipientRole: "staff",
      type: "new_order",
      title: "Pesanan Baru",
      message: `Pelanggan memesan 1 peti (${ord1Number}).`,
      referenceId: "demo-ord-1",
      isRead: false,
      createdAt: hoursAgoIso(0.5),
    },
    {
      id: "demo-notif-2",
      recipientRole: "staff",
      type: "new_order",
      title: "Pesanan Baru",
      message: `Pelanggan memesan 3 kg (${ord2Number}).`,
      referenceId: "demo-ord-2",
      isRead: false,
      createdAt: hoursAgoIso(1.2),
    },
    {
      id: "demo-notif-3",
      recipientId: "demo-customer",
      recipientRole: "customer",
      type: "order_status",
      title: `Status Pesanan ${ord1Number}`,
      message: "Pesanan Anda sedang dalam perjalanan pengantaran kurir.",
      referenceId: "demo-ord-1",
      isRead: false,
      createdAt: hoursAgoIso(0.25),
    },
  ];

  return {
    product,
    storeSettings,
    users,
    orders,
    receipts,
    stockLogs,
    salesSummaries,
    auditLogs,
    notifications,
  };
}

function loadDb(): DemoDatabaseState {
  if (memoryDb) {
    return memoryDb;
  }
  if (isBrowser()) {
    try {
      const raw = window.sessionStorage.getItem(DEMO_DB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoDatabaseState;
        if (parsed && parsed.product && Array.isArray(parsed.orders)) {
          memoryDb = parsed;
          return memoryDb;
        }
      }
    } catch {
      // Ignore corrupt sessionStorage and rebuild seed
    }
  }
  memoryDb = buildSeedDatabase();
  saveDb(memoryDb);
  return memoryDb;
}

function saveDb(next: DemoDatabaseState): void {
  memoryDb = next;
  if (isBrowser()) {
    try {
      window.sessionStorage.setItem(DEMO_DB_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }
  notifyDbListeners();
}

export function getActiveDemoRole(): DemoRole | null {
  if (!isBrowser()) {
    return memoryRole;
  }
  if (!memoryRoleLoaded) {
    memoryRoleLoaded = true;
    try {
      const stored = window.sessionStorage.getItem(DEMO_ROLE_STORAGE_KEY);
      if (stored === "owner" || stored === "karyawan" || stored === "customer") {
        memoryRole = stored;
      } else {
        memoryRole = null;
      }
    } catch {
      memoryRole = null;
    }
  }
  return memoryRole;
}

export function isDemoSessionActive(): boolean {
  return getActiveDemoRole() !== null;
}

export function setActiveDemoRole(role: DemoRole | null): UserProfile | null {
  memoryRole = role;
  memoryRoleLoaded = true;
  if (isBrowser()) {
    try {
      if (role) {
        window.sessionStorage.setItem(DEMO_ROLE_STORAGE_KEY, role);
      } else {
        window.sessionStorage.removeItem(DEMO_ROLE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  if (role) {
    loadDb();
  }
  notifyRoleListeners();
  notifyDbListeners();
  return role ? getDemoProfileForRole(role) : null;
}

export function resetDemoDatabase(): void {
  const fresh = buildSeedDatabase();
  saveDb(fresh);
}

export function getDemoProfileForRole(role: DemoRole): UserProfile {
  const db = loadDb();
  const idMap: Record<DemoRole, string> = {
    owner: "demo-owner",
    karyawan: "demo-karyawan",
    customer: "demo-customer",
  };
  const found = db.users.find((u) => u.id === idMap[role]);
  if (found) {
    return found;
  }
  const fallback = buildSeedDatabase().users.find((u) => u.id === idMap[role]);
  if (fallback) {
    return fallback;
  }
  const nowIso = new Date().toISOString();
  return {
    id: idMap[role],
    name:
      role === "owner"
        ? "Pemilik Toko"
        : role === "karyawan"
          ? "Karyawan Kios"
          : "Pelanggan",
    phone: "6281200000000",
    phoneCompleted: true,
    email: `${role === "customer" ? "pelanggan" : role}@diamondegg.id`,
    authProvider: role === "customer" ? "google" : "password",
    role,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function subscribeDemoRole(listener: Listener): () => void {
  roleListeners.add(listener);
  return () => {
    roleListeners.delete(listener);
  };
}

export function subscribeDemoDb(listener: Listener): () => void {
  dbListeners.add(listener);
  return () => {
    dbListeners.delete(listener);
  };
}

function applySummaryDelta(
  summaries: Record<string, SalesSummary>,
  dateRef: Date,
  delta: {
    totalRevenue: number;
    totalCogs: number;
    grossProfit: number;
    totalDamagedKg: number;
    totalDamageLoss: number;
    netProfitAfterDamage: number;
    totalOrders: number;
    totalKgSold: number;
    kiosRevenue: number;
    onlineRevenue: number;
    paymentMethod?: string;
    paymentAmountDelta?: number;
  },
  updatedAt: string,
): Record<string, SalesSummary> {
  const { dailyId, dailyKey, monthlyId, monthlyKey } = getPeriodKeys(dateRef);
  const next = { ...summaries };

  const applyTo = (
    id: string,
    periodType: "daily" | "monthly",
    periodKey: string,
  ) => {
    const existing = next[id] ?? createEmptySalesSummary(periodType, periodKey);
    const breakdown = { ...existing.breakdownByPaymentMethod };
    if (delta.paymentMethod && delta.paymentAmountDelta) {
      breakdown[delta.paymentMethod] =
        (breakdown[delta.paymentMethod] ?? 0) + delta.paymentAmountDelta;
    }
    next[id] = {
      ...existing,
      totalRevenue: Math.round(existing.totalRevenue + delta.totalRevenue),
      totalCogs: Math.round(existing.totalCogs + delta.totalCogs),
      grossProfit: Math.round(existing.grossProfit + delta.grossProfit),
      totalDamagedKg: roundKg(existing.totalDamagedKg + delta.totalDamagedKg),
      totalDamageLoss: Math.round(
        existing.totalDamageLoss + delta.totalDamageLoss,
      ),
      netProfitAfterDamage: Math.round(
        existing.netProfitAfterDamage + delta.netProfitAfterDamage,
      ),
      totalOrders: Math.max(0, Math.round(existing.totalOrders + delta.totalOrders)),
      totalKgSold: roundKg(Math.max(0, existing.totalKgSold + delta.totalKgSold)),
      kiosRevenue: Math.round(existing.kiosRevenue + delta.kiosRevenue),
      onlineRevenue: Math.round(existing.onlineRevenue + delta.onlineRevenue),
      breakdownByPaymentMethod: normalizePaymentBreakdown(breakdown),
      updatedAt,
    };
  };

  applyTo(dailyId, "daily", dailyKey);
  applyTo(monthlyId, "monthly", monthlyKey);
  return next;
}

/* ===========================
 * Demo Read / Subscribe APIs
 * =========================== */

export function demoSubscribeMainProduct(
  onData: (product: Product | null) => void,
): () => void {
  const emit = () => onData({ ...loadDb().product });
  emit();
  return subscribeDemoDb(emit);
}

export function demoSubscribeStockLogs(
  maxItems: number,
  onData: (logs: StockLog[]) => void,
): () => void {
  const emit = () => onData(loadDb().stockLogs.slice(0, maxItems));
  emit();
  return subscribeDemoDb(emit);
}

export function demoSubscribeStoreSettings(
  onData: (settings: StoreSettings | null) => void,
): () => void {
  const emit = () => onData({ ...loadDb().storeSettings });
  emit();
  return subscribeDemoDb(emit);
}

export function demoGetStoreSettingsOnce(): StoreSettings {
  return { ...loadDb().storeSettings };
}

export function demoSubscribeOrders(
  maxItems: number,
  onData: (orders: Order[]) => void,
): () => void {
  const emit = () => onData(loadDb().orders.slice(0, maxItems));
  emit();
  return subscribeDemoDb(emit);
}

export function demoSubscribeOrdersForWibDate(
  dateKey: string,
  onData: (orders: Order[]) => void,
): () => void {
  const bounds = getWibDayIsoBounds(dateKey);
  const emit = () => {
    if (!bounds) {
      onData([]);
      return;
    }
    const list = loadDb().orders.filter(
      (order) =>
        order.createdAt >= bounds.startIso && order.createdAt <= bounds.endIso,
    );
    onData(list);
  };
  emit();
  return subscribeDemoDb(emit);
}

export function demoSubscribeCustomerOrders(
  customerId: string,
  maxItems: number,
  onData: (orders: Order[]) => void,
): () => void {
  const emit = () =>
    onData(
      loadDb()
        .orders.filter((order) => order.customerId === customerId)
        .slice(0, maxItems),
    );
  emit();
  return subscribeDemoDb(emit);
}

export function demoGetReceiptById(receiptId: string): Receipt | null {
  const found = loadDb().receipts.find((item) => item.id === receiptId);
  return found ? { ...found } : null;
}

export function demoMarkReceiptSentToCustomer(
  receiptId: string,
  actorRole: UserRole | null | undefined,
): string | null {
  if (!isStaffRole(actorRole)) return null;
  const db = loadDb();
  const sentAt = new Date().toISOString();
  const nextReceipts = db.receipts.map((item) =>
    item.id === receiptId ? { ...item, sentToCustomer: true, sentAt } : item,
  );
  saveDb({ ...db, receipts: nextReceipts });
  return sentAt;
}

export function demoSubscribeAllUsers(
  onData: (users: UserProfile[]) => void,
): () => void {
  const emit = () => onData([...loadDb().users]);
  emit();
  return subscribeDemoDb(emit);
}

export function demoSubscribeAuditLogs(
  maxItems: number,
  onData: (logs: AuditLog[]) => void,
): () => void {
  const emit = () => onData(loadDb().auditLogs.slice(0, maxItems));
  emit();
  return subscribeDemoDb(emit);
}

export function demoSubscribeNotifications(
  user: Pick<UserProfile, "id" | "role">,
  maxItems: number,
  onData: (
    items: NotificationItem[],
    meta: { initialHydrationComplete: boolean },
  ) => void,
): () => void {
  const staff = isStaffRole(user.role);
  const emit = () => {
    const filtered = loadDb()
      .notifications.filter((item) => {
        if (item.recipientId && item.recipientId === user.id) return true;
        if (staff && (item.recipientRole === "staff" || item.recipientRole === user.role)) {
          return true;
        }
        return false;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, maxItems);
    onData(filtered, { initialHydrationComplete: true });
  };
  emit();
  return subscribeDemoDb(emit);
}

export function demoMarkNotificationAsRead(notifId: string): void {
  const db = loadDb();
  saveDb({
    ...db,
    notifications: db.notifications.map((item) =>
      item.id === notifId ? { ...item, isRead: true } : item,
    ),
  });
}

export function demoMarkAllNotificationsAsRead(
  unreadIds: readonly string[],
): void {
  const set = new Set(unreadIds);
  const db = loadDb();
  saveDb({
    ...db,
    notifications: db.notifications.map((item) =>
      set.has(item.id) ? { ...item, isRead: true } : item,
    ),
  });
}

/* ===========================
 * Demo Reports Queries
 * =========================== */

export function demoFetchDailySalesReport(dateKey: string) {
  const validation = validateCustomDateRange(dateKey, dateKey);
  if (!validation.ok) {
    throw new Error(validation.reason ?? "Tanggal laporan tidak valid.");
  }
  const db = loadDb();
  const doc = db.salesSummaries[`daily_${dateKey}`];
  if (!doc) {
    return {
      summary: createEmptySalesSummary("daily", dateKey),
      dailyRows: [] as SalesSummary[],
      hasData: false,
    };
  }
  return {
    summary: doc,
    dailyRows: [doc],
    hasData: true,
  };
}

export function demoFetchSalesSummariesByDateRange(
  startDate: string,
  endDate: string,
) {
  const validation = validateCustomDateRange(startDate, endDate);
  if (!validation.ok) {
    throw new Error(validation.reason ?? "Rentang tanggal tidak valid.");
  }
  const db = loadDb();
  const dailyRows = Object.values(db.salesSummaries)
    .filter(
      (item) =>
        item.periodType === "daily" &&
        item.periodKey >= startDate &&
        item.periodKey <= endDate,
    )
    .sort((a, b) => a.periodKey.localeCompare(b.periodKey));

  const label = startDate === endDate ? startDate : `${startDate} s.d. ${endDate}`;
  if (dailyRows.length === 0) {
    return {
      summary: createEmptySalesSummary("daily", label),
      dailyRows: [] as SalesSummary[],
      hasData: false,
    };
  }
  return {
    summary: aggregateSalesSummaries(dailyRows, label, "daily"),
    dailyRows,
    hasData: true,
  };
}

export function demoFetchMonthlySalesReport(monthKey: string) {
  const { startDate, endDate } = getMonthDateBounds(monthKey);
  const db = loadDb();
  const rangeResult = demoFetchSalesSummariesByDateRange(startDate, endDate);
  const monthlyDoc = db.salesSummaries[`monthly_${monthKey}`];
  if (monthlyDoc) {
    return {
      summary: monthlyDoc,
      dailyRows: rangeResult.dailyRows,
      hasData: true,
    };
  }
  if (rangeResult.hasData) {
    return {
      summary: aggregateSalesSummaries(rangeResult.dailyRows, monthKey, "monthly"),
      dailyRows: rangeResult.dailyRows,
      hasData: true,
    };
  }
  return {
    summary: createEmptySalesSummary("monthly", monthKey),
    dailyRows: [] as SalesSummary[],
    hasData: false,
  };
}

/* ===========================
 * Demo Mutations
 * =========================== */

export function demoCompleteCustomerProfile(
  uid: string,
  input: { name: string; phone: string },
): { name: string; phone: string } {
  const parsed = completeCustomerProfileSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Data profil tidak valid.");
  }
  const normalizedPhone = normalizeIndonesianPhone(parsed.data.phone);
  const trimmedName = parsed.data.name.trim();
  const db = loadDb();
  const nowIso = new Date().toISOString();
  saveDb({
    ...db,
    users: db.users.map((u) =>
      u.id === uid
        ? {
            ...u,
            name: trimmedName,
            phone: normalizedPhone,
            phoneCompleted: true,
            updatedAt: nowIso,
          }
        : u,
    ),
  });
  notifyRoleListeners();
  return { name: trimmedName, phone: normalizedPhone };
}

export function demoRecordStockIn(input: {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  unitType: UnitType;
  quantity: number;
  costPerKg: number;
  note?: string;
}): { stockAfterKg: number; addedKg: number } {
  if (!isStaffRole(input.actor.role)) {
    throw new Error("Hanya staf aktif yang dapat mencatat stok masuk.");
  }
  const parsed = restockInputSchema.safeParse({
    unitType: input.unitType,
    quantity: input.quantity,
    costPerKg: input.costPerKg,
    note: input.note,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Data stok masuk tidak valid.");
  }

  const db = loadDb();
  const nowIso = new Date().toISOString();
  const { addedKg, stockBeforeKg, stockAfterKg } = computeRestockResult(
    db.product.stockInKg,
    parsed.data.unitType,
    parsed.data.quantity,
    db.product.crateWeightKg,
  );
  const roundedCost = Math.round(parsed.data.costPerKg);

  const newLog: StockLog = {
    id: makeId("demo-log"),
    productId: db.product.id,
    productName: db.product.name,
    type: "IN",
    unitInput: parsed.data.unitType,
    quantityInput: parsed.data.quantity,
    costPerKg: roundedCost,
    stockBeforeKg,
    changeKg: addedKg,
    stockAfterKg,
    note: parsed.data.note?.trim() || "Penambahan stok masuk",
    actorId: input.actor.id,
    actorName: input.actor.name || input.actor.role,
    createdAt: nowIso,
  };

  saveDb({
    ...db,
    product: {
      ...db.product,
      stockInKg: stockAfterKg,
      latestCostPerKg: roundedCost,
      updatedAt: nowIso,
    },
    stockLogs: [newLog, ...db.stockLogs],
  });

  return { stockAfterKg, addedKg };
}

export function demoRecordDamagedStock(input: {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  damagedKg: number;
  note: string;
}): { stockAfterKg: number; lossAmount: number } {
  if (!isStaffRole(input.actor.role)) {
    throw new Error("Hanya staf aktif yang dapat mencatat telur pecah atau susut.");
  }
  const parsed = damagedStockInputSchema.safeParse({
    damagedKg: input.damagedKg,
    note: input.note,
  });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Input telur pecah/susut tidak valid.",
    );
  }

  const db = loadDb();
  const now = new Date();
  const nowIso = now.toISOString();
  const {
    damagedKg: normalizedDamagedKg,
    stockBeforeKg,
    stockAfterKg,
    lossAmount,
  } = computeDamagedStockResult(
    db.product.stockInKg,
    parsed.data.damagedKg,
    db.product.latestCostPerKg,
  );

  const newLog: StockLog = {
    id: makeId("demo-log"),
    productId: db.product.id,
    productName: db.product.name,
    type: "DAMAGED",
    unitInput: "kg",
    quantityInput: normalizedDamagedKg,
    costPerKg: db.product.latestCostPerKg,
    lossAmount,
    stockBeforeKg,
    changeKg: -normalizedDamagedKg,
    stockAfterKg,
    note: parsed.data.note.trim(),
    actorId: input.actor.id,
    actorName: input.actor.name || input.actor.role,
    createdAt: nowIso,
  };

  const nextSummaries = applySummaryDelta(
    db.salesSummaries,
    now,
    {
      totalRevenue: 0,
      totalCogs: 0,
      grossProfit: 0,
      totalDamagedKg: normalizedDamagedKg,
      totalDamageLoss: lossAmount,
      netProfitAfterDamage: -lossAmount,
      totalOrders: 0,
      totalKgSold: 0,
      kiosRevenue: 0,
      onlineRevenue: 0,
    },
    nowIso,
  );

  const nextNotifications = isLowStock(stockAfterKg, db.product.minStockThresholdKg)
    ? [
        {
          id: makeId("demo-notif"),
          recipientRole: "staff" as const,
          type: "low_stock" as const,
          title: "Stok Telur Menipis",
          message: `Stok ${db.product.name} tersisa ${formatStockDisplay(stockAfterKg, db.product.crateWeightKg)} setelah pencatatan susut.`,
          referenceId: db.product.id,
          isRead: false,
          createdAt: nowIso,
        },
        ...db.notifications,
      ]
    : db.notifications;

  saveDb({
    ...db,
    product: { ...db.product, stockInKg: stockAfterKg, updatedAt: nowIso },
    stockLogs: [newLog, ...db.stockLogs],
    salesSummaries: nextSummaries,
    notifications: nextNotifications,
  });

  return { stockAfterKg, lossAmount };
}

export function demoUpdateProductPricingAndSettings(input: {
  actor: Pick<UserProfile, "id" | "role">;
  pricePerKg: number;
  pricePerCrate: number;
  minStockThresholdKg: number;
  isAvailable: boolean;
  reason: string;
}): void {
  if (!canEditProductPrices(input.actor.role)) {
    throw new Error("Hanya Owner dan Admin yang boleh mengubah harga jual.");
  }
  const parsed = updateProductPricingSchema.safeParse({
    pricePerKg: input.pricePerKg,
    pricePerCrate: input.pricePerCrate,
    minStockThresholdKg: input.minStockThresholdKg,
    isAvailable: input.isAvailable,
    reason: input.reason,
  });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Data harga atau batas stok tidak valid.",
    );
  }

  const db = loadDb();
  const nowIso = new Date().toISOString();
  const nextPricePerKg = Math.round(parsed.data.pricePerKg);
  const nextPricePerCrate = Math.round(parsed.data.pricePerCrate);
  const nextThreshold = roundKg(parsed.data.minStockThresholdKg);

  const audit: AuditLog = {
    id: makeId("demo-audit"),
    actorId: input.actor.id,
    actorRole: input.actor.role,
    action: "UPDATE_PRODUCT_PRICING",
    targetCollection: "products",
    targetId: MAIN_PRODUCT_ID,
    beforeData: {
      pricePerKg: db.product.pricePerKg,
      pricePerCrate: db.product.pricePerCrate,
      minStockThresholdKg: db.product.minStockThresholdKg,
      isAvailable: db.product.isAvailable,
    },
    afterData: {
      pricePerKg: nextPricePerKg,
      pricePerCrate: nextPricePerCrate,
      minStockThresholdKg: nextThreshold,
      isAvailable: parsed.data.isAvailable,
    },
    reason: parsed.data.reason.trim(),
    createdAt: nowIso,
  };

  saveDb({
    ...db,
    product: {
      ...db.product,
      pricePerKg: nextPricePerKg,
      pricePerCrate: nextPricePerCrate,
      minStockThresholdKg: nextThreshold,
      isAvailable: parsed.data.isAvailable,
      updatedAt: nowIso,
    },
    auditLogs: [audit, ...db.auditLogs],
  });
}

export function demoAdjustStockManually(input: {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  targetStockKg: number;
  reason: string;
}): { stockAfterKg: number; changeKg: number } {
  if (!canAdjustStockManually(input.actor.role)) {
    throw new Error(
      "Hanya Owner dan Admin yang boleh melakukan penyesuaian stok manual (opname).",
    );
  }
  const parsed = stockAdjustmentInputSchema.safeParse({
    targetStockKg: input.targetStockKg,
    reason: input.reason,
  });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Input penyesuaian stok tidak valid.",
    );
  }

  const db = loadDb();
  const nowIso = new Date().toISOString();
  const { stockBeforeKg, changeKg, stockAfterKg } = computeStockAdjustmentResult(
    db.product.stockInKg,
    parsed.data.targetStockKg,
  );

  const newLog: StockLog = {
    id: makeId("demo-log"),
    productId: db.product.id,
    productName: db.product.name,
    type: "ADJUSTMENT",
    unitInput: "kg",
    quantityInput: Math.abs(changeKg),
    stockBeforeKg,
    changeKg,
    stockAfterKg,
    note: parsed.data.reason.trim(),
    actorId: input.actor.id,
    actorName: input.actor.name || input.actor.role,
    createdAt: nowIso,
  };

  const audit: AuditLog = {
    id: makeId("demo-audit"),
    actorId: input.actor.id,
    actorRole: input.actor.role,
    action: "STOCK_ADJUSTMENT",
    targetCollection: "products",
    targetId: MAIN_PRODUCT_ID,
    beforeData: { stockInKg: stockBeforeKg },
    afterData: { stockInKg: stockAfterKg, changeKg },
    reason: parsed.data.reason.trim(),
    createdAt: nowIso,
  };

  saveDb({
    ...db,
    product: { ...db.product, stockInKg: stockAfterKg, updatedAt: nowIso },
    stockLogs: [newLog, ...db.stockLogs],
    auditLogs: [audit, ...db.auditLogs],
  });

  return { stockAfterKg, changeKg };
}

export function demoCreatePosTransaction(input: {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  unitType: UnitType;
  quantity: number;
  paymentMethod: "cash" | "transfer" | "qris_store";
  cashReceived?: number;
  customerName?: string;
  customerPhone?: string;
}) {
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

  const db = loadDb();
  const product = db.product;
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

  const normalizedPhone = parsed.data.customerPhone?.trim()
    ? normalizeIndonesianPhone(parsed.data.customerPhone)
    : "";
  const customerName = parsed.data.customerName?.trim() || "Pelanggan Kios";
  const now = new Date();
  const nowIso = now.toISOString();
  const orderId = makeId("demo-ord");
  const receiptId = makeId("demo-rec");
  const orderNumber = generateOrderNumber(now);
  const receiptNumber = generateReceiptNumber(now);
  const accessToken = generateReceiptAccessToken();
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
    id: orderId,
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
    receiptId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const receiptDoc: Receipt = {
    id: receiptId,
    receiptNumber,
    orderId,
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

  const stockLog: StockLog = {
    id: makeId("demo-log"),
    productId: product.id,
    productName: product.name,
    type: "OUT_SALE_KIOS",
    unitInput: parsed.data.unitType,
    quantityInput: normalizedQty,
    costPerKg: product.latestCostPerKg,
    stockBeforeKg,
    changeKg: -pricing.weightKg,
    stockAfterKg,
    referenceOrderId: orderId,
    note: `Penjualan kasir kios (${orderNumber})`,
    actorId: input.actor.id,
    actorName: input.actor.name || input.actor.role,
    createdAt: nowIso,
  };

  const delta = buildSalesSummaryDelta(orderDoc, 1);
  const nextSummaries = applySummaryDelta(
    db.salesSummaries,
    now,
    {
      totalRevenue: delta.totalRevenue,
      totalCogs: delta.totalCogs,
      grossProfit: delta.grossProfit,
      totalDamagedKg: 0,
      totalDamageLoss: 0,
      netProfitAfterDamage: delta.netProfitAfterDamage,
      totalOrders: delta.totalOrders,
      totalKgSold: delta.totalKgSold,
      kiosRevenue: delta.kiosRevenue,
      onlineRevenue: delta.onlineRevenue,
      paymentMethod: delta.paymentMethod,
      paymentAmountDelta: delta.paymentAmountDelta,
    },
    nowIso,
  );

  saveDb({
    ...db,
    product: { ...product, stockInKg: stockAfterKg, updatedAt: nowIso },
    orders: [orderDoc, ...db.orders],
    receipts: [receiptDoc, ...db.receipts],
    stockLogs: [stockLog, ...db.stockLogs],
    salesSummaries: nextSummaries,
  });

  return {
    order: orderDoc,
    receipt: receiptDoc,
    cashReceived,
    cashChange,
    stockAfterKg,
  };
}

export function demoCreateOnlineOrder(input: {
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
}) {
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

  const db = loadDb();
  const product = db.product;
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
    defaultDeliveryFee: db.storeSettings.defaultDeliveryFee,
    freeDeliveryMinKg: db.storeSettings.freeDeliveryMinKg,
  });

  const normalizedCustomerPhone = normalizeIndonesianPhone(
    parsed.data.customerPhone,
  );
  const normalizedRecipientPhone =
    parsed.data.deliveryMethod === "delivery"
      ? normalizeIndonesianPhone(
          parsed.data.recipientPhone?.trim() || parsed.data.customerPhone,
        )
      : "";

  const now = new Date();
  const nowIso = now.toISOString();
  const orderId = makeId("demo-ord");
  const receiptId = makeId("demo-rec");
  const orderNumber = generateOrderNumber(now);
  const receiptNumber = generateReceiptNumber(now);
  const accessToken = generateReceiptAccessToken();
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
    id: orderId,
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
    totalAmount: pricing.subtotal + deliveryFee,
    deliveryMethod: parsed.data.deliveryMethod,
    paymentMethod: parsed.data.paymentMethod,
    paymentStatus: "pending",
    orderStatus: "confirmed",
    receiptId,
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
    id: receiptId,
    receiptNumber,
    orderId,
    customerId: input.actor.id,
    accessToken,
    channel: "online",
    customerName: parsed.data.customerName.trim(),
    customerPhone: normalizedCustomerPhone,
    itemsSnapshot: [item],
    totalWeightKg: pricing.weightKg,
    deliveryFee,
    totalAmount: pricing.subtotal + deliveryFee,
    paymentMethod: parsed.data.paymentMethod,
    paymentStatus: "pending",
    issuedBy: "Pesanan Online",
    sentToCustomer: false,
    createdAt: nowIso,
  };

  const stockLog: StockLog = {
    id: makeId("demo-log"),
    productId: product.id,
    productName: product.name,
    type: "OUT_SALE_ONLINE",
    unitInput: parsed.data.unitType,
    quantityInput: normalizedQty,
    costPerKg: product.latestCostPerKg,
    stockBeforeKg,
    changeKg: -pricing.weightKg,
    stockAfterKg,
    referenceOrderId: orderId,
    note: `Pesanan online (${orderNumber})`,
    actorId: input.actor.id,
    actorName: parsed.data.customerName.trim(),
    createdAt: nowIso,
  };

  const notif: NotificationItem = {
    id: makeId("demo-notif"),
    recipientRole: "staff",
    type: "new_order",
    title: "Pesanan Online Baru",
    message: `${orderDoc.customerName} memesan ${item.qty} ${item.unitType === "crate" ? "peti" : "kg"} (${orderNumber}).`,
    referenceId: orderId,
    isRead: false,
    createdAt: nowIso,
  };

  saveDb({
    ...db,
    product: { ...product, stockInKg: stockAfterKg, updatedAt: nowIso },
    orders: [orderDoc, ...db.orders],
    receipts: [receiptDoc, ...db.receipts],
    stockLogs: [stockLog, ...db.stockLogs],
    notifications: [notif, ...db.notifications],
  });

  return { order: orderDoc, receipt: receiptDoc };
}

export function demoUpdateOrderProgress(input: {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  orderId: string;
  nextOrderStatus?: OrderStatus;
  markAsPaid?: boolean;
}): Order {
  if (!isStaffRole(input.actor.role)) {
    throw new Error("Hanya staf aktif yang dapat memperbarui status pesanan.");
  }
  if (input.nextOrderStatus === "cancelled") {
    throw new Error(
      "Gunakan menu Batalkan Transaksi khusus Owner atau Admin untuk membatalkan pesanan.",
    );
  }

  const db = loadDb();
  const before = db.orders.find((o) => o.id === input.orderId);
  if (!before) {
    throw new Error("Pesanan tidak ditemukan.");
  }
  if (before.orderStatus === "cancelled" || before.paymentStatus === "voided") {
    throw new Error("Pesanan yang telah dibatalkan tidak dapat diubah lagi.");
  }
  if (before.orderStatus === "completed" && before.paymentStatus === "paid") {
    throw new Error("Pesanan ini sudah selesai dan lunas.");
  }

  const targetOrderStatus: OrderStatus =
    input.nextOrderStatus ?? before.orderStatus;
  const targetPaymentStatus: PaymentStatus =
    input.markAsPaid || before.paymentStatus === "paid" ? "paid" : "pending";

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

  const nowIso = new Date().toISOString();
  const updated: Order = {
    ...before,
    orderStatus: targetOrderStatus,
    paymentStatus: targetPaymentStatus,
    updatedAt: nowIso,
  };

  let nextSummaries = db.salesSummaries;
  if (transitionedToPaid) {
    const orderDate = new Date(before.createdAt);
    const delta = buildSalesSummaryDelta(before, 1);
    nextSummaries = applySummaryDelta(
      db.salesSummaries,
      Number.isNaN(orderDate.getTime()) ? new Date() : orderDate,
      {
        totalRevenue: delta.totalRevenue,
        totalCogs: delta.totalCogs,
        grossProfit: delta.grossProfit,
        totalDamagedKg: 0,
        totalDamageLoss: 0,
        netProfitAfterDamage: delta.netProfitAfterDamage,
        totalOrders: delta.totalOrders,
        totalKgSold: delta.totalKgSold,
        kiosRevenue: delta.kiosRevenue,
        onlineRevenue: delta.onlineRevenue,
        paymentMethod: delta.paymentMethod,
        paymentAmountDelta: delta.paymentAmountDelta,
      },
      nowIso,
    );
  }

  const nextReceipts = transitionedToPaid && before.receiptId
    ? db.receipts.map((r) =>
        r.id === before.receiptId ? { ...r, paymentStatus: "paid" as const } : r,
      )
    : db.receipts;

  const nextNotifications =
    before.channel === "online" && before.customerId
      ? [
          {
            id: makeId("demo-notif"),
            recipientId: before.customerId,
            recipientRole: "customer" as const,
            type: "order_status" as const,
            title: `Status Pesanan ${before.orderNumber}`,
            message:
              targetOrderStatus === "completed"
                ? "Pesanan Anda telah selesai dan pembayaran lunas."
                : targetOrderStatus === "out_for_delivery"
                  ? "Pesanan Anda sedang dalam perjalanan pengantaran kurir."
                  : targetOrderStatus === "ready"
                    ? "Pesanan Anda sudah siap diambil di kios."
                    : "Pesanan Anda sedang diproses oleh tim kios.",
            referenceId: before.id,
            isRead: false,
            createdAt: nowIso,
          },
          ...db.notifications,
        ]
      : db.notifications;

  saveDb({
    ...db,
    orders: db.orders.map((o) => (o.id === before.id ? updated : o)),
    receipts: nextReceipts,
    salesSummaries: nextSummaries,
    notifications: nextNotifications,
  });

  return updated;
}

export function demoAdjustOrderDeliveryFee(input: {
  actor: Pick<UserProfile, "id" | "role">;
  orderId: string;
  deliveryFee: number;
  reason: string;
}): Order {
  const parsed = adjustDeliveryFeeSchema.safeParse({
    deliveryFee: input.deliveryFee,
    reason: input.reason,
  });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Data penyesuaian ongkos kirim tidak valid.",
    );
  }
  const db = loadDb();
  const before = db.orders.find((o) => o.id === input.orderId);
  if (!before) {
    throw new Error("Pesanan tidak ditemukan.");
  }
  if (
    !canAdjustDeliveryFee(
      input.actor.role,
      before,
      db.storeSettings.allowManualDeliveryFee,
    )
  ) {
    throw new Error("Ongkos kirim tidak dapat diubah pada status atau peran saat ini.");
  }

  const nowIso = new Date().toISOString();
  const nextFee = Math.round(parsed.data.deliveryFee);
  const nextTotal = before.subtotalAmount + nextFee;
  const updated: Order = {
    ...before,
    deliveryFee: nextFee,
    totalAmount: nextTotal,
    updatedAt: nowIso,
  };

  const audit: AuditLog = {
    id: makeId("demo-audit"),
    actorId: input.actor.id,
    actorRole: input.actor.role,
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
  };

  saveDb({
    ...db,
    orders: db.orders.map((o) => (o.id === before.id ? updated : o)),
    receipts: db.receipts.map((r) =>
      r.id === before.receiptId
        ? { ...r, deliveryFee: nextFee, totalAmount: nextTotal }
        : r,
    ),
    auditLogs: [audit, ...db.auditLogs],
  });

  return updated;
}

export function demoVoidOrderTransaction(input: {
  actor: Pick<UserProfile, "id" | "name" | "role">;
  orderId: string;
  reason: string;
}): Order {
  if (!canVoidTransactions(input.actor.role)) {
    throw new Error(
      "Hanya Owner dan Admin yang berwenang membatalkan transaksi.",
    );
  }
  const parsed = voidOrderSchema.safeParse({ reason: input.reason });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Alasan pembatalan tidak valid.",
    );
  }

  const db = loadDb();
  const before = db.orders.find((o) => o.id === input.orderId);
  if (!before) {
    throw new Error("Transaksi atau pesanan tidak ditemukan.");
  }
  if (!canVoidOrder(input.actor.role, before)) {
    throw new Error("Transaksi ini sudah dibatalkan sebelumnya.");
  }

  const nowIso = new Date().toISOString();
  const cleanReason = parsed.data.reason.trim();
  const stockBeforeKg = db.product.stockInKg;
  const restoredKg = roundKg(before.totalWeightKg);
  const stockAfterKg = roundKg(stockBeforeKg + restoredKg);

  const updated: Order = {
    ...before,
    orderStatus: "cancelled",
    paymentStatus: "voided",
    voidReason: cleanReason,
    voidedBy: input.actor.id,
    updatedAt: nowIso,
  };

  const stockLog: StockLog = {
    id: makeId("demo-log"),
    productId: db.product.id,
    productName: db.product.name,
    type: "ADJUSTMENT",
    unitInput: "kg",
    quantityInput: restoredKg,
    stockBeforeKg,
    changeKg: restoredKg,
    stockAfterKg,
    referenceOrderId: before.id,
    note: `Pembatalan ${before.orderNumber}: ${cleanReason}`,
    actorId: input.actor.id,
    actorName: input.actor.name || input.actor.role,
    createdAt: nowIso,
  };

  let nextSummaries = db.salesSummaries;
  if (before.paymentStatus === "paid") {
    const orderDate = new Date(before.createdAt);
    const delta = buildSalesSummaryDelta(before, -1);
    nextSummaries = applySummaryDelta(
      db.salesSummaries,
      Number.isNaN(orderDate.getTime()) ? new Date() : orderDate,
      {
        totalRevenue: delta.totalRevenue,
        totalCogs: delta.totalCogs,
        grossProfit: delta.grossProfit,
        totalDamagedKg: 0,
        totalDamageLoss: 0,
        netProfitAfterDamage: delta.netProfitAfterDamage,
        totalOrders: delta.totalOrders,
        totalKgSold: delta.totalKgSold,
        kiosRevenue: delta.kiosRevenue,
        onlineRevenue: delta.onlineRevenue,
        paymentMethod: delta.paymentMethod,
        paymentAmountDelta: delta.paymentAmountDelta,
      },
      nowIso,
    );
  }

  const audit: AuditLog = {
    id: makeId("demo-audit"),
    actorId: input.actor.id,
    actorRole: input.actor.role,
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
  };

  saveDb({
    ...db,
    product: { ...db.product, stockInKg: stockAfterKg, updatedAt: nowIso },
    orders: db.orders.map((o) => (o.id === before.id ? updated : o)),
    receipts: db.receipts.map((r) =>
      r.id === before.receiptId ? { ...r, paymentStatus: "voided" as const } : r,
    ),
    stockLogs: [stockLog, ...db.stockLogs],
    salesSummaries: nextSummaries,
    auditLogs: [audit, ...db.auditLogs],
  });

  return updated;
}

export function demoUpdateUserRoleAndStatus(input: {
  actor: Pick<UserProfile, "id" | "role">;
  target: Pick<UserProfile, "id" | "role" | "isActive" | "name">;
  nextRole: UserRole;
  nextIsActive: boolean;
  reason?: string;
}): void {
  const permission = canManageTargetUser(
    input.actor.role,
    input.actor.id,
    input.target,
    input.nextRole,
  );
  if (!permission.ok) {
    throw new Error(permission.reason ?? "Anda tidak memiliki izin.");
  }
  if (
    input.target.role === input.nextRole &&
    input.target.isActive === input.nextIsActive
  ) {
    throw new Error("Tidak ada perubahan peran maupun status akun.");
  }

  const db = loadDb();
  const nowIso = new Date().toISOString();
  const audit: AuditLog = {
    id: makeId("demo-audit"),
    actorId: input.actor.id,
    actorRole: input.actor.role,
    action: "UPDATE_USER_ROLE_OR_STATUS",
    targetCollection: "users",
    targetId: input.target.id,
    beforeData: { role: input.target.role, isActive: input.target.isActive },
    afterData: { role: input.nextRole, isActive: input.nextIsActive },
    reason:
      input.reason?.trim() ||
      `Pembaruan akses akun ${input.target.name} oleh ${input.actor.role}.`,
    createdAt: nowIso,
  };

  saveDb({
    ...db,
    users: db.users.map((u) =>
      u.id === input.target.id
        ? {
            ...u,
            role: input.nextRole,
            isActive: input.nextIsActive,
            updatedAt: nowIso,
          }
        : u,
    ),
    auditLogs: [audit, ...db.auditLogs],
  });
}

export function demoUpdateStoreSettings(input: {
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
}): StoreSettings {
  if (!canManageStoreSettings(input.actor.role)) {
    throw new Error(
      "Hanya Owner dan Admin yang berwenang mengubah pengaturan toko.",
    );
  }
  const db = loadDb();
  const nowIso = new Date().toISOString();
  const isOwner = canEditStoreIdentityAndPolicies(input.actor.role);

  let nextSettings: StoreSettings;
  if (isOwner) {
    const parsed = updateStoreSettingsOwnerSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Input pengaturan toko tidak valid.",
      );
    }
    const normalizedWa = parsed.data.storeWhatsapp
      ? normalizeIndonesianPhone(parsed.data.storeWhatsapp)
      : "";
    nextSettings = {
      id: STORE_SETTINGS_DOC_ID,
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
  } else {
    const parsedAdmin = updateStoreSettingsAdminSchema.safeParse(input);
    if (!parsedAdmin.success) {
      throw new Error(
        parsedAdmin.error.issues[0]?.message ??
          "Data pengaturan ongkos kirim atau pembayaran tidak valid.",
      );
    }
    nextSettings = {
      ...db.storeSettings,
      defaultDeliveryFee: Math.round(parsedAdmin.data.defaultDeliveryFee),
      freeDeliveryMinKg: roundKg(parsedAdmin.data.freeDeliveryMinKg),
      bankName: parsedAdmin.data.bankName.trim(),
      bankAccountNumber: parsedAdmin.data.bankAccountNumber.trim(),
      bankAccountHolder: parsedAdmin.data.bankAccountHolder.trim(),
      qrisImageUrl: parsedAdmin.data.qrisImageUrl.trim(),
      updatedAt: nowIso,
    };
  }

  const audit: AuditLog = {
    id: makeId("demo-audit"),
    actorId: input.actor.id,
    actorRole: input.actor.role,
    action: "UPDATE_STORE_SETTINGS",
    targetCollection: "settings",
    targetId: STORE_SETTINGS_DOC_ID,
    beforeData: {
      storeName: db.storeSettings.storeName,
      defaultDeliveryFee: db.storeSettings.defaultDeliveryFee,
      freeDeliveryMinKg: db.storeSettings.freeDeliveryMinKg,
    },
    afterData: {
      storeName: nextSettings.storeName,
      defaultDeliveryFee: nextSettings.defaultDeliveryFee,
      freeDeliveryMinKg: nextSettings.freeDeliveryMinKg,
    },
    reason: input.reason.trim(),
    createdAt: nowIso,
  };

  saveDb({
    ...db,
    storeSettings: nextSettings,
    auditLogs: [audit, ...db.auditLogs],
  });

  return nextSettings;
}
