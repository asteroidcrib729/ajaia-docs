"use client";

import { useState } from "react";
import { ArrowRight, Lock, Mail, User as UserIcon, Sparkles } from "lucide-react";
import type { UserDTO } from "@/lib/types";
import { getInitials } from "@/lib/types";
import { BrandLogo } from "./BrandLogo";

interface AuthViewProps {
  demoAccounts: UserDTO[];
  onAuthenticated: () => void;
}

export function AuthView({ demoAccounts, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login" ? { email, password } : { name, email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      onAuthenticated();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function quickSignIn(demoEmail: string) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: demoEmail, password: "demo1234" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Demo sign-in failed.");
        return;
      }
      onAuthenticated();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-[440px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandLogo />
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#0b2545]">
            Lightweight collaborative docs
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Create, format, import <code className="rounded bg-slate-200/70 px-1 py-0.5 text-xs">.txt</code>,{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-xs">.md</code>, or{" "}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-xs">.docx</code> files, and share with clear Viewer/Editor roles.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-md py-1.5 transition ${
                mode === "login"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-md py-1.5 transition ${
                mode === "signup"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={submitForm} className="space-y-3.5">
            {mode === "signup" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Full name
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Lee"
                    className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alice@ajaia.demo"
                  className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "At least 6 characters" : "••••••••"}
                  className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0b2545] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#133863] disabled:opacity-60"
            >
              {busy
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {demoAccounts.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                One-click reviewer demo accounts{" "}
                <span className="font-normal text-slate-400">(pw: demo1234)</span>
              </div>
              <div className="space-y-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={busy}
                    onClick={() => quickSignIn(acc.email)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition hover:border-blue-300 hover:bg-blue-50/60 disabled:opacity-60"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ backgroundColor: acc.avatarColor }}
                      >
                        {getInitials(acc.name)}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-slate-800">
                          {acc.name}
                        </div>
                        <div className="text-xs text-slate-500">{acc.email}</div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-blue-700">
                      Sign in →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
