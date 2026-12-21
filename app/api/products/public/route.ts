import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimitRequest, RequestSecurityError } from "@/lib/request-security";

// Publicly cacheable — no user-specific data.
export async function GET(request: Request) {
  try {
    await rateLimitRequest(request, "product:public", { limit: 120, windowMs: 60_000 });

    const products = await prisma.product.findMany({
      where: {
        activeListing: true,
      },
      orderBy: [
        { price: "asc" },
        { createAt: "desc" },
      ],
      // CartCrossSell renders at most eight after excluding items already in
      // the cart. Keep a bounded cushion without sending the full catalogue.
      take: 24,
      select: {
        id: true,
        name: true,
        price: true,
        category: true,
        imageUrl: true,
      },
    });

    return NextResponse.json(
      products.map((product) => ({
        ...product,
        price: product.price.toString(),
      })),
      {
        headers: {
          // 15-min CDN edge cache and 1-hr stale window
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
        },
      },
    );
  } catch (error) {
    console.error("Failed to fetch public products", error);

    if (error instanceof RequestSecurityError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 },
    );
  }
}
