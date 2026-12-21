import { ArrowUp } from "lucide-react";

const currentYear = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="relative flex flex-col items-center gap-2 text-sm text-slate-500 sm:min-h-10 sm:flex-row sm:justify-center">
          <span className="text-center">
            © {currentYear} Ecommerce Platform
          </span>
          <a
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:absolute sm:right-0"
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
