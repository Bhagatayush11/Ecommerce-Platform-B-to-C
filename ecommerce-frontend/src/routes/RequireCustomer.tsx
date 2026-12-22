import { Navigate, Outlet } from "react-router-dom";
import { ErrorMessage } from "../components/common/ErrorMessage";
import { LoadingState } from "../components/common/LoadingState";
import { useUserProfile } from "../hooks/useUserProfile";
import { useAuthStore } from "../store/auth.store";
import { toApiError } from "../utils/api-error";

export function RequireCustomer() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const profile = useUserProfile(Boolean(accessToken) && !user?.roles?.length);

  if (!accessToken) return <Navigate replace to="/login" />;

  const roles = user?.roles?.length ? user.roles : (profile.data?.roles ?? []);
  if (!user?.roles?.length && profile.isPending) {
    return <LoadingState label="Checking your account" />;
  }
  if (!user?.roles?.length && profile.isError) {
    return (
      <ErrorMessage
        message={toApiError(profile.error).message}
        onRetry={() => void profile.refetch()}
      />
    );
  }

  const isAdmin = roles.some(({ role }) => role.name === "ADMIN");
  const isCustomer = roles.some(({ role }) => role.name === "USER");

  return isCustomer && !isAdmin ? (
    <Outlet />
  ) : (
    <Navigate replace to="/" />
  );
}
