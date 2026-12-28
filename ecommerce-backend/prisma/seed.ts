import { PrismaClient } from "../generated/prisma/client"; 
import {
  ORDER_STATUS_DEFINITIONS,
  PERMISSION_DESCRIPTIONS,
  PERMISSIONS,
  ROLES,
} from "../src/common/constants";

interface CategorySeedItem {
  name: string;
  slug: string;
  description: string;
}

interface CategorySeed extends CategorySeedItem {
  children: CategorySeedItem[];
}

const categoryHierarchy: CategorySeed[] = [
  {
    name: "Electronics",
    slug: "electronics",
    description: "Devices, consumer electronics, and related accessories.",
    children: [
      { name: "Mobiles", slug: "mobiles", description: "Smartphones and mobile phones." },
      { name: "Laptops", slug: "laptops", description: "Personal, business, and gaming laptops." },
      { name: "Tablets", slug: "tablets", description: "Tablets, e-readers, and tablet devices." },
      { name: "Headphones", slug: "headphones", description: "Headphones, earbuds, and personal audio." },
      { name: "Smart Watches", slug: "smart-watches", description: "Connected watches and wearable devices." },
      { name: "Cameras", slug: "cameras", description: "Digital cameras, lenses, and photography equipment." },
      { name: "Accessories", slug: "electronics-accessories", description: "Chargers, cables, cases, and device accessories." },
    ],
  },
  {
    name: "Fashion",
    slug: "fashion",
    description: "Clothing, footwear, bags, and fashion accessories.",
    children: [
      { name: "Men's Clothing", slug: "mens-clothing", description: "Everyday, formal, and casual clothing for men." },
      { name: "Women's Clothing", slug: "womens-clothing", description: "Everyday, formal, and casual clothing for women." },
      { name: "Footwear", slug: "footwear", description: "Shoes, sandals, and footwear for every occasion." },
      { name: "Watches", slug: "watches", description: "Classic and fashion watches." },
      { name: "Bags", slug: "bags", description: "Handbags, backpacks, luggage, and everyday bags." },
      { name: "Accessories", slug: "fashion-accessories", description: "Belts, wallets, jewellery, and fashion accessories." },
    ],
  },
  {
    name: "Home & Kitchen",
    slug: "home-kitchen",
    description: "Furniture, appliances, and essentials for the home.",
    children: [
      { name: "Furniture", slug: "furniture", description: "Furniture for living rooms, bedrooms, and workspaces." },
      { name: "Kitchen Appliances", slug: "kitchen-appliances", description: "Appliances and tools for cooking and food preparation." },
      { name: "Home Decor", slug: "home-decor", description: "Decorative accents and furnishings for the home." },
      { name: "Bedding", slug: "bedding", description: "Bed sheets, blankets, pillows, and bedding essentials." },
      { name: "Lighting", slug: "lighting", description: "Indoor lighting, lamps, and lighting accessories." },
    ],
  },
  {
    name: "Beauty & Personal Care",
    slug: "beauty-personal-care",
    description: "Beauty, grooming, and personal care products.",
    children: [
      { name: "Skincare", slug: "skincare", description: "Cleansers, moisturizers, and skincare treatments." },
      { name: "Haircare", slug: "haircare", description: "Shampoo, conditioners, styling, and hair treatments." },
      { name: "Makeup", slug: "makeup", description: "Cosmetics and makeup essentials." },
      { name: "Fragrances", slug: "fragrances", description: "Perfumes, colognes, and personal fragrances." },
      { name: "Personal Care", slug: "personal-care", description: "Daily hygiene, grooming, and personal wellness essentials." },
    ],
  },
  {
    name: "Sports & Fitness",
    slug: "sports-fitness",
    description: "Equipment, apparel, and accessories for active lifestyles.",
    children: [
      { name: "Fitness Equipment", slug: "fitness-equipment", description: "Equipment for home and gym workouts." },
      { name: "Sportswear", slug: "sportswear", description: "Performance clothing and activewear." },
      { name: "Outdoor Equipment", slug: "outdoor-equipment", description: "Gear for camping, hiking, and outdoor recreation." },
      { name: "Sports Accessories", slug: "sports-accessories", description: "Accessories and essentials for sports and training." },
    ],
  },
  {
    name: "Books",
    slug: "books",
    description: "Books for entertainment, learning, and exam preparation.",
    children: [
      { name: "Fiction", slug: "fiction", description: "Novels, short stories, and other works of fiction." },
      { name: "Non-Fiction", slug: "non-fiction", description: "Biographies, history, business, and general non-fiction." },
      { name: "Educational Books", slug: "educational-books", description: "Textbooks and study resources for learners." },
      { name: "Competitive Exam Books", slug: "competitive-exam-books", description: "Preparation guides and practice books for competitive exams." },
    ],
  },
];

