"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, LogOut, RefreshCw } from "lucide-react";
import type { UserDTO } from "@/lib/types";
import { getInitials } from "@/lib/types";

interface AccountSwitcherProps {
  currentUser: UserDTO;
  demoAccounts: UserDTO[];
  onSwitched: () => void;
}

export function AccountSwitcher({
  currentUser,
  demoAccounts,
  onSwitched,
}: AccountSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  async function switchTo(email: string) {
    setBusyEmail(email);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "demo1234" }),
      });
      if (res.ok) {
        setOpen(false);
        onSwitched();
      }
    } finally {
      setBusyEmail(null);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setOpen(false);
    onSwitched();
  }

  return (
    <div ref={ref} className="relative no-print">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-sm font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
      >
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-white"
          style={{ backgroundColor: currentUser.avatarColor }}
        >
          {getInitials(currentUser.name)}
        </span>
        <span className="hidden max-w-[120px] truncate sm:inline">
          {currentUser.name}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
          <div className="border-b border-slate-100 px-3 py-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Signed in as
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900">
              {currentUser.name}
            </div>
            <div className="truncate text-xs text-slate-500">
              {currentUser.email}
            </div>
          </div>

          {demoAccounts.length > 0 && (
            <div className="py-1.5">
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Switch demo account
              </div>
              {demoAccounts.map((acc) => {
                const isCurrent = acc.email === currentUser.email;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={isCurrent || busyEmail !== null}
                    onClick={() => switchTo(acc.email)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
                      isCurrent
                        ? "bg-slate-50 text-slate-400"
                        : "text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                      style={{ backgroundColor: acc.avatarColor }}
                    >
                      {getInitials(acc.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {acc.name}
                      </span>
                      <span className="block truncate text-[11px] text-slate-400">
                        {acc.email}
                      </span>
                    </span>
                    {busyEmail === acc.email ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-600" />
                    ) : isCurrent ? (
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        Active
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          <div className="border-t border-slate-100 pt-1">
            <button
              type="button"
              onClick={signOut}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
