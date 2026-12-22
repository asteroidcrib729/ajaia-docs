import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeDocumentHtml } from "@/lib/file-import";
import {
  canDeleteDocument,
  canEditDocument,
  canViewDocument,
  resolveAccessRole,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { updateDocumentSchema } from "@/lib/validators";

async function loadDocumentWithShares(id: string) {
  return prisma.document.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      contentHtml: true,
      sourceFileName: true,
      sourceFileType: true,
      ownerId: true,
      createdAt: true,
      updatedAt: true,
      owner: { select: { id: true, name: true, email: true, avatarColor: true } },
      shares: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          userId: true,
          role: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, avatarColor: true } },
        },
      },
    },
  });
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const doc = await loadDocumentWithShares(id);
  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const accessRole = resolveAccessRole(doc, user.id);
  if (!canViewDocument(accessRole)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  return NextResponse.json({ document: { ...doc, accessRole } });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.document.findUnique({
    where: { id },
    select: {
      id: true,
      ownerId: true,
      shares: { select: { userId: true, role: true } },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const accessRole = resolveAccessRole(existing, user.id);
  if (!canEditDocument(accessRole)) {
    return NextResponse.json(
      { error: "You have view-only access to this document." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = updateDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const data: { title?: string; contentHtml?: string } = {};
  if (parsed.data.title !== undefined) {
    data.title = parsed.data.title;
  }
  if (parsed.data.contentHtml !== undefined) {
    data.contentHtml = sanitizeDocumentHtml(parsed.data.contentHtml) || "<p></p>";
  }

  const updated = await prisma.document.update({
    where: { id },
    data,
    select: {
      id: true,
      title: true,
      contentHtml: true,
      sourceFileName: true,
      sourceFileType: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ document: { ...updated, accessRole } });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.document.findUnique({
    where: { id },
    select: {
      id: true,
      ownerId: true,
      shares: { select: { userId: true, role: true } },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const accessRole = resolveAccessRole(existing, user.id);
  if (!canDeleteDocument(accessRole)) {
    return NextResponse.json(
      { error: "Only the document owner can delete this document." },
      { status: 403 }
    );
  }

  await prisma.document.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
