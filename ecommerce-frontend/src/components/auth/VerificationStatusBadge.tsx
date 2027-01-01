import { AlertCircle, CheckCircle2, Clock, ShieldAlert } from "lucide-react";

export type VerificationUiStatus =
  | "verified"
  | "pending"
  | "expired"
  | "unverified";

interface VerificationStatusBadgeProps {
  status: VerificationUiStatus;
}

const config: Record<
  VerificationUiStatus,
  {
    label: string;
    className: string;
    Icon: typeof CheckCircle2;
  }
> = {
  verified: {
    label: "Verified",
    className: "bg-emerald-100 text-emerald-900",
    Icon: CheckCircle2,
  },
  pending: {
    label: "Verification pending",
    className: "bg-amber-100 text-amber-900",
    Icon: Clock,
  },
  expired: {
    label: "Verification expired",
    className: "bg-rose-100 text-rose-900",
    Icon: AlertCircle,
  },
  unverified: {
    label: "Not verified",
    className: "bg-slate-100 text-slate-700",
    Icon: ShieldAlert,
  },
};

export function VerificationStatusBadge({
  status,
}: VerificationStatusBadgeProps) {
  const { label, className, Icon } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}
      role="status"
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </span>
  );
}
