export const ORDER_STATUS_CODES = {
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  PROCESSING: "PROCESSING",
  SHIPPED: "SHIPPED",
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
  FAILED: "FAILED",
} as const;

export type OrderStatusCode =
  (typeof ORDER_STATUS_CODES)[keyof typeof ORDER_STATUS_CODES];

export interface OrderStatusDefinition {
  code: OrderStatusCode;
  label: string;
  isTerminal: boolean;
}

export const ORDER_STATUS_DEFINITIONS: readonly OrderStatusDefinition[] = [
  { code: ORDER_STATUS_CODES.PENDING, label: "Pending", isTerminal: false },
  { code: ORDER_STATUS_CODES.CONFIRMED, label: "Confirmed", isTerminal: false },
  {
    code: ORDER_STATUS_CODES.PROCESSING,
    label: "Processing",
    isTerminal: false,
  },
  { code: ORDER_STATUS_CODES.SHIPPED, label: "Shipped", isTerminal: false },
  {
    code: ORDER_STATUS_CODES.OUT_FOR_DELIVERY,
    label: "Out for Delivery",
    isTerminal: false,
  },
  { code: ORDER_STATUS_CODES.DELIVERED, label: "Delivered", isTerminal: true },
  { code: ORDER_STATUS_CODES.CANCELLED, label: "Cancelled", isTerminal: true },
  { code: ORDER_STATUS_CODES.FAILED, label: "Failed", isTerminal: true },
] as const;

export const ORDER_STATUS_VALUES: readonly OrderStatusCode[] =
  ORDER_STATUS_DEFINITIONS.map((status) => status.code);

export const TERMINAL_ORDER_STATUSES: readonly OrderStatusCode[] =
  ORDER_STATUS_DEFINITIONS.filter((status) => status.isTerminal).map(
    (status) => status.code,
  );

export const ORDER_STATUS_TRANSITIONS: Readonly<
  Record<OrderStatusCode, readonly OrderStatusCode[]>
> = {
  [ORDER_STATUS_CODES.PENDING]: [
    ORDER_STATUS_CODES.CONFIRMED,
    ORDER_STATUS_CODES.CANCELLED,
    ORDER_STATUS_CODES.FAILED,
  ],
  [ORDER_STATUS_CODES.CONFIRMED]: [
    ORDER_STATUS_CODES.PROCESSING,
    ORDER_STATUS_CODES.CANCELLED,
    ORDER_STATUS_CODES.FAILED,
  ],
  [ORDER_STATUS_CODES.PROCESSING]: [
    ORDER_STATUS_CODES.SHIPPED,
    ORDER_STATUS_CODES.CANCELLED,
  ],
  [ORDER_STATUS_CODES.SHIPPED]: [ORDER_STATUS_CODES.OUT_FOR_DELIVERY],
  [ORDER_STATUS_CODES.OUT_FOR_DELIVERY]: [ORDER_STATUS_CODES.DELIVERED],
  [ORDER_STATUS_CODES.DELIVERED]: [],
  [ORDER_STATUS_CODES.CANCELLED]: [],
  [ORDER_STATUS_CODES.FAILED]: [],
};

export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatusCode[] = [
  ORDER_STATUS_CODES.PENDING,
  ORDER_STATUS_CODES.CONFIRMED,
  ORDER_STATUS_CODES.PROCESSING,
];

export const ORDER_STATUS_ACTOR_TYPES = {
  CUSTOMER: "CUSTOMER",
  ADMIN: "ADMIN",
  SYSTEM: "SYSTEM",
  WEBHOOK: "WEBHOOK",
} as const;

export type OrderStatusActorTypeValue =
  (typeof ORDER_STATUS_ACTOR_TYPES)[keyof typeof ORDER_STATUS_ACTOR_TYPES];

export const AUDIT_ENTITY_TYPES = {
  ORDER: "ORDER",
} as const;

export type AuditEntityType =
  (typeof AUDIT_ENTITY_TYPES)[keyof typeof AUDIT_ENTITY_TYPES];

export const AUDIT_ACTIONS = {
  ORDER_CREATED: "ORDER_CREATED",
  ORDER_PAYMENT_CONFIRMED: "ORDER_PAYMENT_CONFIRMED",
  ORDER_PAYMENT_STATUS_CHANGED: "ORDER_PAYMENT_STATUS_CHANGED",
  ORDER_STATUS_UPDATED: "ORDER_STATUS_UPDATED",
  ORDER_CANCELLED: "ORDER_CANCELLED",
  ORDER_FAILED: "ORDER_FAILED",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];
