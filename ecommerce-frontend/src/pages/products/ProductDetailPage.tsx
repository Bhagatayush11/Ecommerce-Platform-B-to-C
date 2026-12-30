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
  const [selectedAttrValues, setSelectedAttrValues] = useState<
    Record<string, string>
  >({});
  const [cartError, setCartError] = useState<string | null>(null);
  const [showCartAnimation, setShowCartAnimation] = useState(false);

  async function handleAddToCart(productId: string, variantId?: string) {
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
      await addToCart.mutateAsync({
        productId,
        ...(variantId ? { variantId } : {}),
        quantity,
      });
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
  const activeVariants = (item.variants ?? []).filter(
    (v) => v.status === "ACTIVE",
  );
  const attributeOptions = item.attributes ?? [];
  const hasVariants = Boolean(item.hasVariants) && activeVariants.length > 0;

  // Build effective selection defaulting to the default/first active variant.
  const defaultVariant =
    activeVariants.find((v) => v.isDefault) ?? activeVariants[0] ?? null;
  const effectiveSelection: Record<string, string> = {};
  if (hasVariants && defaultVariant) {
    for (const attr of defaultVariant.attributes) {
      effectiveSelection[attr.attributeId] =
        selectedAttrValues[attr.attributeId] ?? attr.valueId;
    }
  }

  const matchedVariant = hasVariants
    ? activeVariants.find((variant) =>
        variant.attributes.every(
          (attr) => effectiveSelection[attr.attributeId] === attr.valueId,
        ),
      ) ?? null
    : null;

  const isInCart =
    canAccessCart &&
    (cartQuery.data?.items.some((cartItem) =>
      hasVariants
        ? cartItem.productId === item.id &&
          cartItem.variantId === matchedVariant?.id
        : cartItem.productId === item.id,
    ) ??
      false);

  const variantImages = matchedVariant?.images ?? [];
  const parentImages =
    item.images.length > 0
      ? item.images
      : item.primaryImage
        ? [item.primaryImage]
        : [];
  const images = variantImages.length > 0 ? variantImages : parentImages;
  const activeImage =
    images.find((image) => image.id === selectedImageId) ??
    images.find((image) => image.isPrimary) ??
    images[0];

  const displayedPrice = matchedVariant ? matchedVariant.price : item.price;
  const compareAtPrice = matchedVariant
    ? matchedVariant.compareAtPrice
    : item.compareAtPrice;
  const displayedSku = matchedVariant ? matchedVariant.sku : item.sku;
  const variantStock = matchedVariant?.inventory?.availableStock ?? null;
  const isOutOfStock =
    hasVariants &&
    matchedVariant !== null &&
    variantStock !== null &&
    variantStock <= 0;
  const canAddVariantToCart =
    !hasVariants || (matchedVariant !== null && !isOutOfStock);
  const hasDiscount =
    compareAtPrice !== null &&
    Number.isFinite(Number(compareAtPrice)) &&
    Number(compareAtPrice) > Number(displayedPrice);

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
              {formatPrice(displayedPrice)}
            </span>
            {hasDiscount && compareAtPrice && (
              <span className="text-lg text-slate-400 line-through">
                {formatPrice(compareAtPrice)}
              </span>
            )}
            {hasVariants && matchedVariant && variantStock !== null && (
              <span
                className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isOutOfStock
                    ? "bg-rose-50 text-rose-700"
                    : variantStock <=
                        (matchedVariant.inventory?.lowStockThreshold ?? 10)
                      ? "bg-amber-50 text-amber-800"
                      : "bg-emerald-50 text-emerald-800"
                }`}
              >
                {isOutOfStock ? "Out of stock" : `${variantStock} in stock`}
              </span>
            )}
          </div>

          {hasVariants && attributeOptions.length > 0 && (
            <div className="mt-6 space-y-4">
              {attributeOptions.map((option) => {
                const selectedValId = effectiveSelection[option.id];
                const selectedVal = option.values.find(
                  (v) => v.id === selectedValId,
                );
                return (
                  <div key={option.id}>
                    <p className="text-sm font-medium text-slate-700">
                      {option.name}:{" "}
                      <span className="font-semibold text-slate-950">
                        {selectedVal?.value ?? "Select"}
                      </span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {option.values.map((val) => {
                        const isSelected = selectedValId === val.id;
                        const existsWithSelection = activeVariants.some(
                          (variant) =>
                            variant.attributes.some(
                              (a) =>
                                a.attributeId === option.id &&
                                a.valueId === val.id,
                            ) &&
                            variant.attributes.every(
                              (a) =>
                                a.attributeId === option.id ||
                                !effectiveSelection[a.attributeId] ||
                                a.valueId === effectiveSelection[a.attributeId],
                            ),
                        );
                        const isColorSwatch = Boolean(val.colorHex);
                        return (
                          <button
                            aria-label={`${option.name} ${val.value}`}
                            aria-pressed={isSelected}
                            className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition ${
                              isSelected
                                ? "border-emerald-900 bg-emerald-900 text-white shadow-sm"
                                : existsWithSelection
                                  ? "border-slate-300 bg-white text-slate-800 hover:border-emerald-700"
                                  : "border-dashed border-slate-200 bg-slate-50 text-slate-400"
                            }`}
                            key={val.id}
                            onClick={() => {
                              setSelectedAttrValues((prev) => ({
                                ...prev,
                                [option.id]: val.id,
                              }));
                              setSelectedImageId(null);
                              setCartError(null);
                            }}
                            type="button"
                          >
                            {isColorSwatch && val.colorHex && (
                              <span
                                aria-hidden="true"
                                className="size-4 rounded-full border border-black/15"
                                style={{ backgroundColor: val.colorHex }}
                              />
                            )}
                            <span>{val.value}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {!matchedVariant && (
                <p className="text-sm font-medium text-rose-700">
                  This combination is currently unavailable. Please choose
                  another option.
                </p>
              )}
            </div>
          )}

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
                      disabled={addToCart.isPending || !canAddVariantToCart}
                      itemName={item.name}
                      maxQuantity={
                        variantStock !== null && variantStock > 0
                          ? Math.min(
                              CART_CONSTANTS.MAX_ITEM_QUANTITY,
                              variantStock,
                            )
                          : CART_CONSTANTS.MAX_ITEM_QUANTITY
                      }
                      onChange={setQuantity}
                      quantity={quantity}
                    />
                    <Button
                      disabled={!canAddVariantToCart}
                      loading={addToCart.isPending}
                      onClick={() =>
                        void handleAddToCart(item.id, matchedVariant?.id)
                      }
                      size="md"
                    >
                      <ShoppingCart aria-hidden="true" className="size-4" />
                      <span>
                        {isOutOfStock
                          ? "Out of Stock"
                          : !matchedVariant && hasVariants
                            ? "Unavailable"
                            : "Add to Cart"}
                      </span>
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
                <dt className="text-slate-500">Category</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {item.category.name}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">SKU</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900">
                  {displayedSku}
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
