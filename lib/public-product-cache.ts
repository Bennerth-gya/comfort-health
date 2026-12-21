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
  { revalidate: 1800, tags: ["products"] },
);

export const getCachedRelatedPublicProducts = unstable_cache(
  async (category: string, excludeId: string) => {
    const raw = await prisma.product.findMany({
      where: {
        category,
        id: { not: excludeId },
        activeListing: true,
        quantity: { gt: 0 },
      },
      select: {
        id: true,
        name: true,
        price: true,
        imageUrl: true,
        category: true,
        prescriptionRequired: true,
        quantity: true,
        activeListing: true,
        isFeatured: true,
      },
      take: 6,
      orderBy: [{ isFeatured: "desc" }, { createAt: "desc" }],
    });

    return raw.map((p) => ({
      ...p,
      price: Number(p.price),
    }));
  },
  ["public-related-products"],
  { revalidate: 1800, tags: ["products"] },
);

export const getCachedStudentProducts = unstable_cache(
  async (limit: number, collection?: string) => {
    const products = await prisma.product.findMany({
      where: {
        activeListing: true,
        ...(collection
          ? { studentCollection: collection }
          : { studentCollection: { not: null } }),
      },
      orderBy: [{ isFeatured: "desc" }, { createAt: "desc" }],
      take: limit,
      select: {
        id: true,
        name: true,
        price: true,
        imageUrl: true,
        category: true,
        quantity: true,
        prescriptionRequired: true,
        studentCollection: true,
        isFeatured: true,
      },
    });

    return products.map((p) => ({
      ...p,
      price: Number(p.price),
    }));
  },
  ["public-student-products"],
  { revalidate: 1800, tags: ["products"] },
);

export const getCachedPublicBundles = unstable_cache(
  async (category?: string, featuredOnly = false) => {
    const bundles = await prisma.bundle.findMany({
      where: {
        isActive: true,
        ...(category ? { category } : {}),
        ...(featuredOnly ? { isFeatured: true } : {}),
      },
      orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                price: true,
                imageUrl: true,
                category: true,
                quantity: true,
                activeListing: true,
              },
            },
          },
        },
      },
    });

    return bundles.map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      description: b.description,
      imageUrl: b.imageUrl,
      price: Number(b.price),
      compareAt: b.compareAt ? Number(b.compareAt) : null,
      isActive: b.isActive,
      isFeatured: b.isFeatured,
      category: b.category,
      items: b.items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        product: {
          id: item.product.id,
          name: item.product.name,
          price: Number(item.product.price),
          imageUrl: item.product.imageUrl,
          category: item.product.category,
          inStock: item.product.quantity > 0 && item.product.activeListing,
        },
      })),
    }));
  },
  ["public-bundles-list"],
  { revalidate: 3600, tags: ["bundles", "products"] },
);

export const getCachedPublicBundleBySlug = unstable_cache(
  async (slug: string) => {
    const bundle = await prisma.bundle.findUnique({
      where: { slug, isActive: true },
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                price: true,
                imageUrl: true,
                category: true,
                quantity: true,
                description: true,
                activeListing: true,
              },
            },
          },
        },
      },
    });

    if (!bundle) return null;

    return {
      id: bundle.id,
      name: bundle.name,
      slug: bundle.slug,
      description: bundle.description,
      imageUrl: bundle.imageUrl,
      price: Number(bundle.price),
      compareAt: bundle.compareAt ? Number(bundle.compareAt) : null,
      isFeatured: bundle.isFeatured,
      category: bundle.category,
      items: bundle.items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        product: {
          id: item.product.id,
          name: item.product.name,
          price: Number(item.product.price),
          imageUrl: item.product.imageUrl,
          category: item.product.category,
          description: item.product.description,
          inStock: item.product.quantity > 0 && item.product.activeListing,
        },
      })),
    };
  },
  ["public-bundle-by-slug"],
  { revalidate: 3600, tags: ["bundles", "products"] },
);

export const getCachedHealthArticleBySlug = unstable_cache(
  async (slug: string) => {
    const article = await prisma.healthArticle.findUnique({
      where: { slug, isPublished: true },
    });
    if (!article) return null;
    return {
      ...article,
      createdAt: article.createdAt.toISOString(),
      updatedAt: article.updatedAt.toISOString(),
    };
  },
  ["public-health-article-by-slug"],
  { revalidate: 3600, tags: ["health-articles"] },
);

export const getCachedApprovedReviews = unstable_cache(
  async () => {
    const reviews = await prisma.customerReview.findMany({
      where: { isApproved: true },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        name: true,
        rating: true,
        message: true,
        createdAt: true,
      },
    });

    return reviews.map((review) => ({
      ...review,
      createdAt: review.createdAt.toISOString(),
    }));
  },
  ["public-approved-reviews"],
  { revalidate: 3600, tags: ["reviews"] },
);
