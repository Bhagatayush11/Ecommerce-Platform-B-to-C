export const CACHE_TTL = {
  PRODUCTS: 300,
  CATEGORIES: 600,
  USER_PROFILE: 120,
  INVENTORY: 120,
  CART: 120,
  ORDERS: 60,
  PAYMENTS: 60,
} as const;

export const CACHE_KEYS = {
  products: {
    list: (queryHash = "active") => `products:v2:list:${queryHash}`,
    detail: (productId: string) => `products:v2:id:${productId}`,
    slug: (slug: string) => `products:v2:slug:${slug}`,
    featured: (queryHash = "default") =>
      `products:v2:featured:${queryHash}`,
  },
  productImages: {
    list: (productId: string) => `product-images:list:${productId}`,
    detail: (imageId: string) => `product-images:detail:${imageId}`,
  },
  categories: {
    list: (queryHash = "active") => `categories:list:${queryHash}`,
    detail: (categoryId: number) => `categories:id:${categoryId}`,
    slug: (slug: string) => `categories:slug:${slug}`,
    tree: "categories:tree",
  },
  users: {
    profile: (userId: string) => `users:profile:${userId}`,
  },
  inventory: {
    list: (queryHash = "default") => `inventory:list:${queryHash}`,
    detail: (productId: string) => `inventory:product:${productId}`,
    lowStock: (queryHash = "default") => `inventory:low-stock:${queryHash}`,
    listPattern: "inventory:list:*",
    lowStockPattern: "inventory:low-stock:*",
  },
  cart: {
    user: (userId: string) => `cart:user:${userId}`,
  },
  orders: {
    userList: (userId: string, queryHash = "default") =>
      `orders:user:${userId}:${queryHash}`,
    userListPattern: (userId: string) => `orders:user:${userId}:*`,
    detail: (orderId: string) => `orders:detail:${orderId}`,
    adminList: (queryHash = "default") => `orders:admin:list:${queryHash}`,
    adminListPattern: "orders:admin:list:*",
  },
  payments: {
    detail: (paymentId: string) => `payments:detail:${paymentId}`,
    orderList: (orderId: string) => `payments:order:${orderId}`,
    adminList: (queryHash = "default") => `payments:admin:list:${queryHash}`,
    adminListPattern: "payments:admin:list:*",
  },
} as const;
