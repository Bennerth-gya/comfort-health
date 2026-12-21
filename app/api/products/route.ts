import { NextResponse } from "next/server";
import { rateLimitRequest, RequestSecurityError } from "@/lib/request-security";
import { searchShopProducts } from "@/lib/shop-products";
import { PublicProductListQuerySchema, validationMessage } from "@/lib/validation";

// Remove force-dynamic so Vercel CDN caches public s-maxage responses.

export async function GET(req: Request) {
  try {
    await rateLimitRequest(req, "product:list", { limit: 120, windowMs: 60_000 });

    const { searchParams } = new URL(req.url);
    const parsedQuery = PublicProductListQuerySchema.safeParse(
      Object.fromEntries(searchParams),
    );

    if (!parsedQuery.success) {
      return NextResponse.json(
        { error: validationMessage(parsedQuery.error) },
        { status: 400 },
      );
    }

    const { limit, skip, q } = parsedQuery.data;

    // Always query live — the catalogue is too large for Next.js unstable_cache (2MB limit).
    // Browser/CDN caching via Cache-Control handles repeat requests.
    const { products, total } = await searchShopProducts({ q, limit, skip });

    const isSearchQuery = Boolean(q);

    return NextResponse.json(
      {
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          price: parseFloat(p.price.toString()),
          imageUrl: p.imageUrl,
          category: p.category,
          quantity: p.quantity,
          prescriptionRequired: p.prescriptionRequired,
        })),
        total,
        limit,
        skip,
      },
      {
        headers: {
          // Public catalog queries (including search) are safe to cache at the CDN.
          "Cache-Control": isSearchQuery
            ? "public, s-maxage=300, stale-while-revalidate=1800"
            : "public, s-maxage=600, stale-while-revalidate=3600",
        },
      },
    );
  } catch (error) {
    console.error(error);
    if (error instanceof RequestSecurityError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string"
        ? error.code
        : null;

    if (code === "ETIMEDOUT" || code === "P1001" || code === "P2024") {
      return NextResponse.json(
        { error: "Database connection timed out. Please try again in a few seconds." },
        { status: 503 },
      );
    }

    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === "development" && error instanceof Error
            ? error.message
            : "Failed to fetch products",
      },
      { status: 500 }
    );
  }
}
