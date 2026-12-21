import { NextResponse } from "next/server";
import { getAdminUserOrNull } from "@/lib/auth";
import {
  ACTIVE_FULFILLMENT_STATUSES,
  PENDING_FULFILLMENT_STATUSES,
  serializeAdminOrder,
} from "@/lib/orders-admin";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SSE_DURATION_MS = 45_000;

async function fetchLiveOrdersSnapshot() {
  const [orders, pendingCount] = await Promise.all([
    prisma.order.findMany({
      where: {
        fulfillmentStatus: {
          in: ACTIVE_FULFILLMENT_STATUSES,
        },
        OR: [
          {
            status: {
              in: ["paid", "paid_fulfillment_review"],
            },
          },
          {
            paymentMethod: "PAY_ON_DELIVERY",
            status: "pending",
          },
        ],
      },
      include: {
        items: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.order.count({
      where: {
        fulfillmentStatus: {
          in: PENDING_FULFILLMENT_STATUSES,
        },
        OR: [
          {
            status: {
              in: ["paid", "paid_fulfillment_review"],
            },
          },
          {
            paymentMethod: "PAY_ON_DELIVERY",
            status: "pending",
          },
        ],
      },
    }),
  ]);

  return {
    orders: orders.map(serializeAdminOrder),
    pendingCount,
    timestamp: new Date().toISOString(),
  };
}

export async function GET(req: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const accept = req.headers.get("accept") ?? "";

  // Short-lived JSON snapshot mode: finishes in milliseconds instead of pinning
  // a Vercel serverless function open continuously.
  if (searchParams.get("mode") === "json" || !accept.includes("text/event-stream")) {
    const snapshot = await fetchLiveOrdersSnapshot();
    return NextResponse.json(
      {
        type: "orders_update",
        ...snapshot,
      },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
        },
      },
    );
  }

  const encoder = new TextEncoder();
  let intervalId: ReturnType<typeof setInterval> | undefined;
  let maxLifetimeTimer: ReturnType<typeof setTimeout> | undefined;
  let lastPendingCount = 0;

  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode('retry: 15000\ndata: {"type":"connected"}\n\n'));

      const pollInterval = Math.max(
        10_000,
        Number.parseInt(process.env.NEXT_PUBLIC_POLL_INTERVAL ?? "12000", 10) || 12_000,
      );

      intervalId = setInterval(async () => {
        try {
          const snapshot = await fetchLiveOrdersSnapshot();
          const hasNewOrder = snapshot.pendingCount > lastPendingCount;
          lastPendingCount = snapshot.pendingCount;

          const payload = JSON.stringify({
            type: "orders_update",
            ...snapshot,
            hasNewOrder,
          });

          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        } catch (error) {
          console.error("SSE order stream error:", error);
        }
      }, pollInterval);

      maxLifetimeTimer = setTimeout(() => {
        if (intervalId) clearInterval(intervalId);
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      }, MAX_SSE_DURATION_MS);
    },
    cancel() {
      if (intervalId) clearInterval(intervalId);
      if (maxLifetimeTimer) clearTimeout(maxLifetimeTimer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
