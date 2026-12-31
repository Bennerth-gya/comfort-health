import Link from "next/link";
import { notFound } from "next/navigation";
import { type DosageGuide } from "@/lib/dosage-guide";
import {
  getCachedPublicProduct,
  getCachedRelatedPublicProducts,
} from "@/lib/public-product-cache";
import ProductDetailsClient from "@/app/products/ProductDetailsClient";
import ProductCard from "@/app/components/ProductCard";

export const revalidate = 1800;

// Cache each product page on first visit instead of rendering on every request.
export function generateStaticParams() {
  return [];
}

type ProductDetails = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  price: number;
  imageUrl: string | null;
  dosage: string | null;
  dosageGuide: DosageGuide | null;
  manufacturer: string | null;
  expiryDate: string | null;
  prescriptionRequired: boolean;
  quantity: number;
  activeListing: boolean;
};

type RelatedProduct = Awaited<ReturnType<typeof getCachedRelatedPublicProducts>>[number];

export default async function ProductDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const product = await getCachedPublicProduct(id);

  if (!product || !product.activeListing) {
    notFound();
  }

  const productDetails: ProductDetails = {
    ...product,
    price: product.price,
    expiryDate: product.expiryDate,
    dosageGuide: product.dosageGuide,
  };

  // Fetch related products from the same category (exclude self) via Data Cache
  let relatedProducts: RelatedProduct[] = [];
  if (product.category) {
    try {
      relatedProducts = await getCachedRelatedPublicProducts(product.category, id);
    } catch {
      // Non-critical — just don't show related
    }
  }

  return (
    <>
      <ProductDetailsClient product={productDetails} />

      {relatedProducts.length > 0 && (
        <section className="border-t border-[#e5e7eb] bg-[#f8faf8] pb-16 pt-10">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#15803d]">
                  You might also need
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#0f2318]">
                  More in {product.category}
                </h2>
              </div>
              <Link
                href={`/shop-page?category=${encodeURIComponent(product.category ?? "")}`}
                className="hidden text-sm font-semibold text-[#15803d] hover:underline sm:block"
              >
                See all →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {relatedProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={{
                    id: p.id,
                    name: p.name,
                    price: p.price,
                    imageUrl: p.imageUrl,
                    category: p.category,
                    prescriptionRequired: p.prescriptionRequired,
                    quantity: p.quantity,
                  }}
                />
              ))}
            </div>

            <div className="mt-6 sm:hidden">
              <Link
                href={`/shop-page?category=${encodeURIComponent(product.category ?? "")}`}
                className="block w-full rounded-xl border border-[#15803d] py-2.5 text-center text-sm font-semibold text-[#15803d]"
              >
                See all in {product.category}
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
