import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  createDocument,
  isKnowledgeStoreConfigured,
  listDocuments,
  MAX_DOCUMENT_BYTES,
} from "@/lib/knowledge-store";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบผู้ดูแลก่อน" }, { status: 401 });
  }

  const kvConfigured = await isKnowledgeStoreConfigured();
  const documents = kvConfigured ? await listDocuments() : [];
  return NextResponse.json({ documents, kvConfigured });
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบผู้ดูแลก่อน" }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    let filename = "";
    let title = "";
    let content = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const titleField = formData.get("title");
      if (typeof titleField === "string") title = titleField;

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "กรุณาเลือกไฟล์ .txt หรือ .md" }, { status: 400 });
      }

      const lower = file.name.toLowerCase();
      if (!lower.endsWith(".txt") && !lower.endsWith(".md")) {
        return NextResponse.json(
          { error: "รองรับเฉพาะไฟล์ข้อความนามสกุล .txt หรือ .md เท่านั้น" },
          { status: 400 }
        );
      }

      if (file.size > MAX_DOCUMENT_BYTES) {
        return NextResponse.json(
          {
            error: `ไฟล์มีขนาดใหญ่เกินกำหนด (สูงสุด ${Math.round(MAX_DOCUMENT_BYTES / 1024)} KB ต่อไฟล์)`,
          },
          { status: 400 }
        );
      }

      filename = file.name;
      content = await file.text();
    } else {
      const body = (await request.json()) as {
        filename?: unknown;
        title?: unknown;
        content?: unknown;
      };
      filename = typeof body.filename === "string" ? body.filename : "document.txt";
      title = typeof body.title === "string" ? body.title : "";
      content = typeof body.content === "string" ? body.content : "";
    }

    const created = await createDocument({ filename, title, content });
    return NextResponse.json({ document: created }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ไม่สามารถบันทึกเอกสารได้";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
