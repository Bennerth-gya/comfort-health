import { NextResponse } from "next/server";
import { getAdminUserOrNull } from "@/lib/auth";
import { sendSMS, smsEnv } from "@/lib/notifications";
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

  const phone = (process.env.ADMIN_SMS_PHONE ?? "").replace(/\D/g, "");
  const bmsConfigured = Boolean(smsEnv("BMS_API_KEY"));
  const arkeselConfigured = Boolean(smsEnv("ARKESEL_API_KEY"));
  const settings = {
    provider: bmsConfigured ? "BMS Africa / mNotify" : arkeselConfigured ? "Arkesel" : "Not configured",
    apiKeyConfigured: bmsConfigured || arkeselConfigured,
    ADMIN_SMS_PHONE: Boolean(phone),
  };
  if (!settings.apiKeyConfigured || !phone) {
    return NextResponse.json({ settings, result: "Missing settings" }, { status: 400 });
  }

  try {
    const accepted = await sendSMS(phone, "Comfort Health SMS test");
    return NextResponse.json({ settings, accepted }, { status: accepted ? 200 : 502 });
  } catch (error) {
    const name = error instanceof Error ? error.name : "UnknownError";
    return NextResponse.json({ settings, result: `Could not reach provider (${name})` }, { status: 502 });
  }
}
