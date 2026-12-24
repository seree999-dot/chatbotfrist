import { NextResponse } from "next/server";
import {
  createSessionToken,
  getAdminAuthStatus,
  getClearSessionCookieConfig,
  getSessionCookieConfig,
  isAdminAuthenticated,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET() {
  const status = await getAdminAuthStatus();
  const authenticated = status.configured ? await isAdminAuthenticated() : false;
  return NextResponse.json({
    configured: status.configured,
    needsSetup: status.needsSetup,
    kvConfigured: status.kvConfigured,
    authenticated,
  });
}

export async function POST(request: Request) {
  const clientId = getClientIdentifier(request);
  const rate = checkRateLimit(`admin-login:${clientId}`);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ ${rate.retryAfterSeconds} วินาที` },
      { status: 429 }
    );
  }

  const status = await getAdminAuthStatus();
  if (status.needsSetup) {
    return NextResponse.json(
      { error: "กรุณาตั้งค่ารหัสผ่านผู้ดูแลระบบครั้งแรกก่อน" },
      { status: 409 }
    );
  }
  if (!status.configured) {
    return NextResponse.json(
      { error: "ยังไม่ได้เชื่อมต่อ KV หรือ ADMIN_PASSWORD บน Cloudflare Worker" },
      { status: 503 }
    );
  }

  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return NextResponse.json({ error: "ข้อมูลคำขอไม่ถูกต้อง" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  const valid = await verifyAdminPassword(password);
  if (!valid) {
    return NextResponse.json({ error: "รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง" }, { status: 401 });
  }

  const { token, maxAgeSeconds } = await createSessionToken();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(getSessionCookieConfig(token, maxAgeSeconds));
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(getClearSessionCookieConfig());
  return response;
}
