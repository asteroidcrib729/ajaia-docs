import { NextResponse } from "next/server";
import { ensureDemoData, setSessionCookie } from "@/lib/auth";
import { hashPassword } from "@/lib/auth-crypto";
import { prisma } from "@/lib/prisma";
import { signupSchema } from "@/lib/validators";

const AVATAR_COLORS = ["#1d4ed8", "#0f766e", "#7c3aed", "#b45309", "#be123c", "#0369a1"];

export async function POST(req: Request) {
  try {
    await ensureDemoData();
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash: hashPassword(parsed.data.password),
        avatarColor: color,
      },
      select: { id: true, email: true, name: true, avatarColor: true },
    });

    await setSessionCookie(user.id, user.email);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("POST /api/auth/signup error:", err);
    return NextResponse.json({ error: "Signup failed." }, { status: 500 });
  }
}
