import { MapPin, UserRound } from "lucide-react";
import type {
  AdminOrderCustomer,
  OrderAddressSnapshot,
  OrderDetail,
} from "../../types/orders";
import { OrderItems } from "./OrderItems";
import { OrderStatusBadge, PaymentStatusBadge } from "./OrderStatusBadge";
import { OrderStatusTimeline } from "./OrderStatusTimeline";
import { OrderSummary } from "./OrderSummary";

interface OrderDetailsProps {
  order: OrderDetail;
  customer?: AdminOrderCustomer;
  actions?: React.ReactNode;
  showSku?: boolean;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function AddressBlock({
  title,
  address,
}: {
  title: string;
  address: OrderAddressSnapshot;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <MapPin aria-hidden="true" className="size-4 text-emerald-800" />
        <h2 className="text-base font-semibold text-slate-950">{title}</h2>
      </div>
      <address className="mt-3 not-italic text-sm leading-6 text-slate-600">
        <p className="font-semibold text-slate-950">{address.fullName}</p>
        <p>
          {address.addressLine1}
          {address.addressLine2 ? `, ${address.addressLine2}` : ""}
        </p>
        {address.landmark && <p>{address.landmark}</p>}
        <p>
          {address.city}, {address.state} {address.postalCode}
        </p>
        <p>{address.country}</p>
        <p className="mt-1 text-slate-500">{address.phone}</p>
      </address>
    </div>
  );
}

export function OrderDetails({
  order,
  customer,
  actions,
  showSku = false,
}: OrderDetailsProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Order #{order.orderNumber}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Placed on {formatDateTime(order.createdAt)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
            {order.cancelledAt && (
              <p className="mt-2 text-xs text-slate-500">
                Cancelled on {formatDateTime(order.cancelledAt)}
                {order.cancellationReason
                  ? ` — ${order.cancellationReason}`
                  : ""}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <OrderItems items={order.items} showSku={showSku} />
          <OrderStatusTimeline
            currentStatus={order.status}
            history={order.statusHistory}
          />
          {order.notes && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-base font-semibold text-slate-950">
                Order notes
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                {order.notes}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <OrderSummary order={order} />

          {customer && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <UserRound
                  aria-hidden="true"
                  className="size-4 text-emerald-800"
                />
                <h2 className="text-base font-semibold text-slate-950">
                  Customer
                </h2>
              </div>
              <div className="mt-3 text-sm leading-6 text-slate-600">
                <p className="font-semibold text-slate-950">
                  {[customer.firstName, customer.lastName]
                    .filter(Boolean)
                    .join(" ")}
                </p>
                <p>{customer.email}</p>
              </div>
            </div>
          )}

          <AddressBlock
            address={order.shippingAddress}
            title="Shipping address"
          />
          {order.billingAddress && (
            <AddressBlock
              address={order.billingAddress}
              title="Billing address"
            />
          )}
        </div>
      </div>
    </div>
  );
}
