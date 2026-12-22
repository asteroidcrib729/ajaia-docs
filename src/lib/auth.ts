import { cookies } from "next/headers";
import { ShareRole } from "@prisma/client";
import { prisma } from "./prisma";
import { hashPassword, signSessionToken, verifySessionToken } from "./auth-crypto";

export const SESSION_COOKIE_NAME = "ajaia_session";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  avatarColor: string;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true, name: true, avatarColor: true },
  });
  return user;
}

export async function setSessionCookie(userId: string, email: string): Promise<void> {
  const token = signSessionToken(userId, email);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

const DEMO_USERS = [
  { email: "alice@ajaia.demo", name: "Alice Chen", password: "demo1234", avatarColor: "#1d4ed8" },
  { email: "bob@ajaia.demo", name: "Bob Patel", password: "demo1234", avatarColor: "#0f766e" },
  { email: "carol@ajaia.demo", name: "Carol Reyes", password: "demo1234", avatarColor: "#7c3aed" },
] as const;

let demoReady = false;

export async function ensureDemoData(): Promise<void> {
  if (demoReady) return;
  const count = await prisma.user.count();
  if (count > 0) {
    demoReady = true;
    return;
  }

  const users = new Map<string, string>();
  for (const u of DEMO_USERS) {
    const created = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        name: u.name,
        passwordHash: hashPassword(u.password),
        avatarColor: u.avatarColor,
      },
      select: { id: true, email: true },
    });
    users.set(created.email, created.id);
  }

  const aliceId = users.get("alice@ajaia.demo")!;
  const bobId = users.get("bob@ajaia.demo")!;
  const carolId = users.get("carol@ajaia.demo")!;

  const docCount = await prisma.document.count();
  if (docCount === 0) {
    const doc1 = await prisma.document.create({
      data: {
        title: "Q1 Product Strategy Brief",
        ownerId: aliceId,
        contentHtml: `<h1>Q1 Product Strategy Brief</h1>
<p><strong>Owner:</strong> Alice Chen &nbsp;|&nbsp; <strong>Status:</strong> Active Draft</p>
<h2>Objectives</h2>
<ul>
  <li>Ship a lightweight internal document workspace for rapid team collaboration.</li>
  <li>Cut weekly status doc turnaround time with clean formatting and file import (<code>.txt</code>, <code>.md</code>, <code>.docx</code>).</li>
  <li>Enforce clear ownership and <strong>Viewer vs. Editor</strong> sharing controls from day one.</li>
</ul>
<h2>Key Milestones</h2>
<ol>
  <li><em>Week 1:</em> Core rich-text editor, rename, and PostgreSQL persistence.</li>
  <li><em>Week 2:</em> File upload conversion pipeline with strict validation &amp; HTML sanitization.</li>
  <li><em>Week 3:</em> Role-based sharing flows, automated tests, and Vercel deployment.</li>
</ol>
<p><u>Note:</u> This document is shared with <strong>Bob Patel (Editor)</strong> and <strong>Carol Reyes (Viewer)</strong> so reviewers can immediately verify role permissions.</p>`,
      },
    });

    await prisma.documentShare.createMany({
      data: [
        { documentId: doc1.id, userId: bobId, role: ShareRole.EDITOR },
        { documentId: doc1.id, userId: carolId, role: ShareRole.VIEWER },
      ],
      skipDuplicates: true,
    });

    await prisma.document.create({
      data: {
        title: "Engineering Onboarding Checklist",
        ownerId: aliceId,
        contentHtml: `<h1>Engineering Onboarding Checklist</h1>
<p>Use this private draft as a starting point for new hires joining the product team.</p>
<ul>
  <li>Clone the repository and configure <code>DATABASE_URL</code> and <code>SESSION_SECRET</code>.</li>
  <li>Run <code>npm run db:setup</code> to push the Prisma schema and seed demo users.</li>
  <li>Verify automated tests pass with <code>npm test</code>.</li>
</ul>
<p><em>Currently private to Alice Chen. Click Share to grant Bob or Carol access.</em></p>`,
      },
    });

    const doc3 = await prisma.document.create({
      data: {
        title: "Client Discovery Notes",
        ownerId: bobId,
        contentHtml: `<h1>Client Discovery Notes</h1>
<p>Summary of initial workflow interviews captured during sprint discovery.</p>
<h2>Top Friction Points</h2>
<ol>
  <li>Teams paste plain-text meeting transcripts into docs manually.</li>
  <li>Hard to distinguish owned drafts from documents shared by teammates.</li>
  <li>Over-engineered toolbars slow down quick writing and review cycles.</li>
</ol>
<p><strong>Next step:</strong> Import the raw <code>.md</code> or <code>.docx</code> transcript directly from the dashboard using <em>Import File</em>.</p>`,
      },
    });

    await prisma.documentShare.create({
      data: {
        documentId: doc3.id,
        userId: aliceId,
        role: ShareRole.VIEWER,
      },
    });
  }

  demoReady = true;
}
