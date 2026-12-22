import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ShoppingBagAnimation } from "../../components/common/ShoppingBagAnimation";
import { SignInAnimation } from "../../components/common/SignInAnimation";

interface AuthPageShellProps {
  eyebrow?: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function AuthPageShell({
  children,
  description,
  title,
}: AuthPageShellProps) {
  return (
    <main className="relative grid min-h-screen w-full overflow-hidden bg-emerald-950 lg:grid-cols-2">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-emerald-800/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 size-96 rounded-full bg-emerald-200/10 blur-3xl"
      />

      <div className="relative z-10 hidden flex-col justify-between p-10 text-white lg:flex xl:p-14">
        <div>
          <Link
            aria-label="Market home"
            className="inline-flex items-center gap-2.5 rounded-lg text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200"
            to="/"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-emerald-200 text-emerald-950">
              <ShoppingBagAnimation className="size-7" />
            </span>
            <span className="text-xl font-bold tracking-tight">Market</span>
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-col items-center">
          <SignInAnimation className="aspect-square w-full max-w-sm" />
          <p className="mt-4 text-center text-sm font-medium text-emerald-200/90">
            Thoughtful finds, effortless shopping.
          </p>
        </div>

        <p className="text-xs text-emerald-200/70">
          © {new Date().getFullYear()} Market
        </p>
      </div>

      <section className="relative z-10 flex flex-col items-center justify-center px-4 py-10 sm:px-6 lg:px-12">
        <div className="w-full max-w-md">
          <Link
            className="mb-6 inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-white transition hover:text-emerald-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200 lg:hidden"
            to="/"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-emerald-200 text-emerald-950">
              <ShoppingBagAnimation className="size-6" />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              Market
            </span>
          </Link>

          <div className="rounded-3xl border border-emerald-800/40 bg-white p-6 shadow-2xl shadow-black/25 sm:p-8">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {description}
            </p>
            <div className="mt-7">{children}</div>
          </div>

          <p className="mt-5 text-center text-xs text-emerald-200/80">
            <Link
              className="font-medium text-emerald-200 underline-offset-4 hover:text-white hover:underline"
              to="/"
            >
              ← Back to Market
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
