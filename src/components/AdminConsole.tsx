"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  FileText,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app.config";
import type { KnowledgeDocument, KnowledgeDocumentMeta } from "@/types/knowledge";
import { ThemeToggle } from "./ThemeToggle";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("th-TH", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export function AdminConsole() {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [kvConfigured, setKvConfigured] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [documents, setDocuments] = useState<KnowledgeDocumentMeta[]>([]);
  const [uploading, setUploading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formFilename, setFormFilename] = useState("org-info.txt");
  const [formContent, setFormContent] = useState("");
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const flashSuccess = (msg: string) => {
    setSuccess(msg);
    setError(null);
    window.setTimeout(() => setSuccess(null), 4000);
  };

  const fetchDocuments = async () => {
    const res = await fetch("/api/admin/documents");
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    const data = (await res.json()) as {
      documents?: KnowledgeDocumentMeta[];
      kvConfigured?: boolean;
      error?: string;
    };
    if (!res.ok) {
      setError(data.error || "ไม่สามารถโหลดรายการเอกสารได้");
      return;
    }
    setDocuments(data.documents ?? []);
    if (typeof data.kvConfigured === "boolean") {
      setKvConfigured(data.kvConfigured);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch("/api/admin/login");
        const data = (await res.json()) as {
          configured?: boolean;
          needsSetup?: boolean;
          kvConfigured?: boolean;
          authenticated?: boolean;
        };
        setConfigured(Boolean(data.configured));
        setNeedsSetup(Boolean(data.needsSetup));
        setKvConfigured(Boolean(data.kvConfigured));
        setAuthenticated(Boolean(data.authenticated));
        if (data.authenticated) {
          await fetchDocuments();
        }
      } catch {
        setError("ไม่สามารถตรวจสอบสถานะระบบได้");
      } finally {
        setLoading(false);
      }
    };
    void init();
  }, []);

  const handleInitialSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim().length < 6) {
      setError("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (password.trim() !== confirmPassword.trim()) {
      setError("รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }
    setLoginLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || "ตั้งค่ารหัสผ่านไม่สำเร็จ");
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setNeedsSetup(false);
      setConfigured(true);
      setAuthenticated(true);
      await fetchDocuments();
      flashSuccess("ตั้งค่ารหัสผ่านผู้ดูแลระบบเรียบร้อยแล้ว");
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setLoginLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }
      setPassword("");
      setAuthenticated(true);
      await fetchDocuments();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuthenticated(false);
    setDocuments([]);
    setEditorOpen(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/documents", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        document?: KnowledgeDocumentMeta;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "อัปโหลดไฟล์ไม่สำเร็จ");
        return;
      }
      await fetchDocuments();
      flashSuccess(`อัปโหลดไฟล์ "${file.name}" เรียบร้อยแล้ว`);
    } catch {
      setError("เกิดข้อผิดพลาดระหว่างอัปโหลดไฟล์");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const openCreateEditor = () => {
    setEditingId(null);
    setFormTitle("");
    setFormFilename("org-guide.txt");
    setFormContent("");
    setError(null);
    setEditorOpen(true);
  };

  const openEditEditor = async (doc: KnowledgeDocumentMeta) => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/documents/${doc.id}`);
      const data = (await res.json()) as { document?: KnowledgeDocument; error?: string };
      if (!res.ok || !data.document) {
        setError(data.error || "ไม่สามารถโหลดเนื้อหาเอกสารได้");
        return;
      }
      setEditingId(data.document.id);
      setFormTitle(data.document.title);
      setFormFilename(data.document.filename);
      setFormContent(data.document.content);
      setEditorOpen(true);
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    }
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formContent.trim()) {
      setError("กรุณากรอกเนื้อหาเอกสาร");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/admin/documents/${editingId}`
        : "/api/admin/documents";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formTitle.trim(),
          filename: formFilename.trim() || "org-guide.txt",
          content: formContent,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "บันทึกเอกสารไม่สำเร็จ");
        return;
      }
      setEditorOpen(false);
      await fetchDocuments();
      flashSuccess(editingId ? "แก้ไขเอกสารเรียบร้อยแล้ว" : "สร้างเอกสารใหม่เรียบร้อยแล้ว");
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (doc: KnowledgeDocumentMeta) => {
    const confirmed = window.confirm(`ต้องการลบเอกสาร "${doc.title}" (${doc.filename}) ใช่หรือไม่?`);
    if (!confirmed) return;

    setError(null);
    try {
      const res = await fetch(`/api/admin/documents/${doc.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "ลบเอกสารไม่สำเร็จ");
        return;
      }
      await fetchDocuments();
      flashSuccess(`ลบเอกสาร "${doc.title}" เรียบร้อยแล้ว`);
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              title="กลับหน้าแชต"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-white">
                จัดการข้อมูลองค์กร (Knowledge Base)
              </h1>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                {APP_CONFIG.appName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {authenticated && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">ออกจากระบบ</span>
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            <span>กำลังโหลด...</span>
          </div>
        ) : !authenticated && needsSetup ? (
          <div className="mx-auto mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="mb-1 text-lg font-semibold text-slate-900 dark:text-white">
              ตั้งค่ารหัสผ่านผู้ดูแลระบบครั้งแรก
            </h2>
            <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
              ระบบยังไม่เคยตั้งค่ารหัสผ่านผู้ดูแล กรุณากำหนดรหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร) รหัสผ่านจะถูกเข้ารหัสแบบ PBKDF2-SHA256 และบันทึกไว้ใน Cloudflare KV
            </p>

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleInitialSetup(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="setup-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  รหัสผ่านผู้ดูแลใหม่ (อย่างน้อย 6 ตัวอักษร)
                </label>
                <input
                  id="setup-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loginLoading}
                  placeholder="กรอกรหัสผ่านใหม่..."
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="setup-confirm-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  ยืนยันรหัสผ่านอีกครั้ง
                </label>
                <input
                  id="setup-confirm-password"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loginLoading}
                  placeholder="กรอกรหัสผ่านซ้ำอีกครั้ง..."
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading || password.trim().length < 6 || !confirmPassword.trim()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {loginLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>บันทึกรหัสผ่านและเข้าสู่ระบบ</span>
              </button>
            </form>
          </div>
        ) : !authenticated ? (
          <div className="mx-auto mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="mb-1 text-lg font-semibold text-slate-900 dark:text-white">
              เข้าสู่ระบบผู้ดูแล
            </h2>
            <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
              กรอกรหัสผ่านผู้ดูแลเพื่ออัปโหลดและจัดการไฟล์ข้อความ (.txt / .md) สำหรับให้ Chatbot ใช้อ้างอิง
            </p>

            {!configured && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  ยังไม่ได้ตั้งค่า Secret ชื่อ <strong>ADMIN_PASSWORD</strong> ใน Cloudflare Workers
                  (Settings → Variables and Secrets)
                </span>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  รหัสผ่านผู้ดูแล (ADMIN_PASSWORD)
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={!configured || loginLoading}
                  placeholder="กรอกรหัสผ่าน..."
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={!configured || loginLoading || !password.trim()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                {loginLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>เข้าสู่ระบบ</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-5">
            {!kvConfigured && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <Database className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">ยังไม่ได้ผูก Cloudflare KV Binding</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    กรุณาสร้าง KV Namespace ใน Cloudflare แล้วผูก Binding ชื่อ{" "}
                    <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono dark:bg-amber-900/60">
                      KNOWLEDGE_KV
                    </code>{" "}
                    ในหน้า Settings → Bindings ของ Worker นี้ก่อนเริ่มอัปโหลดไฟล์
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                {error}
              </div>
            )}

            {success && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            {/* Action Bar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  เอกสารข้อความองค์กร ({documents.length} ไฟล์)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  รองรับไฟล์ .txt และ .md (UTF-8) สูงสุด 200 KB ต่อไฟล์ — ห้ามใส่รหัสผ่านหรือข้อมูลลับ
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,text/plain,text/markdown"
                  onChange={(e) => void handleFileUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={!kvConfigured || uploading}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-50 sm:text-sm"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>อัปโหลด .txt / .md</span>
                </button>

                <button
                  type="button"
                  onClick={openCreateEditor}
                  disabled={!kvConfigured}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>พิมพ์เพิ่มเอง</span>
                </button>
              </div>
            </div>

            {/* Documents List */}
            {documents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
                <FileText className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  ยังไม่มีเอกสารข้อมูลองค์กร
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  กด &ldquo;อัปโหลด .txt / .md&rdquo; หรือ &ldquo;พิมพ์เพิ่มเอง&rdquo; เพื่อให้ Chatbot ใช้อ้างอิงตอบคำถาม
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {doc.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="truncate">{doc.filename}</span>
                          <span>•</span>
                          <span>{formatBytes(doc.sizeBytes)}</span>
                          <span>•</span>
                          <span>อัปเดต {formatDate(doc.updatedAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => void openEditEditor(doc)}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>แก้ไข</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(doc)}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>ลบ</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Editor Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {editingId ? "แก้ไขเอกสารองค์กร" : "สร้างเอกสารข้อความใหม่"}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveEditor(e)}
              className="flex flex-1 flex-col gap-4 overflow-y-auto p-5"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    ชื่อหัวข้อเอกสาร
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="เช่น คู่มือการต่อ Wi-Fi องค์กร"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    ชื่อไฟล์ (.txt หรือ .md)
                  </label>
                  <input
                    type="text"
                    value={formFilename}
                    onChange={(e) => setFormFilename(e.target.value)}
                    placeholder="wifi-guide.txt"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="flex flex-1 flex-col">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  เนื้อหาข้อความ (แนะนำแบ่งหัวข้อด้วย ## เพื่อช่วยให้ AI ค้นหาแม่นขึ้น)
                </label>
                <textarea
                  rows={12}
                  required
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder={"## การเชื่อมต่อ Wi-Fi องค์กร\n1. เลือกชื่อเครือข่าย...\n\n## เบอร์ติดต่อฝ่าย IT\nโทร 02-xxx-xxxx ต่อ xxxx"}
                  className="min-h-60 flex-1 rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs leading-relaxed outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>บันทึกเอกสาร</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
