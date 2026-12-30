import {
  Boxes,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Package,
  Tags,
  Upload,
  Users,
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Navbar } from "../components/layout/Navbar";
import { ADMIN_PERMISSIONS } from "../constants/admin.constants";
import { useAuthStore } from "../store/auth.store";

const navigation = [
  {
    label: "Overview",
    to: "/dashboard",
    end: true,
    permission: null,
    icon: LayoutDashboard,
  },
  {
    label: "Products",
    to: "/dashboard/products",
    end: true,
    permission: ADMIN_PERMISSIONS.PRODUCTS_READ,
    icon: Package,
  },
  {
    label: "Bulk Import",
    to: "/dashboard/products/import",
    end: false,
    permission: ADMIN_PERMISSIONS.PRODUCTS_CREATE,
    icon: Upload,
  },
  {
    label: "Categories",
    to: "/dashboard/categories",
    end: false,
    permission: ADMIN_PERMISSIONS.CATEGORIES_MANAGE,
    icon: Tags,
  },
  {
    label: "Inventory",
    to: "/dashboard/inventory",
    end: false,
    permission: ADMIN_PERMISSIONS.INVENTORY_READ,
    icon: Boxes,
  },
  {
    label: "Manage users",
    to: "/dashboard/users",
    end: false,
    permission: ADMIN_PERMISSIONS.USERS_READ,
    icon: Users,
  },
  {
    label: "Orders",
    to: "/dashboard/orders",
    end: false,
    permission: ADMIN_PERMISSIONS.ORDERS_READ,
    icon: ClipboardList,
  },
  {
    label: "Payments",
    to: "/dashboard/payments",
    end: false,
    permission: ADMIN_PERMISSIONS.PAYMENTS_READ,
    icon: CreditCard,
  },
] as const;

export function DashboardLayout() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const permissions = new Set(
    (user?.roles ?? []).flatMap(({ role }) =>
      role.permissions.map(({ key }) => key),
    ),
  );

  function handleSearch(query: string) {
    navigate(`/products?search=${encodeURIComponent(query)}`);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar onSearch={handleSearch} />
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8 lg:px-8 lg:py-8">
        <aside>
          <nav
            aria-label="Dashboard"
            className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 lg:sticky lg:top-32 lg:flex-col lg:overflow-visible lg:p-3"
          >
            {navigation
              .filter(
                (item) =>
                  item.permission === null || permissions.has(item.permission),
              )
              .map(({ end, icon: Icon, label, to }) => (
                <NavLink
                  className={({ isActive }) =>
                    `inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      isActive
                        ? "bg-emerald-50 text-emerald-950"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                    }`
                  }
                  end={end}
                  key={to}
                  to={to}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {label}
                </NavLink>
              ))}
          </nav>
        </aside>
        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
