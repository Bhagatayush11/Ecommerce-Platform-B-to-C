export type CartItemAvailabilityStatus =
  | "AVAILABLE"
  | "OUT_OF_STOCK"
  | "INSUFFICIENT_STOCK"
  | "UNAVAILABLE";

export interface CartVariantAttribute {
  attributeId: string;
  attributeName: string;
  valueId: string;
  value: string;
  colorHex: string | null;
}

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string | null;
  productName: string;
  slug: string;
  sku: string;
  variantLabel?: string | null;
  variantAttributes?: CartVariantAttribute[];
  imageUrl: string | null;
  unitPrice: string;
  quantity: number;
  subtotal: string;
  availableStock: number | null;
  availabilityStatus: CartItemAvailabilityStatus;
  isPurchasable: boolean;
}

export interface Cart {
  id: string | null;
  items: CartItem[];
  totalItems: number;
  subtotal: string;
  totalAmount: string;
}

export interface CartMutationResponse {
  message: string;
  data: Cart;
}

export interface CartClearResponse {
  message: string;
}

export interface AddCartItemInput {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface UpdateCartItemInput {
  quantity: number;
}

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "FAILED";

export type PaymentStatus =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export interface OrderAddressSnapshot {
  type: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  country: string;
  postalCode: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId?: string | null;
  productName: string;
  productImage: string | null;
  sku: string | null;
  variantAttributes?: CartVariantAttribute[] | null;
  unitPrice: string;
  quantity: number;
  subtotal: string;
}

export interface OrderStatusHistoryEntry {
  id: string;
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  changedBy: string | null;
  reason: string | null;
  createdAt: string;
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  totalAmount: string;
  currency: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  items: OrderItem[];
  shippingAddress: OrderAddressSnapshot;
  billingAddress: OrderAddressSnapshot | null;
  notes: string | null;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderInput {
  shippingAddressId: string;
  billingAddressId?: string | undefined;
  notes?: string | undefined;
  idempotencyKey?: string | undefined;
}

export interface CreateOrderResponse {
  message: string;
  data: OrderDetail;
}
