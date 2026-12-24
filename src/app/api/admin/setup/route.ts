import { NextResponse } from "next/server";
import {
  createSessionToken,
  getAdminAuthStatus,
  getSessionCookieConfig,
  setupInitialAdminPassword,
} from "@/lib/admin-auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const clientId = getClientIdentifier(request);
  const rate = checkRateLimit(`admin-setup:${clientId}`);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `ส่งคำขอถี่เกินไป กรุณารอ ${rate.retryAfterSeconds} วินาที` },
      { status: 429 }
    );
  }

  const status = await getAdminAuthStatus();
  if (!status.needsSetup) {
    return NextResponse.json(
      { error: "ระบบมีการตั้งค่ารหัสผ่านผู้ดูแลระบบไว้แล้ว" },
      { status: 409 }
    );
  }

  let body: { password?: unknown; confirmPassword?: unknown };
  try {
    body = (await request.json()) as {
      password?: unknown;
      confirmPassword?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "ข้อมูลคำขอไม่ถูกต้อง" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password.trim() : "";
  const confirmPassword =
    typeof body.confirmPassword === "string" ? body.confirmPassword.trim() : "";

  if (password.length < 6) {
    return NextResponse.json(
      { error: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร" },
      { status: 400 }
    );
  }

  if (password !== confirmPassword) {
    return NextResponse.json(
      { error: "รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน" },
      { status: 400 }
    );
  }

  try {
    await setupInitialAdminPassword(password);
    const { token, maxAgeSeconds } = await createSessionToken();
    const response = NextResponse.json({ ok: true }, { status: 201 });
    response.cookies.set(getSessionCookieConfig(token, maxAgeSeconds));
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "ไม่สามารถตั้งค่ารหัสผ่านได้";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
