import "server-only";

import { randomUUID } from "crypto";
import { after, type NextRequest, NextResponse } from "next/server";
import { consumeRateLimit } from "@/lib/rate-limit";
import { RequestSecurityError } from "@/lib/http-errors";
import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sendWhatsApp, sendSMS, smsEnv } from "@/lib/notifications";

// ── WhatsApp helpers ────────────────────────────────────────────────────────

function adminPhone() {
  return process.env.ADMIN_WHATSAPP ?? "";
}

function adminApiKey() {
  return process.env.CALLMEBOT_API_KEY ?? "";
}

function isWhatsAppConfigured() {
  return Boolean(adminPhone() && adminApiKey());
}

/** Normalize a Ghana phone number to international format (233XXXXXXXXX) */
function toInternational(phone: string): string {
  const clean = phone.replace(/\s/g, "");
  if (clean.startsWith("+")) return clean.slice(1);
  if (clean.startsWith("0")) return "233" + clean.slice(1);
  return clean;
}

// ── Main handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;

    const customerName = typeof body.customerName === "string" ? body.customerName : "";
    const customerPhone = typeof body.customerPhone === "string" ? body.customerPhone : "";
    const customerAddress = typeof body.customerAddress === "string" ? body.customerAddress : "";
    const deliveryNotes = typeof body.deliveryNotes === "string" ? body.deliveryNotes : "";
    const userId = typeof body.userId === "string" ? body.userId : null;
    const items = Array.isArray(body.items) ? body.items : [];

    // ── Validation ─────────────────────────────────────────────────────────

    if (!customerName.trim() || customerName.trim().length < 2) {
      return NextResponse.json({ error: "Please enter your full name" }, { status: 400 });
    }

    if (!customerPhone) {
      return NextResponse.json(
        { error: "Please enter your phone number so we can confirm your order" },
        { status: 400 },
      );
    }

    const phoneRegex = /^(\+233|233|0)[2-9][0-9]{8}$/;
    const cleanPhone = customerPhone.replace(/\s/g, "");
    if (!phoneRegex.test(cleanPhone)) {
      return NextResponse.json(
        { error: "Please enter a valid Ghana phone number (e.g. 0537355068)" },
        { status: 400 },
      );
    }

    const phoneKey = cleanPhone.replace(/^(\+233|233|0)/, "");
    await consumeRateLimit(`order:phone:${phoneKey}`, { limit: 3, windowMs: 10 * 60_000 });
    await consumeRateLimit("order:all", { limit: 60, windowMs: 10 * 60_000 });

    if (!customerAddress.trim() || customerAddress.trim().length < 5) {
      return NextResponse.json({ error: "Please enter your delivery address" }, { status: 400 });
    }

    if (items.length === 0) {
      return NextResponse.json({ error: "Your cart is empty" }, { status: 400 });
    }

    // ── Verify products & bundles exist and are in stock ────────────────────

    type RawItem = {
      productId?: unknown;
      id?: unknown;
      quantity?: unknown;
      price?: unknown;
      isBundle?: unknown;
      bundleId?: unknown;
    };

    const rawItems = items as RawItem[];
    const regularItems: Array<{ id: string; quantity: number }> = [];
    const bundleRequests: Array<{ bundleId: string; quantity: number }> = [];

    for (const item of rawItems) {
      const rawId = String(item.productId ?? item.id ?? "");
      const isBundle = Boolean(item.isBundle) || rawId.startsWith("bundle-");
      const qty = Math.max(1, Number(item.quantity ?? 1));

      if (isBundle) {
        const bundleId = String(item.bundleId ?? rawId.replace(/^bundle-/, ""));
        bundleRequests.push({ bundleId, quantity: qty });
      } else {
        regularItems.push({ id: rawId, quantity: qty });
      }
    }

    // 1. Fetch & validate regular products
    const regularProductIds = regularItems.map((r) => r.id);
    const regularProducts = regularProductIds.length > 0
      ? await prisma.product.findMany({
          where: { id: { in: regularProductIds }, activeListing: true },
          select: {
            id: true,
            name: true,
            quantity: true,
            price: true,
            imageUrl: true,
            category: true,
            userId: true,
          },
        })
      : [];

    if (regularProducts.length !== regularProductIds.length) {
      return NextResponse.json(
        { error: "One or more products are no longer available" },
        { status: 400 },
      );
    }

    for (const rItem of regularItems) {
      const prod = regularProducts.find((p) => p.id === rItem.id);
      if (!prod) continue;
      if (prod.quantity < rItem.quantity) {
        return NextResponse.json(
          { error: `Sorry, we only have ${prod.quantity} units of ${prod.name} in stock` },
          { status: 400 },
        );
      }
    }

    // 2. Fetch & validate bundles
    const bundleIds = bundleRequests.map((b) => b.bundleId);
    const bundles = bundleIds.length > 0
      ? await prisma.bundle.findMany({
          where: { id: { in: bundleIds }, isActive: true },
          include: {
            items: {
              orderBy: { sortOrder: "asc" },
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    quantity: true,
                    price: true,
                    imageUrl: true,
                    category: true,
                    userId: true,
                    activeListing: true,
                  },
                },
              },
            },
          },
        })
      : [];

    if (bundles.length !== bundleIds.length) {
      return NextResponse.json(
        { error: "One or more bundles are no longer available" },
        { status: 400 },
      );
    }

    for (const bReq of bundleRequests) {
      const bundle = bundles.find((b) => b.id === bReq.bundleId)!;
      if (bundle.items.length === 0) {
        return NextResponse.json(
          { error: `Bundle "${bundle.name}" has no products and cannot be ordered` },
          { status: 400 },
        );
      }
      for (const bi of bundle.items) {
        const requiredQty = bi.quantity * bReq.quantity;
        if (!bi.product.activeListing || bi.product.quantity < requiredQty) {
          return NextResponse.json(
            {
              error: `Sorry, "${bi.product.name}" in bundle "${bundle.name}" is out of stock (only ${bi.product.quantity} available)`,
            },
            { status: 400 },
          );
        }
      }
    }

    // ── Build order items using DB prices (trust server, not client) ───────

    type BuiltOrderItem = {
      productId: string;
      name: string;
      unitPrice: string;
      quantity: number;
      lineTotal: string;
      imageUrl: string | null;
      category: string | null;
      lineTotalNum: number;
    };

    const orderItems: BuiltOrderItem[] = [];

    // Regular products
    for (const rItem of regularItems) {
      const prod = regularProducts.find((p) => p.id === rItem.id)!;
      const unitPrice = Number(prod.price);
      const lineTotal = unitPrice * rItem.quantity;
      orderItems.push({
        productId: prod.id,
        name: prod.name,
        unitPrice: unitPrice.toFixed(2),
        quantity: rItem.quantity,
        lineTotal: lineTotal.toFixed(2),
        imageUrl: prod.imageUrl,
        category: prod.category,
        lineTotalNum: lineTotal,
      });
    }

    // Bundle products (proportionally priced to exact bundle price)
    for (const bReq of bundleRequests) {
      const bundle = bundles.find((b) => b.id === bReq.bundleId)!;
      const bundleQty = bReq.quantity;
      const bundleTotal = Number(bundle.price) * bundleQty;

      const productSum = bundle.items.reduce(
        (sum, bi) => sum + Number(bi.product.price) * bi.quantity * bundleQty,
        0,
      );

      let allocatedTotal = 0;
      bundle.items.forEach((bi, index) => {
        const itemQty = bi.quantity * bundleQty;
        const isLast = index === bundle.items.length - 1;

        let itemLineTotal: number;
        if (isLast) {
          itemLineTotal = Number((bundleTotal - allocatedTotal).toFixed(2));
        } else if (productSum > 0) {
          const proportion = (Number(bi.product.price) * bi.quantity * bundleQty) / productSum;
          itemLineTotal = Number((bundleTotal * proportion).toFixed(2));
          allocatedTotal += itemLineTotal;
        } else {
          itemLineTotal = Number((bundleTotal / bundle.items.length).toFixed(2));
          allocatedTotal += itemLineTotal;
        }

        const unitPriceNum = itemQty > 0 ? Number((itemLineTotal / itemQty).toFixed(2)) : 0;

        orderItems.push({
          productId: bi.product.id,
          name: `[${bundle.name}] ${bi.product.name}`,
          unitPrice: unitPriceNum.toFixed(2),
          quantity: itemQty,
          lineTotal: itemLineTotal.toFixed(2),
          imageUrl: bi.product.imageUrl,
          category: bi.product.category,
          lineTotalNum: itemLineTotal,
        });
      });
    }

    const total = orderItems.reduce((sum, i) => sum + i.lineTotalNum, 0);

    // Determine sellerId — products should belong to same seller
    const sellerId =
      regularProducts[0]?.userId ??
      bundles[0]?.items[0]?.product?.userId ??
      null;

    const reference = `cod_${randomUUID().replaceAll("-", "").slice(0, 24)}`;
    // email is required on Order; use a placeholder for COD orders
    const placeholderEmail = "cod@comforthealth.com";

    // ── Create the order ───────────────────────────────────────────────────

    const order = await prisma.order.create({
      data: {
        reference,
        sellerId,
        email: userId ?? placeholderEmail,
        customerName: customerName.trim(),
        customerPhone: cleanPhone,
        customerAddress: customerAddress.trim(),
        deliveryNotes: deliveryNotes.trim() || null,
        paymentMethod: "PAY_ON_DELIVERY",
        amount: total.toFixed(2),
        currency: "GHS",
        status: "pending",
        fulfillmentStatus: "PENDING",
        validationStatus: "UNVALIDATED",
        notificationSent: false,
        items: {
          create: orderItems.map((item) => ({
            productId: item.productId,
            name: item.name,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
            imageUrl: item.imageUrl,
            category: item.category,
          })),
        },
        statusHistory: {
          create: {
            status: "PENDING",
            note: "Order placed — Pay on delivery. Awaiting admin validation call.",
          },
        },
      },
      include: {
        items: true,
      },
    });

    // ── Decrement stock for each item (reserve immediately) ────────────────

    for (const item of orderItems) {
      await prisma.product.update({
        where: { id: item.productId },
        data: { quantity: { decrement: item.quantity } },
      });
    }

    // Stock is part of public product and bundle availability data.
    revalidateTag("products", { expire: 0 });
    revalidatePath("/api/products");
    revalidatePath("/api/products/public");
    revalidatePath("/api/products/student");
    for (const item of orderItems) {
      revalidatePath(`/api/products/${item.productId}`);
    }

    // ── Build notification messages ─────────────────────────────────────────

    const orderRef = order.id.slice(-6).toUpperCase();
    const itemsList = orderItems
      .map((i) => `  • ${i.name} × ${i.quantity} — GHS ${Number(i.lineTotal).toFixed(2)}`)
      .join("\n");

    const adminMessage =
      `🛍️ NEW ORDER — Comfort Health\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📋 Order: #${orderRef}\n` +
      `👤 Name: ${customerName.trim()}\n` +
      `📞 CALL THIS NUMBER: ${cleanPhone}\n` +
      `📍 Address: ${customerAddress.trim()}\n` +
      (deliveryNotes ? `📝 Notes: ${deliveryNotes}\n` : "") +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `🛒 Items:\n${itemsList}\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `💰 Total: GHS ${total.toFixed(2)}\n` +
      `💳 Payment: CASH ON DELIVERY\n` +
      `⏰ Time: ${new Date().toLocaleString("en-GH")}\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `⚠️ Call customer to validate before dispatching`;

    const customerWhatsApp = toInternational(cleanPhone);
    const firstName = customerName.trim().split(" ")[0] ?? customerName.trim();

    const customerMessage =
      `✅ Order Received — Comfort Health\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `Hi ${firstName}! 👋\n\n` +
      `Your order #${orderRef} has been received.\n\n` +
      `🛒 Items:\n${itemsList}\n\n` +
      `💰 Total: GHS ${total.toFixed(2)}\n` +
      `💳 Pay on delivery — cash when it arrives\n\n` +
      `📞 We will call you shortly on this number to confirm your order before dispatching.\n\n` +
      `📍 Delivering to: ${customerAddress.trim()}\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `Thank you for choosing Comfort Health! 💚\n` +
      `Questions? Call us on ${adminPhone()}`;

    // Notify after responding, so checkout does not wait on SMS or WhatsApp.
    after(async () => {
      // ── Send SMS notifications to Admin and Customer ────────────────────────
      const adminSmsPhone =
        process.env.ADMIN_SMS_PHONE ||
        process.env.ADMIN_WHATSAPP ||
        process.env.NEXT_PUBLIC_PHARMACY_PHONE;

      if (smsEnv("BMS_API_KEY") || smsEnv("ARKESEL_API_KEY")) {
        const smsTasks: Promise<boolean>[] = [];

        if (adminSmsPhone) {
          const adminSmsMessage =
            `NEW COD ORDER #${orderRef}\n` +
            `Customer: ${customerName.trim()}\n` +
            `Phone: ${cleanPhone}\n` +
            `Items: ${orderItems.map((i) => `${i.name} x${i.quantity}`).join(", ")}\n` +
            `Total: GHS ${total.toFixed(2)}\n` +
            `Address: ${customerAddress.trim()}`;

          smsTasks.push(sendSMS(adminSmsPhone, adminSmsMessage));
        } else {
          console.warn("Admin SMS recipient is not configured; skipping admin SMS notification.");
        }

        const customerSmsMessage =
          `Comfort Health: Hi ${firstName}, order #${orderRef} is received. ` +
          `Total GHS ${total.toFixed(2)}. Pay on delivery. We will call to confirm.`;
        smsTasks.push(sendSMS(cleanPhone, customerSmsMessage));

        const smsResults = await Promise.allSettled(smsTasks);
        if (smsResults.some((result) => result.status === "rejected" || !result.value)) {
          console.warn("One or more order SMS notifications were not accepted; check SMS configuration and provider status.");
        }
      } else {
        console.warn("SMS provider is not configured; skipping order SMS notifications.");
      }

      // ── Send WhatsApp notifications (best-effort) ──────────────────────────

      if (isWhatsAppConfigured()) {
        const customerApiKey =
          process.env.CUSTOMER_CALLMEBOT_KEY ?? adminApiKey();

        await Promise.allSettled([
          sendWhatsApp(adminPhone(), adminApiKey(), adminMessage),
          sendWhatsApp(customerWhatsApp, customerApiKey, customerMessage),
        ]);
      } else {
        console.info(
          "WhatsApp not fully configured (ADMIN_WHATSAPP or CALLMEBOT_API_KEY missing); skipping notifications.",
        );
      }
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderRef,
      total: Number(total.toFixed(2)),
      estimatedTime: "30–45 minutes",
      items: order.items.map((item) => ({
        id: item.id,
        name: item.name,
        unitPrice: Number(item.unitPrice),
        quantity: item.quantity,
        lineTotal: Number(item.lineTotal),
      })),
      message: "Order placed successfully",
    });
  } catch (error) {
    if (error instanceof RequestSecurityError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("COD order creation error:", error);
    return NextResponse.json(
      { error: "Failed to place order. Please try again." },
      { status: 500 },
    );
  }
}
