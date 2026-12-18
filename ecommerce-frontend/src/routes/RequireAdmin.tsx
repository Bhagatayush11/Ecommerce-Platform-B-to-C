import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/auth.store";

interface RequireAdminProps {
  requiredPermissions?: readonly string[];
}

export function RequireAdmin({
  requiredPermissions = [],
}: RequireAdminProps) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!accessToken) {
    return (
      <Navigate
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
          },
        }}
        to="/login"
      />
    );
  }

  const roles = user?.roles ?? [];
  const isAdmin = roles.some(({ role }) => role.name === "ADMIN");
  const grantedPermissions = new Set(
    roles.flatMap(({ role }) => role.permissions.map(({ key }) => key)),
  );
  const hasPermissions = requiredPermissions.every((permission) =>
    grantedPermissions.has(permission),
  );

  if (!isAdmin || !hasPermissions) {
    return <Navigate replace to="/" />;
  }

  return <Outlet />;
}
