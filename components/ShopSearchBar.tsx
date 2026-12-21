"use client";

import { Loader2, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useDebounce } from "@/hooks/useDebounce";
import ProductCard from "@/app/components/ProductCard";
import SearchEmptyState from "@/components/SearchEmptyState";

export type ShopProduct = {
  id: string;
  name: string;
  price: number;
  imageUrl: string | null;
  category: string | null;
  quantity: number;
  prescriptionRequired: boolean;
};

type ShopSearchBarProps = {
  /** Current query from the URL (server-rendered). */
  initialQuery?: string;
  /** Initial product list (server-rendered — shown before client hydrates). */
  initialProducts?: ShopProduct[];
  initialTotal?: number;
  className?: string;
};

type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; products: ShopProduct[]; total: number }
  | { status: "error"; message: string };

const PAGE_SIZE = 48;
const LIVE_SEARCH_DELAY_MS = 300;
const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;

const clientSearchCache = new Map<
  string,
  { products: ShopProduct[]; total: number; expiresAt: number }
>();

async function fetchProducts(query: string, signal: AbortSignal) {
  const cacheKey = query.toLowerCase();
  const cached = clientSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { products: cached.products, total: cached.total };
  }

  const params = new URLSearchParams();
  if (query) params.set("q", query);
  params.set("limit", String(PAGE_SIZE));

  const res = await fetch(`/api/products?${params.toString()}`, { signal });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "Failed to fetch products");
  }
  const data = (await res.json()) as {
    products: ShopProduct[];
    total: number;
  };
  clientSearchCache.set(cacheKey, {
    products: data.products,
    total: data.total,
    expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
  });
  return data;
}

function EmptyState({ query }: { query: string }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
      <h2 className="text-[17px] font-bold text-amber-900">
        {query ? "No products found" : "No products available"}
      </h2>
      <p className="mt-2 text-sm leading-[1.5] text-amber-800">
        {query
          ? `Nothing close to "${query}" yet. Try a shorter word, brand name, or category (e.g. "pain", "vitamin").`
          : "Please check back soon for available medicines."}
      </p>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-[14px] border border-gray-200 bg-white">
      <div className="aspect-square w-full animate-pulse bg-gray-100" />
      <div className="space-y-3 p-3">
        <div className="h-4 w-20 animate-pulse rounded-full bg-gray-100" />
        <div className="h-5 w-3/4 animate-pulse rounded bg-gray-100" />
        <div className="h-6 w-1/3 animate-pulse rounded bg-gray-100" />
      </div>
      <div className="px-3 pb-3">
        <div className="h-[38px] w-full animate-pulse rounded-[10px] bg-gray-100" />
      </div>
    </div>
  );
}

