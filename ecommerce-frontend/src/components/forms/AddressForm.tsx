import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { TextInput } from "../common/TextInput";
import { addressFormSchema, type AddressFormValues } from "../../schemas/address.schema";
import type { Address, AddressInput } from "../../types/auth";
import { toApiError } from "../../utils/api-error";

interface AddressFormProps {
  address?: Address;
  onCancel: () => void;
  onSave: (payload: AddressInput) => Promise<void>;
}

const EMPTY_ADDRESS: AddressFormValues = {
  type: "HOME",
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  landmark: "",
  city: "",
  state: "",
  country: "India",
  postalCode: "",
  isDefault: false,
};

function addressFormValues(address?: Address): AddressFormValues {
  if (!address) return EMPTY_ADDRESS;
  return {
    type: address.type,
    fullName: address.fullName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 ?? "",
    landmark: address.landmark ?? "",
    city: address.city,
    state: address.state,
    country: address.country,
    postalCode: address.postalCode,
    isDefault: address.isDefault,
  };
}

export function AddressForm({ address, onCancel, onSave }: AddressFormProps) {
  const [apiError, setApiError] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: addressFormValues(address),
  });

  useEffect(() => {
    reset(addressFormValues(address));
  }, [address, reset]);

  async function submit(values: AddressFormValues) {
    setApiError(null);
    try {
      await onSave({
        ...values,
        addressLine2: values.addressLine2.trim() || null,
        landmark: values.landmark.trim() || null,
      });
    } catch (error) {
      setApiError(toApiError(error).message);
    }
  }

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      noValidate
      onSubmit={handleSubmit(submit)}
    >
      {apiError && (
        <div className="sm:col-span-2">
          <ErrorMessage message={apiError} />
        </div>
      )}
      <div className="grid gap-1.5">
        <label
          className="text-sm font-medium text-slate-800"
          htmlFor="address-type"
        >
          Address type
        </label>
        <select
          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
          id="address-type"
          {...register("type")}
        >
          <option value="HOME">Home</option>
          <option value="WORK">Work</option>
          <option value="OTHER">Other</option>
        </select>
      </div>
      <TextInput
        autoComplete="name"
        error={errors.fullName?.message}
        label="Full name"
        {...register("fullName")}
      />
      <TextInput
        autoComplete="tel"
        error={errors.phone?.message}
        label="Phone number"
        type="tel"
        {...register("phone")}
      />
      <div className="sm:col-span-2">
        <TextInput
          autoComplete="address-line1"
          error={errors.addressLine1?.message}
          label="Address line 1"
          {...register("addressLine1")}
        />
      </div>
      <TextInput
        autoComplete="address-line2"
        error={errors.addressLine2?.message}
        label="Address line 2"
        {...register("addressLine2")}
      />
      <TextInput
        error={errors.landmark?.message}
        label="Landmark"
        {...register("landmark")}
      />
      <TextInput
        autoComplete="address-level2"
        error={errors.city?.message}
        label="City"
        {...register("city")}
      />
      <TextInput
        autoComplete="address-level1"
        error={errors.state?.message}
        label="State / region"
        {...register("state")}
      />
      <TextInput
        autoComplete="postal-code"
        error={errors.postalCode?.message}
        label="Postal code"
        {...register("postalCode")}
      />
      <TextInput
        autoComplete="country-name"
        error={errors.country?.message}
        label="Country"
        {...register("country")}
      />
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-800 sm:col-span-2">
        <input
          className="size-4 rounded border-slate-300 accent-emerald-900 focus:ring-emerald-800"
          type="checkbox"
          {...register("isDefault")}
        />
        Set as my default address
      </label>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button loading={isSubmitting} type="submit">
          {address ? "Save changes" : "Add address"}
        </Button>
        <Button onClick={onCancel} type="button" variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}
