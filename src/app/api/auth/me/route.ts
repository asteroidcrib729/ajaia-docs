import { NextResponse } from "next/server";
import { ensureDemoData, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await ensureDemoData();
    const user = await getCurrentUser();
    const demoAccounts = await prisma.user.findMany({
      where: {
        email: {
          in: ["alice@ajaia.demo", "bob@ajaia.demo", "carol@ajaia.demo"],
        },
      },
      orderBy: { email: "asc" },
      select: { id: true, name: true, email: true, avatarColor: true },
    });
    return NextResponse.json({ user, demoAccounts });
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json(
      { error: "Unable to load session." },
      { status: 500 }
    );
  }
}
