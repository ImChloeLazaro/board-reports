<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# board-report — Agent Guide

## Commands

| Action | Command |
|--------|---------|
| Dev server | `npm run dev` |
| Lint | `npm run lint` |
| Build | `npm run build` |
| Prisma generate | `npx prisma generate` |

No test or typecheck commands exist. Run `npm run lint` to verify changes.

## Framework & Toolchain

- **Next.js 16.2.5** — `searchParams` on page components is a `Promise`, must be `await`ed.
- **Tailwind CSS v4** — PostCSS uses `@tailwindcss/postcss`. No `tailwind.config.js`; theme defined via `@theme inline` in `app/globals.css` (oklch color space).
- **shadcn/ui 4.x** "radix-vega" style — config at `components.json`. Components use `data-slot` attributes.
- **Package manager**: pnpm (lockfile `pnpm-lock.yaml`). `pnpm-workspace.yaml` allows builds for `@prisma/engines`, `prisma`, `sharp`.
- **Charts**: `recharts` 3.8.0. Icons: `lucide-react`.

## Radix UI

Uses the monolithic `radix-ui` package, **not** `@radix-ui/*` scoped packages.

```jsx
import { Slot } from "radix-ui"          // correct
import * as Dialog from "@radix-ui/dialog" // WRONG — not installed
```

Missing primitives (no `Select`, `Label`, `RadioGroup` in the project). Use native HTML styled with Tailwind.

## Project Structure

```
app/
  page.jsx                         — Auth check → redirects to /sign-in or /dashboard
  layout.jsx                       — Root layout (Geist + Inter fonts)
  (auth)/
    sign-in/page.jsx               — Google + Microsoft Entra ID login
    sign-up/page.jsx               — EMPTY FILE (wip)
  (overview)/                      — Layout: SidebarProvider + AppSidebar + NavigationHeader
    dashboard/page.jsx
    profit-loss/page.jsx           — Queries Prisma directly
    users/page.jsx                 — Mock data, search + pagination demo
  settings/
    layout.jsx                     — Same sidebar layout as (overview)
    roles/page.jsx                 — Role management (search, pagination, edit dialog)
  api/auth/[...nextauth]/route.js  — NextAuth route handler
```

## Auth (next-auth v5)

- **Strategy**: `database` sessions with `@auth/prisma-adapter`.
- **Providers**: Google + Microsoft Entra ID. `allowDangerousEmailAccountLinking: true` on all.
- **Sign-out server action**: `actions/auth.js` (top-level `actions/`, not `lib/actions/`).
- **User edit server action**: `lib/actions/user.js` — exports `updateUserAccess`.

## Prisma & Database

- **Generator**: `prisma-client` (provider in schema), output to `lib/generated/prisma/` (gitignored).
- **Import**: `import { PrismaClient } from "./generated/prisma/client"` (from `lib/db.js`).
- **Adapter**: `@prisma/adapter-pg` (Neon Postgres via `DATABASE_URL`).
- **Singleton**: `lib/db.js` exports a cached `PrismaClient` instance.
- **The `@prisma/client` npm package is also installed** but the real generated client lives at `lib/generated/prisma/`.

## Key Patterns

- URL-based state: `<Search>` writes `?search=`, `<PaginationNav>` writes `?page=` — server components read via `await searchParams`.
- Client components use `useSearchParams`, `usePathname`, `useRouter` from `next/navigation`.
- Server actions use `"use server"` at file top (not inline).
- Two layout groups (`(overview)` and `settings`) each wrap content in `SidebarProvider + AppSidebar + NavigationHeader`.

## Environment

Keys in `.env` (gitignored but contains real-looking values — do not commit): `AUTH_SECRET`, `AUTH_GOOGLE_ID/SECRET`, `AUTH_MICROSOFT_ENTRA_ID_ID/SECRET/ISSUER`, `AUTH_TRUST_HOST`, `AUTH_URL`, `DATABASE_URL`, `NODE_ENV`.

## Import Aliases

`jsconfig.json` maps `@/*` to project root.

## Known Issues

- `hooks/use-mobile.js` has a pre-existing lint error (setState called synchronously in effect). Do not reintroduce.
- Generated Prisma files produce `unused eslint-disable` warnings — ignore them.
- `prototype/` directory contains reference docs (DOCX/JSON/HTML) for the board report domain — not build artifacts.
