import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { convertUploadedFileToHtml } from "@/lib/file-import";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a .txt, .md, or .docx file to upload." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let converted: { title: string; contentHtml: string; extension: string };
    try {
      converted = await convertUploadedFileToHtml(file.name, buffer);
    } catch (validationErr) {
      return NextResponse.json(
        {
          error:
            validationErr instanceof Error
              ? validationErr.message
              : "Invalid file upload.",
        },
        { status: 400 }
      );
    }

    const doc = await prisma.document.create({
      data: {
        title: converted.title,
        contentHtml: converted.contentHtml,
        sourceFileName: file.name,
        sourceFileType: converted.extension,
        ownerId: user.id,
      },
      select: {
        id: true,
        title: true,
        sourceFileName: true,
        sourceFileType: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    console.error("POST /api/documents/import error:", err);
    return NextResponse.json(
      { error: "Failed to parse and import file. Ensure it is a valid .txt, .md, or .docx document." },
      { status: 500 }
    );
  }
}
