import { ArrowUp } from "lucide-react";
import { Link } from "react-router-dom";
import { useUserProfile } from "../../hooks/useUserProfile";
import { useAuthStore } from "../../store/auth.store";
import { ShoppingBagAnimation } from "../common/ShoppingBagAnimation";

const currentYear = new Date().getFullYear();

const quickLinks = [
  { label: "Shop", to: "/products" },
  { label: "Categories", to: "/categories" },
  { label: "New arrivals", to: "/products?sortBy=createdAt&sortOrder=desc" },
  { label: "My Orders", to: "/orders" },
];

export function Footer() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const profile = useUserProfile(Boolean(accessToken) && !user?.roles?.length);
  const roles = user?.roles?.length ? user.roles : (profile.data?.roles ?? []);
  const isAdmin = roles.some(({ role }) => role.name === "ADMIN");

  return (
    <footer className="border-t border-emerald-800/60 bg-emerald-950 text-white">
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-8 sm:px-6 lg:px-8 lg:pt-14">
        <div className="grid gap-10 pb-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr] lg:gap-12">
          <div>
            <Link
              className="inline-flex items-center gap-2.5 rounded-lg text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200"
              to="/"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-emerald-200 text-emerald-950">
                <ShoppingBagAnimation className="size-7" />
              </span>
              <span className="text-xl font-bold tracking-tight">Market</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-emerald-100/80">
              Explore the latest finds and customer favourites from our store.
              Discover something thoughtful made for your everyday.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-bold tracking-[0.16em] text-white uppercase">
              Quick Links
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {quickLinks
                .filter((link) => !isAdmin || link.to !== "/orders")
                .map((link) => (
                  <li key={link.label}>
                    <Link
                      className="text-emerald-200 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
                      to={link.to}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold tracking-[0.16em] text-white uppercase">
              Contact Us
            </h2>
            <div className="mt-4 space-y-4 text-sm text-emerald-200">
              <div>
                <p className="text-xs font-medium text-emerald-100/70">
                  Support
                </p>
                <a
                  className="mt-0.5 inline-block transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
                  href="tel:18000000000"
                >
                  1800-000-0000
                </a>
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-100/70">Email</p>
                <a
                  className="mt-0.5 inline-block transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
                  href="mailto:support@market.com"
                >
                  support@market.com
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-emerald-800/70 pt-6 text-sm sm:flex-row">
          <p className="text-center text-emerald-200/90 sm:text-left">
            © {currentYear} Market. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              aria-label="Market on X"
              className="flex size-8 items-center justify-center rounded-full bg-emerald-200 text-emerald-950 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
              href="#page-top"
            >
              <svg
                aria-hidden="true"
                className="size-3.5 fill-current"
                viewBox="0 0 24 24"
              >
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
            <a
              aria-label="Market on LinkedIn"
              className="flex size-8 items-center justify-center rounded-full bg-emerald-200 text-emerald-950 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
              href="#page-top"
            >
              <svg
                aria-hidden="true"
                className="size-3.5 fill-current"
                viewBox="0 0 24 24"
              >
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93zM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37z" />
              </svg>
            </a>
            <a
              aria-label="Market on Instagram"
              className="flex size-8 items-center justify-center rounded-full bg-emerald-200 text-emerald-950 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
              href="#page-top"
            >
              <svg
                aria-hidden="true"
                className="size-3.5 fill-current"
                viewBox="0 0 24 24"
              >
                <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4zm9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3" />
              </svg>
            </a>
            <a
              aria-label="Market on Facebook"
              className="flex size-8 items-center justify-center rounded-full bg-emerald-200 text-emerald-950 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
              href="#page-top"
            >
              <svg
                aria-hidden="true"
                className="size-3.5 fill-current"
                viewBox="0 0 24 24"
              >
                <path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02" />
              </svg>
            </a>

            <a
              className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-700/80 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:border-emerald-200 hover:bg-emerald-900 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
              href="#page-top"
            >
              Back to top
              <ArrowUp aria-hidden="true" className="size-3.5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
