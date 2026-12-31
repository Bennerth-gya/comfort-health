import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

/** Returns a 401 response unless the caller holds a valid pharmacist cookie. */
export async function denyUnlessPharmacist() {
  const secret = process.env.PHARMACIST_SECRET_KEY;
  const token = (await cookies()).get("pharmacist_token")?.value;

  if (secret && token) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
        algorithms: ["HS256"],
      });
      if (payload.role === "pharmacist") return null;
    } catch {
      // Expired or tampered token: fall through to the 401.
    }
  }

  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
