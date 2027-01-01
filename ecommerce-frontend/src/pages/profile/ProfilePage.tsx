import { MapPin, Pencil, Plus, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AddressForm } from "../../components/forms/AddressForm";
import { ProfileForm } from "../../components/forms/ProfileForm";
import { EmailVerification } from "../../components/auth/EmailVerification";
import { PhoneVerification } from "../../components/auth/PhoneVerification";
import { Button } from "../../components/common/Button";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Modal } from "../../components/common/Modal";
import { Toast } from "../../components/common/Toast";
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useUpdateAddress,
} from "../../hooks/useAddresses";
import { useUpdateUserProfile, useUserProfile } from "../../hooks/useUserProfile";
import { useAuthStore } from "../../store/auth.store";
import type {
  Address,
  AddressInput,
  UpdateProfileRequest,
} from "../../types/auth";
import { toApiError } from "../../utils/api-error";

type AddressDialog = "create" | "edit" | "delete" | null;

const addressTypeLabels: Record<Address["type"], string> = {
  HOME: "Home",
  WORK: "Work",
  OTHER: "Other",
};

function AddressCard({
  address,
  onDelete,
  onEdit,
}: {
  address: Address;
  onDelete: (address: Address) => void;
  onEdit: (address: Address) => void;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-900">
            <MapPin aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-slate-950">
                {addressTypeLabels[address.type]}
              </h3>
              {address.isDefault && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                  Default
                </span>
              )}
            </div>
            <p className="mt-2 font-medium text-slate-800">{address.fullName}</p>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              {address.addressLine1}
              {address.addressLine2 && `, ${address.addressLine2}`}
              {address.landmark && `, ${address.landmark}`}
              <br />
              {address.city}, {address.state} {address.postalCode}
              <br />
              {address.country}
            </p>
            <p className="mt-2 text-sm text-slate-600">{address.phone}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
          <Button
            aria-label={`Edit ${address.fullName}'s ${addressTypeLabels[address.type].toLowerCase()} address`}
            onClick={() => onEdit(address)}
            size="sm"
            variant="ghost"
          >
            <Pencil aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Edit</span>
          </Button>
          <Button
            aria-label={`Delete ${address.fullName}'s ${addressTypeLabels[address.type].toLowerCase()} address`}
            onClick={() => onDelete(address)}
            size="sm"
            variant="ghost"
            className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          >
            <Trash2 aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Delete</span>
          </Button>
        </div>
      </div>
    </article>
  );
}

