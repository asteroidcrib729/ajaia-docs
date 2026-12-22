import { PrismaClient, ShareRole } from "@prisma/client";
import { hashPassword } from "../src/lib/auth-crypto";

const prisma = new PrismaClient();

export const DEMO_USERS = [
  {
    email: "alice@ajaia.demo",
    name: "Alice Chen",
    password: "demo1234",
    avatarColor: "#1d4ed8",
  },
  {
    email: "bob@ajaia.demo",
    name: "Bob Patel",
    password: "demo1234",
    avatarColor: "#0f766e",
  },
  {
    email: "carol@ajaia.demo",
    name: "Carol Reyes",
    password: "demo1234",
    avatarColor: "#7c3aed",
  },
] as const;

async function main() {
  const usersByEmail = new Map<string, { id: string; email: string }>();

  for (const u of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, avatarColor: u.avatarColor },
      create: {
        email: u.email,
        name: u.name,
        passwordHash: hashPassword(u.password),
        avatarColor: u.avatarColor,
      },
      select: { id: true, email: true },
    });
    usersByEmail.set(u.email, user);
  }

  const alice = usersByEmail.get("alice@ajaia.demo")!;
  const bob = usersByEmail.get("bob@ajaia.demo")!;
  const carol = usersByEmail.get("carol@ajaia.demo")!;

  const existingDocs = await prisma.document.count();
  if (existingDocs === 0) {
    const doc1 = await prisma.document.create({
      data: {
        title: "Q1 Product Strategy Brief",
        ownerId: alice.id,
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
        { documentId: doc1.id, userId: bob.id, role: ShareRole.EDITOR },
        { documentId: doc1.id, userId: carol.id, role: ShareRole.VIEWER },
      ],
      skipDuplicates: true,
    });

    await prisma.document.create({
      data: {
        title: "Engineering Onboarding Checklist",
        ownerId: alice.id,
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
        ownerId: bob.id,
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
        userId: alice.id,
        role: ShareRole.VIEWER,
      },
    });

    console.log("Seeded 3 demo users and 3 sample documents.");
  } else {
    console.log(`Database already has ${existingDocs} documents; ensured demo users exist.`);
  }
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
