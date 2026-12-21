import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ShoppingBagAnimation } from "../../components/common/ShoppingBagAnimation";

interface AuthPageShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function AuthPageShell({
  children,
  description,
  eyebrow,
  title,
}: AuthPageShellProps) {
  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <Link
          className="mb-7 inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-slate-700 transition hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
          to="/"
        >
          <ShoppingBagAnimation className="size-6" />
          Back to Market
        </Link>
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-900/5 sm:p-8">
          <p className="text-xs font-bold tracking-[0.16em] text-emerald-800 uppercase">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </section>
  );
}