export function ProfilePage() {
  const profile = useUserProfile();
  const isAdmin =
    profile.data?.roles.some(({ role }) => role.name === "ADMIN") ?? false;
  const addresses = useAddresses(Boolean(profile.data && !isAdmin));
  const updateProfile = useUpdateUserProfile();
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const deleteAddress = useDeleteAddress();
  const setStoreUser = useAuthStore((state) => state.setUser);
  const [dialog, setDialog] = useState<AddressDialog>(null);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile.data) setStoreUser(profile.data);
  }, [profile.data, setStoreUser]);

  const closeDialog = useCallback(() => {
    setDialog(null);
    setSelectedAddress(null);
    setDeleteError(null);
  }, []);

  const dismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  async function saveProfile(payload: UpdateProfileRequest) {
    await updateProfile.mutateAsync(payload);
    setToastMessage("Your profile has been updated.");
  }

  function openCreateAddress() {
    setSelectedAddress(null);
    setDialog("create");
  }

  function openEditAddress(address: Address) {
    setSelectedAddress(address);
    setDialog("edit");
  }

  function openDeleteAddress(address: Address) {
    setSelectedAddress(address);
    setDeleteError(null);
    setDialog("delete");
  }

  async function saveAddress(payload: AddressInput) {
    if (dialog === "edit" && selectedAddress) {
      await updateAddress.mutateAsync({
        addressId: selectedAddress.id,
        payload,
      });
      setToastMessage("Address updated.");
    } else {
      await createAddress.mutateAsync(payload);
      setToastMessage("Address added.");
    }
    closeDialog();
  }

  async function confirmDeleteAddress() {
    if (!selectedAddress) return;
    setDeleteError(null);
    try {
      await deleteAddress.mutateAsync(selectedAddress.id);
      closeDialog();
      setToastMessage("Address deleted.");
    } catch (error) {
      setDeleteError(toApiError(error).message);
    }
  }

  if (profile.isPending) {
    return (
      <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <LoadingState label="Loading your account" />
      </section>
    );
  }

  if (profile.isError) {
    return (
      <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <ErrorMessage
          message={toApiError(profile.error).message}
          onRetry={() => void profile.refetch()}
        />
      </section>
    );
  }

  const user = profile.data;
  const initials = [user.firstName, user.lastName]
    .filter(Boolean)
    .map((name) => name?.[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <Toast message={toastMessage} onDismiss={dismissToast} />

      <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Hello, {user.firstName}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage your personal information and saved addresses.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          {user.avatarUrl ? (
            <img
              alt=""
              className="size-11 rounded-full bg-slate-100 object-cover"
              src={user.avatarUrl}
            />
          ) : (
            <span className="flex size-11 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-950">
              {initials || <UserRound aria-hidden="true" className="size-5" />}
            </span>
          )}
          <div className="min-w-0">
            <p className="max-w-48 truncate text-sm font-semibold text-slate-900">
              {user.email}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
              <ShieldCheck aria-hidden="true" className="size-3.5" />
              {user.emailVerifiedAt ? "Email verified" : "Account active"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-8">
        <section
          aria-labelledby="profile-details-heading"
          className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-8"
        >
          <div className="mb-6">
            <h2
              className="text-xl font-semibold tracking-tight text-slate-950"
              id="profile-details-heading"
            >
              Personal information
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Update the details associated with your account.
            </p>
          </div>
          <ProfileForm onSave={saveProfile} user={user} />
        </section>

        <section
          aria-labelledby="verification-heading"
          className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-8"
        >
          <div className="mb-6">
            <h2
              className="text-xl font-semibold tracking-tight text-slate-950"
              id="verification-heading"
            >
              Contact verification
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Verify your email address and phone number independently using a
              one-time code.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <EmailVerification
              email={user.email}
              isVerified={Boolean(user.emailVerified || user.emailVerifiedAt)}
              verifiedAt={user.emailVerifiedAt}
              onVerified={(message) => setToastMessage(message)}
            />
            <PhoneVerification
              phone={user.phone}
              isVerified={Boolean(user.phoneVerified || user.phoneVerifiedAt)}
              verifiedAt={user.phoneVerifiedAt}
              onVerified={(message) => setToastMessage(message)}
            />
          </div>
        </section>

        {!isAdmin && (
          <section aria-labelledby="saved-addresses-heading">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2
                  className="text-2xl font-semibold tracking-tight text-slate-950"
                  id="saved-addresses-heading"
                >
                  Saved addresses
                </h2>
              </div>
              <Button onClick={openCreateAddress}>
                <Plus aria-hidden="true" className="size-4" />
                Add address
              </Button>
            </div>

            {addresses.isPending ? (
              <LoadingState label="Loading saved addresses" />
            ) : addresses.isError ? (
              <ErrorMessage
                message={toApiError(addresses.error).message}
                onRetry={() => void addresses.refetch()}
              />
            ) : addresses.data.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {addresses.data.map((address) => (
                  <AddressCard
                    address={address}
                    key={address.id}
                    onDelete={openDeleteAddress}
                    onEdit={openEditAddress}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                description="Add an address to keep your delivery details ready for later."
                title="No saved addresses"
              />
            )}
          </section>
        )}
      </div>

      <Modal
        onClose={closeDialog}
        open={dialog !== null}
        title={
          dialog === "create"
            ? "Add an address"
            : dialog === "edit"
              ? "Edit address"
              : "Delete address"
        }
      >
        {(dialog === "create" || dialog === "edit") && (
          <AddressForm
            {...(dialog === "edit" && selectedAddress
              ? { address: selectedAddress }
              : {})}
            key={selectedAddress?.id ?? "new-address"}
            onCancel={closeDialog}
            onSave={saveAddress}
          />
        )}
        {dialog === "delete" && selectedAddress && (
          <div className="grid gap-4">
            {deleteError && <ErrorMessage message={deleteError} />}
            <p className="text-sm leading-6 text-slate-600">
              Delete the {addressTypeLabels[selectedAddress.type].toLowerCase()}{" "}
              address for <span className="font-semibold text-slate-900">{selectedAddress.fullName}</span>?
              This action cannot be undone.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                loading={deleteAddress.isPending}
                onClick={() => void confirmDeleteAddress()}
                type="button"
                variant="danger"
              >
                Delete address
              </Button>
              <Button onClick={closeDialog} type="button" variant="secondary">
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
