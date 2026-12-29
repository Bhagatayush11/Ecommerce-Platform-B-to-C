import { CheckCircle2, CreditCard, Globe, ShieldCheck } from "lucide-react";
import { PAYMENT_PROVIDER_METADATA } from "../../constants/payment.constants";
import type { PaymentProviderOption } from "../../types/payment";

interface PaymentProviderCardProps {
  provider: PaymentProviderOption;
  selected: boolean;
  disabled?: boolean;
  currencyUnsupported?: boolean;
  onSelect: (code: PaymentProviderOption["code"]) => void;
}

function ProviderBadge({ code }: { code: PaymentProviderOption["code"] }) {
  if (code === "RAZORPAY") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-800 ring-1 ring-sky-200">
        <ShieldCheck aria-hidden="true" className="size-5" />
      </span>
    );
  }
  if (code === "STRIPE") {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200">
        <CreditCard aria-hidden="true" className="size-5" />
      </span>
    );
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800 ring-1 ring-amber-200">
      <Globe aria-hidden="true" className="size-5" />
    </span>
  );
}

export function PaymentProviderCard({
  provider,
  selected,
  disabled = false,
  currencyUnsupported = false,
  onSelect,
}: PaymentProviderCardProps) {
  const metadata = PAYMENT_PROVIDER_METADATA[provider.code];
  const isDisabled = disabled || !provider.enabled || currencyUnsupported;

  return (
    <label
      className={`flex items-start gap-3.5 rounded-2xl border p-4 transition ${
        selected && !isDisabled
          ? "border-emerald-800 bg-emerald-50/50 ring-1 ring-emerald-800/20"
          : isDisabled
            ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60"
            : "cursor-pointer border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <input
        checked={selected}
        className="mt-2.5 size-4 accent-emerald-900"
        disabled={isDisabled}
        name="paymentProvider"
        onChange={() => onSelect(provider.code)}
        type="radio"
        value={provider.code}
      />
      <ProviderBadge code={provider.code} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-slate-950">
            {metadata.label}
          </span>
          {!provider.enabled && (
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
              Unavailable
            </span>
          )}
          {provider.enabled && currencyUnsupported && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
              Unsupported currency
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs leading-5 text-slate-600">
          {metadata.description}
        </p>
        {provider.supportedCurrencies.length > 0 && (
          <p className="mt-1.5 text-[11px] text-slate-500">
            Supported: {provider.supportedCurrencies.join(", ")}
          </p>
        )}
      </div>
      {selected && !isDisabled && (
        <CheckCircle2
          aria-hidden="true"
          className="mt-2 size-5 shrink-0 text-emerald-800"
        />
      )}
    </label>
  );
}
