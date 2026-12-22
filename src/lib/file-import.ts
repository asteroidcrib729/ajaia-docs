import path from "node:path";
import mammoth from "mammoth";
import { marked } from "marked";

export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number];

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TAGS = new Set([
  "h1",
  "h2",
  "h3",
  "h4",
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "blockquote",
  "code",
  "pre",
  "hr",
  "a",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);

const VOID_TAGS = new Set(["br", "hr"]);

const STRIP_BLOCK_RE =
  /<\s*(script|style|iframe|object|embed|svg|math|noscript|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

const STRIP_SELF_CLOSING_DANGEROUS_RE =
  /<\s*(script|style|iframe|object|embed|svg|math|link|meta|base|form|input|button)\b[^>]*\/?>/gi;

function sanitizeHref(rawAttrs: string): string | null {
  const match = rawAttrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
  if (!match) return null;
  const candidate = (match[1] ?? match[2] ?? match[3] ?? "").trim();
  const normalized = candidate.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
  if (
    normalized.startsWith("http://") ||
    normalized.startsWith("https://") ||
    normalized.startsWith("mailto:")
  ) {
    return candidate.replaceAll('"', "&quot;");
  }
  return null;
}

/**
 * Zero-dependency allowlist HTML sanitizer.
 * Removes executable/embedded element blocks and strips all attributes except
 * safe http/https/mailto href links on <a> tags. Avoids CJS/ESM incompatibilities
 * seen with sanitize-html/htmlparser2 in serverless Node runtimes.
 */
export function sanitizeDocumentHtml(rawHtml: string): string {
  if (!rawHtml) return "";

  let cleaned = rawHtml
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(STRIP_BLOCK_RE, "")
    .replace(STRIP_SELF_CLOSING_DANGEROUS_RE, "");

  cleaned = cleaned.replace(
    /<\s*(\/?)\s*([a-zA-Z0-9-]+)([^>]*)>/g,
    (_full, slash: string, rawTag: string, attrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      if (slash) return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
      if (VOID_TAGS.has(tag)) return `<${tag} />`;
      if (tag === "a") {
        const href = sanitizeHref(attrs || "");
        if (!href) return "<a>";
        return `<a href="${href}" target="_blank" rel="noopener noreferrer nofollow">`;
      }
      return `<${tag}>`;
    }
  );

  return cleaned.trim();
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function plainTextToHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return "<p></p>";
  const blocks = normalized.split(/\n{2,}/);
  return blocks
    .map((block) => `<p>${escapeHtml(block).replaceAll("\n", "<br />")}</p>`)
    .join("\n");
}

export function validateUploadMeta(fileName: string, byteSize: number): SupportedExtension {
  const ext = path.extname(fileName || "").toLowerCase();
  if (!(SUPPORTED_EXTENSIONS as readonly string[]).includes(ext)) {
    throw new Error(
      `Unsupported file type "${ext || "unknown"}". Please upload a .txt, .md, or .docx file.`
    );
  }
  if (byteSize <= 0) {
    throw new Error("The uploaded file is empty.");
  }
  if (byteSize > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 5 MB upload limit.");
  }
  return ext as SupportedExtension;
}

export function deriveTitleFromFilename(fileName: string): string {
  const base = path.basename(fileName, path.extname(fileName));
  const cleaned = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 120) || "Imported Document";
}

export async function convertUploadedFileToHtml(
  fileName: string,
  buffer: Buffer
): Promise<{ title: string; contentHtml: string; extension: SupportedExtension }> {
  const extension = validateUploadMeta(fileName, buffer.byteLength);
  let rawHtml = "<p></p>";

  if (extension === ".txt") {
    rawHtml = plainTextToHtml(buffer.toString("utf8"));
  } else if (extension === ".md") {
    const markdown = buffer.toString("utf8");
    const parsed = await marked.parse(markdown, { async: true });
    rawHtml = typeof parsed === "string" ? parsed : "<p></p>";
  } else if (extension === ".docx") {
    const result = await mammoth.convertToHtml({ buffer });
    rawHtml = result.value || "<p></p>";
  }

  const sanitized = sanitizeDocumentHtml(rawHtml).trim() || "<p></p>";
  return {
    title: deriveTitleFromFilename(fileName),
    contentHtml: sanitized,
    extension,
  };
}