function filterProductsLocally(products: ShopProduct[], query: string): ShopProduct[] {
  if (!query) return products;
  const tokens = query
    .toLowerCase()
    .split(/[\s,/+]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);

  if (tokens.length === 0) return products;

  return products
    .map((product) => {
      let score = 0;
      const name = product.name.toLowerCase();
      const category = (product.category ?? "").toLowerCase();

      const fullQuery = query.toLowerCase();
      if (name === fullQuery) {
        score += 100;
      } else if (name.startsWith(fullQuery)) {
        score += 50;
      } else if (name.includes(fullQuery)) {
        score += 20;
      }

      for (const token of tokens) {
        if (name.includes(token)) {
          score += 10;
          if (name.startsWith(token) || name.split(/\s+/).some((word) => word.startsWith(token))) {
            score += 10;
          }
        }
        if (category.includes(token)) {
          score += 5;
        }
      }

      return { product, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.product);
}

function ProductGrid({
  products,
  total,
  isLoading,
  error,
  query,
  onClearSearch,
}: {
  products: ShopProduct[];
  total: number;
  isLoading: boolean;
  error: string | null;
  query: string;
  onClearSearch: () => void;
}) {
  const hasQuery = query.trim().length > 0;

  if (error) {
    return (
      <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-center">
        <p className="font-semibold text-red-800">Search failed</p>
        <p className="mt-1 text-sm text-red-700">{error}</p>
      </div>
    );
  }

  if (isLoading && products.length === 0) {
    return (
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return hasQuery ? (
      <SearchEmptyState searchQuery={query} onClearSearch={onClearSearch} />
    ) : (
      <EmptyState query={query} />
    );
  }

  return (
    <div className={`transition-opacity duration-150 ${isLoading ? "opacity-60" : "opacity-100"}`}>
      <p className="mb-3 px-1 text-[13px] leading-[1.5] text-gray-500">
        Showing <span className="font-semibold">{products.length}</span> of{" "}
        <span className="font-semibold">{total}</span> product
        {total === 1 ? "" : "s"}
      </p>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {products.map((product, index) => (
          <ProductCard
            key={product.id}
            priority={index < 4}
            product={{
              id: product.id,
              name: product.name,
              price: product.price,
              image: product.imageUrl,
              category: product.category,
              quantity: product.quantity,
              prescriptionRequired: product.prescriptionRequired,
            }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Live search bar + product grid.
 * Results update as-you-type (120 ms debounce).
 * The URL is kept in sync so the page is shareable and bookmarkable.
 */
export default function ShopSearchBar({
  initialQuery,
  initialProducts = [],
  initialTotal = 0,
  className = "",
}: ShopSearchBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resolvedInitialQuery = (initialQuery ?? searchParams.get("q") ?? "").trim().slice(0, 100);
  const inputRef = useRef<HTMLInputElement>(null);

  const [inputValue, setInputValue] = useState(resolvedInitialQuery);
  const [searchState, setSearchState] = useState<SearchState>({ status: "idle" });

  const debouncedQuery = useDebounce(inputValue.trim(), LIVE_SEARCH_DELAY_MS);

  const query = inputValue.trim();
  const isClientFetching = searchState.status === "loading" || searchState.status === "idle";

  const displayedProducts = (() => {
    // Server returned results → show them
    if (searchState.status === "success") return searchState.products;
    // Still loading → show nothing (skeleton will render)
    if (isClientFetching) return [];
    // Error → empty
    if (searchState.status === "error") return [];
    // Fallback: local filter of any pre-loaded SSR products
    return query ? filterProductsLocally(initialProducts, query) : initialProducts;
  })();

  const displayedTotal = (() => {
    if (searchState.status === "success") return searchState.total;
    return displayedProducts.length;
  })();

  // Keep the URL ?q= param in sync without a hard navigation so
  // the page stays interactive and results are shareable.
  useEffect(() => {
    const trimmed = debouncedQuery.slice(0, 100);
    const current = new URL(window.location.href);
    const existing = current.searchParams.get("q") ?? "";

    if (trimmed === existing) return;

    const next = new URL(window.location.href);
    if (trimmed) {
      next.searchParams.set("q", trimmed);
    } else {
      next.searchParams.delete("q");
    }
    next.searchParams.delete("page");
    router.replace(next.pathname + (next.search ? next.search : ""), {
      scroll: false,
    });
  }, [debouncedQuery, router]);

  // Fetch products whenever the debounced query changes.
  const fetchRef = useRef<AbortController | null>(null);

  const runSearch = useCallback(async (query: string) => {
    fetchRef.current?.abort();
    const controller = new AbortController();
    fetchRef.current = controller;

    setSearchState({ status: "loading" });

    try {
      const data = await fetchProducts(query, controller.signal);

      setSearchState({
        status: "success",
        products: data.products,
        total: data.total,
      });
    } catch (error) {
      if ((error as { name?: string }).name === "AbortError") return;
      setSearchState({
        status: "error",
        message:
          error instanceof Error ? error.message : "Something went wrong.",
      });
    }
  }, []);

  useEffect(() => {
    // If the server pre-loaded products and the query matches, skip the
    // initial fetch (SSR data is already showing). Otherwise always fetch
    // so the client loads products itself (fast-shell pattern).
    const hasSSRData = initialProducts.length > 0;
    if (hasSSRData && searchState.status === "idle" && debouncedQuery === resolvedInitialQuery) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    runSearch(debouncedQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery]);

  // "/" shortcut focuses the input.
  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (event.key === "/" && !isTyping) {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function handleClear() {
    setInputValue("");
    inputRef.current?.focus();
  }

  // "idle" = just mounted, fetch not yet started — treat as loading so the skeleton shows
  const isLoading = searchState.status === "loading" || searchState.status === "idle";

  return (
    <div className={`w-full ${className}`}>
      {/* ── Search input ─────────────────────────────────────── */}
      <div className="mb-4">
        <label htmlFor="shop-search" className="sr-only">
          Search products
        </label>

        <div className="flex h-12 w-full items-center rounded-full border-[1.5px] border-[#d1fae5] bg-white">
          {/* Left icon */}
          <div className="ml-4 shrink-0">
            {isLoading ? (
              <Loader2
                className="h-[18px] w-[18px] animate-spin text-[#15803d]"
                aria-hidden
              />
            ) : (
              <Search
                className="h-[18px] w-[18px] text-[#15803d]"
                aria-hidden
              />
            )}
          </div>

          <input
            id="shop-search"
            ref={inputRef}
            type="search"
            name="q"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Search through medicines..."
            autoComplete="off"
            enterKeyHint="search"
            aria-label="Search products"
            aria-busy={isLoading}
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-[#1E2421] outline-none placeholder:text-gray-400 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {inputValue ? (
            <button
              type="button"
              onClick={handleClear}
              className="mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#9A9385] transition-all duration-100 active:scale-[0.97] active:bg-[#F6F4EE] active:text-[#1E2421]"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd
              className="mr-3 hidden shrink-0 select-none items-center rounded-md border border-[#E6E1D3] bg-[#F6F4EE] px-1.5 py-0.5 font-mono text-[11px] text-[#9A9385] sm:flex"
              aria-hidden
            >
              /
            </kbd>
          )}

          {/* Animated status indicator bar */}
          {isLoading && (
            <div className="mr-3 h-1.5 w-12 overflow-hidden rounded-full bg-[#d1fae5]">
              <div className="h-full animate-[search-progress_1.2s_ease-in-out_infinite] rounded-full bg-[#15803d]" />
            </div>
          )}
        </div>
      </div>

      {/* ── Product grid ─────────────────────────────────────── */}
      <ProductGrid
        products={displayedProducts}
        total={displayedTotal}
        isLoading={isLoading}
        error={searchState.status === "error" ? searchState.message : null}
        query={debouncedQuery}
        onClearSearch={handleClear}
      />
    </div>
  );
}
