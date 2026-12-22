import path from "node:path";
import mammoth from "mammoth";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number];

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TAGS = [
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
];

export function sanitizeDocumentHtml(rawHtml: string): string {
  return sanitizeHtml(rawHtml, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "target", "rel"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        rel: "noopener noreferrer nofollow",
        target: "_blank",
      }),
    },
  });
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
