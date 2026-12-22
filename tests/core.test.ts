import { describe, expect, it } from "vitest";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth-crypto";
import {
  canDeleteDocument,
  canEditDocument,
  canManageShares,
  canViewDocument,
  resolveAccessRole,
} from "@/lib/permissions";
import {
  convertUploadedFileToHtml,
  deriveTitleFromFilename,
  MAX_UPLOAD_BYTES,
  sanitizeDocumentHtml,
  validateUploadMeta,
} from "@/lib/file-import";
import { htmlToMarkdown } from "@/lib/export";

describe("auth-crypto", () => {
  it("hashes and verifies passwords with unique salts", () => {
    const h1 = hashPassword("demo1234");
    const h2 = hashPassword("demo1234");
    expect(h1).not.toBe(h2);
    expect(verifyPassword("demo1234", h1)).toBe(true);
    expect(verifyPassword("wrongpass", h1)).toBe(false);
    expect(verifyPassword("demo1234", "invalid")).toBe(false);
  });

  it("signs, verifies, and rejects tampered or expired session tokens", () => {
    const secret = "test-secret-key-123";
    const token = signSessionToken("usr_1", "alice@ajaia.demo", secret, 60_000);
    const payload = verifySessionToken(token, secret);
    expect(payload?.userId).toBe("usr_1");
    expect(payload?.email).toBe("alice@ajaia.demo");

    // Wrong secret
    expect(verifySessionToken(token, "wrong-secret")).toBeNull();
    // Tampered payload
    const [, sig] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ userId: "admin", email: "evil@x.com", exp: Date.now() + 60_000 })
    ).toString("base64url");
    expect(verifySessionToken(`${forged}.${sig}`, secret)).toBeNull();
    // Expired
    const expired = signSessionToken("usr_1", "alice@ajaia.demo", secret, -1000);
    expect(verifySessionToken(expired, secret)).toBeNull();
  });
});

describe("permissions", () => {
  const doc = {
    ownerId: "alice",
    shares: [
      { userId: "bob", role: "EDITOR" as const },
      { userId: "carol", role: "VIEWER" as const },
    ],
  };

  it("resolves OWNER, EDITOR, VIEWER, and NONE correctly", () => {
    expect(resolveAccessRole(doc, "alice")).toBe("OWNER");
    expect(resolveAccessRole(doc, "bob")).toBe("EDITOR");
    expect(resolveAccessRole(doc, "carol")).toBe("VIEWER");
    expect(resolveAccessRole(doc, "mallory")).toBe("NONE");
  });

  it("enforces role boundaries on view/edit/share/delete", () => {
    expect(canViewDocument("OWNER")).toBe(true);
    expect(canViewDocument("EDITOR")).toBe(true);
    expect(canViewDocument("VIEWER")).toBe(true);
    expect(canViewDocument("NONE")).toBe(false);

    expect(canEditDocument("OWNER")).toBe(true);
    expect(canEditDocument("EDITOR")).toBe(true);
    expect(canEditDocument("VIEWER")).toBe(false);
    expect(canEditDocument("NONE")).toBe(false);

    expect(canManageShares("OWNER")).toBe(true);
    expect(canManageShares("EDITOR")).toBe(false);
    expect(canManageShares("VIEWER")).toBe(false);

    expect(canDeleteDocument("OWNER")).toBe(true);
    expect(canDeleteDocument("EDITOR")).toBe(false);
  });
});

describe("file-import", () => {
  it("validates allowed extensions and size caps", () => {
    expect(validateUploadMeta("notes.txt", 120)).toBe(".txt");
    expect(validateUploadMeta("ROADMAP.MD", 500)).toBe(".md");
    expect(validateUploadMeta("spec.docx", 2000)).toBe(".docx");

    expect(() => validateUploadMeta("virus.exe", 100)).toThrow(/Unsupported file type/i);
    expect(() => validateUploadMeta("scan.pdf", 100)).toThrow(/Unsupported file type/i);
    expect(() => validateUploadMeta("empty.txt", 0)).toThrow(/empty/i);
    expect(() => validateUploadMeta("huge.md", MAX_UPLOAD_BYTES + 1)).toThrow(/5 MB/i);
  });

  it("derives readable titles from filenames", () => {
    expect(deriveTitleFromFilename("q1_sprint-plan_v2.md")).toBe("q1 sprint plan v2");
  });

  it("converts .txt safely and escapes HTML", async () => {
    const res = await convertUploadedFileToHtml(
      "meeting_notes.txt",
      Buffer.from("Line 1\n<script>alert(1)</script>\n\nParagraph 2")
    );
    expect(res.title).toBe("meeting notes");
    expect(res.contentHtml).toContain("<p>Line 1<br />&lt;script&gt;alert(1)&lt;/script&gt;</p>");
    expect(res.contentHtml).toContain("<p>Paragraph 2</p>");
    expect(res.contentHtml).not.toContain("<script>");
  });

  it("converts .md and strips unsafe XSS tags/attributes", async () => {
    const md = "# Roadmap\n\n- **Bold** item\n\n<img src=x onerror=alert(1)><script>evil()</script>";
    const res = await convertUploadedFileToHtml("roadmap.md", Buffer.from(md));
    expect(res.contentHtml).toContain("<h1>Roadmap</h1>");
    expect(res.contentHtml).toContain("<strong>Bold</strong>");
    expect(res.contentHtml).not.toContain("<script>");
    expect(res.contentHtml).not.toContain("onerror");
  });

  it("sanitizes unsafe javascript: href links", () => {
    const clean = sanitizeDocumentHtml('<a href="javascript:alert(1)">Click</a>');
    expect(clean).not.toContain("javascript:");
  });
});

describe("export", () => {
  it("exports document HTML cleanly to Markdown preserving underline", () => {
    const md = htmlToMarkdown("Strategy", "<p>Hello <strong>team</strong> and <u>reviewers</u></p>");
    expect(md).toContain("# Strategy");
    expect(md).toContain("**team**");
    expect(md).toContain("<u>reviewers</u>");
  });
});
