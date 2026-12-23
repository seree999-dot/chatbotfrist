"use client";

import { ArrowUpRight, Gauge, Globe, KeyRound, Mail, Printer, ShieldCheck } from "lucide-react";
import { APP_CONFIG, type QuickPrompt } from "@/config/app.config";

interface QuickPromptsProps {
  onSelect: (prompt: string) => void;
  disabled?: boolean;
}

const iconMap: Record<string, React.ReactNode> = {
  "wifi-drop": <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />,
  "printer-issue": <Printer className="h-4 w-4 text-violet-600 dark:text-violet-400" />,
  "forgot-password": <KeyRound className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
  "slow-pc": <Gauge className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
  "email-attachment": <Mail className="h-4 w-4 text-sky-600 dark:text-sky-400" />,
  "vpn-error": <ShieldCheck className="h-4 w-4 text-rose-600 dark:text-rose-400" />,
};

export function QuickPrompts({ onSelect, disabled }: QuickPromptsProps) {
  return (
    <div className="w-full">
      <p className="mb-3 text-center text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        คำถามที่พบบ่อย (กดเพื่อเริ่มถามทันที)
      </p>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {APP_CONFIG.quickPrompts.map((item: QuickPrompt) => (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(item.prompt)}
            className="group flex min-h-14 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-blue-300 hover:bg-blue-50/60 hover:shadow-xs active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700/80 dark:hover:bg-blue-950/30"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 transition group-hover:bg-white dark:bg-slate-800 dark:group-hover:bg-slate-900">
                {iconMap[item.id] ?? <Globe className="h-4 w-4 text-blue-600" />}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                  {item.label}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {item.category}
                </div>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-blue-600 dark:text-slate-600 dark:group-hover:text-blue-400" />
          </button>
        ))}
      </div>
    </div>
  );
}
