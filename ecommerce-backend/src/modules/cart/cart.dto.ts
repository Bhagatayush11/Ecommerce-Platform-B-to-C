import { Prisma } from "../../../generated/prisma";

export type CartItemAvailabilityStatus =
  | "AVAILABLE"
  | "OUT_OF_STOCK"
  | "INSUFFICIENT_STOCK"
  | "UNAVAILABLE";

export interface CachedCartItemRecord {
  id: string;
  productId: string;
  quantity: number;
}

export interface CachedCartRecord {
  id: string;
  userId: string;
  items: CachedCartItemRecord[];
}

export interface CartProductRecord {
  id: string;
  name: string;
  slug: string;
  sku: string;
  price: Prisma.Decimal;
  status: string;
  category: {
    isActive: boolean;
  };
  images: Array<{
    imageUrl: string;
  }>;
  inventory: {
    availableStock: number;
  } | null;
}

export interface CartItemResponseDTO {
  id: string;
  productId: string;
  productName: string;
  slug: string;
  sku: string;
  imageUrl: string | null;
  unitPrice: string;
  quantity: number;
  subtotal: string;
  availableStock: number | null;
  availabilityStatus: CartItemAvailabilityStatus;
  isPurchasable: boolean;
}

export interface CartResponseDTO {
  id: string | null;
  items: CartItemResponseDTO[];
  totalItems: number;
  subtotal: string;
  totalAmount: string;
}

export function decimalToCents(value: Prisma.Decimal | string): bigint {
  const formatted =
    typeof value === "string" ? value : value.toFixed(2);
  const [whole, fraction = ""] = formatted.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0").slice(0, 2));
}

export function centsToDecimalString(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const fraction = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function toEmptyCartDTO(id: string | null = null): CartResponseDTO {
  return {
    id,
    items: [],
    totalItems: 0,
    subtotal: "0.00",
    totalAmount: "0.00",
  };
}

export function toCartResponseDTO(
  cart: CachedCartRecord,
  products: CartProductRecord[],
): CartResponseDTO {
  const productMap = new Map(products.map((product) => [product.id, product]));
  let totalItems = 0;
  let totalCents = 0n;

  const items: CartItemResponseDTO[] = cart.items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      totalItems += item.quantity;
      return {
        id: item.id,
        productId: item.productId,
        productName: "Unavailable Product",
        slug: "",
        sku: "",
        imageUrl: null,
        unitPrice: "0.00",
        quantity: item.quantity,
        subtotal: "0.00",
        availableStock: 0,
        availabilityStatus: "UNAVAILABLE",
        isPurchasable: false,
      };
    }

    const isActiveProduct =
      product.status === "ACTIVE" && product.category.isActive;
    const availableStock = product.inventory?.availableStock ?? null;

    let availabilityStatus: CartItemAvailabilityStatus = "AVAILABLE";
    if (!isActiveProduct) {
      availabilityStatus = "UNAVAILABLE";
    } else if (availableStock !== null && availableStock <= 0) {
      availabilityStatus = "OUT_OF_STOCK";
    } else if (availableStock !== null && availableStock < item.quantity) {
      availabilityStatus = "INSUFFICIENT_STOCK";
    }

    const unitPriceCents = decimalToCents(product.price);
    const subtotalCents = unitPriceCents * BigInt(item.quantity);
    totalItems += item.quantity;
    totalCents += subtotalCents;

    return {
      id: item.id,
      productId: product.id,
      productName: product.name,
      slug: product.slug,
      sku: product.sku,
      imageUrl: product.images[0]?.imageUrl ?? null,
      unitPrice: centsToDecimalString(unitPriceCents),
      quantity: item.quantity,
      subtotal: centsToDecimalString(subtotalCents),
      availableStock,
      availabilityStatus,
      isPurchasable: availabilityStatus === "AVAILABLE",
    };
  });

  const formattedTotal = centsToDecimalString(totalCents);
  return {
    id: cart.id,
    items,
    totalItems,
    subtotal: formattedTotal,
    totalAmount: formattedTotal,
  };
}
