import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { TextInput } from "../common/TextInput";
import {
  profileFormSchema,
  type ProfileFormValues,
} from "../../schemas/profile.schema";
import type { UpdateProfileRequest, UserProfile } from "../../types/auth";
import { toApiError } from "../../utils/api-error";

interface ProfileFormProps {
  user: UserProfile;
  onSave: (payload: UpdateProfileRequest) => Promise<void>;
}

export function ProfileForm({ onSave, user }: ProfileFormProps) {
  const [apiError, setApiError] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName ?? "",
      phone: user.phone ?? "",
      avatarUrl: user.avatarUrl ?? "",
    },
  });

  useEffect(() => {
    reset({
      firstName: user.firstName,
      lastName: user.lastName ?? "",
      phone: user.phone ?? "",
      avatarUrl: user.avatarUrl ?? "",
    });
  }, [reset, user]);

  async function submit(values: ProfileFormValues) {
    setApiError(null);
    try {
      await onSave({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim() || null,
        phone: values.phone.trim() || null,
        avatarUrl: values.avatarUrl.trim() || null,
      });
    } catch (error) {
      setApiError(toApiError(error).message);
    }
  }

  return (
    <form
      className="grid gap-5 sm:grid-cols-2"
      noValidate
      onSubmit={handleSubmit(submit)}
    >
      {apiError && (
        <div className="sm:col-span-2">
          <ErrorMessage message={apiError} />
        </div>
      )}
      <TextInput
        autoComplete="given-name"
        error={errors.firstName?.message}
        label="First name"
        {...register("firstName")}
      />
      <TextInput
        autoComplete="family-name"
        error={errors.lastName?.message}
        label="Last name"
        {...register("lastName")}
      />
      <TextInput
        autoComplete="email"
        hint="Email address cannot be changed here."
        label="Email address"
        readOnly
        type="email"
        value={user.email}
        className="bg-slate-50 text-slate-500"
      />
      <TextInput
        autoComplete="tel"
        error={errors.phone?.message}
        hint="Optional. Include the country code."
        label="Phone number"
        type="tel"
        {...register("phone")}
      />
      <div className="sm:col-span-2">
        <TextInput
          autoComplete="url"
          error={errors.avatarUrl?.message}
          hint="Optional image URL. The backend does not provide avatar uploads."
          label="Profile image URL"
          type="url"
          {...register("avatarUrl")}
        />
      </div>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button loading={isSubmitting} type="submit">
          Save profile
        </Button>
      </div>
    </form>
  );
}
