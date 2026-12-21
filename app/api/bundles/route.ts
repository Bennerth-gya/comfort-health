import { NextResponse } from "next/server";
import { getCachedPublicBundles } from "@/lib/public-product-cache";

// Publicly cacheable — no user-specific data in this response.

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category") ?? undefined;
    const featuredOnly = searchParams.get("featured") === "true";

    const bundles = await getCachedPublicBundles(category, featuredOnly);

    return NextResponse.json(
      { bundles },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
        },
      },
    );
  } catch (error) {
    console.error("Bundles fetch error:", error);
    return NextResponse.json({ error: "Failed to load bundles" }, { status: 500 });
  }
}
