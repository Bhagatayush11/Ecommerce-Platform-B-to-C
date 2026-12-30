import { lazy, Suspense, useEffect } from "react";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import { SESSION_EXPIRED_EVENT } from "../constants/auth.constants";
import { ADMIN_PERMISSIONS } from "../constants/admin.constants";
import { StoreLayout } from "../layouts/StoreLayout";
import { LoadingState } from "../components/common/LoadingState";
import { RequireAdmin } from "./RequireAdmin";
import { RequireCustomer } from "./RequireCustomer";
import { RequireAuth } from "./RequireAuth";

const HomePage = lazy(() =>
  import("../pages/home/HomePage").then((module) => ({
    default: module.HomePage,
  })),
);
const CategoriesPage = lazy(() =>
  import("../pages/categories/CategoriesPage").then((module) => ({
    default: module.CategoriesPage,
  })),
);
const CategoryDetailPage = lazy(() =>
  import("../pages/categories/CategoryDetailPage").then((module) => ({
    default: module.CategoryDetailPage,
  })),
);
const ProductListPage = lazy(() =>
  import("../pages/products/ProductListPage").then((module) => ({
    default: module.ProductListPage,
  })),
);
const ProductDetailPage = lazy(() =>
  import("../pages/products/ProductDetailPage").then((module) => ({
    default: module.ProductDetailPage,
  })),
);
const LoginPage = lazy(() =>
  import("../pages/auth/LoginPage").then((module) => ({
    default: module.LoginPage,
  })),
);
const RegisterPage = lazy(() =>
  import("../pages/auth/RegisterPage").then((module) => ({
    default: module.RegisterPage,
  })),
);
const ProfilePage = lazy(() =>
  import("../pages/profile/ProfilePage").then((module) => ({
    default: module.ProfilePage,
  })),
);
const CartPage = lazy(() =>
  import("../pages/cart/CartPage").then((module) => ({
    default: module.CartPage,
  })),
);
const MyOrdersPage = lazy(() =>
  import("../pages/orders/MyOrdersPage").then((module) => ({
    default: module.MyOrdersPage,
  })),
);
const OrderDetailsPage = lazy(() =>
  import("../pages/orders/OrderDetailsPage").then((module) => ({
    default: module.OrderDetailsPage,
  })),
);
const OrderConfirmationPage = lazy(() =>
  import("../pages/orders/OrderConfirmationPage").then((module) => ({
    default: module.OrderConfirmationPage,
  })),
);
const CheckoutPage = lazy(() =>
  import("../pages/checkout/CheckoutPage").then((module) => ({
    default: module.CheckoutPage,
  })),
);
const PaymentSuccessPage = lazy(() =>
  import("../pages/checkout/PaymentSuccessPage").then((module) => ({
    default: module.PaymentSuccessPage,
  })),
);
const PaymentFailurePage = lazy(() =>
  import("../pages/checkout/PaymentFailurePage").then((module) => ({
    default: module.PaymentFailurePage,
  })),
);
const PaymentManagementPage = lazy(() =>
  import("../pages/dashboard/PaymentManagementPage").then((module) => ({
    default: module.PaymentManagementPage,
  })),
);
const PaymentDetailPage = lazy(() =>
  import("../pages/dashboard/PaymentDetailPage").then((module) => ({
    default: module.PaymentDetailPage,
  })),
);
const DashboardLayout = lazy(() =>
  import("../layouts/DashboardLayout").then((module) => ({
    default: module.DashboardLayout,
  })),
);
const DashboardOverviewPage = lazy(() =>
  import("../pages/dashboard/DashboardOverviewPage").then((module) => ({
    default: module.DashboardOverviewPage,
  })),
);
const ProductManagementPage = lazy(() =>
  import("../pages/dashboard/ProductManagementPage").then((module) => ({
    default: module.ProductManagementPage,
  })),
);
const BulkProductImportPage = lazy(() =>
  import("../pages/dashboard/BulkProductImportPage").then((module) => ({
    default: module.BulkProductImportPage,
  })),
);
const CategoryManagementPage = lazy(() =>
  import("../pages/dashboard/CategoryManagementPage").then((module) => ({
    default: module.CategoryManagementPage,
  })),
);
const InventoryManagementPage = lazy(() =>
  import("../pages/dashboard/InventoryManagementPage").then((module) => ({
    default: module.InventoryManagementPage,
  })),
);
const OrderManagementPage = lazy(() =>
  import("../pages/dashboard/OrderManagementPage").then((module) => ({
    default: module.OrderManagementPage,
  })),
);
const UserManagementPage = lazy(() =>
  import("../pages/dashboard/UserManagementPage").then((module) => ({
    default: module.UserManagementPage,
  })),
);
const DashboardOrderDetailsPage = lazy(() =>
  import("../pages/dashboard/DashboardOrderDetailsPage").then((module) => ({
    default: module.DashboardOrderDetailsPage,
  })),
);

function SessionExpirationRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    function handleSessionExpired() {
      navigate("/login", {
        replace: true,
        state: { message: "Your session expired. Please sign in again." },
      });
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () =>
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, [navigate]);

  return null;
}

