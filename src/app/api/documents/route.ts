import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeDocumentHtml } from "@/lib/file-import";
import { prisma } from "@/lib/prisma";
import { createDocumentSchema } from "@/lib/validators";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [owned, sharedRecords] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        sourceFileName: true,
        sourceFileType: true,
        createdAt: true,
        updatedAt: true,
        owner: { select: { id: true, name: true, email: true, avatarColor: true } },
        shares: {
          select: {
            id: true,
            role: true,
            user: { select: { id: true, name: true, email: true, avatarColor: true } },
          },
        },
      },
    }),
    prisma.documentShare.findMany({
      where: { userId: user.id },
      orderBy: { document: { updatedAt: "desc" } },
      select: {
        role: true,
        document: {
          select: {
            id: true,
            title: true,
            sourceFileName: true,
            sourceFileType: true,
            createdAt: true,
            updatedAt: true,
            owner: { select: { id: true, name: true, email: true, avatarColor: true } },
            shares: {
              select: {
                id: true,
                role: true,
                user: { select: { id: true, name: true, email: true, avatarColor: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    owned: owned.map((doc) => ({ ...doc, accessRole: "OWNER" as const })),
    shared: sharedRecords.map((rec) => ({
      ...rec.document,
      accessRole: rec.role,
    })),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = createDocumentSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid document payload." },
        { status: 400 }
      );
    }

    const sanitized = sanitizeDocumentHtml(parsed.data.contentHtml ?? "<p></p>");
    const doc = await prisma.document.create({
      data: {
        title: parsed.data.title || "Untitled Document",
        contentHtml: sanitized || "<p></p>",
        ownerId: user.id,
      },
      select: {
        id: true,
        title: true,
        contentHtml: true,
        sourceFileName: true,
        sourceFileType: true,
        createdAt: true,
        updatedAt: true,
        ownerId: true,
        owner: { select: { id: true, name: true, email: true, avatarColor: true } },
      },
    });

    return NextResponse.json(
      { document: { ...doc, shares: [], accessRole: "OWNER" } },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/documents error:", err);
    return NextResponse.json(
      { error: "Unable to create document." },
      { status: 500 }
    );
  }
}
