# Architecture Note — AjaiaDocs

## Product Scope & Prioritization

Given the 4–6 hour timebox, I optimized for **one complete, reliable, deployable product slice** over shallow coverage of every Google Docs feature:

### Prioritized (Built End to End)
- **Coherent writing flow:** Tiptap/ProseMirror rich-text editor supporting headings (`H1–H3`), bold, italic, underline, bulleted/numbered lists, undo/redo, clear formatting, inline rename, debounced autosave, manual Save, and live word count.
- **Product-relevant file import:** Server-side conversion of `.txt`, `.md`, and `.docx` files (max 5 MB) directly into editable persisted documents with strict validation and HTML sanitization.
- **Meaningful sharing with real backend enforcement:** Distinct `My Documents` vs. `Shared with Me` views, clear Owner/Editor/Viewer roles, invite/role-change/revoke modal, and one-click demo account switching so reviewers can verify permissions without managing multiple browser sessions.
- **Durable cloud persistence:** PostgreSQL via Prisma ORM (not ephemeral `/tmp` files or `localStorage`) so documents and sharing state survive refreshes, serverless cold starts, and cross-session reviews.
- **Security & quality fundamentals:** `scrypt` password hashing with per-user salts, HMAC-SHA256 signed HTTP-only session cookies, `zod` input validation, `sanitize-html` XSS protection on every save/import, centralized pure authorization helpers, and automated Vitest tests.
- **Low-cost high-value stretch:** Markdown (`.md`), HTML (`.html`), and Print/PDF export.

### Intentionally Deprioritized (and Why)
- **Real-time CRDT multiplayer (Yjs / WebSockets):** Adds substantial operational complexity (WebSocket host, presence/cursor state, merge edge cases) that is outside a 4–6 hour MVP and unnecessary to prove product judgment and CRUD/sharing execution.
- **Comments, suggestion mode, and version history:** Valuable next-iteration features, deferred so core editing, import, and RBAC stayed rock-solid.
- **Binary `.doc` / `.pdf` import:** Legacy `.doc` requires fragile native converters; `.pdf` parsing rarely produces clean editable prose. Explicitly restricting import to `.txt`, `.md`, and `.docx` sets honest user expectations and avoids silent layout corruption.
- **Full OAuth / SSO / email invitations:** Replaced with lightweight email/password auth + seeded reviewer accounts + one-click account switcher so reviewers can evaluate sharing flows immediately with zero setup friction.

## System Architecture

```text
Browser (Next.js App Router + React 19 + Tiptap)
    │  REST JSON / Multipart FormData + HttpOnly HMAC Cookie
    ▼
Next.js Route Handlers (Node.js runtime)
    ├── /api/auth/*              (scrypt auth, HMAC session cookie, auto-seed guard)
    ├── /api/documents/*         (CRUD + RBAC enforcement via src/lib/permissions.ts)
    ├── /api/documents/import    (.txt/.md/.docx -> HTML -> sanitize-html)
    ├── /api/documents/[id]/shares (owner-only grant/update/revoke)
    └── /api/documents/[id]/export (HTML -> Markdown / HTML download)
    │
    ▼
Prisma ORM → Managed PostgreSQL (User, Document, DocumentShare)
```

## Key Technical Decisions & Tradeoffs

1. **HTML storage via Tiptap + server-side `sanitize-html`:** Choosing sanitized HTML over ProseMirror JSON simplified `.docx`/`.md`/`.txt` import, `.md`/`.html` export, and human-readable inspection in the DB while preventing stored XSS.
2. **Centralized pure `permissions.ts` & `auth-crypto.ts`:** Extracting auth crypto and RBAC checks into side-effect-free modules keeps API routes thin and makes the highest-risk logic fast and deterministic to unit test without mocking a database.
3. **Demo data bootstrap guard (`ensureDemoData()`):** Ensures a cold deployment against an empty Postgres database automatically populates Alice, Bob, Carol, and sample shared docs on first visit — avoiding broken blank login screens.
4. **Separate `ownerId` + `DocumentShare` join table with `@@unique([documentId, userId])`:** Enforces a single clear owner per document and prevents duplicate share records while allowing atomic upsert when toggling a collaborator between `VIEWER` and `EDITOR`.
5. **Known limitations:** Editing uses last-write-wins autosave (`1.2s` debounce) rather than conflict resolution; concurrent edits from two open tabs could overwrite each other.

## What I Would Build Next (With Another 2–4 Hours)
1. **Document version snapshots** (`DocumentVersion` table saving snapshots on manual save / interval with one-click restore).
2. **Optimistic concurrency control** (`version` integer on `Document` returning `409 Conflict` with a reload prompt if another collaborator saved a newer revision).
3. **Inline commenting** tied to paragraph IDs or text selections.
4. **Playwright E2E smoke test** automating login → create → format → import → share → switch account → verify read-only Viewer state.
