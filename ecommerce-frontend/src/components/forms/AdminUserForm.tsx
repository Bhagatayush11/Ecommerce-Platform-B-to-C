import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "../common/Button";
import { ErrorMessage } from "../common/ErrorMessage";
import { TextInput } from "../common/TextInput";
import type { AdminUser } from "../../types/admin-users";
import { toApiError } from "../../utils/api-error";

const adminUserFormSchema = (isNewUser: boolean) =>
  z
    .object({
      firstName: z.string().trim().min(1, "Enter a first name.").max(100),
      lastName: z.string().trim().max(100),
      email: z.string().trim().email("Enter a valid email address.").max(191),
      password: z.string(),
      role: z.enum(["ADMIN", "USER"]),
    })
    .superRefine((values, context) => {
      if (isNewUser && values.password.length < 8) {
        context.addIssue({
          code: "custom",
          message: "Password must be at least 8 characters.",
          path: ["password"],
        });
      }
      if (values.password.length > 255) {
        context.addIssue({
          code: "custom",
          message: "Password must be 255 characters or fewer.",
          path: ["password"],
        });
      }
    });

export type AdminUserFormValues = z.infer<
  ReturnType<typeof adminUserFormSchema>
>;

interface AdminUserFormProps {
  user?: AdminUser;
  roleDisabled?: boolean;
  onCancel: () => void;
  onSave: (values: AdminUserFormValues) => Promise<void>;
}

export function AdminUserForm({
  onCancel,
  onSave,
  roleDisabled = false,
  user,
}: AdminUserFormProps) {
  const [apiError, setApiError] = useState<string | null>(null);
  const schema = useMemo(() => adminUserFormSchema(!user), [user]);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<AdminUserFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: user?.firstName ?? "",
      lastName: user?.lastName ?? "",
      email: user?.email ?? "",
      password: "",
      role: user?.roles.some(({ role }) => role.name === "ADMIN")
        ? "ADMIN"
        : "USER",
    },
  });

  async function submit(values: AdminUserFormValues) {
    setApiError(null);
    try {
      await onSave(values);
    } catch (error) {
      setApiError(toApiError(error).message);
    }
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit(submit)}>
      {apiError && <ErrorMessage message={apiError} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput
          autoComplete="given-name"
          error={errors.firstName?.message}
          label="First name"
          {...register("firstName")}
        />
        <TextInput
          autoComplete="family-name"
          error={errors.lastName?.message}
          label="Last name (optional)"
          {...register("lastName")}
        />
      </div>
      <TextInput
        autoComplete="email"
        error={errors.email?.message}
        label="Email address"
        type="email"
        {...register("email")}
      />
      {!user && (
        <TextInput
          autoComplete="new-password"
          error={errors.password?.message}
          hint="Use at least 8 characters."
          label="Password"
          type="password"
          {...register("password")}
        />
      )}
      <div className="grid gap-1.5">
        <label
          className="text-sm font-medium text-slate-800"
          htmlFor="admin-user-role"
        >
          Role
        </label>
        {roleDisabled ? (
          <>
            <input type="hidden" {...register("role")} />
            <p className="flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-600">
              {user?.roles.some(({ role }) => role.name === "ADMIN")
                ? "Admin"
                : "User"}
            </p>
          </>
        ) : (
          <select
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
            id="admin-user-role"
            {...register("role")}
          >
            <option value="USER">User</option>
            <option value="ADMIN">Admin</option>
          </select>
        )}
        {roleDisabled && (
          <p className="text-xs text-slate-500">
            You cannot change your own account role.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button loading={isSubmitting} type="submit">
          {user ? "Save changes" : "Create user"}
        </Button>
        <Button onClick={onCancel} variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}
