import { ArrowUp, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";

const currentYear = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-950">
            <ShoppingBag aria-hidden="true" className="size-5" />
          </span>
          <div>
            <Link
              className="font-bold tracking-tight text-slate-950 hover:text-emerald-800"
              to="/"
            >
              Market
            </Link>
            <p className="mt-1 text-sm text-slate-500">
              A thoughtful place to find your next favorite.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-5 text-sm text-slate-500 sm:border-0 sm:pt-0">
          <span>© {currentYear} Ecommerce Platform</span>
          <a
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            href="#page-top"
          >
            Back to top
            <ArrowUp aria-hidden="true" className="size-4" />
          </a>
        </div>
      </div>
    </footer>
  );
}
