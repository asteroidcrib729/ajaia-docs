# AI-Native Workflow Note — AjaiaDocs

## AI Tools Used
- **Antigravity (AI Coding Agent)** inside VS Code / Windows workspace for planning, scaffolding, writing modular TypeScript/React code, running automated tests, and preparing documentation.
- **Chrome DevTools MCP** (connected browser tooling) for ingesting the live assignment portal instructions and verifying the deployed application visually and functionally end to end.
- **Prisma & Vercel MCP integrations** for provisioning managed PostgreSQL and deploying a live review URL.

## Where AI Materially Sped Up Work
1. **Boilerplate & vertical-slice scaffolding:** Rapidly generated consistent Next.js App Router API routes, Prisma schema, Tailwind v4 styling, and Tiptap editor wiring without losing momentum to repetitive setup.
2. **Security-by-default helpers:** Quickly produced `scrypt` password hashing with timing-safe comparison, HMAC-SHA256 session signing, `zod` schemas, and `sanitize-html` allowlists.
3. **Test & docs authoring:** Accelerated writing focused Vitest unit tests covering auth tampering, RBAC boundaries, and XSS sanitization alongside crisp `ARCHITECTURE.md` and `README.md` deliverables.

## What I Changed, Caught, or Rejected
1. **Rejected ephemeral SQLite on Vercel:** Initial consideration of SQLite for simplicity would break persistence across Vercel serverless cold starts and would undermine the reviewer demo. Switched deliberately to **managed PostgreSQL (Prisma Postgres)** so saved documents and shares genuinely persist.
2. **Pinned Prisma v6 over latest v7 defaults:** Avoided unnecessary driver-adapter complexity under a tight timebox by keeping Prisma 6 with standard `DATABASE_URL` + `DIRECT_URL` configuration.
3. **Scoping & UX restraint:** Intentionally rejected AI-suggested stretch features like real-time WebSocket CRDTs, inline comment threads, and PDF OCR import to keep the build reliable, cohesive, and deeply tested.
4. **Auth cookie & XSS review:** Added `httpOnly`, `sameSite: "lax"`, `secure` in production, and server-side HTML sanitization on *both* file import **and** `PATCH /api/documents/[id]` (not just import!), plus strict `VIEWER` read-only enforcement on the backend rather than relying only on hiding toolbar buttons.
5. **Unrelated open tab filtering:** During portal ingestion, ignored an unrelated Google Drive PDF (`Recording Guidelines - Audio Sound Recording.pdf`) open in the browser rather than mixing irrelevant instructions into the assignment.
6. **Replaced `sanitize-html` after live Vercel runtime failure:** During live E2E testing on Vercel (`nodejs26.x`), `GET /api/documents` returned `500` with `ERR_REQUIRE_ESM` (`sanitize-html` CJS requiring ESM `htmlparser2`). Caught it immediately via Vercel runtime logs and replaced it with a strict zero-dependency allowlist sanitizer in `src/lib/file-import.ts`, keeping all XSS unit tests passing.

## How I Verified Correctness, UX Quality & Reliability
1. **Automated unit tests (`npm test`):** Verified password hashing uniqueness, HMAC token signature/expiry/tamper rejection, `OWNER`/`EDITOR`/`VIEWER`/`NONE` authorization rules, file extension/size validation, `.txt`/`.md` conversion, XSS stripping, and Markdown export.
2. **Static checks (`npm run typecheck` + `npm run build`):** Confirmed clean TypeScript compilation and production Next.js build before deployment.
3. **Live end-to-end verification:** Exercised the actual deployed Vercel URL with a real Postgres database across auth, doc creation, rich-text formatting, rename, refresh persistence, file import, account switching (Alice → Bob → Carol), sharing/revoking, Viewer read-only enforcement, and export.
