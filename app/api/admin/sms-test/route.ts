import { NextResponse } from "next/server";
import { getAdminUserOrNull } from "@/lib/auth";
import { smsEnv } from "@/lib/notifications";
import { rateLimitRequest, RequestSecurityError } from "@/lib/request-security";

export const dynamic = "force-dynamic";

/** Admin-only: sends one test SMS to the admin phone and reports what the provider said. */
export async function GET(request: Request) {
  try {
    await rateLimitRequest(request, "admin:sms-test", { limit: 3, windowMs: 10 * 60_000 });
  } catch (error) {
    if (error instanceof RequestSecurityError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
  if (!(await getAdminUserOrNull())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const key = smsEnv("BMS_API_KEY");
  const phone = process.env.ADMIN_SMS_PHONE?.replace(/\D/g, "");
  const settings = {
    BMS_API_KEY: Boolean(key),
    BMS_SENDER_ID: Boolean(smsEnv("BMS_SENDER_ID")),
    ADMIN_SMS_PHONE: Boolean(phone),
  };
  if (!key || !phone) return NextResponse.json({ settings, result: "Missing settings" });

  try {
    const res = await fetch(`https://api.mnotify.com/api/sms/quick?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: [phone],
        sender: (smsEnv("BMS_SENDER_ID") ?? "ComfiHealth").slice(0, 11),
        message: "Comfort Health SMS test",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.text()).replaceAll(key, "[redacted]").replaceAll(phone, "[phone]");
    return NextResponse.json({ settings, httpStatus: res.status, providerReply: body.slice(0, 500) });
  } catch (error) {
    const name = error instanceof Error ? error.name : "UnknownError";
    return NextResponse.json({ settings, result: `Could not reach provider (${name})` });
  }
}
