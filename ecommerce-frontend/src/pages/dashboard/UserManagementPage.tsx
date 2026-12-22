import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  UserRoundCheck,
  UserRoundX,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AdminUserForm } from "../../components/forms/AdminUserForm";
import type { AdminUserFormValues } from "../../components/forms/AdminUserForm";
import { Button } from "../../components/common/Button";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Modal } from "../../components/common/Modal";
import { Toast } from "../../components/common/Toast";
import { ADMIN_PERMISSIONS } from "../../constants/admin.constants";
import { adminUserService } from "../../services/admin-user.service";
import { useAuthStore } from "../../store/auth.store";
import type {
  AdminUser,
  AdminUserRoleName,
  AdminUserStatus,
} from "../../types/admin-users";
import { toApiError } from "../../utils/api-error";

const PAGE_SIZE = 20;

type RoleFilter = AdminUserRoleName | "ALL";
type StatusFilter = Exclude<AdminUserStatus, "DELETED"> | "ALL";

function hasAdminRole(user: AdminUser) {
  return user.roles.some(({ role }) => role.name === "ADMIN");
}

function formatName(user: AdminUser) {
  return [user.firstName, user.lastName].filter(Boolean).join(" ");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(new Date(value));
}

export function UserManagementPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const permissions = new Set(
    (currentUser?.roles ?? []).flatMap(({ role }) =>
      role.permissions.map(({ key }) => key),
    ),
  );
  const canCreate = permissions.has(ADMIN_PERMISSIONS.USERS_CREATE);
  const canUpdate = permissions.has(ADMIN_PERMISSIONS.USERS_UPDATE);
  const canDelete = permissions.has(ADMIN_PERMISSIONS.USERS_DELETE);

  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<RoleFilter>("ALL");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [sortBy, setSortBy] = useState<"createdAt" | "name">("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [viewingUser, setViewingUser] = useState<AdminUser | null>(null);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const activeFilterCount = [
    search.length > 0,
    role !== "ALL",
    status !== "ALL",
    sortBy !== "createdAt",
    sortOrder !== "desc",
  ].filter(Boolean).length;

  const params = {
    page,
    limit: PAGE_SIZE,
    sortBy,
    sortOrder,
    ...(search ? { search } : {}),
    ...(role !== "ALL" ? { role } : {}),
    ...(status !== "ALL" ? { status } : {}),
  };
  const usersQuery = useQuery({
    queryKey: ["admin", "users", "list", params],
    queryFn: () => adminUserService.list(params),
  });
  const userDetailsQuery = useQuery({
    queryKey: ["admin", "users", "detail", viewingUser?.id],
    queryFn: () => adminUserService.getById(viewingUser!.id),
    enabled: Boolean(viewingUser),
  });

  const refreshUsers = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
  };
  const saveMutation = useMutation({
    mutationFn: ({
      user,
      values,
    }: {
      user: AdminUser | null;
      values: AdminUserFormValues;
    }) => {
      if (user) {
        return adminUserService.update(user.id, {
          firstName: values.firstName,
          lastName: values.lastName || null,
          email: values.email,
          ...(user.id === currentUser?.id ? {} : { role: values.role }),
        });
      }
      return adminUserService.create({
        firstName: values.firstName,
        ...(values.lastName ? { lastName: values.lastName } : {}),
        email: values.email,
        password: values.password,
        role: values.role,
      });
    },
    onSuccess: refreshUsers,
  });
  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status: nextStatus,
    }: {
      id: string;
      status: Exclude<AdminUserStatus, "DELETED">;
    }) => adminUserService.updateStatus(id, nextStatus),
    onSuccess: async (updatedUser) => {
      await refreshUsers();
      setToastMessage(
        `Account ${updatedUser.status === "ACTIVE" ? "activated" : "deactivated"}.`,
      );
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminUserService.delete(id),
    onSuccess: async () => {
      await refreshUsers();
      setUserToDelete(null);
      setToastMessage("User account deleted.");
    },
  });

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  }

  async function saveUser(values: AdminUserFormValues) {
    await saveMutation.mutateAsync({ user: editingUser, values });
    setIsFormOpen(false);
    setEditingUser(null);
    setToastMessage(editingUser ? "User details updated." : "User created.");
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingUser(null);
    saveMutation.reset();
  }

  const rawUsers = usersQuery.data?.data ?? [];
  const users = [...rawUsers].sort((a, b) => {
    const aIsSelf = a.id === currentUser?.id ? 1 : 0;
    const bIsSelf = b.id === currentUser?.id ? 1 : 0;
    return bIsSelf - aIsSelf;
  });
  const totalPages = usersQuery.data?.pagination.totalPages ?? 1;
  const totalUsers = usersQuery.data?.pagination.total ?? 0;

  useEffect(() => {
    if (!isFilterOpen) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        target instanceof Node &&
        filterMenuRef.current &&
        !filterMenuRef.current.contains(target)
      ) {
        setIsFilterOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsFilterOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFilterOpen]);

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
            Manage users
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Review accounts, manage roles, and control access to the storefront.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
          <div className="relative" ref={filterMenuRef}>
            <Button
              aria-controls="user-management-filters"
              aria-expanded={isFilterOpen}
              onClick={() => setIsFilterOpen((open) => !open)}
              variant="secondary"
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              Filter
              {activeFilterCount > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-emerald-900 text-xs font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </Button>
            <div
              aria-hidden={!isFilterOpen}
              className={`absolute top-full right-0 z-30 mt-3 max-h-[min(70vh,34rem)] w-[min(42rem,calc(100vw-2rem))] origin-top-right overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-950/10 transition-[opacity,transform] duration-200 ease-out sm:p-5 ${
                isFilterOpen
                  ? "translate-y-0 scale-100 opacity-100"
                  : "pointer-events-none -translate-y-2 scale-95 opacity-0"
              }`}
              id="user-management-filters"
              inert={!isFilterOpen}
            >
              <form
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
                onSubmit={(event) => {
                  applySearch(event);
                  setIsFilterOpen(false);
                }}
              >
                <label className="grid gap-1.5 sm:col-span-2 lg:col-span-3">
                  <span className="text-sm font-medium text-slate-800">
                    Search users
                  </span>
                  <span className="relative">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
                      onChange={(event) => setSearchDraft(event.target.value)}
                      placeholder="Name or email address"
                      value={searchDraft}
                    />
                  </span>
                </label>
                <label className="grid gap-1.5 lg:col-span-1">
                  <span className="text-sm font-medium text-slate-800">Role</span>
                  <select
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
                    onChange={(event) => {
                      setPage(1);
                      setRole(event.target.value as RoleFilter);
                    }}
                    value={role}
                  >
                    <option value="ALL">All roles</option>
                    <option value="USER">User</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </label>
                <label className="grid gap-1.5 lg:col-span-2">
                  <span className="text-sm font-medium text-slate-800">
                    Status
                  </span>
                  <select
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
                    onChange={(event) => {
                      setPage(1);
                      setStatus(event.target.value as StatusFilter);
                    }}
                    value={status}
                  >
                    <option value="ALL">All statuses</option>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>
                <label className="grid gap-1.5 lg:col-span-2">
                  <span className="text-sm font-medium text-slate-800">
                    Sort by
                  </span>
                  <select
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
                    onChange={(event) => {
                      setPage(1);
                      setSortBy(event.target.value as "createdAt" | "name");
                    }}
                    value={sortBy}
                  >
                    <option value="createdAt">Registration date</option>
                    <option value="name">Name</option>
                  </select>
                </label>
                <label className="grid gap-1.5 lg:col-span-2">
                  <span className="text-sm font-medium text-slate-800">
                    Direction
                  </span>
                  <select
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
                    onChange={(event) => {
                      setPage(1);
                      setSortOrder(event.target.value as "asc" | "desc");
                    }}
                    value={sortOrder}
                  >
                    <option value="desc">Descending</option>
                    <option value="asc">Ascending</option>
                  </select>
                </label>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-2">
                  <Button type="submit" variant="secondary">
                    Search
                  </Button>
                  <Button
                    onClick={() => {
                      setSearchDraft("");
                      setSearch("");
                      setRole("ALL");
                      setStatus("ALL");
                      setSortBy("createdAt");
                      setSortOrder("desc");
                      setPage(1);
                      setIsFilterOpen(false);
                    }}
                    type="button"
                    variant="ghost"
                  >
                    Reset filters
                  </Button>
                </div>
              </form>
            </div>
          </div>
          {canCreate && (
            <Button
              onClick={() => {
                saveMutation.reset();
                setEditingUser(null);
                setIsFormOpen(true);
              }}
            >
              <Plus aria-hidden="true" className="size-4" />
              Add user
            </Button>
          )}
        </div>
      </header>

      {statusMutation.error && (
        <ErrorMessage message={toApiError(statusMutation.error).message} />
      )}
      {usersQuery.isPending && <LoadingState label="Loading users" />}
      {usersQuery.error && (
        <ErrorMessage
          message={toApiError(usersQuery.error).message}
          onRetry={() => void usersQuery.refetch()}
        />
      )}
      {usersQuery.data && users.length === 0 && (
        <EmptyState
          description="Try changing your search or filters, or add a user account."
          title="No users found"
        />
      )}
      {usersQuery.data && users.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[66rem] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3" scope="col">User</th>
                  <th className="px-4 py-3" scope="col">User ID</th>
                  <th className="px-4 py-3" scope="col">Role</th>
                  <th className="px-4 py-3" scope="col">Status</th>
                  <th className="px-4 py-3" scope="col">Registered</th>
                  <th className="px-4 py-3 text-right" scope="col">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => {
                  const isSelf = currentUser?.id === user.id;
                  const isAdmin = hasAdminRole(user);
                  return (
                    <tr className="align-middle" key={user.id}>
                      <td className="px-4 py-3">
                        <div className="flex min-w-56 items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-900">
                            <Users aria-hidden="true" className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-slate-950">
                              {formatName(user)}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-slate-500">
                              {user.email}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="max-w-48 truncate px-4 py-3 font-mono text-xs text-slate-600" title={user.id}>
                        {user.id}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            isAdmin
                              ? "bg-violet-50 text-violet-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {isAdmin ? "Admin" : "User"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            user.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {user.status === "ACTIVE" ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button
                            aria-label={`View ${formatName(user)}`}
                            className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                            onClick={() => setViewingUser(user)}
                            type="button"
                          >
                            <Eye aria-hidden="true" className="size-4" />
                          </button>
                          {canUpdate && (
                            <>
                              <button
                                aria-label={`Edit ${formatName(user)}`}
                                className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                                onClick={() => {
                                  saveMutation.reset();
                                  setEditingUser(user);
                                  setIsFormOpen(true);
                                }}
                                type="button"
                              >
                                <Pencil aria-hidden="true" className="size-4" />
                              </button>
                              {!isSelf && (
                                <button
                                  aria-label={`${user.status === "ACTIVE" ? "Deactivate" : "Activate"} ${formatName(user)}`}
                                  className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50"
                                  disabled={
                                    statusMutation.isPending &&
                                    statusMutation.variables?.id === user.id
                                  }
                                  onClick={() => {
                                    statusMutation.reset();
                                    statusMutation.mutate({
                                      id: user.id,
                                      status:
                                        user.status === "ACTIVE"
                                          ? "INACTIVE"
                                          : "ACTIVE",
                                    });
                                  }}
                                  type="button"
                                >
                                  {user.status === "ACTIVE" ? (
                                    <UserRoundX
                                      aria-hidden="true"
                                      className="size-4"
                                    />
                                  ) : (
                                    <UserRoundCheck
                                      aria-hidden="true"
                                      className="size-4"
                                    />
                                  )}
                                </button>
                              )}
                            </>
                          )}
                          {canDelete && !isSelf && (
                            <button
                              aria-label={`Delete ${formatName(user)}`}
                              className="flex size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                              onClick={() => {
                                deleteMutation.reset();
                                setUserToDelete(user);
                              }}
                              type="button"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <p>
              {totalUsers} user{totalUsers === 1 ? "" : "s"}
            </p>
            <div className="flex items-center gap-2">
              <Button
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                size="sm"
                variant="secondary"
              >
                Previous
              </Button>
              <span className="min-w-24 text-center">
                Page {page} of {totalPages}
              </span>
              <Button
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                size="sm"
                variant="secondary"
              >
                Next
              </Button>
            </div>
          </div>
        </section>
      )}

      <Modal
        onClose={closeForm}
        open={isFormOpen}
        title={editingUser ? "Edit user" : "Add user"}
      >
        {isFormOpen && (
          <AdminUserForm
            key={editingUser?.id ?? "new-user"}
            onCancel={closeForm}
            onSave={saveUser}
            roleDisabled={editingUser?.id === currentUser?.id}
            {...(editingUser ? { user: editingUser } : {})}
          />
        )}
      </Modal>

      <Modal
        onClose={() => setViewingUser(null)}
        open={Boolean(viewingUser)}
        title="User details"
      >
        {userDetailsQuery.isPending && (
          <LoadingState label="Loading user details" />
        )}
        {userDetailsQuery.error && (
          <ErrorMessage
            message={toApiError(userDetailsQuery.error).message}
            onRetry={() => void userDetailsQuery.refetch()}
          />
        )}
        {userDetailsQuery.data && (
          <div className="grid gap-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Full name</dt>
                <dd className="mt-1 break-words text-sm text-slate-900">
                  {formatName(userDetailsQuery.data)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">User ID</dt>
                <dd className="mt-1 break-all font-mono text-xs text-slate-700">
                  {userDetailsQuery.data.id}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Email</dt>
                <dd className="mt-1 break-all text-sm text-slate-900">
                  {userDetailsQuery.data.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Phone</dt>
                <dd className="mt-1 text-sm text-slate-900">
                  {userDetailsQuery.data.phone ?? "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Role</dt>
                <dd className="mt-1 text-sm text-slate-900">
                  {hasAdminRole(userDetailsQuery.data) ? "Admin" : "User"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Status</dt>
                <dd className="mt-1 text-sm text-slate-900">
                  {userDetailsQuery.data.status === "ACTIVE" ? "Active" : "Inactive"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Registered</dt>
                <dd className="mt-1 text-sm text-slate-900">
                  {formatDate(userDetailsQuery.data.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Email verified</dt>
                <dd className="mt-1 text-sm text-slate-900">
                  {userDetailsQuery.data.emailVerifiedAt
                    ? formatDate(userDetailsQuery.data.emailVerifiedAt)
                    : "Not verified"}
                </dd>
              </div>
            </dl>
            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-950">Addresses</h3>
              {userDetailsQuery.data.addresses.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">No saved addresses.</p>
              ) : (
                <ul className="mt-3 grid gap-3">
                  {userDetailsQuery.data.addresses.map((address) => (
                    <li
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700"
                      key={address.id}
                    >
                      <p className="font-semibold text-slate-900">
                        {address.fullName}
                        {address.isDefault ? " · Default" : ""}
                      </p>
                      <p>
                        {address.addressLine1}
                        {address.addressLine2 ? `, ${address.addressLine2}` : ""}
                        {address.landmark ? `, ${address.landmark}` : ""}
                      </p>
                      <p>
                        {address.city}, {address.state} {address.postalCode}
                      </p>
                      <p>{address.country} · {address.phone}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        onClose={() => {
          setUserToDelete(null);
          deleteMutation.reset();
        }}
        open={Boolean(userToDelete)}
        title="Delete user account?"
      >
        <div className="grid gap-5">
          <p className="text-sm leading-6 text-slate-600">
            <strong className="text-slate-900">
              {userToDelete ? formatName(userToDelete) : ""}
            </strong>{" "}
            will be deactivated and removed from the user list. Existing order
            history will be preserved.
          </p>
          {deleteMutation.error && (
            <ErrorMessage message={toApiError(deleteMutation.error).message} />
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              loading={deleteMutation.isPending}
              onClick={() => {
                if (userToDelete) deleteMutation.mutate(userToDelete.id);
              }}
              variant="danger"
            >
              Delete user
            </Button>
            <Button
              onClick={() => setUserToDelete(null)}
              variant="secondary"
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
      <Toast
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
    </div>
  );
}
