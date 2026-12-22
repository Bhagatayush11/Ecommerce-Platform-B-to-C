import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Menu,
  Package,
  Store,
  ShoppingCart,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "../common/Button";
import { SearchBar } from "../common/SearchBar";
import { CART_QUERY_KEY } from "../../constants/cart.constants";
import { ORDERS_QUERY_KEYS } from "../../constants/orders.constants";
import { useCanAccessCart, useCart } from "../../hooks/useCart";
import {
  useUserProfile,
  userProfileQueryKey,
} from "../../hooks/useUserProfile";
import { authService } from "../../services/auth.service";
import { useAuthStore } from "../../store/auth.store";
import { toApiError } from "../../utils/api-error";

interface NavbarProps {
  onSearch: (query: string) => void;
}

const navigationLinks = [
  { label: "Shop", to: "/products" },
  { label: "Categories", to: "/categories" },
  { label: "New arrivals", to: "/products?sortBy=createdAt&sortOrder=desc" },
];

export function Navbar({ onSearch }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { pathname } = useLocation();
  const showStoreNavigation = pathname === "/";
  const isDashboard = pathname.startsWith("/dashboard");
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const userProfileQuery = useUserProfile(
    Boolean(accessToken) && !user?.roles?.length && pathname !== "/login",
  );
  const canAccessCart = useCanAccessCart();
  const cartQuery = useCart();
  const cartItemCount = canAccessCart ? (cartQuery.data?.totalItems ?? 0) : 0;
  const roles = user?.roles?.length
    ? user.roles
    : (userProfileQuery.data?.roles ?? []);
  const isAdmin = roles.some(({ role }) => role.name === "ADMIN");
  const canAccessOrders =
    canAccessCart &&
    !isAdmin &&
    roles.some(({ role }) => role.name === "USER");

  useEffect(() => {
    if (accessToken && !user?.roles?.length && userProfileQuery.data) {
      setUser(userProfileQuery.data);
    }
  }, [accessToken, setUser, user?.roles?.length, userProfileQuery.data]);

  useEffect(() => {
    if (!accessToken) {
      queryClient.removeQueries({ queryKey: CART_QUERY_KEY });
      queryClient.removeQueries({ queryKey: ORDERS_QUERY_KEYS.customerAll });
      queryClient.removeQueries({ queryKey: ORDERS_QUERY_KEYS.adminAll });
      queryClient.removeQueries({ queryKey: userProfileQueryKey });
    }
  }, [accessToken, queryClient]);

  function closeMenu() {
    setMenuOpen(false);
  }

  async function handleSignOut() {
    setLogoutError(null);
    setIsLoggingOut(true);
    try {
      await authService.logout();
      queryClient.removeQueries({ queryKey: CART_QUERY_KEY });
      queryClient.removeQueries({ queryKey: ORDERS_QUERY_KEYS.customerAll });
      queryClient.removeQueries({ queryKey: ORDERS_QUERY_KEYS.adminAll });
      closeMenu();
    } catch (error) {
      setLogoutError(toApiError(error).message);
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="bg-emerald-950 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-[76px] items-center justify-between gap-4">
            <Link
              aria-label="Market home"
              className="inline-flex shrink-0 items-center gap-2.5 rounded-lg text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200"
              onClick={closeMenu}
              to="/"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-emerald-200 text-emerald-950">
                <img
                  alt=""
                  aria-hidden="true"
                  className="block size-7 shrink-0 object-contain"
                  draggable={false}
                  height={28}
                  src="/market-logo.png"
                  width={28}
                />
              </span>
              <span className="text-xl font-bold tracking-tight">Market</span>
            </Link>

            {showStoreNavigation && (
              <SearchBar
                className="hidden max-w-xl flex-1 md:flex"
                onSearch={onSearch}
              />
            )}

            <div className="flex shrink-0 items-center gap-2">
              {canAccessCart && (
                <Link
                  aria-label={
                    cartItemCount > 0
                      ? `Shopping cart, ${cartItemCount} ${cartItemCount === 1 ? "item" : "items"}`
                      : "Shopping cart"
                  }
                  className="relative inline-flex size-10 items-center justify-center rounded-full text-emerald-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
                  onClick={closeMenu}
                  to="/cart"
                >
                  <ShoppingCart aria-hidden="true" className="size-5" />
                  {cartItemCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-emerald-200 px-1 py-0.5 text-[10px] leading-none font-bold tabular-nums text-emerald-950"
                    >
                      {cartItemCount > 99 ? "99+" : cartItemCount}
                    </span>
                  )}
                </Link>
              )}
              {accessToken ? (
                <div className="hidden items-center gap-1 sm:flex">
                  {canAccessOrders && (
                    <Link
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-emerald-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
                      to="/orders"
                    >
                      <Package aria-hidden="true" className="size-[17px]" />
                      <span className="hidden lg:inline">Orders</span>
                    </Link>
                  )}
                  <Link
                    className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-emerald-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
                    to="/account"
                  >
                    <UserRound aria-hidden="true" className="size-[18px]" />
                    <span>{user?.firstName ?? "Account"}</span>
                  </Link>
                  {isAdmin && (
                    <Link
                      className="hidden min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-emerald-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200 lg:inline-flex"
                      to={isDashboard ? "/" : "/dashboard"}
                    >
                      {isDashboard ? (
                        <Store
                          aria-hidden="true"
                          className="size-[17px]"
                        />
                      ) : (
                        <LayoutDashboard
                          aria-hidden="true"
                          className="size-[17px]"
                        />
                      )}
                      <span>{isDashboard ? "Storefront" : "Dashboard"}</span>
                    </Link>
                  )}
                  <button
                    className="inline-flex min-h-9 items-center justify-center rounded-full px-3 text-sm font-semibold text-emerald-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={isLoggingOut}
                    onClick={handleSignOut}
                    type="button"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <Link
                  className="hidden min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-emerald-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200 sm:inline-flex"
                  to="/login"
                >
                  <UserRound aria-hidden="true" className="size-[18px]" />
                  <span>Sign in</span>
                </Link>
              )}
              <button
                aria-controls="primary-navigation"
                aria-expanded={menuOpen}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                className="flex size-10 items-center justify-center rounded-full text-emerald-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200 md:hidden"
                onClick={() => setMenuOpen((isOpen) => !isOpen)}
                type="button"
              >
                {menuOpen ? (
                  <X aria-hidden="true" className="size-5" />
                ) : (
                  <Menu aria-hidden="true" className="size-5" />
                )}
              </button>
            </div>
          </div>

          {showStoreNavigation && (
            <div className="pb-3 md:hidden">
              <SearchBar onSearch={onSearch} />
            </div>
          )}

          {logoutError && (
            <p
              className="mb-3 rounded-xl bg-rose-500/20 px-3 py-2 text-sm text-rose-100"
              role="alert"
            >
              Sign-out request failed: {logoutError}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <nav
          aria-label="Primary navigation"
          className={`${menuOpen ? "block" : "hidden"} ${showStoreNavigation ? "md:block" : "md:hidden"} border-t border-slate-100`}
          id="primary-navigation"
        >
          <div className="flex flex-col gap-1 py-2 md:flex-row md:items-center md:justify-center md:gap-10 md:py-0">
            {showStoreNavigation &&
              navigationLinks.map((item) => (
                <Link
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 md:rounded-none md:px-0 md:py-4"
                  key={item.label}
                  onClick={closeMenu}
                  to={item.to}
                >
                  {item.label}
                </Link>
              ))}
            {accessToken ? (
              <>
                {canAccessOrders && (
                  <Link
                    className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 md:hidden"
                    onClick={closeMenu}
                    to="/orders"
                  >
                    <Package aria-hidden="true" className="size-4" />
                    My orders
                  </Link>
                )}
                <Link
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 md:hidden"
                  onClick={closeMenu}
                  to="/account"
                >
                  <UserRound aria-hidden="true" className="size-4" />
                  My account
                </Link>
                {isAdmin && (
                  <Link
                    className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 md:hidden"
                    onClick={closeMenu}
                    to={isDashboard ? "/" : "/dashboard"}
                  >
                    {isDashboard ? (
                      <Store aria-hidden="true" className="size-4" />
                    ) : (
                      <LayoutDashboard
                        aria-hidden="true"
                        className="size-4"
                      />
                    )}
                    {isDashboard ? "Storefront" : "Dashboard"}
                  </Link>
                )}
                <Button
                  className="m-2 sm:hidden"
                  loading={isLoggingOut}
                  onClick={handleSignOut}
                  variant="ghost"
                >
                  Sign out
                </Button>
              </>
            ) : (
              <Link
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:hidden"
                onClick={closeMenu}
                to="/login"
              >
                <UserRound aria-hidden="true" className="size-4" />
                Sign in
              </Link>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
