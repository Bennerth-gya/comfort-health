import "server-only";

import { Resend } from "resend";

export type OrderNotificationPayload = {
  id: string;
  reference: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  total: number;
  createdAt: Date;
  items: Array<{ name: string; quantity: number; price: number }>;
};

function appOrigin() {
  return (
    process.env.APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

function fromEmail() {
  return process.env.FROM_EMAIL ?? process.env.EMAIL_FROM ?? "orders@comforthealth.com";
}

function adminEmail() {
  return process.env.ADMIN_EMAIL ?? process.env.ADMIN_EMAILS?.split(",")[0]?.trim();
}

function isResendConfigured() {
  return Boolean(process.env.RESEND_API_KEY && fromEmail() && adminEmail());
}

export function smsEnv(name: string): string | undefined {
  return process.env[name]?.trim().replace(/^["']+|["']+$/g, "").trim() || undefined;
}

function isWhatsAppConfigured() {
  return Boolean(process.env.ADMIN_WHATSAPP && process.env.CALLMEBOT_API_KEY);
}

function isSMSConfigured() {
  return Boolean(
    (smsEnv("BMS_API_KEY") || smsEnv("ARKESEL_API_KEY")) &&
      (process.env.ADMIN_SMS_PHONE || process.env.ADMIN_WHATSAPP || process.env.NEXT_PUBLIC_PHARMACY_PHONE),
  );
}

/**
 * Send SMS via BMS Africa (app.bms.africa / mNotify)
 */
export async function sendBmsSMS(
  phone: string,
  message: string,
  senderId?: string,
): Promise<boolean> {
  const apiKey = smsEnv("BMS_API_KEY");
  if (!apiKey) {
    console.warn("BMS Africa API key missing; skipping SMS notification.");
    return false;
  }

  try {
    const cleanPhone = phone.replace(/\D/g, "");
    // BMS Africa accepts local Ghana format (024XXXXXXX) or 233 format
    const recipient = cleanPhone.startsWith("0") ? cleanPhone : "0" + cleanPhone.replace(/^233/, "");
    const sender = (
      senderId ||
      smsEnv("BMS_SENDER_ID") ||
      "ComfiHealth"
    ).slice(0, 11);

    const url = `https://api.mnotify.com/api/sms/quick?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipient: [recipient],
        sender,
        message,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    const responseText = await res.text();
    let data: Record<string, unknown> | null = null;
    try {
      const parsed: unknown = JSON.parse(responseText);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        data = parsed as Record<string, unknown>;
      }
    } catch {
      // Some provider or proxy failures return a non-JSON body. Do not log it,
      // since it can contain request details; record only its format below.
    }

    if (!res.ok || !data || data.status === "error" || (data.code !== undefined && String(data.code) !== "2000")) {
      const rawProviderMessage = data && [data.message, data.error, data.detail, data.reason]
        .find((value): value is string => typeof value === "string");
      const providerMessage = rawProviderMessage
        ?.replaceAll(apiKey, "[redacted]")
        .replaceAll(recipient, "[phone]")
        .replace(/\b\d{7,}\b/g, "[redacted]")
        .slice(0, 160);
      console.warn(
        "BMS Africa SMS API error response:",
        {
          httpStatus: res.status,
          providerCode: data?.code === undefined ? undefined : String(data.code).slice(0, 32),
          providerStatus: typeof data?.status === "string" ? data.status.slice(0, 32) : undefined,
          providerMessage,
          providerFields: data ? Object.keys(data).slice(0, 8) : undefined,
          responseFormat: data ? "json" : responseText ? "non-json" : "empty",
        },
      );
      return false;
    }

    const summary = data.summary;
    const campaignId =
      summary && typeof summary === "object" && !Array.isArray(summary) &&
      typeof (summary as Record<string, unknown>)._id === "string"
        ? (summary as Record<string, unknown>)._id
        : undefined;
    console.warn("BMS Africa SMS accepted by provider", {
      campaignId,
      totalSent:
        summary && typeof summary === "object" && !Array.isArray(summary)
          ? (summary as Record<string, unknown>).total_sent
          : undefined,
    });
    return true;
  } catch (error) {
    console.error("BMS Africa SMS notification failed:", error instanceof Error ? error.name : "UnknownError");
    return false;
  }
}

export async function sendArkeselSMS(
  phone: string,
  message: string,
  senderId?: string,
): Promise<boolean> {
  const apiKey = smsEnv("ARKESEL_API_KEY");
  if (!apiKey) {
    console.warn("Arkesel API key missing; skipping SMS notification.");
    return false;
  }

  try {
    const cleanPhone = phone.replace(/\D/g, "");
    const recipient = cleanPhone.startsWith("0") ? "233" + cleanPhone.slice(1) : cleanPhone;
    const sender = (senderId || smsEnv("ARKESEL_SENDER_ID") || "ComfiHealth").slice(0, 11);

    // Arkesel SMS API v2 JSON Endpoint
    const res = await fetch("https://sms.arkesel.com/api/v2/sms/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender,
        recipients: [recipient],
        message,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      // Fallback to Arkesel GET API if v2 JSON endpoint fails
      const url = `https://sms.arkesel.com/sms/api?action=send-sms&api_key=${encodeURIComponent(apiKey)}&to=${recipient}&from=${encodeURIComponent(sender)}&sms=${encodeURIComponent(message)}`;
      const v1Res = await fetch(url, {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!v1Res.ok) {
        console.warn("Arkesel SMS API error response:", { httpStatus: v1Res.status });
      }
      return v1Res.ok;
    }

    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!data || data.status === "error" || data.status === "failed") {
      console.warn("Arkesel SMS API error response:", {
        httpStatus: res.status,
        providerStatus: typeof data?.status === "string" ? data.status : undefined,
      });
      return false;
    }

    return true;
  } catch (error) {
    console.error("Arkesel SMS notification failed:", error instanceof Error ? error.name : "UnknownError");
    return false;
  }
}

/** Unified SMS function that chooses configured SMS provider */
export async function sendSMS(
  phone: string,
  message: string,
  senderId?: string,
): Promise<boolean> {
  if (smsEnv("BMS_API_KEY")) {
    return sendBmsSMS(phone, message, senderId);
  }
  return sendArkeselSMS(phone, message, senderId);
}

export async function sendWhatsApp(
  phone: string,
  apiKey: string,
  message: string,
): Promise<boolean> {
  try {
    const normalizedPhone = phone.replace(/\D/g, "");
    const encoded = encodeURIComponent(message);
    const url = `https://api.callmebot.com/whatsapp.php?phone=${normalizedPhone}&text=${encoded}&apikey=${apiKey}`;
    const res = await fetch(url, { method: "GET", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return res.ok;
  } catch (error) {
    console.error("WhatsApp notification failed:", error);
    return false;
  }
}

export async function sendOrderEmail(order: OrderNotificationPayload): Promise<boolean> {
  if (!isResendConfigured()) {
    console.info("Resend is not configured; skipping admin order email.");
    return false;
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const itemsList = order.items
      .map((item) => `• ${item.name} × ${item.quantity} — GHS ${item.price.toFixed(2)}`)
      .join("\n");
    const orderLabel = order.reference.slice(-6).toUpperCase();
    const dashboardUrl = `${appOrigin()}/admin/orders`;

    await resend.emails.send({
      from: fromEmail(),
      to: adminEmail()!,
      subject: `🛍️ New Order #${orderLabel} — GHS ${order.total.toFixed(2)}`,
      html: `
        <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
          <div style="background: #14532d; padding: 20px; border-radius: 12px 12px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 20px;">🏥 New Comfort Health Order</h1>
          </div>
          <div style="background: #f0fdf4; padding: 24px; border: 1px solid #bbf7d0; border-radius: 0 0 12px 12px;">
            <p style="color: #14532d; font-size: 13px; font-weight: 600; margin: 0 0 16px;">
              Order #${orderLabel} · ${order.createdAt.toLocaleString("en-GH")}
            </p>
            <h2 style="margin: 0 0 8px; color: #0f2318;">Customer</h2>
            <p style="margin: 0 0 4px;">Name: <strong>${order.customerName}</strong></p>
            <p style="margin: 0 0 4px;">Phone: <strong>${order.customerPhone || "Not provided"}</strong></p>
            <p style="margin: 0 0 16px;">Address: <strong>${order.customerAddress || "Campus delivery"}</strong></p>
            <h2 style="margin: 0 0 8px; color: #0f2318;">Items Ordered</h2>
            <pre style="background: white; padding: 12px; border-radius: 8px; font-size: 13px; border: 1px solid #e5e7eb; white-space: pre-wrap;">${itemsList}</pre>
            <div style="background: #15803d; color: white; padding: 12px 16px; border-radius: 8px; margin-top: 16px;">
              <strong style="font-size: 18px;">Total: GHS ${order.total.toFixed(2)}</strong>
            </div>
            <a href="${dashboardUrl}" style="display: inline-block; margin-top: 16px; background: #0f2318; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">
              View in Dashboard →
            </a>
          </div>
        </div>
      `,
    });

    if (order.customerEmail) {
      await resend.emails.send({
        from: fromEmail(),
        to: order.customerEmail,
        subject: "✅ Order Confirmed — Comfort Health",
        html: `
          <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
            <div style="background: #14532d; padding: 20px; border-radius: 12px 12px 0 0; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 20px;">Order Confirmed! ✅</h1>
            </div>
            <div style="background: white; padding: 24px; border: 1px solid #e5e7eb; border-radius: 0 0 12px 12px;">
              <p>Hi <strong>${order.customerName}</strong>,</p>
              <p>Your order has been received and our pharmacist is preparing it now.</p>
              <p style="color: #15803d; font-weight: 600;">Estimated delivery: 30–45 minutes</p>
              <pre style="background: #f0fdf4; padding: 12px; border-radius: 8px; font-size: 13px; border: 1px solid #bbf7d0; white-space: pre-wrap;">${itemsList}</pre>
              <p style="font-size: 18px; font-weight: 700; color: #15803d;">Total paid: GHS ${order.total.toFixed(2)}</p>
              <p style="color: #6b7280; font-size: 13px;">
                Questions? WhatsApp us at ${process.env.ADMIN_WHATSAPP ?? "Comfort Health support"}
              </p>
            </div>
          </div>
        `,
      });
    }

    return true;
  } catch (error) {
    console.error("Email notification failed:", error);
    return false;
  }
}

export async function notifyNewOrder(order: OrderNotificationPayload): Promise<void> {
  const itemSummary =
    order.items.map((item) => `${item.name} x${item.quantity}`).join(", ") ||
    "See dashboard";
  const orderLabel = order.reference.slice(-6).toUpperCase();

  const whatsappMessage =
    `🛍️ NEW ORDER — Comfort Health\n` +
    `Order: #${orderLabel}\n` +
    `Customer: ${order.customerName}\n` +
    `Phone: ${order.customerPhone || "N/A"}\n` +
    `Items: ${itemSummary}\n` +
    `Total: GHS ${order.total.toFixed(2)}\n` +
    `Address: ${order.customerAddress || "Campus"}\n` +
    `⏰ ${new Date().toLocaleTimeString("en-GH")}\n` +
    `👉 Open dashboard to confirm`;

  const tasks: Promise<unknown>[] = [sendOrderEmail(order)];

  if (isWhatsAppConfigured()) {
    tasks.push(
      sendWhatsApp(
        process.env.ADMIN_WHATSAPP!,
        process.env.CALLMEBOT_API_KEY!,
        whatsappMessage,
      ),
    );
  } else {
    console.info("CallMeBot is not configured; skipping admin WhatsApp notification.");
  }

  const smsPhone =
    process.env.ADMIN_SMS_PHONE ||
    process.env.ADMIN_WHATSAPP ||
    process.env.NEXT_PUBLIC_PHARMACY_PHONE;

  if (isSMSConfigured() && smsPhone) {
    const smsMessage =
      `🛍️ NEW ORDER #${orderLabel}\n` +
      `Customer: ${order.customerName}\n` +
      `Phone: ${order.customerPhone || "N/A"}\n` +
      `Items: ${itemSummary}\n` +
      `Total: GHS ${order.total.toFixed(2)}\n` +
      `Address: ${order.customerAddress || "Campus"}`;

    tasks.push(sendSMS(smsPhone, smsMessage));
  } else {
    console.warn("SMS is not configured; skipping admin SMS notification.");
  }

  await Promise.allSettled(tasks);
}

export async function notifyNewProductRequest(request: {
  id: string;
  name: string;
  productName: string;
  reason?: string | null;
  location?: string | null;
}): Promise<void> {
  const smsPhone =
    process.env.ADMIN_SMS_PHONE ||
    process.env.ADMIN_WHATSAPP ||
    process.env.NEXT_PUBLIC_PHARMACY_PHONE;

  if (!smsPhone || !(smsEnv("BMS_API_KEY") || smsEnv("ARKESEL_API_KEY"))) {
    console.warn("SMS is not configured; skipping product request notification.");
    return;
  }

  const message =
    `NEW PRODUCT REQUEST #${request.id.slice(-6).toUpperCase()}\n` +
    `Product: ${request.productName}\n` +
    `Requested by: ${request.name}` +
    (request.location ? `\nLocation: ${request.location.trim().slice(0, 100)}` : "") +
    (request.reason ? `\nNote: ${request.reason.trim().slice(0, 100)}` : "") +
    `\nReview in the Comfort Health admin dashboard.`;

  const sent = await sendSMS(smsPhone, message);
  if (!sent) {
    console.warn("Product request SMS was not accepted; check SMS configuration and provider status.");
  }
}

export async function notifyRider(
  riderPhone: string,
  riderApiKey: string,
  order: OrderNotificationPayload,
): Promise<void> {
  const orderLabel = order.reference.slice(-6).toUpperCase();
  const message =
    `🏍️ NEW DELIVERY — Comfort Health\n` +
    `Order #${orderLabel}\n` +
    `Customer: ${order.customerName}\n` +
    `Phone: ${order.customerPhone || "N/A"}\n` +
    `Deliver to: ${order.customerAddress || "Campus"}\n` +
    `Items: ${order.items.map((item) => item.name).join(", ")}\n` +
    `⚠️ Pick up from pharmacy NOW`;

  await sendWhatsApp(riderPhone, riderApiKey, message);
}

export function toOrderNotificationPayload(
  order: {
    id: string;
    reference: string;
    email: string;
    amount: unknown;
    createdAt: Date;
    customerName?: string | null;
    customerPhone?: string | null;
    customerAddress?: string | null;
    items: Array<{
      name: string;
      quantity: number;
      unitPrice: unknown;
    }>;
  },
): OrderNotificationPayload {
  return {
    id: order.id,
    reference: order.reference,
    customerName: order.customerName || order.email.split("@")[0] || "Customer",
    customerEmail: order.email,
    customerPhone: order.customerPhone ?? undefined,
    customerAddress: order.customerAddress ?? undefined,
    total: Number(order.amount),
    createdAt: order.createdAt,
    items: order.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      price: Number(item.unitPrice),
    })),
  };
}
