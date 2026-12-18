import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { CategoryGrid, CategoryGridSkeleton } from "../../components/categories/CategoryGrid";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { ProductGrid, ProductGridSkeleton } from "../../components/products/ProductGrid";
import { useCategories } from "../../hooks/useCategories";
import { useFeaturedProducts, useLatestProducts } from "../../hooks/useProducts";
import { toApiError } from "../../utils/api-error";

function SectionHeading({
  eyebrow,
  id,
  title,
  to,
}: {
  eyebrow: string;
  id: string;
  title: string;
  to?: string;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-emerald-800 uppercase">
          {eyebrow}
        </p>
        <h2
          className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl"
          id={id}
        >
          {title}
        </h2>
      </div>
      {to && (
        <Link
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          to={to}
        >
          <span className="hidden sm:inline">Explore all</span>
          <span className="sm:hidden">Explore</span>
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </div>
  );
}

export function HomePage() {
  const categories = useCategories({
    page: 1,
    limit: 8,
    isActive: true,
    sortBy: "name",
    sortOrder: "asc",
  });
  const featuredProducts = useFeaturedProducts(4);
  const latestProducts = useLatestProducts(8);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-emerald-950 text-white">
        <div
          aria-hidden="true"
          className="absolute -right-32 -top-40 size-[30rem] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-24 size-[22rem] rounded-full border border-white/10"
        />
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:px-8 lg:py-24">
          <div className="relative z-10 max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-100">
              <Sparkles aria-hidden="true" className="size-3.5" />
              A thoughtful way to shop
            </p>
            <h1 className="mt-6 text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Find something{" "}
              <span className="text-emerald-200">you’ll love.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-emerald-100/85 sm:text-lg sm:leading-8">
              Explore the latest finds and customer favourites from our store.
              Discover something made for your everyday.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                to="/categories"
              >
                Explore categories
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                to="#featured"
              >
                See featured picks
              </Link>
            </div>
          </div>
          <div className="relative hidden min-h-64 items-center justify-center lg:flex">
            <div className="absolute size-64 rounded-full bg-emerald-800/70 blur-3xl" />
            <div className="relative flex size-64 items-center justify-center rounded-[2rem] border border-white/15 bg-gradient-to-br from-white/15 to-white/5 shadow-2xl shadow-black/20 backdrop-blur-sm">
              <div className="flex size-40 items-center justify-center rounded-full border border-white/20 bg-emerald-900/50">
                <Sparkles
                  aria-hidden="true"
                  className="size-16 text-emerald-100"
                  strokeWidth={1.2}
                />
              </div>
              <span className="absolute -bottom-4 -left-8 rounded-full border border-white/15 bg-emerald-900/90 px-4 py-2 text-sm font-medium text-emerald-50 shadow-lg">
                Fresh finds, every day
              </span>
              <span className="absolute -right-8 top-8 rounded-full border border-white/15 bg-white px-4 py-2 text-sm font-semibold text-emerald-950 shadow-lg">
                Made for you
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-16 px-4 py-14 sm:gap-20 sm:px-6 sm:py-16 lg:px-8">
        <section aria-labelledby="featured-heading" id="featured">
          <SectionHeading
            eyebrow="Picked for you"
            id="featured-heading"
            title="Featured finds"
            to="/products?isFeatured=true"
          />
          {featuredProducts.isPending ? (
            <ProductGridSkeleton count={4} />
          ) : featuredProducts.isError ? (
            <ErrorMessage
              message={toApiError(featuredProducts.error).message}
              onRetry={() => void featuredProducts.refetch()}
            />
          ) : featuredProducts.data.data.length > 0 ? (
            <ProductGrid products={featuredProducts.data.data} />
          ) : (
            <EmptyState
              description="There are no featured products to show right now. Check back soon."
              title="No featured products yet"
            />
          )}
        </section>

        <section aria-labelledby="categories-heading">
          <SectionHeading
            eyebrow="Browse the store"
            id="categories-heading"
            title="Shop by category"
            to="/categories"
          />
          {categories.isPending ? (
            <CategoryGridSkeleton count={8} />
          ) : categories.isError ? (
            <ErrorMessage
              message={toApiError(categories.error).message}
              onRetry={() => void categories.refetch()}
            />
          ) : categories.data.data.length > 0 ? (
            <CategoryGrid categories={categories.data.data} />
          ) : (
            <EmptyState
              description="There are no categories to show right now."
              title="No categories found"
            />
          )}
        </section>

        <section aria-labelledby="latest-heading">
          <SectionHeading
            eyebrow="Just arrived"
            id="latest-heading"
            title="Latest additions"
            to="/products?sortBy=createdAt&sortOrder=desc"
          />
          {latestProducts.isPending ? (
            <ProductGridSkeleton count={8} />
          ) : latestProducts.isError ? (
            <ErrorMessage
              message={toApiError(latestProducts.error).message}
              onRetry={() => void latestProducts.refetch()}
            />
          ) : latestProducts.data.data.length > 0 ? (
            <ProductGrid products={latestProducts.data.data} />
          ) : (
            <EmptyState
              description="New products will appear here as soon as they are available."
              title="Nothing new just yet"
            />
          )}
        </section>
      </div>
    </>
  );
}
