"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot, Check, Copy, ExternalLink, FileText, ThumbsDown, ThumbsUp, User } from "lucide-react";
import type { ChatMessage, FeedbackValue } from "@/types/chat";

interface MessageBubbleProps {
  message: ChatMessage;
  onFeedback: (messageId: string, value: FeedbackValue) => void;
}

export function MessageBubble({ message, onFeedback }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = message.content;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isUser) {
    return (
      <div className="flex items-start justify-end gap-2.5 sm:gap-3">
        <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-3 text-sm leading-relaxed text-white shadow-xs sm:max-w-[75%]">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
          <User className="h-4 w-4" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 sm:gap-3">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          message.isError
            ? "bg-red-100 text-red-600 dark:bg-red-950/70 dark:text-red-400"
            : "bg-blue-100 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400"
        }`}
      >
        <Bot className="h-4.5 w-4.5" />
      </div>

      <div className="min-w-0 max-w-[90%] flex-1 sm:max-w-[82%]">
        <div
          className={`rounded-2xl rounded-tl-sm border px-4 py-3 text-sm leading-relaxed shadow-xs ${
            message.isError
              ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
              : "border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          }`}
        >
          <div className="prose-chat space-y-2 break-words">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ children }) => (
                  <h1 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                    {children}
                  </h1>
                ),
                h2: ({ children }) => (
                  <h2 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {children}
                  </h3>
                ),
                p: ({ children }) => <p className="leading-relaxed">{children}</p>,
                ul: ({ children }) => (
                  <ul className="list-disc space-y-1 pl-5">{children}</ul>
                ),
                ol: ({ children }) => (
                  <ol className="list-decimal space-y-1 pl-5">{children}</ol>
                ),
                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                strong: ({ children }) => (
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {children}
                  </strong>
                ),
                a: ({ href, children }) => (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-700 dark:text-blue-400"
                  >
                    {children}
                  </a>
                ),
                blockquote: ({ children }) => (
                  <blockquote className="border-l-4 border-blue-400 bg-blue-50/50 py-1.5 pl-3 text-slate-700 dark:bg-blue-950/30 dark:text-slate-200">
                    {children}
                  </blockquote>
                ),
                pre: ({ children }) => (
                  <pre className="my-2 overflow-x-auto rounded-xl bg-slate-900 p-3.5 text-xs leading-relaxed text-slate-100 dark:bg-slate-950">
                    {children}
                  </pre>
                ),
                code: ({ className, children }) => {
                  const isBlock = Boolean(className?.includes("language-"));
                  if (isBlock) {
                    return <code className="font-mono text-xs">{children}</code>;
                  }
                  return (
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      {children}
                    </code>
                  );
                },
                table: ({ children }) => (
                  <div className="my-2 overflow-x-auto">
                    <table className="min-w-full border-collapse text-xs">
                      {children}
                    </table>
                  </div>
                ),
                th: ({ children }) => (
                  <th className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-left font-semibold dark:border-slate-700 dark:bg-slate-800">
                    {children}
                  </th>
                ),
                td: ({ children }) => (
                  <td className="border border-slate-200 px-2.5 py-1.5 dark:border-slate-700">
                    {children}
                  </td>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        </div>

        {!message.isError && message.orgSources && message.orgSources.length > 0 && (
          <div className="mt-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 dark:border-emerald-900/60 dark:bg-emerald-950/25">
            <p className="mb-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              อ้างอิงเอกสารภายในองค์กร
            </p>
            <div className="flex flex-wrap gap-1.5">
              {message.orgSources.map((title) => (
                <span
                  key={title}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-slate-950 dark:text-emerald-300"
                >
                  <FileText className="h-3 w-3 shrink-0" />
                  <span className="max-w-[240px] truncate">{title}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {!message.isError && message.sources && message.sources.length > 0 && (
          <div className="mt-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              ลิงก์อ้างอิงที่เกี่ยวข้อง
            </p>
            <div className="flex flex-wrap gap-1.5">
              {message.sources.map((source) => (
                <a
                  key={source.url}
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-blue-700 transition hover:border-blue-300 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-950 dark:text-blue-400 dark:hover:border-blue-700 dark:hover:bg-blue-950/40"
                  title={source.url}
                >
                  <span className="max-w-[240px] truncate sm:max-w-[320px]">
                    {source.title}
                  </span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                </a>
              ))}
            </div>
          </div>
        )}

        {!message.isError && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 px-1">
            <button
              type="button"
              onClick={handleCopy}
              aria-label="คัดลอกคำตอบ"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-600 dark:text-emerald-400">คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>คัดลอก</span>
                </>
              )}
            </button>

            <span className="mx-0.5 h-3.5 w-px bg-slate-200 dark:bg-slate-700" />

            <button
              type="button"
              onClick={() => onFeedback(message.id, "up")}
              disabled={Boolean(message.feedback)}
              aria-label="คำตอบนี้มีประโยชน์"
              title="ถูกใจ"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition active:scale-95 ${
                message.feedback === "up"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400"
                  : "text-slate-400 hover:bg-slate-200/70 hover:text-emerald-600 disabled:opacity-40 dark:hover:bg-slate-800"
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onFeedback(message.id, "down")}
              disabled={Boolean(message.feedback)}
              aria-label="คำตอบนี้ยังไม่ตรงความต้องการ"
              title="ไม่ถูกใจ"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition active:scale-95 ${
                message.feedback === "down"
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-400"
                  : "text-slate-400 hover:bg-slate-200/70 hover:text-rose-600 disabled:opacity-40 dark:hover:bg-slate-800"
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>

            {message.feedback && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                ขอบคุณสำหรับการประเมินครับ
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
