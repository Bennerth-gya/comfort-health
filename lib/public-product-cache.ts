import "server-only";

import { unstable_cache } from "next/cache";
import { normalizeDosageGuide } from "@/lib/dosage-guide";
import { prisma } from "@/lib/prisma";

/** Public product data changes through admin edits and order stock updates. */
export const getCachedPublicProduct = unstable_cache(
  async (id: string) => {
    const product = await prisma.product.findFirst({
      where: { id, activeListing: true },
      select: {
        id: true,
        name: true,
        category: true,
        description: true,
        price: true,
        imageUrl: true,
        dosage: true,
        dosageGuide: true,
        manufacturer: true,
        expiryDate: true,
        prescriptionRequired: true,
        quantity: true,
        activeListing: true,
      },
    });

    if (!product) return null;

    // Return plain serializable values from the Data Cache.
    return {
      ...product,
      price: Number(product.price),
      expiryDate: product.expiryDate?.toISOString() ?? null,
      dosageGuide: normalizeDosageGuide(product.dosageGuide),
    };
  },
  ["public-product-details"],
  { revalidate: 300, tags: ["products"] },
);

