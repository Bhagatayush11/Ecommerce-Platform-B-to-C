import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { TextInput } from "../../components/common/TextInput";
import { loginSchema, type LoginFormValues } from "../../schemas/auth.schema";
import { authService } from "../../services/auth.service";
import { userService } from "../../services/user.service";
import { useAuthStore } from "../../store/auth.store";
import type { LoginRequest } from "../../types/auth";
import { toApiError } from "../../utils/api-error";
import { AuthPageShell } from "./AuthPageShell";

interface LoginLocationState {
  from?: {
    pathname?: string;
  };
  message?: string;
}

function getLoginDestination(
  state: LoginLocationState | null,
  isAdmin: boolean,
) {
  const requestedPath = state?.from?.pathname;
  if (
    requestedPath?.startsWith("/") &&
    !requestedPath.startsWith("//") &&
    (isAdmin || !requestedPath.startsWith("/dashboard"))
  ) {
    return requestedPath;
  }
  return isAdmin ? "/dashboard" : "/";
}

export function LoginPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const currentUser = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);
  const location = useLocation();
  const navigate = useNavigate();
  const locationState = location.state as LoginLocationState | null;
  const [apiError, setApiError] = useState<string | null>(
    locationState?.message ?? null,
  );
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  if (accessToken) {
    const isAdmin =
      currentUser?.roles?.some(({ role }) => role.name === "ADMIN") ?? false;
    return <Navigate replace to={isAdmin ? "/dashboard" : "/"} />;
  }

  async function onSubmit(values: LoginFormValues) {
    setApiError(null);
    const payload: LoginRequest = values.identifier.includes("@")
      ? { email: values.identifier.toLowerCase(), password: values.password }
      : { phone: values.identifier, password: values.password };

    try {
      const session = await authService.login(payload);
      setSession(session);
      const user = await userService.getCurrentUser();
      setUser(user);
      navigate(
        getLoginDestination(
          locationState,
          user.roles.some(({ role }) => role.name === "ADMIN"),
        ),
        { replace: true },
      );
    } catch (error) {
      clearSession();
      setApiError(toApiError(error).message);
    }
  }

  return (
    <AuthPageShell
      description="Sign in to continue to your account."
      eyebrow="Welcome back"
      title="Sign in"
    >
      <form
        className="grid gap-5"
        noValidate
        onSubmit={handleSubmit(onSubmit)}
      >
        {apiError && <ErrorMessage message={apiError} />}
        <TextInput
          autoComplete="username"
          error={errors.identifier?.message}
          label="Email or phone number"
          placeholder="you@example.com or +91..."
          {...register("identifier")}
        />
        <TextInput
          autoComplete="current-password"
          error={errors.password?.message}
          label="Password"
          type="password"
          {...register("password")}
        />
        <Button className="w-full" loading={isSubmitting} type="submit">
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        New to Market?{" "}
        <Link
          className="font-semibold text-emerald-800 underline-offset-4 hover:underline"
          to="/register"
        >
          Create an account
        </Link>
      </p>
    </AuthPageShell>
  );
}
