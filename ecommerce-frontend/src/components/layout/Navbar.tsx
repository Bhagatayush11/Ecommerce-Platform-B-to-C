import { useQueryClient } from "@tanstack/react-query";
import { Menu, Package, ShoppingBag, ShoppingCart, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../common/Button";
import { SearchBar } from "../common/SearchBar";
import { CART_QUERY_KEY } from "../../constants/cart.constants";
import { ORDERS_QUERY_KEYS } from "../../constants/orders.constants";
import { useCanAccessCart, useCart } from "../../hooks/useCart";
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
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const canAccessCart = useCanAccessCart();
  const cartQuery = useCart();
  const cartItemCount = canAccessCart ? (cartQuery.data?.totalItems ?? 0) : 0;
  const isAdmin =
    user?.roles?.some(({ role }) => role.name === "ADMIN") ?? false;

  useEffect(() => {
    if (!accessToken) {
      queryClient.removeQueries({ queryKey: CART_QUERY_KEY });
      queryClient.removeQueries({ queryKey: ORDERS_QUERY_KEYS.customerAll });
      queryClient.removeQueries({ queryKey: ORDERS_QUERY_KEYS.adminAll });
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
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[76px] items-center justify-between gap-4">
          <Link
            aria-label="Market home"
            className="inline-flex shrink-0 items-center gap-2.5 rounded-lg text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
            onClick={closeMenu}
            to="/"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-950">
              <ShoppingBag aria-hidden="true" className="size-5" />
            </span>
            <span className="text-xl font-bold tracking-tight">Market</span>
          </Link>

          <SearchBar
            className="hidden max-w-xl flex-1 md:flex"
            onSearch={onSearch}
          />

          <div className="flex shrink-0 items-center gap-2">
            {canAccessCart && (
              <Link
                aria-label={
                  cartItemCount > 0
                    ? `Shopping cart, ${cartItemCount} ${cartItemCount === 1 ? "item" : "items"}`
                    : "Shopping cart"
                }
                className="relative inline-flex size-10 items-center justify-center rounded-full text-slate-800 transition hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                onClick={closeMenu}
                to="/cart"
              >
                <ShoppingCart aria-hidden="true" className="size-5" />
                {cartItemCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-emerald-900 px-1 py-0.5 text-[10px] leading-none font-bold tabular-nums text-white"
                  >
                    {cartItemCount > 99 ? "99+" : cartItemCount}
                  </span>
                )}
              </Link>
            )}
            {accessToken ? (
              <div className="hidden items-center gap-1 sm:flex">
                {canAccessCart && (
                  <Link
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    to="/orders"
                  >
                    <Package aria-hidden="true" className="size-[17px]" />
                    <span className="hidden lg:inline">Orders</span>
                  </Link>
                )}
                <Link
                  className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  to="/account"
                >
                  <UserRound aria-hidden="true" className="size-[18px]" />
                  <span>{user?.firstName ?? "Account"}</span>
                </Link>
                {isAdmin && (
                  <Link
                    className="hidden min-h-10 items-center rounded-full px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 lg:inline-flex"
                    to="/admin"
                  >
                    Admin
                  </Link>
                )}
                <Button
                  loading={isLoggingOut}
                  onClick={handleSignOut}
                  size="sm"
                  variant="ghost"
                >
                  Sign out
                </Button>
              </div>
            ) : (
              <Link
                className="hidden min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:inline-flex"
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
              className="flex size-10 items-center justify-center rounded-full text-slate-800 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 md:hidden"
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

        <div className="pb-3 md:hidden">
          <SearchBar onSearch={onSearch} />
        </div>

        {logoutError && (
          <p
            className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800"
            role="alert"
          >
            Sign-out request failed: {logoutError}
          </p>
        )}

        <nav
          aria-label="Primary navigation"
          className={`${menuOpen ? "block" : "hidden"} border-t border-slate-100 md:block`}
          id="primary-navigation"
        >
          <div className="flex flex-col gap-1 py-2 md:flex-row md:items-center md:gap-8 md:py-0">
            {navigationLinks.map((item) => (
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
                {canAccessCart && (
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
                    className="inline-flex items-center rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 md:hidden"
                    onClick={closeMenu}
                    to="/admin"
                  >
                    Admin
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
