import { CheckCircle2, MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { Address } from "../../types/auth";
import { useCreateAddress } from "../../hooks/useAddresses";
import { toApiError } from "../../utils/api-error";
import { AddressForm } from "../forms/AddressForm";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { LoadingState } from "../common/LoadingState";
import { Modal } from "../common/Modal";

interface CheckoutAddressProps {
  addresses: Address[];
  selectedAddressId: string;
  onSelectAddress: (addressId: string) => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  disabled?: boolean;
}

export function CheckoutAddress({
  addresses,
  selectedAddressId,
  onSelectAddress,
  isLoading,
  error,
  onRetry,
  disabled = false,
}: CheckoutAddressProps) {
  const createAddress = useCreateAddress();
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  return (
    <section
      aria-labelledby="checkout-address-heading"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900">
            <MapPin aria-hidden="true" className="size-4" />
          </span>
          <div>
            <h2
              className="text-lg font-semibold text-slate-950"
              id="checkout-address-heading"
            >
              Delivery Address
            </h2>
            <p className="text-xs text-slate-500">
              Select where your order should be delivered.
            </p>
          </div>
        </div>

        <Button
          disabled={disabled}
          onClick={() => {
            setAddError(null);
            setAddModalOpen(true);
          }}
          size="sm"
          variant="secondary"
        >
          <Plus aria-hidden="true" className="size-4" />
          <span>Add Address</span>
        </Button>
      </div>

      <div className="mt-5">
        {isLoading ? (
          <LoadingState label="Loading saved addresses" />
        ) : error ? (
          <ErrorMessage message={error} onRetry={onRetry} />
        ) : addresses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-sm font-medium text-slate-900">
              No saved delivery addresses yet
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Add an address to continue placing your order.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => {
                  setAddError(null);
                  setAddModalOpen(true);
                }}
                size="sm"
              >
                Add New Address
              </Button>
              <Link
                className="inline-flex min-h-9 items-center rounded-full px-3 text-sm font-semibold text-slate-700 hover:bg-slate-200/70"
                to="/account"
              >
                Manage in Account
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {addresses.map((address) => {
              const isSelected = selectedAddressId === address.id;
              return (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                    isSelected
                      ? "border-emerald-800 bg-emerald-50/50 ring-1 ring-emerald-800/20"
                      : "border-slate-200 hover:border-slate-300"
                  } ${disabled ? "pointer-events-none opacity-60" : ""}`}
                  key={address.id}
                >
                  <input
                    checked={isSelected}
                    className="mt-1 size-4 accent-emerald-900"
                    disabled={disabled}
                    name="shippingAddressId"
                    onChange={() => onSelectAddress(address.id)}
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
                    <p className="mt-1 text-slate-700">
                      {address.addressLine1}
                      {address.addressLine2 ? `, ${address.addressLine2}` : ""}
                      {address.landmark ? `, Near ${address.landmark}` : ""}
                    </p>
                    <p className="text-slate-600">
                      {address.city}, {address.state} {address.postalCode},{" "}
                      {address.country}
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
            <Link
              className="inline-block text-xs font-semibold text-emerald-900 underline-offset-4 hover:underline"
              to="/account"
            >
              Edit or manage addresses in your account
            </Link>
          </div>
        )}
      </div>

      <Modal
        onClose={() => setAddModalOpen(false)}
        open={addModalOpen}
        title="Add Delivery Address"
      >
        {addError && (
          <div className="mb-4">
            <ErrorMessage message={addError} />
          </div>
        )}
        <AddressForm
          onCancel={() => setAddModalOpen(false)}
          onSave={async (payload) => {
            setAddError(null);
            try {
              const created = await createAddress.mutateAsync(payload);
              onSelectAddress(created.id);
              setAddModalOpen(false);
            } catch (err) {
              setAddError(toApiError(err).message);
              throw err;
            }
          }}
        />
      </Modal>
    </section>
  );
}
