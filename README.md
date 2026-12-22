# AjaiaDocs — Lightweight Collaborative Document Editor

Built by **Faraz Hussain** (`farazhussain5000@gmail.com`) for the **Ajaia LLC — AI-Native Full Stack Product Engineer** take-home assignment.

**AjaiaDocs** is a focused, Google-Docs-inspired internal productivity app supporting rich-text creation & editing, file import (`.txt`, `.md`, `.docx`), role-based document sharing (`Owner` / `Editor` / `Viewer`), Markdown/HTML/PDF export, PostgreSQL persistence, and automated unit tests.

## Live Deployment

- **Live URL:** https://ajaia-docs-theta-ten.vercel.app
- **Health Check:** https://ajaia-docs-theta-ten.vercel.app/api/health
- **GitHub Repository:** https://github.com/asteroidcrib729/ajaia-docs

## Demo Accounts (One-Click on Login & Header Switcher)

| Name | Email | Password | Seeded Experience |
| :--- | :--- | :--- | :--- |
| **Alice Chen** | `alice@ajaia.demo` | `demo1234` | Owns *Q1 Product Strategy Brief* (shared w/ Bob & Carol) + *Engineering Onboarding Checklist* (private); Viewer on Bob's doc |
| **Bob Patel** | `bob@ajaia.demo` | `demo1234` | Owns *Client Discovery Notes* (shared w/ Alice as Viewer); Editor on Alice's strategy brief |
| **Carol Reyes** | `carol@ajaia.demo` | `demo1234` | Viewer (read-only) on Alice's strategy brief |

You can also register any new account via **Create Account** on the login page.

## Core Features

1. **Document Creation & Rich-Text Editing**
   - Create, rename (inline title editing), auto-save (`1.2s` debounce) + manual Save, reopen, and delete documents.
   - Tiptap/ProseMirror rich-text toolbar: **Undo / Redo**, **Normal / Heading 1 / Heading 2 / Heading 3**, **Bold**, *Italic*, <u>Underline</u>, **Bulleted list**, **Numbered list**, **Clear formatting**, and live word count.
   - Unsaved-changes guard (`beforeunload`) and inline save state indicator (`Saved`, `Saving...`, `Unsaved changes`, `Error`).
2. **File Upload / Import**
   - Upload **`.txt`**, **`.md`**, or **`.docx`** files (max **5 MB**) via drag-and-drop or file picker to create a brand-new editable document.
   - **Supported formats explicitly enforced** on both client and server (`src/lib/file-import.ts`):
     - `.txt` — converted to escaped HTML paragraphs
     - `.md` — parsed with `marked` into rich HTML
     - `.docx` — converted with `mammoth` into rich HTML
   - All imported and edited HTML is **sanitized server-side** with `sanitize-html` (strips `<script>`, `onerror`, `javascript:` URLs, etc.).
   - Clear error messages for unsupported extensions, empty files, or oversized files.
3. **Sharing & Role-Based Access Control**
   - Clear distinction between **My Documents (Owned)** and **Shared with Me** sections on the dashboard.
   - Document owner can invite collaborators by email (with quick-pick buttons for demo users), change role (**Editor** vs. **Viewer**), or **revoke access**.
   - Backend enforces access roles on every endpoint (`401` unauthenticated, `403` forbidden):
     - `OWNER`: view, edit, rename, export, manage shares, delete
     - `EDITOR`: view, edit, rename, export
     - `VIEWER`: read-only view & export (toolbar hidden, `PATCH` returns `403`)
4. **Persistence & Export**
   - PostgreSQL via **Prisma ORM** (`User`, `Document`, `DocumentShare` models with cascade delete and composite unique share constraint).
   - Automatic idempotent demo seeding on first visit if database is empty.
   - Bonus export menu: **Markdown (`.md`)**, **HTML (`.html`)**, and **Print / Save PDF**.

## Local Setup & Run Instructions

### Prerequisites
- Node.js `20+` (developed on `v24.21.0`)
- npm `10+`
- PostgreSQL database (local Postgres, Prisma Postgres, Neon, or Supabase)

### Steps
```bash
cd ajaia-docs
npm install
cp .env.example .env
# Edit .env and set DATABASE_URL, DIRECT_URL, and SESSION_SECRET
npm run db:setup      # generates Prisma client, pushes schema, seeds demo accounts & docs
npm run dev           # starts at http://localhost:3000
```

### Verification Commands
```bash
npm test              # runs Vitest unit tests (auth, permissions, file import, XSS, export)
npm run typecheck     # runs tsc --noEmit
npm run build         # generates Prisma client and builds production Next.js bundle
```

## Project Structure
```text
ajaia-docs/
├── prisma/
│   ├── schema.prisma         # User, Document, DocumentShare schema
│   └── seed.ts               # Idempotent demo data seed script
├── src/
│   ├── app/
│   │   ├── api/              # REST endpoints (auth, documents, import, shares, export, health)
│   │   ├── documents/[id]/   # Rich-text editor route
│   │   ├── globals.css       # Tailwind v4 + ProseMirror document styles + print CSS
│   │   ├── layout.tsx        # Root layout + Inter font
│   │   └── page.tsx          # Login / Workspace Dashboard route
│   ├── components/           # AuthView, DashboardClient, DocumentEditorClient, ShareModal, ImportModal, AccountSwitcher
│   └── lib/                  # prisma, auth, auth-crypto, permissions, file-import, validators, export, types
└── tests/
    └── core.test.ts          # Vitest suite covering auth, RBAC, import conversion, XSS, export
```
