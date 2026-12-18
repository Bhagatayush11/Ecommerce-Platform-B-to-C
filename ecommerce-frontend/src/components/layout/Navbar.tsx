import { Menu, ShoppingBag, UserRound, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../common/Button";
import { SearchBar } from "../common/SearchBar";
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
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const isAdmin =
    user?.roles?.some(({ role }) => role.name === "ADMIN") ?? false;

  function closeMenu() {
    setMenuOpen(false);
  }

  async function handleSignOut() {
    setLogoutError(null);
    setIsLoggingOut(true);
    try {
      await authService.logout();
      closeMenu();
    } catch (error) {
      setLogoutError(toApiError(error).message);
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="bg-emerald-950 px-4 py-2 text-center text-xs font-medium tracking-wide text-emerald-50 sm:text-sm">
        Everyday finds, thoughtfully selected
      </div>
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
            {accessToken ? (
              <div className="hidden items-center gap-1 sm:flex">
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
