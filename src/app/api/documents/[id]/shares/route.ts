import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canManageShares, resolveAccessRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { shareDocumentSchema } from "@/lib/validators";

export async function POST(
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
      ownerId: true,
      shares: { select: { userId: true, role: true } },
    },
  });

  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const accessRole = resolveAccessRole(doc, user.id);
  if (!canManageShares(accessRole)) {
    return NextResponse.json(
      { error: "Only the document owner can manage sharing." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = shareDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid share request." },
      { status: 400 }
    );
  }

  if (parsed.data.email === user.email.toLowerCase()) {
    return NextResponse.json(
      { error: "You already own this document." },
      { status: 400 }
    );
  }

  const targetUser = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, name: true, email: true, avatarColor: true },
  });

  if (!targetUser) {
    return NextResponse.json(
      { error: `No account found for ${parsed.data.email}. Have them sign up or pick a demo collaborator.` },
      { status: 404 }
    );
  }

  const share = await prisma.documentShare.upsert({
    where: {
      documentId_userId: { documentId: id, userId: targetUser.id },
    },
    update: { role: parsed.data.role },
    create: {
      documentId: id,
      userId: targetUser.id,
      role: parsed.data.role,
    },
    select: {
      id: true,
      userId: true,
      role: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, avatarColor: true } },
    },
  });

  return NextResponse.json({ share }, { status: 201 });
}

export async function DELETE(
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
      ownerId: true,
      shares: { select: { userId: true, role: true } },
    },
  });

  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const accessRole = resolveAccessRole(doc, user.id);
  if (!canManageShares(accessRole)) {
    return NextResponse.json(
      { error: "Only the document owner can revoke access." },
      { status: 403 }
    );
  }

  const url = new URL(req.url);
  const userId = url.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json(
      { error: "Missing userId query parameter." },
      { status: 400 }
    );
  }

  await prisma.documentShare.deleteMany({
    where: { documentId: id, userId },
  });

  return NextResponse.json({ ok: true });
}
