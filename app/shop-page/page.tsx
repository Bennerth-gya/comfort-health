import ShopSearchBar from "@/components/ShopSearchBar";
import { Suspense } from "react";

function SearchFallback() {
  return (
    <div className="space-y-4">
      <div className="h-12 w-full max-w-3xl animate-pulse rounded-full bg-gray-100" />
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-64 animate-pulse rounded-xl bg-gray-100" />
        ))}
      </div>
    </div>
  );
}

// Static shell — cached at Vercel CDN; ShopSearchBar reads ?q= client-side and
// fetches CDN-cached responses from /api/products.
export default function ShopPage() {
  return (
    <div className="min-h-screen bg-[#f8faf8] md:pb-10">
      <section className="px-3 py-3 md:mx-auto md:max-w-7xl md:px-6 md:py-8">
        <div className="mb-3 px-1 md:mb-6 md:px-0">
          <h1 className="text-[22px] font-bold leading-tight text-[#0f2318] md:text-3xl">
            Shop
          </h1>
          <p className="mt-1 text-sm leading-[1.5] text-gray-500">
            Search the full Comfort Health catalog.
          </p>
        </div>

        <Suspense fallback={<SearchFallback />}>
          <ShopSearchBar initialProducts={[]} initialTotal={0} />
        </Suspense>
      </section>
    </div>
  );
}
