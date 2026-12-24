export const MAIN_PRODUCT_ID = "telur-ayam-negeri";
export const STORE_SETTINGS_DOC_ID = "store_config";

export type UserRole = "owner" | "admin" | "karyawan" | "customer";

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  phoneCompleted: boolean;
  email: string;
  authProvider: "google" | "password";
  role: UserRole;
  isActive: boolean;
  fcmTokens: string[];
  createdAt: string;
  updatedAt: string;
}

export type UnitType = "kg" | "crate";

export interface Product {
  id: string;
  name: string;
  sku: string;
  stockInKg: number;
  reservedStockKg: number;
  crateWeightKg: number;
  pricePerKg: number;
  pricePerCrate: number;
  latestCostPerKg: number;
  minStockThresholdKg: number;
  isAvailable: boolean;
  updatedAt: string;
}

export type OrderChannel = "kios_pos" | "online";
export type DeliveryMethod = "walk_in" | "pickup" | "delivery";
export type PaymentMethod =
  | "cash"
  | "transfer"
  | "qris_store"
  | "cod"
  | "midtrans";
export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "expired"
  | "voided";
export type OrderStatus =
  | "waiting_payment"
  | "confirmed"
  | "processing"
  | "ready"
  | "out_for_delivery"
  | "completed"
  | "cancelled";

export interface OrderItem {
  productId: string;
  name: string;
  unitType: UnitType;
  qty: number;
  weightKg: number;
  unitPrice: number;
  costPerKgAtSale: number;
  subtotal: number;
}

export interface DeliveryAddress {
  address: string;
  landmark?: string;
  notes?: string;
  recipientPhone: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  channel: OrderChannel;
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  totalWeightKg: number;
  subtotalAmount: number;
  totalCogs: number;
  deliveryFee: number;
  totalAmount: number;
  deliveryMethod: DeliveryMethod;
  deliveryAddress?: DeliveryAddress;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  cashierId?: string;
  receiptId?: string;
  voidReason?: string;
  voidedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Receipt {
  id: string;
  receiptNumber: string;
  orderId: string;
  customerId: string;
  accessToken: string;
  channel: OrderChannel;
  customerName: string;
  customerPhone: string;
  itemsSnapshot: OrderItem[];
  totalWeightKg: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  issuedBy: string;
  sentToCustomer: boolean;
  sentAt?: string;
  createdAt: string;
}

export type StockLogType =
  | "IN"
  | "OUT_SALE_KIOS"
  | "OUT_SALE_ONLINE"
  | "DAMAGED"
  | "ADJUSTMENT";

export interface StockLog {
  id: string;
  productId: string;
  productName: string;
  type: StockLogType;
  unitInput: UnitType;
  quantityInput: number;
  costPerKg?: number;
  lossAmount?: number;
  stockBeforeKg: number;
  changeKg: number;
  stockAfterKg: number;
  referenceOrderId?: string;
  note: string;
  actorId: string;
  actorName: string;
  createdAt: string;
}

export interface SalesSummary {
  id: string;
  periodType: "daily" | "monthly" | "yearly";
  periodKey: string;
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
  breakdownByPaymentMethod: Record<string, number>;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  recipientId?: string;
  recipientRole: UserRole | "staff";
  type: "new_order" | "payment_success" | "order_status" | "low_stock";
  title: string;
  message: string;
  referenceId: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetId: string;
  beforeData?: Record<string, unknown>;
  afterData?: Record<string, unknown>;
  reason?: string;
  createdAt: string;
}

export interface StoreSettings {
  id: string;
  storeName: string;
  storeAddress: string;
  storeWhatsapp: string;
  defaultDeliveryFee: number;
  freeDeliveryMinKg: number;
  allowManualDeliveryFee: boolean;
  bootstrapped: boolean;
  updatedAt: string;
}

export interface StockReservation {
  id: string;
  orderId: string;
  productId: string;
  weightKg: number;
  status: "active" | "converted" | "released";
  expiresAt: string;
  createdAt: string;
}
