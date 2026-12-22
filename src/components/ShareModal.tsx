"use client";

import { useState, useEffect } from "react";
import { X, UserPlus, Trash2, Shield, Check } from "lucide-react";
import type { ShareDTO, UserDTO } from "@/lib/types";
import { getInitials } from "@/lib/types";

interface ShareModalProps {
  documentId: string;
  documentTitle: string;
  owner: UserDTO;
  shares: ShareDTO[];
  isOwner: boolean;
  onClose: () => void;
  onSharesChanged: (next: ShareDTO[]) => void;
}

export function ShareModal({
  documentId,
  documentTitle,
  owner,
  shares,
  isOwner,
  onClose,
  onSharesChanged,
}: ShareModalProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"EDITOR" | "VIEWER">("EDITOR");
  const [directory, setDirectory] = useState<UserDTO[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOwner) return;
    fetch("/api/users")
      .then((r) => (r.ok ? r.json() : { users: [] }))
      .then((d) => setDirectory(d.users || []))
      .catch(() => {});
  }, [isOwner]);

  async function addShare(targetEmail: string, targetRole: "EDITOR" | "VIEWER") {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, role: targetRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not share document.");
        return;
      }
      const next = shares.some((s) => s.user.id === data.share.user.id)
        ? shares.map((s) => (s.user.id === data.share.user.id ? data.share : s))
        : [...shares, data.share];
      onSharesChanged(next);
      setEmail("");
    } catch {
      setError("Network error while sharing.");
    } finally {
      setBusy(false);
    }
  }

  async function removeShare(userId: string) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(
        `/api/documents/${documentId}/shares?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not revoke access.");
        return;
      }
      onSharesChanged(shares.filter((s) => s.user.id !== userId));
    } finally {
      setBusy(false);
    }
  }

  const sharedEmails = new Set(shares.map((s) => s.user.email));
  const suggestions = directory.filter((u) => !sharedEmails.has(u.email));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-[#0b2545]">
              Share &ldquo;{documentTitle}&rdquo;
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isOwner
                ? "Grant collaborators Viewer or Editor access."
                : "Only the document owner can change sharing permissions."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isOwner && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (email.trim()) addShare(email.trim(), role);
            }}
            className="mt-5 flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="collaborator@ajaia.demo"
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "EDITOR" | "VIEWER")}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="EDITOR">Editor</option>
              <option value="VIEWER">Viewer</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-[#0b2545] px-4 py-2 text-sm font-semibold text-white hover:bg-[#133863] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              Share
            </button>
          </form>
        )}

        {isOwner && suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-400">Quick add:</span>
            {suggestions.map((u) => (
              <button
                key={u.id}
                type="button"
                disabled={busy}
                onClick={() => addShare(u.email, role)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                + {u.name} ({u.email})
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <Shield className="h-3.5 w-3.5" />
            People with access
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                  style={{ backgroundColor: owner.avatarColor }}
                >
                  {getInitials(owner.name)}
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {owner.name}
                  </div>
                  <div className="text-xs text-slate-500">{owner.email}</div>
                </div>
              </div>
              <span className="rounded-full bg-[#0b2545]/10 px-2.5 py-0.5 text-xs font-semibold text-[#0b2545]">
                Owner
              </span>
            </div>

            {shares.length === 0 ? (
              <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                Private — only the owner can view this document.
              </div>
            ) : (
              shares.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                      style={{ backgroundColor: s.user.avatarColor }}
                    >
                      {getInitials(s.user.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900">
                        {s.user.name}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {s.user.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isOwner ? (
                      <>
                        <select
                          disabled={busy}
                          value={s.role}
                          onChange={(e) =>
                            addShare(
                              s.user.email,
                              e.target.value as "EDITOR" | "VIEWER"
                            )
                          }
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                        >
                          <option value="EDITOR">Editor</option>
                          <option value="VIEWER">Viewer</option>
                        </select>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => removeShare(s.user.id)}
                          title="Revoke access"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.role === "EDITOR"
                            ? "bg-teal-50 text-teal-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.role === "EDITOR" ? "Editor" : "Viewer"}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Link copied
              </>
            ) : (
              "Copy document link"
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-100 px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
