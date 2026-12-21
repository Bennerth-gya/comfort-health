import { NextResponse } from "next/server";
import { getCachedStudentProducts } from "@/lib/public-product-cache";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const requestedLimit = Number.parseInt(searchParams.get("limit") ?? "20", 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), 48)
    : 20;
  const collection = searchParams.get("collection")?.slice(0, 80) || undefined;

  try {
    const products = await getCachedStudentProducts(limit, collection);

    return NextResponse.json(
      { products },
      {
        headers: {
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
        },
      },
    );
  } catch (error) {
    console.error("Student products fetch error:", error);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}
