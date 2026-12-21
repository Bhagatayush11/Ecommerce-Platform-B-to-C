import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CartEmptyState } from "../../components/cart/CartEmptyState";
import { CartItemList } from "../../components/cart/CartItemList";
import { CartSummary } from "../../components/cart/CartSummary";
import { CheckoutModal } from "../../components/cart/CheckoutModal";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Modal } from "../../components/common/Modal";
import { Toast } from "../../components/common/Toast";
import { CART_MESSAGES } from "../../constants/cart.constants";
import {
  useCanAccessCart,
  useCart,
  useClearCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from "../../hooks/useCart";
import type { OrderDetail } from "../../types/cart";
import { toApiError } from "../../utils/api-error";

export function CartPage() {
  const navigate = useNavigate();
  const canAccessCart = useCanAccessCart();
  const cartQuery = useCart();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const clearCart = useClearCart();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingProductId, setUpdatingProductId] = useState<string | null>(
    null,
  );
  const [removingProductId, setRemovingProductId] = useState<string | null>(
    null,
  );
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  async function handleUpdateQuantity(productId: string, quantity: number) {
    if (updateItem.isPending || removeItem.isPending) return;
    setActionError(null);
    setUpdatingProductId(productId);
    try {
      await updateItem.mutateAsync({ productId, quantity });
      setToastMessage(CART_MESSAGES.ITEM_UPDATED);
    } catch (error) {
      setActionError(toApiError(error).message);
      void cartQuery.refetch();
    } finally {
      setUpdatingProductId(null);
    }
  }

  async function handleRemoveItem(productId: string) {
    if (updateItem.isPending || removeItem.isPending) return;
    setActionError(null);
    setRemovingProductId(productId);
    try {
      await removeItem.mutateAsync(productId);
      setToastMessage(CART_MESSAGES.ITEM_REMOVED);
    } catch (error) {
      setActionError(toApiError(error).message);
      void cartQuery.refetch();
    } finally {
      setRemovingProductId(null);
    }
  }

  async function handleClearCart() {
    if (clearCart.isPending) return;
    setActionError(null);
    try {
      await clearCart.mutateAsync();
      setClearConfirmOpen(false);
      setToastMessage(CART_MESSAGES.CART_CLEARED);
    } catch (error) {
      setActionError(toApiError(error).message);
      setClearConfirmOpen(false);
    }
  }

  function handleOrderCreated(order: OrderDetail) {
    setCheckoutOpen(false);
    navigate(`/orders/${order.id}/confirmation`, {
      replace: true,
      state: { order },
    });
  }

  if (!canAccessCart) {
    return (
      <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <ErrorMessage message="Shopping cart is available for customer accounts only." />
      </section>
    );
  }

  const cart = cartQuery.data;
  const hasUnpurchasableItems =
    cart?.items.some((item) => !item.isPurchasable) ?? false;
  const isMutating =
    updateItem.isPending || removeItem.isPending || clearCart.isPending;

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />

      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            {CART_MESSAGES.PAGE_TITLE}
          </h1>
          {cart && cart.items.length > 0 && (
            <p className="mt-1.5 text-sm text-slate-600">
              {cart.totalItems}{" "}
              {cart.totalItems === 1 ? "item" : "items"} in your cart
            </p>
          )}
        </div>

        {cart && cart.items.length > 0 && (
          <Button
            disabled={isMutating}
            onClick={() => setClearConfirmOpen(true)}
            size="sm"
            variant="ghost"
          >
            <Trash2 aria-hidden="true" className="size-4" />
            <span>{CART_MESSAGES.CLEAR_CART}</span>
          </Button>
        )}
      </div>

      {actionError && (
        <div className="mb-6">
          <ErrorMessage
            message={actionError}
            onRetry={() => {
              setActionError(null);
              void cartQuery.refetch();
            }}
          />
        </div>
      )}

      {cartQuery.isPending ? (
        <LoadingState label="Loading your shopping cart" />
      ) : cartQuery.isError ? (
        <ErrorMessage
          message={toApiError(cartQuery.error).message}
          onRetry={() => void cartQuery.refetch()}
        />
      ) : !cart || cart.items.length === 0 ? (
        <CartEmptyState />
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          <CartItemList
            items={cart.items}
            onRemove={(productId) => void handleRemoveItem(productId)}
            onUpdateQuantity={(productId, quantity) =>
              void handleUpdateQuantity(productId, quantity)
            }
            removingProductId={removingProductId}
            updatingProductId={updatingProductId}
          />
          <CartSummary
            cart={cart}
            hasUnpurchasableItems={hasUnpurchasableItems}
            isBusy={isMutating}
            onCheckout={() => {
              if (cart.items.length === 0 || hasUnpurchasableItems) return;
              setCheckoutOpen(true);
            }}
          />
        </div>
      )}

      <Modal
        onClose={() => setClearConfirmOpen(false)}
        open={clearConfirmOpen}
        title={CART_MESSAGES.CLEAR_CART_CONFIRM_TITLE}
      >
        <p className="text-sm leading-6 text-slate-600">
          {CART_MESSAGES.CLEAR_CART_CONFIRM_DESCRIPTION}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            disabled={clearCart.isPending}
            onClick={() => setClearConfirmOpen(false)}
            variant="secondary"
          >
            Cancel
          </Button>
          <Button
            loading={clearCart.isPending}
            onClick={() => void handleClearCart()}
            variant="danger"
          >
            {CART_MESSAGES.CLEAR_CART}
          </Button>
        </div>
      </Modal>

      {cart && (
        <CheckoutModal
          cart={cart}
          onClose={() => setCheckoutOpen(false)}
          onOrderCreated={handleOrderCreated}
          open={checkoutOpen}
        />
      )}
    </section>
  );
}
