import {
  Boxes,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Package,
  Store,
  Tags,
} from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { ADMIN_PERMISSIONS } from "../constants/admin.constants";
import { authService } from "../services/auth.service";
import { useAuthStore } from "../store/auth.store";

const navigation = [
  {
    label: "Overview",
    to: "/admin",
    end: true,
    permission: null,
    icon: LayoutDashboard,
  },
  {
    label: "Products",
    to: "/admin/products",
    end: false,
    permission: ADMIN_PERMISSIONS.PRODUCTS_READ,
    icon: Package,
  },
  {
    label: "Categories",
    to: "/admin/categories",
    end: false,
    permission: ADMIN_PERMISSIONS.CATEGORIES_MANAGE,
    icon: Tags,
  },
  {
    label: "Inventory",
    to: "/admin/inventory",
    end: false,
    permission: ADMIN_PERMISSIONS.INVENTORY_READ,
    icon: Boxes,
  },
  {
    label: "Orders",
    to: "/admin/orders",
    end: false,
    permission: ADMIN_PERMISSIONS.ORDERS_READ,
    icon: ClipboardList,
  },
] as const;

export function AdminLayout() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const permissions = new Set(
    (user?.roles ?? []).flatMap(({ role }) =>
      role.permissions.map(({ key }) => key),
    ),
  );

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await authService.logout();
      navigate("/login", { replace: true });
    } catch {
      navigate("/login", {
        replace: true,
        state: {
          message:
            "You were signed out on this device, but the server could not confirm token revocation.",
        },
      });
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-[90rem] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-950"
            to="/admin"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-900 text-white">
              <Store aria-hidden="true" className="size-5" />
            </span>
            Market <span className="font-medium text-slate-500">Admin</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:inline">
              {user?.firstName ?? "Administrator"}
            </span>
            <Link
              className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              to="/"
            >
              <Store aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">View storefront</span>
            </Link>
            <button
              className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
              disabled={isLoggingOut}
              onClick={handleLogout}
              type="button"
            >
              <LogOut aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[90rem] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8 lg:px-8 lg:py-8">
        <aside>
          <nav
            aria-label="Administration"
            className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 lg:sticky lg:top-6 lg:flex-col lg:overflow-visible lg:p-3"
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
