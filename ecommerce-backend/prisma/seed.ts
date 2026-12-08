// import { PrismaClient} from "@prisma/client";
// import { ROLES } from "../src/common/constants/roles";
// import { PERMISSIONS } from "../src/common/constants/permissions";

// const prisma = new PrismaClient();

// const permissionDescriptions: Record<string, string> = {
//   "users:read": "View users",
//   "users:update": "Update users",
//   "users:delete": "Delete users",

//   "products:read": "View products",
//   "products:create": "Create products",
//   "products:update": "Update products",
//   "products:delete": "Delete products",

//   "orders:read": "View orders",
//   "orders:update": "Update orders",

//   "inventory:read": "View inventory",
//   "inventory:update": "Update inventory",

//   "categories:manage": "Manage categories",
//   "coupons:manage": "Manage coupons",
//   "roles:manage": "Manage roles and permissions",
// };

// // adding from here for solving p not getting indentify issue
// type SeedPermission = {
//   id: string;
//   key: string;
// };


// async function main() {
//   const permissions = Object.values(PERMISSIONS);

//   for (const key of permissions) {
//     await prisma.permission.upsert({
//       where: { key },
//       update: {
//         description: permissionDescriptions[key],
//       },
//       create: {
//         key,
//         description: permissionDescriptions[key],
//       },
//     });
//   }

//   const customer = await prisma.role.upsert({
//     where: { name: ROLES.CUSTOMER },
//     update: {},
//     create: {
//       name: ROLES.CUSTOMER,
//       description: "Default shopping customer",
//     },
//   });

//   const admin = await prisma.role.upsert({
//     where: { name: ROLES.ADMIN },
//     update: {},
//     create: {
//       name: ROLES.ADMIN,
//       description: "Full administrative access",
//     },
//   });

//   const staff = await prisma.role.upsert({
//     where: { name: ROLES.STAFF },
//     update: {},
//     create: {
//       name: ROLES.STAFF,
//       description: "Operational staff access",
//     },
//   });

//   const allPermissions = await prisma.permission.findMany();

//   const adminPermissionIds = allPermissions.map((p) => ({
//     roleId: admin.id,
//     permissionId: p.id,
//   }));

//   await prisma.rolePermission.createMany({
//     data: adminPermissionIds,
//     skipDuplicates: true,
//   });

//   const customerPermissionKeys = [
//     PERMISSIONS.PRODUCTS_READ,
//   ];

//   const customerPermissions = allPermissions
//     .filter((p:) => customerPermissionKeys.includes(
//       p.key as typeof customerPermissionKeys[number],
//     ))
//     .map((p) => ({
//       roleId: customer.id,
//       permissionId: p.id,
//     }));

//   await prisma.rolePermission.createMany({
//     data: customerPermissions,
//     skipDuplicates: true,
//   });

//   const staffPermissionKeys = [
//     PERMISSIONS.PRODUCTS_READ,
//     PERMISSIONS.ORDERS_READ,
//     PERMISSIONS.ORDERS_UPDATE,
//     PERMISSIONS.INVENTORY_READ,
//     PERMISSIONS.INVENTORY_UPDATE,
//   ];

//   const staffPermissions = allPermissions
//     .filter((p) => staffPermissionKeys.includes(
//       p.key as typeof staffPermissionKeys[number],
//     ))
//     .map((p) => ({
//       roleId: staff.id,
//       permissionId: p.id,
//     }));

//   await prisma.rolePermission.createMany({
//     data: staffPermissions,
//     skipDuplicates: true,
//   });

//   console.log("Roles and permissions seeded successfully.");
// }

// main()
//   .catch((error) => {
//     console.error(error);
//     process.exitCode = 1;
//   })
//   .finally(async () => {
//     await prisma.$disconnect();
//   });