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
    list: (queryHash = "active") => `products:v3:list:${queryHash}`,
    detail: (productId: string) => `products:v3:id:${productId}`,
    slug: (slug: string) => `products:v3:slug:${slug}`,
    featured: (queryHash = "default") =>
      `products:v3:featured:${queryHash}`,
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
    variantDetail: (variantId: string) => `inventory:variant:${variantId}`,
    lowStock: (queryHash = "default") => `inventory:low-stock:${queryHash}`,
    listPattern: "inventory:list:*",
    lowStockPattern: "inventory:low-stock:*",
  },
  variants: {
    attributesList: (queryHash = "all") => `variants:attributes:${queryHash}`,
    attributesPattern: "variants:attributes:*",
    productList: (productId: string) => `variants:product:${productId}`,
    detail: (variantId: string) => `variants:detail:${variantId}`,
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
  verification: {
    otp: (channel: string, userId: string) => `otp:v1:${channel}:${userId}`,
    cooldown: (channel: string, userId: string) =>
      `otp:v1:cooldown:${channel}:${userId}`,
    rateLimitDestination: (channel: string, destinationHash: string) =>
      `otp:v1:rl:dest:${channel}:${destinationHash}`,
    rateLimitUser: (channel: string, userId: string) =>
      `otp:v1:rl:user:${channel}:${userId}`,
    rateLimitIp: (channel: string, ipHash: string) =>
      `otp:v1:rl:ip:${channel}:${ipHash}`,
    lock: (channel: string, userId: string) =>
      `otp:v1:lock:${channel}:${userId}`,
  },
} as const;
