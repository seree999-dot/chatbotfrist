import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  deleteDocument,
  getDocument,
  updateDocument,
} from "@/lib/knowledge-store";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบผู้ดูแลก่อน" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const doc = await getDocument(id);
    if (!doc) {
      return NextResponse.json({ error: "ไม่พบเอกสารนี้" }, { status: 404 });
    }
    return NextResponse.json({ document: doc });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ไม่สามารถอ่านเอกสารได้";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(request: Request, context: RouteContext) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบผู้ดูแลก่อน" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      title?: unknown;
      filename?: unknown;
      content?: unknown;
    };
    const updated = await updateDocument(id, {
      title: typeof body.title === "string" ? body.title : undefined,
      filename: typeof body.filename === "string" ? body.filename : undefined,
      content: typeof body.content === "string" ? body.content : "",
    });
    if (!updated) {
      return NextResponse.json({ error: "ไม่พบเอกสารนี้" }, { status: 404 });
    }
    return NextResponse.json({ document: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ไม่สามารถแก้ไขเอกสารได้";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบผู้ดูแลก่อน" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const deleted = await deleteDocument(id);
    if (!deleted) {
      return NextResponse.json({ error: "ไม่พบเอกสารนี้" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ไม่สามารถลบเอกสารได้";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
