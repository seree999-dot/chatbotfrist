import { NextResponse } from "next/server";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import type { FeedbackRequestPayload } from "@/types/chat";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const clientId = getClientIdentifier(request);
  const rate = checkRateLimit(`feedback:${clientId}`);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "ส่งการประเมินถี่เกินไป กรุณารอสักครู่" },
      { status: 429 }
    );
  }

  let body: Partial<FeedbackRequestPayload>;
  try {
    body = (await request.json()) as Partial<FeedbackRequestPayload>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { messageId, value, snippet } = body;
  if (
    typeof messageId !== "string" ||
    !messageId.trim() ||
    (value !== "up" && value !== "down")
  ) {
    return NextResponse.json({ error: "Invalid feedback payload" }, { status: 400 });
  }

  const safeSnippet =
    typeof snippet === "string" ? snippet.replace(/\s+/g, " ").trim().slice(0, 120) : "";

  console.info(
    JSON.stringify({
      event: "chat_feedback",
      timestamp: new Date().toISOString(),
      messageId: messageId.trim().slice(0, 80),
      value,
      snippet: safeSnippet,
    })
  );

  return NextResponse.json({ ok: true });
}
