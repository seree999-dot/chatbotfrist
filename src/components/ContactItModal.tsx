"use client";

import { useEffect } from "react";
import { Clock, ExternalLink, Headset, Mail, MessageCircle, Phone, X } from "lucide-react";
import { APP_CONFIG } from "@/config/app.config";

interface ContactItModalProps {
  open: boolean;
  onClose: () => void;
}

export function ContactItModal({ open, onClose }: ContactItModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const { itContact, organizationName } = APP_CONFIG;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-it-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
              <Headset className="h-5.5 w-5.5" />
            </div>
            <div>
              <h2
                id="contact-it-title"
                className="text-lg font-semibold text-slate-900 dark:text-white"
              >
                ติดต่อฝ่าย IT
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{organizationName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
          หากคำแนะนำจาก AI ยังไม่สามารถแก้ปัญหาได้ กรุณาติดต่อเจ้าหน้าที่ผ่านช่องทางด้านล่างครับ
        </p>

        <div className="space-y-3">
          <a
            href={itContact.phoneHref}
            className="flex min-h-14 items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-blue-300 hover:bg-blue-50/70 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-blue-700 dark:hover:bg-blue-950/30"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
              <Phone className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                เบอร์โทรศัพท์ภายใน
              </div>
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {itContact.phoneDisplay}
              </div>
            </div>
          </a>

          <a
            href={itContact.lineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-14 items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-green-300 hover:bg-green-50/70 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-green-700 dark:hover:bg-green-950/30"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-100 text-green-700 dark:bg-green-950/70 dark:text-green-400">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                LINE Official
              </div>
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {itContact.lineLabel}
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
          </a>

          <a
            href={`mailto:${itContact.email}`}
            className="flex min-h-14 items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-blue-300 hover:bg-blue-50/70 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-blue-700 dark:hover:bg-blue-950/30"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-400">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                อีเมลฝ่าย IT
              </div>
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {itContact.email}
              </div>
            </div>
          </a>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Clock className="h-4 w-4 shrink-0 text-slate-500" />
          <span>เวลาทำการ: {itContact.hours}</span>
        </div>

        <p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">
          หมายเหตุ: ข้อมูลติดต่อสามารถแก้ไขได้ในไฟล์{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            src/config/app.config.ts
          </code>
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-11 w-full rounded-xl bg-slate-900 text-sm font-medium text-white transition hover:bg-slate-800 active:scale-[0.99] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
        >
          ปิดหน้าต่าง
        </button>
      </div>
    </div>
  );
}
