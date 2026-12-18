export const CACHE_TTL = {
  PRODUCTS: 300,
  CATEGORIES: 600,
  USER_PROFILE: 120,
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
} as const;
