"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Database,
  Headset,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app.config";
import type { ChatMessage, ChatSource, FeedbackValue } from "@/types/chat";
import { ContactItModal } from "./ContactItModal";
import { MessageBubble } from "./MessageBubble";
import { QuickPrompts } from "./QuickPrompts";
import { ThemeToggle } from "./ThemeToggle";

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ChatContainer() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Auto-resize textarea height cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isLoading) return;

    if (text.length > APP_CONFIG.maxMessageLength) {
      return;
    }

    const userMessage: ChatMessage = {
      id: createId(),
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    try {
      const historyPayload = nextMessages
        .filter((m) => !m.isError)
        .slice(-APP_CONFIG.maxHistoryMessages)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: historyPayload }),
      });

      const data = (await res.json()) as {
        reply?: string;
        sources?: ChatSource[];
        orgSources?: string[];
        error?: string;
      };

      if (!res.ok || !data.reply) {
        const errorMessage: ChatMessage = {
          id: createId(),
          role: "model",
          content:
            data.error ||
            "ไม่สามารถรับคำตอบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง หรือกดปุ่มติดต่อฝ่าย IT",
          timestamp: new Date().toISOString(),
          isError: true,
        };
        setMessages((prev) => [...prev, errorMessage]);
        return;
      }

      const botMessage: ChatMessage = {
        id: createId(),
        role: "model",
        content: data.reply,
        sources: Array.isArray(data.sources) ? data.sources : [],
        orgSources: Array.isArray(data.orgSources) ? data.orgSources : [],
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMessage]);
    } catch {
      const errorMessage: ChatMessage = {
        id: createId(),
        role: "model",
        content:
          "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง หรือกดปุ่มติดต่อฝ่าย IT",
        timestamp: new Date().toISOString(),
        isError: true,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleReset = () => {
    if (isLoading) return;
    setMessages([]);
    setInput("");
    textareaRef.current?.focus();
  };

  const handleFeedback = async (messageId: string, value: FeedbackValue) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target || target.feedback) return;

    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback: value } : m))
    );

    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageId,
          value,
          snippet: target.content.slice(0, 120),
        }),
      });
    } catch {
      // Keep UI state optimistic for MVP
    }
  };

  const remaining = APP_CONFIG.maxMessageLength - input.length;

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Bot className="h-5.5 w-5.5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-white">
                {APP_CONFIG.appName}
              </h1>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                {APP_CONFIG.organizationName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                disabled={isLoading}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 active:scale-95 disabled:opacity-50 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                title="เริ่มแชตใหม่"
              >
                <RotateCcw className="h-4 w-4" />
                <span className="hidden sm:inline">เริ่มแชตใหม่</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-medium text-white shadow-xs transition hover:bg-blue-700 active:scale-95 sm:px-3.5 sm:text-sm"
            >
              <Headset className="h-4 w-4" />
              <span className="hidden sm:inline">ติดต่อฝ่าย IT</span>
              <span className="sm:hidden">ติดต่อ IT</span>
            </button>

            <Link
              href="/admin"
              aria-label="จัดการข้อมูลองค์กร (Admin)"
              title="จัดการข้อมูลองค์กร (Admin)"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Database className="h-4.5 w-4.5" />
            </Link>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6">
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col items-center py-4 sm:py-8">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
              <Bot className="h-9 w-9" />
            </div>
            <h2 className="mb-2 text-center text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              สวัสดีครับ มีปัญหาไอทีอะไรให้ช่วยไหม?
            </h2>
            <p className="mb-6 max-w-xl text-center text-sm text-slate-600 dark:text-slate-400">
              {APP_CONFIG.tagline}
            </p>

            <div className="w-full max-w-2xl">
              <QuickPrompts onSelect={(prompt) => void sendMessage(prompt)} disabled={isLoading} />
            </div>
          </div>
        ) : (
          <div className="space-y-5 pb-4">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onFeedback={(id, val) => void handleFeedback(id, val)}
              />
            ))}

            {isLoading && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                  <Bot className="h-4.5 w-4.5" />
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
                  <span>กำลังค้นหาแนวทางแก้ไข...</span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </main>

      {/* Sticky Input Footer */}
      <footer className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto max-w-4xl px-4 py-3">
          <div className="mb-2 flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-400/90">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{APP_CONFIG.securityNotice}</span>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-slate-50 p-2 transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:focus-within:border-blue-500"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              maxLength={APP_CONFIG.maxMessageLength}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              placeholder="พิมพ์ปัญหาด้านคอมพิวเตอร์หรือไอทีของคุณที่นี่..."
              className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-60 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="ส่งคำถาม"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs transition hover:bg-blue-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-4.5 w-4.5" />
              )}
            </button>
          </form>

          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500">
            <span className="truncate">{APP_CONFIG.disclaimer}</span>
            {input.length > APP_CONFIG.maxMessageLength - 200 && (
              <span
                className={`shrink-0 ${
                  remaining <= 50 ? "text-rose-500" : "text-slate-400"
                }`}
              >
                เหลือ {remaining} ตัวอักษร
              </span>
            )}
          </div>
        </div>
      </footer>

      <ContactItModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  );
}
