"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FilePlus2,
  Upload,
  Search,
  Trash2,
  Users,
  Lock,
  FileText,
  Clock,
  FolderOpen,
} from "lucide-react";
import type { DocumentSummaryDTO, UserDTO } from "@/lib/types";
import { formatRelativeTime, getInitials } from "@/lib/types";
import { BrandLogo } from "./BrandLogo";
import { AccountSwitcher } from "./AccountSwitcher";
import { AuthView } from "./AuthView";
import { ImportModal } from "./ImportModal";

function RoleBadge({ role }: { role: "OWNER" | "EDITOR" | "VIEWER" }) {
  if (role === "OWNER") {
    return (
      <span className="rounded-full bg-[#0b2545]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0b2545]">
        Owner
      </span>
    );
  }
  if (role === "EDITOR") {
    return (
      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-teal-200/70">
        Editor
      </span>
    );
  }
  return (
    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
      Viewer
    </span>
  );
}

export function DashboardClient() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserDTO | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<UserDTO[]>([]);
  const [owned, setOwned] = useState<DocumentSummaryDTO[]>([]);
  const [shared, setShared] = useState<DocumentSummaryDTO[]>([]);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      const meData = await meRes.json();
      setDemoAccounts(meData.demoAccounts || []);
      if (!meData.user) {
        setUser(null);
        setOwned([]);
        setShared([]);
        return;
      }
      setUser(meData.user);

      const docsRes = await fetch("/api/documents", { cache: "no-store" });
      if (!docsRes.ok) {
        setError("Failed to load documents.");
        return;
      }
      const docsData = await docsRes.json();
      setOwned(docsData.owned || []);
      setShared(docsData.shared || []);
    } catch {
      setError("Network error while loading workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function handleCreateDoc() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Document",
          contentHtml: "<p></p>",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create document.");
        return;
      }
      router.push(`/documents/${data.document.id}`);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(doc: DocumentSummaryDTO, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Delete "${doc.title}"? This action cannot be undone.`)) {
      return;
    }
    const res = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
    if (res.ok) {
      setOwned((prev) => prev.filter((d) => d.id !== doc.id));
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to delete document.");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-500">Loading workspace...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView demoAccounts={demoAccounts} onAuthenticated={loadWorkspace} />
    );
  }

  const q = query.trim().toLowerCase();
  const filteredOwned = q
    ? owned.filter((d) => d.title.toLowerCase().includes(q))
    : owned;
  const filteredShared = q
    ? shared.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.owner.name.toLowerCase().includes(q)
      )
    : shared;

  function renderCard(doc: DocumentSummaryDTO) {
    const isOwner = doc.accessRole === "OWNER";
    return (
      <Link
        key={doc.id}
        href={`/documents/${doc.id}`}
        className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-blue-300 hover:shadow-md"
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <FileText className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-1.5">
              <RoleBadge role={doc.accessRole} />
              {isOwner && (
                <button
                  type="button"
                  onClick={(e) => handleDelete(doc, e)}
                  title="Delete document"
                  className="rounded-lg p-1.5 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <h3 className="mt-4 line-clamp-2 text-[15px] font-semibold text-slate-900 group-hover:text-blue-700">
            {doc.title}
          </h3>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {doc.sourceFileType && (
              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 ring-1 ring-amber-200/70">
                Imported {doc.sourceFileType}
              </span>
            )}
            {isOwner &&
              (doc.shares.length > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  <Users className="h-3 w-3" />
                  Shared ({doc.shares.length})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                  <Lock className="h-3 w-3" />
                  Private
                </span>
              ))}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold text-white"
              style={{ backgroundColor: doc.owner.avatarColor }}
            >
              {getInitials(doc.owner.name)}
            </span>
            <span className="max-w-[130px] truncate">
              {isOwner ? "You" : doc.owner.name}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <Clock className="h-3 w-3" />
            {formatRelativeTime(doc.updatedAt)}
          </div>
        </div>
      </Link>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandLogo />

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm"
            >
              <Upload className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">Import File</span>
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={handleCreateDoc}
              className="flex items-center gap-1.5 rounded-lg bg-[#0b2545] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#133863] disabled:opacity-60 sm:text-sm"
            >
              <FilePlus2 className="h-4 w-4" />
              {creating ? "Creating..." : "New Document"}
            </button>
            <AccountSwitcher
              currentUser={user}
              demoAccounts={demoAccounts}
              onSwitched={loadWorkspace}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0b2545]">
              Documents
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Owned drafts and documents shared with your team. Supports{" "}
              <span className="font-medium text-slate-700">.txt, .md, .docx</span>{" "}
              import (max 5 MB).
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documents..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}

        <section className="mt-8">
          <div className="mb-3 flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-[#0b2545]" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              My Documents ({filteredOwned.length})
            </h2>
          </div>

          {filteredOwned.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-600">
                {q ? "No owned documents match your search." : "You haven't created any documents yet."}
              </p>
              {!q && (
                <button
                  type="button"
                  onClick={handleCreateDoc}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0b2545] px-4 py-2 text-xs font-semibold text-white hover:bg-[#133863]"
                >
                  <FilePlus2 className="h-4 w-4" />
                  Create your first document
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredOwned.map(renderCard)}
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              Shared with Me ({filteredShared.length})
            </h2>
          </div>

          {filteredShared.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm text-slate-500">
                {q
                  ? "No shared documents match your search."
                  : "No teammates have shared a document with you yet. Try switching demo accounts in the top right to see sharing in action."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredShared.map(renderCard)}
            </div>
          )}
        </section>
      </main>

      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImported={(id) => {
            setShowImport(false);
            router.push(`/documents/${id}`);
          }}
        />
      )}
    </div>
  );
}
