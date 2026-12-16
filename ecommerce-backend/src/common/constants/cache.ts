export const CACHE_TTL = {
  PRODUCTS: 300,
  CATEGORIES: 600,
  USER_PROFILE: 120,
} as const;

export const CACHE_KEYS = {
  products: {
    list: (queryHash = "active") => `products:list:${queryHash}`,
    detail: (productId: string) => `products:id:${productId}`,
    slug: (slug: string) => `products:slug:${slug}`,
    featured: (queryHash = "default") =>
      `products:featured:${queryHash}`,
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
} as const;
