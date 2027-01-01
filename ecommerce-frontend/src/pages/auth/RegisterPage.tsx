import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { TextInput } from "../../components/common/TextInput";
import { EmailVerification } from "../../components/auth/EmailVerification";
import { PhoneVerification } from "../../components/auth/PhoneVerification";
import {
  registerSchema,
  type RegisterFormValues,
} from "../../schemas/auth.schema";
import { authService } from "../../services/auth.service";
import { useAuthStore } from "../../store/auth.store";
import type { AuthUser, RegisterRequest } from "../../types/auth";
import { toApiError } from "../../utils/api-error";
import { AuthPageShell } from "./AuthPageShell";

export function RegisterPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const currentUser = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const [apiError, setApiError] = useState<string | null>(null);
  const [registeredUser, setRegisteredUser] = useState<AuthUser | null>(null);
  const navigate = useNavigate();
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  if (accessToken && !registeredUser) {
    const isAdmin =
      currentUser?.roles?.some(({ role }) => role.name === "ADMIN") ?? false;
    return <Navigate replace to={isAdmin ? "/dashboard" : "/"} />;
  }

  async function onSubmit(values: RegisterFormValues) {
    setApiError(null);
    const payload: RegisterRequest = {
      firstName: values.firstName,
      email: values.email,
      password: values.password,
      ...(values.lastName ? { lastName: values.lastName } : {}),
      ...(values.phone ? { phone: values.phone } : {}),
    };

    try {
      const session = await authService.register(payload);
      setSession(session);
      setRegisteredUser(session.user);
    } catch (error) {
      setApiError(toApiError(error).message);
    }
  }

  if (registeredUser) {
    const activeUser = currentUser ?? registeredUser;
    const isEmailVerified = Boolean(
      activeUser.emailVerified || activeUser.emailVerifiedAt,
    );
    const isPhoneVerified = Boolean(
      activeUser.phoneVerified || activeUser.phoneVerifiedAt,
    );

    return (
      <AuthPageShell
        description="Verify your contact details to secure your account. You can also complete this later from your profile."
        eyebrow="Account Created"
        title="Verify your account"
      >
        <div className="grid gap-4">
          <EmailVerification
            email={activeUser.email}
            isVerified={isEmailVerified}
            verifiedAt={activeUser.emailVerifiedAt}
            autoSent={!isEmailVerified}
          />
          {activeUser.phone && (
            <PhoneVerification
              phone={activeUser.phone}
              isVerified={isPhoneVerified}
              verifiedAt={activeUser.phoneVerifiedAt}
            />
          )}
          <Button
            className="mt-2 w-full"
            onClick={() => navigate("/", { replace: true })}
            type="button"
            variant={isEmailVerified ? "primary" : "secondary"}
          >
            {isEmailVerified ? "Continue to store" : "Verify later & continue"}
          </Button>
        </div>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      description="Create an account to get started."
      eyebrow="Join Market"
      title="Create your account"
    >
      <form
        className="grid gap-5"
        noValidate
        onSubmit={handleSubmit(onSubmit)}
      >
        {apiError && <ErrorMessage message={apiError} />}
        <div className="grid gap-5 sm:grid-cols-2">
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
        </div>
        <TextInput
          autoComplete="email"
          error={errors.email?.message}
          label="Email address"
          type="email"
          {...register("email")}
        />
        <TextInput
          autoComplete="tel"
          error={errors.phone?.message}
          hint="Optional. Include your country code."
          label="Phone number"
          type="tel"
          {...register("phone")}
        />
        <TextInput
          autoComplete="new-password"
          error={errors.password?.message}
          hint="Use at least 8 characters."
          label="Password"
          type="password"
          {...register("password")}
        />
        <TextInput
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          label="Confirm password"
          type="password"
          {...register("confirmPassword")}
        />
        <Button className="w-full" loading={isSubmitting} type="submit">
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          className="font-semibold text-emerald-800 underline-offset-4 hover:underline"
          to="/login"
        >
          Sign in
        </Link>
      </p>
    </AuthPageShell>
  );
}
