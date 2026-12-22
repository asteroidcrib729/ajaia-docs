"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import {
  ArrowLeft,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Undo2,
  Redo2,
  RemoveFormatting,
  Share2,
  Save,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  Printer,
} from "lucide-react";
import type { DocumentDetailDTO, ShareDTO, UserDTO } from "@/lib/types";
import { AccountSwitcher } from "./AccountSwitcher";
import { ShareModal } from "./ShareModal";

type SaveState = "saved" | "saving" | "unsaved" | "error";

export function DocumentEditorClient({ documentId }: { documentId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [user, setUser] = useState<UserDTO | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<UserDTO[]>([]);
  const [doc, setDoc] = useState<DocumentDetailDTO | null>(null);
  const [title, setTitle] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [wordCount, setWordCount] = useState(0);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestTitleRef = useRef(title);
  const latestHtmlRef = useRef("");
  const docRef = useRef<DocumentDetailDTO | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const isHydratingRef = useRef(true);

  latestTitleRef.current = title;
  docRef.current = doc;

  const canEdit = doc ? doc.accessRole === "OWNER" || doc.accessRole === "EDITOR" : false;
  const isOwner = doc ? doc.accessRole === "OWNER" : false;

  const persist = useCallback(
    async (nextTitle: string, nextHtml: string) => {
      const current = docRef.current;
      if (!current || current.accessRole === "VIEWER") return;

      const trimmedTitle = nextTitle.trim() || "Untitled Document";
      setSaveState("saving");
      setSaveError(null);
      try {
        const res = await fetch(`/api/documents/${documentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmedTitle, contentHtml: nextHtml }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSaveState("error");
          setSaveError(data.error || "Failed to save changes.");
          return;
        }
        setSaveState("saved");
        setDoc((prev) =>
          prev
            ? {
                ...prev,
                title: data.document.title,
                updatedAt: data.document.updatedAt,
              }
            : prev
        );
      } catch {
        setSaveState("error");
        setSaveError("Network error while saving.");
      }
    },
    [documentId]
  );

  const scheduleAutosave = useCallback(
    (nextTitle: string, nextHtml: string) => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      setSaveState("unsaved");
      autosaveTimerRef.current = setTimeout(() => {
        persist(nextTitle, nextHtml);
      }, 1200);
    },
    [persist]
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      Placeholder.configure({
        placeholder: "Start writing your document...",
      }),
    ],
    content: "<p></p>",
    editable: canEdit,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      latestHtmlRef.current = html;
      const text = ed.getText().trim();
      setWordCount(text ? text.split(/\s+/).length : 0);
      if (isHydratingRef.current) return;
      if (docRef.current && docRef.current.accessRole !== "VIEWER") {
        scheduleAutosave(latestTitleRef.current, html);
      }
    },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      const meData = await meRes.json();
      setDemoAccounts(meData.demoAccounts || []);
      if (!meData.user) {
        router.push("/");
        return;
      }
      setUser(meData.user);

      const res = await fetch(`/api/documents/${documentId}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error || "Document could not be loaded.");
        return;
      }
      setDoc(data.document);
      setTitle(data.document.title);
      latestTitleRef.current = data.document.title;
      latestHtmlRef.current = data.document.contentHtml;
      setSaveState("saved");
    } catch {
      setLoadError("Network error while loading document.");
    } finally {
      setLoading(false);
    }
  }, [documentId, router]);

  useEffect(() => {
    loadData();
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [loadData]);

  useEffect(() => {
    if (!editor || !doc) return;
    isHydratingRef.current = true;
    editor.setEditable(doc.accessRole === "OWNER" || doc.accessRole === "EDITOR");
    if (editor.getHTML() !== doc.contentHtml) {
      editor.commands.setContent(doc.contentHtml, false);
    }
    const text = editor.getText().trim();
    setWordCount(text ? text.split(/\s+/).length : 0);
    setSaveState("saved");
    const t = setTimeout(() => {
      isHydratingRef.current = false;
    }, 150);
    return () => clearTimeout(t);
  }, [editor, doc]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (saveState === "unsaved" || saveState === "saving") {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveState]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setShowExport(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Opening document...
        </div>
      </div>
    );
  }

  if (loadError || !doc || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-4 text-lg font-bold text-slate-900">
            {loadError || "Document unavailable"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Make sure you are signed in with an account that owns or has access to
            this document.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg bg-[#0b2545] px-4 py-2 text-sm font-semibold text-white hover:bg-[#133863]"
            >
              Back to Workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const headingValue = editor?.isActive("heading", { level: 1 })
    ? "1"
    : editor?.isActive("heading", { level: 2 })
    ? "2"
    : editor?.isActive("heading", { level: 3 })
    ? "3"
    : "0";

  function handleHeadingChange(val: string) {
    if (!editor) return;
    if (val === "0") editor.chain().focus().setParagraph().run();
    else {
      const level = Number(val) as 1 | 2 | 3;
      editor.chain().focus().toggleHeading({ level }).run();
    }
  }

  function ToolbarButton({
    active,
    disabled,
    title: btnTitle,
    onClick,
    children,
  }: {
    active?: boolean;
    disabled?: boolean;
    title: string;
    onClick: () => void;
    children: React.ReactNode;
  }) {
    return (
      <button
        type="button"
        title={btnTitle}
        disabled={disabled}
        onClick={onClick}
        className={`flex h-8 w-8 items-center justify-center rounded-md transition ${
          active
            ? "bg-blue-100 text-blue-800"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        } disabled:opacity-40`}
      >
        {children}
      </button>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100/70">
      {/* Top Document Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link
              href="/"
              title="Back to Documents"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {canEdit ? (
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      const next = e.target.value;
                      setTitle(next);
                      latestTitleRef.current = next;
                      scheduleAutosave(next, latestHtmlRef.current);
                    }}
                    onBlur={() => {
                      if (autosaveTimerRef.current) {
                        clearTimeout(autosaveTimerRef.current);
                      }
                      persist(latestTitleRef.current, latestHtmlRef.current);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    aria-label="Document title"
                    className="w-full max-w-md truncate rounded-md border border-transparent px-1.5 py-0.5 text-[15px] font-semibold text-[#0b2545] outline-none hover:border-slate-200 focus:border-blue-400 focus:bg-slate-50"
                  />
                ) : (
                  <span className="truncate px-1.5 text-[15px] font-semibold text-[#0b2545]">
                    {title}
                  </span>
                )}

                <span
                  className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase sm:inline ${
                    doc.accessRole === "OWNER"
                      ? "bg-[#0b2545]/10 text-[#0b2545]"
                      : doc.accessRole === "EDITOR"
                      ? "bg-teal-50 text-teal-700 ring-1 ring-teal-200/70"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {doc.accessRole === "VIEWER" ? "Viewer · Read Only" : doc.accessRole}
                </span>
              </div>

              <div className="flex items-center gap-2 px-1.5 text-[11px] text-slate-400">
                {canEdit ? (
                  saveState === "saving" ? (
                    <span className="inline-flex items-center gap-1 text-blue-600">
                      <Loader2 className="h-3 w-3 animate-spin" /> Saving...
                    </span>
                  ) : saveState === "unsaved" ? (
                    <span className="text-amber-600">Unsaved changes</span>
                  ) : saveState === "error" ? (
                    <span className="inline-flex items-center gap-1 text-rose-600">
                      <AlertCircle className="h-3 w-3" /> {saveError || "Save failed"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-emerald-600">
                      <CheckCircle2 className="h-3 w-3" /> Saved
                    </span>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Lock className="h-3 w-3" /> Shared by {doc.owner.name} (view only)
                  </span>
                )}
                {doc.sourceFileName && (
                  <span className="hidden truncate sm:inline">
                    · Imported from {doc.sourceFileName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
                  persist(latestTitleRef.current, latestHtmlRef.current);
                }}
                disabled={saveState === "saving"}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:flex"
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </button>
            )}

            <div ref={exportRef} className="relative">
              <button
                type="button"
                onClick={() => setShowExport((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>
              {showExport && (
                <div className="absolute right-0 z-40 mt-1.5 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                  <a
                    href={`/api/documents/${doc.id}/export?format=md`}
                    onClick={() => setShowExport(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-slate-400" />
                    Markdown (.md)
                  </a>
                  <a
                    href={`/api/documents/${doc.id}/export?format=html`}
                    onClick={() => setShowExport(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-slate-400" />
                    HTML (.html)
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExport(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-400" />
                    Print / Save PDF
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowShare(true)}
              className="flex items-center gap-1.5 rounded-lg bg-[#0b2545] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#133863]"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>

            <AccountSwitcher
              currentUser={user}
              demoAccounts={demoAccounts}
              onSwitched={loadData}
            />
          </div>
        </div>

        {/* Rich Text Formatting Toolbar */}
        {canEdit && editor && (
          <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 sm:px-5">
            <div className="mx-auto flex max-w-[880px] flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <ToolbarButton
                  title="Undo (Ctrl+Z)"
                  disabled={!editor.can().undo()}
                  onClick={() => editor.chain().focus().undo().run()}
                >
                  <Undo2 className="h-4 w-4" />
                </ToolbarButton>
                <ToolbarButton
                  title="Redo (Ctrl+Y)"
                  disabled={!editor.can().redo()}
                  onClick={() => editor.chain().focus().redo().run()}
                >
                  <Redo2 className="h-4 w-4" />
                </ToolbarButton>

                <span className="mx-1 h-5 w-px bg-slate-200" />

                <select
                  aria-label="Text style"
                  value={headingValue}
                  onChange={(e) => handleHeadingChange(e.target.value)}
                  className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-400"
                >
                  <option value="0">Normal text</option>
                  <option value="1">Heading 1</option>
                  <option value="2">Heading 2</option>
                  <option value="3">Heading 3</option>
                </select>

                <span className="mx-1 h-5 w-px bg-slate-200" />

                <ToolbarButton
                  title="Bold (Ctrl+B)"
                  active={editor.isActive("bold")}
                  onClick={() => editor.chain().focus().toggleBold().run()}
                >
                  <Bold className="h-4 w-4" />
                </ToolbarButton>
                <ToolbarButton
                  title="Italic (Ctrl+I)"
                  active={editor.isActive("italic")}
                  onClick={() => editor.chain().focus().toggleItalic().run()}
                >
                  <Italic className="h-4 w-4" />
                </ToolbarButton>
                <ToolbarButton
                  title="Underline (Ctrl+U)"
                  active={editor.isActive("underline")}
                  onClick={() => editor.chain().focus().toggleUnderline().run()}
                >
                  <UnderlineIcon className="h-4 w-4" />
                </ToolbarButton>

                <span className="mx-1 h-5 w-px bg-slate-200" />

                <ToolbarButton
                  title="Bulleted list"
                  active={editor.isActive("bulletList")}
                  onClick={() => editor.chain().focus().toggleBulletList().run()}
                >
                  <List className="h-4 w-4" />
                </ToolbarButton>
                <ToolbarButton
                  title="Numbered list"
                  active={editor.isActive("orderedList")}
                  onClick={() => editor.chain().focus().toggleOrderedList().run()}
                >
                  <ListOrdered className="h-4 w-4" />
                </ToolbarButton>

                <span className="mx-1 h-5 w-px bg-slate-200" />

                <ToolbarButton
                  title="Clear formatting"
                  onClick={() =>
                    editor.chain().focus().unsetAllMarks().clearNodes().run()
                  }
                >
                  <RemoveFormatting className="h-4 w-4" />
                </ToolbarButton>
              </div>

              <span className="text-[11px] font-medium text-slate-400">
                {wordCount} {wordCount === 1 ? "word" : "words"}
              </span>
            </div>
          </div>
        )}
      </header>

      {/* Paper Canvas */}
      <main className="mx-auto w-full max-w-[880px] flex-1 px-4 py-8 sm:px-6">
        {!canEdit && (
          <div className="no-print mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-600 shadow-2xs">
            <Lock className="h-3.5 w-3.5 text-slate-400" />
            You have <strong>view-only access</strong> to this document. Ask{" "}
            {doc.owner.name} for Editor access to make changes.
          </div>
        )}

        <div className="print-sheet ajaia-editor rounded-xl border border-slate-200 bg-white px-8 py-10 shadow-sm sm:px-14 sm:py-12">
          <EditorContent editor={editor} />
        </div>
      </main>

      {showShare && (
        <ShareModal
          documentId={doc.id}
          documentTitle={title}
          owner={doc.owner}
          shares={doc.shares}
          isOwner={isOwner}
          onClose={() => setShowShare(false)}
          onSharesChanged={(next: ShareDTO[]) =>
            setDoc((prev) => (prev ? { ...prev, shares: next } : prev))
          }
        />
      )}
    </div>
  );
}
