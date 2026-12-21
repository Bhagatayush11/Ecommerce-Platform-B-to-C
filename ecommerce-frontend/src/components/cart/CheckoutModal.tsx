import { CheckCircle2, MapPin } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CART_CONSTANTS, CART_MESSAGES } from "../../constants/cart.constants";
import { useAddresses } from "../../hooks/useAddresses";
import { useCreateOrder } from "../../hooks/useCart";
import type { Cart, OrderDetail } from "../../types/cart";
import { toApiError } from "../../utils/api-error";
import { formatPrice } from "../../utils/format-price";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { LoadingState } from "../common/LoadingState";
import { Modal } from "../common/Modal";

interface CheckoutModalProps {
  open: boolean;
  cart: Cart;
  onClose: () => void;
  onOrderCreated: (order: OrderDetail) => void;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `chk-${crypto.randomUUID()}`;
  }
  return `chk-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function CheckoutModal({
  open,
  cart,
  onClose,
  onOrderCreated,
}: CheckoutModalProps) {
  const addressesQuery = useAddresses();
  const createOrder = useCreateOrder();
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateIdempotencyKey(),
  );

  const addresses = addressesQuery.data ?? [];
  const effectiveAddressId =
    selectedAddressId &&
    addresses.some((address) => address.id === selectedAddressId)
      ? selectedAddressId
      : (addresses.find((address) => address.isDefault)?.id ??
        addresses[0]?.id ??
        "");

  function handleClose() {
    setSubmitError(null);
    setNotes("");
    setIdempotencyKey(generateIdempotencyKey());
    onClose();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    if (!effectiveAddressId) {
      setSubmitError("Please select a shipping address to place your order.");
      return;
    }

    try {
      const response = await createOrder.mutateAsync({
        shippingAddressId: effectiveAddressId,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        idempotencyKey,
      });
      setNotes("");
      setIdempotencyKey(generateIdempotencyKey());
      onOrderCreated(response.data);
    } catch (error) {
      setSubmitError(toApiError(error).message);
    }
  }

  return (
    <Modal onClose={handleClose} open={open} title="Complete Checkout">
      {addressesQuery.isPending ? (
        <LoadingState label="Loading your saved addresses" />
      ) : addressesQuery.isError ? (
        <ErrorMessage
          message={toApiError(addressesQuery.error).message}
          onRetry={() => void addressesQuery.refetch()}
        />
      ) : addresses.length === 0 ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-900">
              <MapPin aria-hidden="true" className="size-5" />
            </span>
            <h3 className="mt-3 text-base font-semibold text-slate-950">
              No saved shipping addresses
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Add a shipping address in your account before placing an order.
            </p>
            <Link
              className="mt-5 inline-flex min-h-10 items-center justify-center rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              onClick={handleClose}
              to="/account"
            >
              Manage addresses
            </Link>
          </div>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Select shipping address
            </p>
            <div className="mt-3 space-y-2.5">
              {addresses.map((address) => {
                const isSelected = effectiveAddressId === address.id;
                return (
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                      isSelected
                        ? "border-emerald-800 bg-emerald-50/50"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                    key={address.id}
                  >
                    <input
                      checked={isSelected}
                      className="mt-1 size-4 accent-emerald-900"
                      name="shippingAddressId"
                      onChange={() => setSelectedAddressId(address.id)}
                      type="radio"
                      value={address.id}
                    />
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-950">
                          {address.fullName}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-600">
                          {address.type}
                        </span>
                        {address.isDefault && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-slate-600">
                        {address.addressLine1}
                        {address.addressLine2
                          ? `, ${address.addressLine2}`
                          : ""}
                      </p>
                      <p className="text-slate-600">
                        {address.city}, {address.state} {address.postalCode}
                      </p>
                      <p className="mt-0.5 text-slate-500">{address.phone}</p>
                    </div>
                    {isSelected && (
                      <CheckCircle2
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-emerald-800"
                      />
                    )}
                  </label>
                );
              })}
            </div>
            <Link
              className="mt-2 inline-block text-xs font-semibold text-emerald-900 underline-offset-4 hover:underline"
              onClick={handleClose}
              to="/account"
            >
              Add or edit addresses in your account
            </Link>
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-slate-900"
              htmlFor="checkout-order-notes"
            >
              Order notes{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              id="checkout-order-notes"
              maxLength={CART_CONSTANTS.ORDER_NOTES_MAX_LENGTH}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Delivery instructions or preferences"
              rows={3}
              value={notes}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-600">
                Items ({cart.totalItems})
              </span>
              <span className="font-medium tabular-nums text-slate-900">
                {formatPrice(cart.subtotal)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-4 border-t border-slate-200 pt-2">
              <span className="font-semibold text-slate-950">Cart total</span>
              <span className="text-base font-bold tabular-nums text-emerald-950">
                {formatPrice(cart.totalAmount)}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Final totals and stock are verified on the server when your order
              is created.
            </p>
          </div>

          {submitError && <ErrorMessage message={submitError} />}

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              disabled={createOrder.isPending}
              onClick={handleClose}
              variant="secondary"
            >
              Cancel
            </Button>
            <Button
              disabled={!effectiveAddressId}
              loading={createOrder.isPending}
              type="submit"
            >
              Place Order
            </Button>
          </div>

          <p className="sr-only">{CART_MESSAGES.ORDER_CREATED_DESCRIPTION}</p>
        </form>
      )}
    </Modal>
  );
}
