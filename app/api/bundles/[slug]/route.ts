import { NextResponse } from "next/server";
import { getCachedPublicBundleBySlug } from "@/lib/public-product-cache";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    const bundle = await getCachedPublicBundleBySlug(slug);

    if (!bundle) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 });
    }

    return NextResponse.json(
      { bundle },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
        },
      },
    );
  } catch (error) {
    console.error("Bundle detail fetch error:", error);
    return NextResponse.json({ error: "Failed to load bundle" }, { status: 500 });
  }
}
