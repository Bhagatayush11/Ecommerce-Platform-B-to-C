import { LoaderCircle } from "lucide-react";

interface PaymentProcessingProps {
  title?: string;
  description?: string;
}

export function PaymentProcessing({
  title = "Processing your payment",
  description = "Please wait while we securely confirm your payment with the server. Do not close or refresh this page.",
}: PaymentProcessingProps) {
  return (
    <div
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm sm:p-10"
      role="status"
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-900">
        <LoaderCircle aria-hidden="true" className="size-8 animate-spin" />
      </span>
      <h2 className="mt-5 text-xl font-semibold text-slate-950">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
        {description}
      </p>
    </div>
  );
}
