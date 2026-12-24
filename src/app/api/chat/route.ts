import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { APP_CONFIG, SYSTEM_INSTRUCTION } from "@/config/app.config";
import { searchKnowledge } from "@/lib/knowledge-store";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { buildFallbackSources } from "@/lib/reference-links";
import type { ChatRequestPayload, ChatRole, ChatSource } from "@/types/chat";

export const runtime = "nodejs";
export const maxDuration = 30;

function isValidRole(role: unknown): role is ChatRole {
  return role === "user" || role === "model";
}

function validateMessages(
  payload: unknown
): { ok: true; messages: Array<{ role: ChatRole; content: string }> } | { ok: false; error: string } {
  if (!payload || typeof payload !== "object") {
    return { ok: false, error: "รูปแบบข้อมูลคำขอไม่ถูกต้อง" };
  }

  const rawMessages = (payload as Partial<ChatRequestPayload>).messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return { ok: false, error: "กรุณาระบุข้อความคำถามอย่างน้อย 1 ข้อความ" };
  }

  const trimmed = rawMessages.slice(-APP_CONFIG.maxHistoryMessages);
  const validated: Array<{ role: ChatRole; content: string }> = [];

  for (const item of trimmed) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "พบรายการข้อความที่ไม่ถูกต้อง" };
    }
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (!isValidRole(role) || typeof content !== "string") {
      return { ok: false, error: "ข้อมูลบทบาทหรือข้อความไม่ถูกต้อง" };
    }
    const clean = content.trim();
    if (!clean) {
      continue;
    }
    if (clean.length > APP_CONFIG.maxMessageLength) {
      return {
        ok: false,
        error: `ข้อความยาวเกินกำหนด (สูงสุด ${APP_CONFIG.maxMessageLength} ตัวอักษร)`,
      };
    }
    validated.push({ role, content: clean });
  }

  if (validated.length === 0 || validated[validated.length - 1]?.role !== "user") {
    return { ok: false, error: "กรุณาพิมพ์คำถามก่อนส่ง" };
  }

  // Gemini expects the first turn in contents to be from the user.
  const firstUserIdx = validated.findIndex((m) => m.role === "user");
  const normalized = firstUserIdx > 0 ? validated.slice(firstUserIdx) : validated;

  return { ok: true, messages: normalized };
}

function extractSources(
  response: Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>
): ChatSource[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks) || chunks.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  const sources: ChatSource[] = [];

  for (const chunk of chunks) {
    const uri = chunk?.web?.uri?.trim();
    if (!uri) continue;
    if (!uri.startsWith("https://") && !uri.startsWith("http://")) continue;
    if (seen.has(uri)) continue;

    seen.add(uri);
    let fallbackTitle = uri;
    try {
      fallbackTitle = new URL(uri).hostname.replace(/^www\./, "");
    } catch {
      // keep raw uri
    }

    const title = chunk?.web?.title?.trim() || fallbackTitle;
    sources.push({ title, url: uri });

    if (sources.length >= 6) break;
  }

  return sources;
}

export async function POST(request: Request) {
  const clientId = getClientIdentifier(request);
  const rate = checkRateLimit(clientId);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `มีการส่งคำถามถี่เกินไป กรุณารอประมาณ ${rate.retryAfterSeconds} วินาทีแล้วลองใหม่อีกครั้ง`,
      },
      { status: 429 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("[chat] Missing GEMINI_API_KEY environment variable");
    return NextResponse.json(
      {
        error:
          "ระบบยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ กรุณาแจ้งผู้ดูแลระบบหรือกดปุ่มติดต่อฝ่าย IT",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ไม่สามารถอ่านข้อมูลคำขอได้" }, { status: 400 });
  }

  const validation = validateMessages(body);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const modelName = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const latestUserQuestion =
    [...validation.messages].reverse().find((m) => m.role === "user")?.content ?? "";

  const orgKnowledge = await searchKnowledge(latestUserQuestion);
  const systemInstruction = orgKnowledge.contextText
    ? `${SYSTEM_INSTRUCTION}

---
ข้อมูลภายในองค์กร (เอกสารที่ฝ่าย IT อัปโหลดไว้ — ใช้เป็นแหล่งอ้างอิงหลักสำหรับคำถามที่เกี่ยวกับนโยบาย ระเบียบ ขั้นตอน หรือบริการเฉพาะขององค์กร):
${orgKnowledge.contextText}
---
กติกาการใช้ข้อมูลภายในองค์กร:
- หากคำถามเกี่ยวกับข้อมูลเฉพาะขององค์กร ให้ยึดข้อมูลจากเอกสารด้านบนเป็นหลัก และระบุชื่อเอกสารที่ใช้อ้างอิง
- หากไม่พบคำตอบของเรื่องเฉพาะองค์กรในเอกสารด้านบน ห้ามคาดเดา ให้แจ้งตรง ๆ ว่าไม่พบในเอกสารองค์กรและแนะนำให้กดปุ่ม "ติดต่อฝ่าย IT"
- หากเป็นคำถามด้านเทคโนโลยีสารสนเทศหรือคอมพิวเตอร์ทั่วไป สามารถใช้ความรู้ทั่วไปช่วยแก้ปัญหาได้ตามปกติ`
    : SYSTEM_INSTRUCTION;

  const contents = validation.messages.map((msg) => ({
    role: msg.role,
    parts: [{ text: msg.content }],
  }));

  try {
    const ai = new GoogleGenAI({ apiKey });
    let response: Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>;

    try {
      response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          temperature: 0.4,
          tools: [{ googleSearch: {} }],
        },
      });
    } catch (searchError) {
      const searchMsg = searchError instanceof Error ? searchError.message : String(searchError);
      console.warn("[chat] Google Search grounding failed, retrying without tool:", searchMsg);
      response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          temperature: 0.4,
        },
      });
    }

    const reply = response.text?.trim();
    if (!reply) {
      return NextResponse.json(
        { error: "AI ไม่สามารถสร้างคำตอบได้ในขณะนี้ กรุณาลองถามใหม่อีกครั้ง" },
        { status: 502 }
      );
    }

    const groundingSources = extractSources(response);
    const sources =
      groundingSources.length > 0
        ? groundingSources
        : buildFallbackSources(latestUserQuestion, reply);

    return NextResponse.json({
      reply,
      sources,
      orgSources: orgKnowledge.matchedTitles,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[chat] Gemini API error:", message);

    if (message.includes("429") || message.toLowerCase().includes("quota")) {
      return NextResponse.json(
        {
          error:
            "ขณะนี้มีผู้ใช้งานจำนวนมากหรือโควตา API เต็มชั่วคราว กรุณาลองใหม่ภายหลังหรือติดต่อฝ่าย IT",
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      {
        error:
          "เกิดข้อผิดพลาดในการเชื่อมต่อบริการ AI กรุณาลองใหม่อีกครั้ง หรือกดปุ่มติดต่อฝ่าย IT",
      },
      { status: 502 }
    );
  }
}
