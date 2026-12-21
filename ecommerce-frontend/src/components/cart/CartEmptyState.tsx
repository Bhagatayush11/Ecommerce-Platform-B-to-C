import { Link } from "react-router-dom";
import { CART_MESSAGES } from "../../constants/cart.constants";
import { ShoppingBagAnimation } from "../common/ShoppingBagAnimation";

export function CartEmptyState() {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center sm:py-20">
      <span className="flex size-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-900">
        <ShoppingBagAnimation className="size-10" />
      </span>
      <h2 className="mt-5 text-xl font-semibold tracking-tight text-slate-950">
        {CART_MESSAGES.EMPTY_TITLE}
      </h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
        {CART_MESSAGES.EMPTY_DESCRIPTION}
      </p>
      <Link
        className="mt-7 inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        to="/products"
      >
        {CART_MESSAGES.CONTINUE_SHOPPING}
      </Link>
    </div>
  );
}