const prisma = new PrismaClient();

async function upsertCategory(
  category: CategorySeedItem,
  parentId: number | null,
) {
  return prisma.category.upsert({
    where: { slug: category.slug },
    update: {
      name: category.name,
      description: category.description,
      parentId,
    },
    create: {
      name: category.name,
      slug: category.slug,
      description: category.description,
      parentId,
      isActive: true,
    },
  });
}

async function seedProductsForCategory(
  category: CategorySeedItem,
  categoryId: number,
  categoryNumber: number,
): Promise<number> {
  const categorySnapshot = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { name: true, slug: true, isActive: true },
  });
  if (!categorySnapshot) {
    throw new Error(
      `Category ${categoryId} was not found while seeding products.`,
    );
  }

  for (const productNumber of [1, 2]) {
    const slug = `${category.slug}-sample-product-${productNumber}`;
    const sku = `SEED-${category.slug.toUpperCase()}-${productNumber}`;
    const price = `${1000 + categoryNumber * 100 + productNumber * 50}.00`;
    const compareAtPrice = `${1200 + categoryNumber * 100 + productNumber * 50}.00`;
    const productData = {
      name: `${category.name} Sample Product ${productNumber}`,
      sku,
      description: category.description,
      shortDescription: `Sample product ${productNumber} in ${category.name}.`,
      brand: "Demo Brand",
      price,
      compareAtPrice,
      categoryId,
      categorySnapshot,
      status: "ACTIVE" as const,
      isFeatured: productNumber === 1,
    };

    await prisma.product.upsert({
      where: { slug },
      update: productData,
      create: {
        ...productData,
        slug,
      },
    });
  }

  return 2;
}

async function main() {
  const permissions = Object.values(PERMISSIONS);

  for (const key of permissions) {
    await prisma.permission.upsert({
      where: { key },
      update: {
        description: PERMISSION_DESCRIPTIONS[key],
      },
      create: {
        key,
        description: PERMISSION_DESCRIPTIONS[key],
      },
    });
  }

  const user = await prisma.role.upsert({
    where: { name: ROLES.USER },
    update: {},
    create: {
      name: ROLES.USER,
      description: "Default user account",
    },
  });

  const admin = await prisma.role.upsert({
    where: { name: ROLES.ADMIN },
    update: {},
    create: {
      name: ROLES.ADMIN,
      description: "Full administrative access",
    },
  });
  const allPermissions = await prisma.permission.findMany({
    where: { key: { in: permissions } },
  });

  const adminPermissionIds = allPermissions.map((p) => ({
    roleId: admin.id,
    permissionId: p.id,
  }));

  await prisma.rolePermission.createMany({
    data: adminPermissionIds,
    skipDuplicates: true,
  });
  const userPermissionKeys = [
    PERMISSIONS.PRODUCTS_READ,
  ];

  const userPermissions = allPermissions
    .filter((p) => userPermissionKeys.includes(p.key as typeof userPermissionKeys[number]))
    .map((p) => ({
      roleId: user.id,
      permissionId: p.id,
    }));

  await prisma.rolePermission.createMany({
    data: userPermissions,
    skipDuplicates: true,
  });

  let seededChildCount = 0;
  let seededProductCount = 0;
  let categoryNumber = 0;
  for (const parentSeed of categoryHierarchy) {
    const parent = await upsertCategory(parentSeed, null);
    seededProductCount += await seedProductsForCategory(
      parentSeed,
      parent.id,
      categoryNumber++,
    );
    for (const childSeed of parentSeed.children) {
      const child = await upsertCategory(childSeed, parent.id);
      seededProductCount += await seedProductsForCategory(
        childSeed,
        child.id,
        categoryNumber++,
      );
      seededChildCount += 1;
    }
  }

  for (const status of ORDER_STATUS_DEFINITIONS) {
    await prisma.orderStatusLookup.upsert({
      where: { code: status.code },
      update: {
        label: status.label,
        isTerminal: status.isTerminal,
      },
      create: {
        code: status.code,
        label: status.label,
        isTerminal: status.isTerminal,
      },
    });
  }

  console.log("Order statuses seeded successfully.");
  console.log("Roles and permissions seeded successfully.");
  console.log(
    `Category hierarchy seeded: ${categoryHierarchy.length} parents, ${seededChildCount} children.`,
  );
  console.log(
    `Products seeded: ${seededProductCount} across ${categoryNumber} categories (2 per category).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });