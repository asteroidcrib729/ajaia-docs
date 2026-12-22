import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { htmlToMarkdown } from "@/lib/export";
import { canViewDocument, resolveAccessRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

function safeFileSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "document"
  );
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const doc = await prisma.document.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      contentHtml: true,
      ownerId: true,
      shares: { select: { userId: true, role: true } },
    },
  });

  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const role = resolveAccessRole(doc, user.id);
  if (!canViewDocument(role)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "html" ? "html" : "md";
  const slug = safeFileSlug(doc.title);

  if (format === "html") {
    const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${doc.title.replaceAll("<", "&lt;")}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 24px; color: #0f172a; line-height: 1.65; }
  h1 { font-size: 2rem; margin: 0 0 0.6em; }
  h2 { font-size: 1.4rem; margin: 1.2em 0 0.45em; }
  h3 { font-size: 1.15rem; margin: 1em 0 0.35em; }
  code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
  pre { background: #0f172a; color: #f8fafc; padding: 14px; border-radius: 8px; overflow-x: auto; }
  blockquote { border-left: 3px solid #cbd5e1; margin: 1em 0; padding: 0 1em; color: #475569; }
</style>
</head>
<body>
${doc.contentHtml}
</body>
</html>`;
    return new NextResponse(htmlDoc, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}.html"`,
      },
    });
  }

  const md = htmlToMarkdown(doc.title, doc.contentHtml);
  return new NextResponse(md, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.md"`,
    },
  });
}
