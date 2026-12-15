import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const requestedLimit = Number.parseInt(searchParams.get("limit") ?? "20", 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), 48)
    : 20;
  const collection = searchParams.get("collection")?.slice(0, 80) || undefined;

  try {
    const products = await prisma.product.findMany({
      where: {
        activeListing: true,
        ...(collection ? { studentCollection: collection } : { studentCollection: { not: null } }),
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

    return NextResponse.json(
      {
        products: products.map((p) => ({
          ...p,
          price: Number(p.price),
        })),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    console.error("Student products fetch error:", error);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}