function NotFoundPage() {
  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-start justify-center px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-semibold tracking-tight text-slate-950">
        Page not found
      </h1>
      <p className="mt-3 max-w-lg text-slate-600">
        The page you’re looking for isn’t available.
      </p>
      <Link
        className="mt-6 inline-flex min-h-11 items-center rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        to="/"
      >
        Return home
      </Link>
    </section>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <SessionExpirationRedirect />
      <Routes>
        <Route
          path="/login"
          element={
            <Suspense fallback={<LoadingState label="Loading sign in" />}>
              <LoginPage />
            </Suspense>
          }
        />
        <Route
          path="/register"
          element={
            <Suspense fallback={<LoadingState label="Loading registration" />}>
              <RegisterPage />
            </Suspense>
          }
        />
        <Route element={<StoreLayout />}>
          <Route
            path="/"
            element={
              <Suspense fallback={<LoadingState label="Loading storefront" />}>
                <HomePage />
              </Suspense>
            }
          />
          <Route
            path="/categories"
            element={
              <Suspense fallback={<LoadingState label="Loading categories" />}>
                <CategoriesPage />
              </Suspense>
            }
          />
          <Route
            path="/categories/:slug"
            element={
              <Suspense fallback={<LoadingState label="Loading category" />}>
                <CategoryDetailPage />
              </Suspense>
            }
          />
          <Route
            path="/products"
            element={
              <Suspense fallback={<LoadingState label="Loading products" />}>
                <ProductListPage />
              </Suspense>
            }
          />
          <Route
            path="/products/:slug"
            element={
              <Suspense fallback={<LoadingState label="Loading product" />}>
                <ProductDetailPage />
              </Suspense>
            }
          />
          <Route element={<RequireAuth />}>
            <Route
              path="/account"
              element={
                <Suspense fallback={<LoadingState label="Loading your account" />}>
                  <ProfilePage />
                </Suspense>
              }
            />
            <Route
              path="/cart"
              element={
                <Suspense fallback={<LoadingState label="Loading your cart" />}>
                  <CartPage />
                </Suspense>
              }
            />
            <Route element={<RequireCustomer />}>
              <Route
                path="/orders"
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading your orders" />}
                  >
                    <MyOrdersPage />
                  </Suspense>
                }
              />
              <Route
                path="/orders/:orderId"
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading order details" />}
                  >
                    <OrderDetailsPage />
                  </Suspense>
                }
              />
              <Route
                path="/orders/:orderId/confirmation"
                element={
                  <Suspense
                    fallback={
                      <LoadingState label="Loading order confirmation" />
                    }
                  >
                    <OrderConfirmationPage />
                  </Suspense>
                }
              />
              <Route
                path="/checkout"
                element={
                  <Suspense fallback={<LoadingState label="Loading checkout" />}>
                    <CheckoutPage />
                  </Suspense>
                }
              />
              <Route
                path="/payment/success"
                element={
                  <Suspense
                    fallback={<LoadingState label="Verifying payment" />}
                  >
                    <PaymentSuccessPage />
                  </Suspense>
                }
              />
              <Route
                path="/payment/failure"
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading payment status" />}
                  >
                    <PaymentFailurePage />
                  </Suspense>
                }
              />
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route element={<RequireAdmin />}>
          <Route
            element={
              <Suspense fallback={<LoadingState label="Loading dashboard" />}>
                <DashboardLayout />
              </Suspense>
            }
            path="/dashboard"
          >
            <Route
              element={
                <Suspense fallback={<LoadingState label="Loading overview" />}>
                  <DashboardOverviewPage />
                </Suspense>
              }
              index
            />
            <Route
              element={
                <RequireAdmin
                  requiredPermissions={[ADMIN_PERMISSIONS.PRODUCTS_READ]}
                />
              }
            >
              <Route
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading product management" />}
                  >
                    <ProductManagementPage />
                  </Suspense>
                }
                path="products"
              />
            </Route>
            <Route
              element={
                <RequireAdmin
                  requiredPermissions={[ADMIN_PERMISSIONS.PRODUCTS_CREATE]}
                />
              }
            >
              <Route
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading bulk product import" />}
                  >
                    <BulkProductImportPage />
                  </Suspense>
                }
                path="products/import"
              />
            </Route>
            <Route
              element={
                <RequireAdmin
                  requiredPermissions={[ADMIN_PERMISSIONS.CATEGORIES_MANAGE]}
                />
              }
            >
              <Route
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading category management" />}
                  >
                    <CategoryManagementPage />
                  </Suspense>
                }
                path="categories"
              />
            </Route>
            <Route
              element={
                <RequireAdmin
                  requiredPermissions={[ADMIN_PERMISSIONS.INVENTORY_READ]}
                />
              }
            >
              <Route
                element={
                  <Suspense
                    fallback={
                      <LoadingState label="Loading inventory management" />
                    }
                  >
                    <InventoryManagementPage />
                  </Suspense>
                }
                path="inventory"
              />
            </Route>
            <Route
              element={
                <RequireAdmin
                  requiredPermissions={[ADMIN_PERMISSIONS.ORDERS_READ]}
                />
              }
            >
              <Route
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading order management" />}
                  >
                    <OrderManagementPage />
                  </Suspense>
                }
                path="orders"
              />
              <Route
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading order details" />}
                  >
                    <DashboardOrderDetailsPage />
                  </Suspense>
                }
                path="orders/:orderId"
              />
            </Route>
            <Route
              element={
                <RequireAdmin
                  requiredPermissions={[ADMIN_PERMISSIONS.PAYMENTS_READ]}
                />
              }
            >
              <Route
                element={
                  <Suspense
                    fallback={
                      <LoadingState label="Loading payment management" />
                    }
                  >
                    <PaymentManagementPage />
                  </Suspense>
                }
                path="payments"
              />
              <Route
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading payment details" />}
                  >
                    <PaymentDetailPage />
                  </Suspense>
                }
                path="payments/:paymentId"
              />
            </Route>
            <Route
              element={
                <RequireAdmin
                  requiredPermissions={[ADMIN_PERMISSIONS.USERS_READ]}
                />
              }
            >
              <Route
                element={
                  <Suspense
                    fallback={<LoadingState label="Loading user management" />}
                  >
                    <UserManagementPage />
                  </Suspense>
                }
                path="users"
              />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
