import { ArrowRight, ImageOff, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { AddToCartAnimation } from "../../components/cart/AddToCartAnimation";
import { CartQuantityControl } from "../../components/cart/CartQuantityControl";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { CART_CONSTANTS } from "../../constants/cart.constants";
import { useAddToCart, useCanAccessCart, useCart } from "../../hooks/useCart";
import { useProductBySlug } from "../../hooks/useProducts";
import { useAuthStore } from "../../store/auth.store";
import { formatPrice } from "../../utils/format-price";
import { toApiError } from "../../utils/api-error";

export function ProductDetailPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const accessToken = useAuthStore((state) => state.accessToken);
  const canAccessCart = useCanAccessCart();
  const cartQuery = useCart();
  const addToCart = useAddToCart();
  const product = useProductBySlug(slug);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [failedImageIds, setFailedImageIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(
    CART_CONSTANTS.MIN_ITEM_QUANTITY,
  );
  const [cartError, setCartError] = useState<string | null>(null);
  const [showCartAnimation, setShowCartAnimation] = useState(false);

  async function handleAddToCart(productId: string) {
    setCartError(null);

    if (!accessToken) {
      navigate("/login", {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
          },
        },
      });
      return;
    }

    try {
      await addToCart.mutateAsync({ productId, quantity });
      setShowCartAnimation(true);
    } catch (error) {
      setCartError(toApiError(error).message);
    }
  }

  if (product.isPending) {
    return (
      <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <LoadingState label="Loading product" />
      </section>
    );
  }

  if (product.isError) {
    return (
      <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <ErrorMessage
          message={toApiError(product.error).message}
          onRetry={() => void product.refetch()}
        />
        <Link
          className="mt-5 inline-flex min-h-11 items-center rounded-full border border-slate-300 px-5 text-sm font-semibold text-slate-800 transition hover:border-emerald-900 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          to="/products"
        >
          Back to products
        </Link>
      </section>
    );
  }

  const item = product.data;
  const isInCart =
    canAccessCart &&
    (cartQuery.data?.items.some((cartItem) => cartItem.productId === item.id) ??
      false);
  const images =
    item.images.length > 0
      ? item.images
      : item.primaryImage
        ? [item.primaryImage]
        : [];
  const activeImage =
    images.find((image) => image.id === selectedImageId) ??
    images.find((image) => image.isPrimary) ??
    images[0];
  const compareAtPrice = item.compareAtPrice;
  const hasDiscount =
    compareAtPrice !== null &&
    Number.isFinite(Number(compareAtPrice)) &&
    Number(compareAtPrice) > Number(item.price);

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-500">
        <Link className="transition hover:text-emerald-900" to="/">
          Home
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <Link
          className="transition hover:text-emerald-900"
          to={`/products?categoryId=${item.categoryId}`}
        >
          {item.category.name}
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <span aria-current="page" className="font-medium text-slate-800">
          {item.name}
        </span>
      </nav>

      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="grid gap-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
          {images.length > 1 && (
            <div
              aria-label="Product images"
              className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:flex-col"
            >
              {images.map((image, index) => (
                <button
                  aria-label={`Show product image ${index + 1}`}
                  aria-pressed={
                    (activeImage?.id ?? images[0]?.id) === image.id
                  }
                  className={`size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-slate-100 transition sm:size-[5.5rem] ${
                    (activeImage?.id ?? images[0]?.id) === image.id
                      ? "border-emerald-800"
                      : "border-transparent hover:border-slate-300"
                  }`}
                  key={image.id}
                  onClick={() => setSelectedImageId(image.id)}
                  type="button"
                >
                  {failedImageIds.includes(image.id) ? (
                    <span className="flex size-full items-center justify-center text-slate-400">
                      <ImageOff aria-hidden="true" className="size-5" />
                    </span>
                  ) : (
                    <img
                      alt=""
                      className="size-full object-cover"
                      loading="lazy"
                      onError={() =>
                        setFailedImageIds((current) =>
                          current.includes(image.id)
                            ? current
                            : [...current, image.id],
                        )
                      }
                      src={image.imageUrl}
                    />
                  )}
                </button>
              ))}
            </div>
          )}
          <div className="order-1 flex aspect-[4/5] items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-slate-100 to-emerald-50 sm:order-2">
            {activeImage && !failedImageIds.includes(activeImage.id) ? (
              <img
                alt={activeImage.altText || item.name}
                className="size-full object-contain"
                onError={() =>
                  setFailedImageIds((current) =>
                    current.includes(activeImage.id)
                      ? current
                      : [...current, activeImage.id],
                  )
                }
                src={activeImage.imageUrl}
              />
            ) : (
              <ImageOff
                aria-hidden="true"
                className="size-14 text-slate-400"
                strokeWidth={1.3}
              />
            )}
          </div>
        </div>

        <div className="lg:py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="text-sm font-semibold text-emerald-900 underline-offset-4 hover:underline"
              to={`/categories/${item.category.slug}`}
            >
              {item.category.name}
            </Link>
            {item.isFeatured && (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                Featured
              </span>
            )}
          </div>
          <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight text-slate-950 sm:text-4xl">
            {item.name}
          </h1>
          {item.brand && (
            <p className="mt-2 text-sm font-medium text-slate-500">
              {item.brand}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-2xl font-bold text-slate-950">
              {formatPrice(item.price)}
            </span>
            {hasDiscount && compareAtPrice && (
              <span className="text-lg text-slate-400 line-through">
                {formatPrice(compareAtPrice)}
              </span>
            )}
          </div>

          {item.shortDescription && (
            <p className="mt-5 text-base leading-7 text-slate-700">
              {item.shortDescription}
            </p>
          )}

          {(!accessToken || canAccessCart) && (
            <div className="mt-6 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                {isInCart ? (
                  <Link
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    to="/cart"
                  >
                    <ShoppingCart aria-hidden="true" className="size-4" />
                    <span>Go to Cart</span>
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                ) : (
                  <>
                    <CartQuantityControl
                      disabled={addToCart.isPending}
                      itemName={item.name}
                      onChange={setQuantity}
                      quantity={quantity}
                    />
                    <Button
                      loading={addToCart.isPending}
                      onClick={() => void handleAddToCart(item.id)}
                      size="md"
                    >
                      <ShoppingCart aria-hidden="true" className="size-4" />
                      <span>Add to Cart</span>
                    </Button>
                  </>
                )}
              </div>
              {cartError && <ErrorMessage message={cartError} />}
            </div>
          )}

          <AddToCartAnimation
            onComplete={() => setShowCartAnimation(false)}
            open={showCartAnimation}
          />

          <div className="mt-7 border-y border-slate-200 py-5">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">SKU</dt>
                <dd className="mt-1 font-medium text-slate-900">{item.sku}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Category</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {item.category.name}
                </dd>
              </div>
            </dl>
          </div>

          {item.description && (
            <div className="mt-7">
              <h2 className="text-lg font-semibold text-slate-950">
                Product details
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">
                {item.description}
              </p>
            </div>
          )}

          <Link
            className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full border border-slate-300 px-5 text-sm font-semibold text-slate-800 transition hover:border-emerald-900 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            to={`/products?categoryId=${item.categoryId}`}
          >
            More from {item.category.name}
          </Link>
        </div>
      </div>
    </section>
  );
}
