"use client";

import { useState, useRef } from "react";
import { Upload, X, FileUp, AlertCircle } from "lucide-react";

interface ImportModalProps {
  onClose: () => void;
  onImported: (docId: string) => void;
}

export function ImportModal({ onClose, onImported }: ImportModalProps) {
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function pickFile(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (![".txt", ".md", ".docx"].includes(ext)) {
      setSelectedFile(null);
      setError(`Unsupported file type "${ext || "unknown"}". Supported formats: .txt, .md, .docx.`);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSelectedFile(null);
      setError("File exceeds the 5 MB upload limit.");
      return;
    }
    setSelectedFile(file);
  }

  async function handleImport() {
    if (!selectedFile) return;
    setBusy(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await fetch("/api/documents/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Import failed.");
        return;
      }
      onImported(data.document.id);
    } catch {
      setError("Network error during upload. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#0b2545]">Import File</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Convert an existing file into a new editable document.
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

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pickFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-9 text-center transition ${
            dragging
              ? "border-blue-500 bg-blue-50/70"
              : "border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/30"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.md,.docx"
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-blue-600 shadow-xs">
            <FileUp className="h-5 w-5" />
          </div>
          {selectedFile ? (
            <>
              <div className="mt-3 text-sm font-semibold text-slate-900">
                {selectedFile.name}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {(selectedFile.size / 1024).toFixed(1)} KB — click to choose another
              </div>
            </>
          ) : (
            <>
              <div className="mt-3 text-sm font-semibold text-slate-800">
                Drop a file here or click to browse
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Supported formats: <strong>.txt</strong>, <strong>.md</strong>,{" "}
                <strong>.docx</strong> (max 5 MB)
              </div>
            </>
          )}
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          Markdown and Word formatting are converted into rich text and sanitized
          server-side before saving to PostgreSQL.
        </p>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedFile || busy}
            onClick={handleImport}
            className="flex items-center gap-2 rounded-lg bg-[#0b2545] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#133863] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {busy ? "Importing..." : "Create Document"}
          </button>
        </div>
      </div>
    </div>
  );
}
