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

No test, typecheck, or build verification commands are defined.

## Framework & Toolchain

- **Next.js 16.2.5** — `searchParams` on page components is a `Promise`, must be `await`ed.
- **Tailwind CSS v4** — PostCSS config uses `@tailwindcss/postcss`, no `tailwind.config.js`.
- **shadcn/ui 4.x** with "radix-vega" style. Components use `data-slot` attributes. Config at `components.json`.
- **CSS theme**: oklch color space, defined via `@theme inline` in `app/globals.css`.
- **Package manager**: pnpm (lockfile `pnpm-lock.yaml`).

## Radix UI

Uses the monolithic `radix-ui` package, NOT `@radix-ui/*` scoped packages.

```jsx
import { Slot } from "radix-ui"          // correct
import { Dialog } from "radix-ui"        // correct — re-exports all primitives
import * as Dialog from "@radix-ui/dialog" // WRONG — not installed
```

Missing primitives (no `Select`, `Label`, `RadioGroup` in the project). Use native HTML elements styled with Tailwind when needed.

## Project Structure

```
app/
  (auth)/sign-in/page.jsx        — Login (Google + Microsoft Entra ID)
  (auth)/sign-up/page.jsx        — Registration
  (overview)/dashboard/page.jsx  — Dashboard with charts
  (overview)/profit-loss/page.jsx
  (overview)/users/page.jsx      — Demo pagination page
  settings/roles/page.jsx        — Role management (search + pagination + edit dialog)
  api/auth/[...nextauth]/        — NextAuth route handler
  layout.jsx                     — Root layout (Geist + Inter font)
```

## Auth (next-auth v5)

- **Strategy**: `database` sessions with Prisma adapter.
- **Providers**: Google (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`) + Microsoft Entra ID (`AUTH_MICROSOFT_ENTRA_ID_ID`/`_SECRET`/`_ISSUER`).
- `allowDangerousEmailAccountLinking: true` is set on all providers.
- Server actions live in `actions/auth.js` (top-level `actions/`, not `lib/actions/`).

## Prisma & Database

- **Client**: `prisma-client` (not `@prisma/client`), generated at `lib/generated/prisma/` (gitignored).
- **Adapter**: `@prisma/adapter-pg` (Neon Postgres via connection string).
- **Singleton**: `lib/db.js` exports a cached `PrismaClient` instance.
- **Schema**: `prisma/schema.prisma` — User has `id String @id @default(cuid())`, relations to Account/Session via `userId String`.

```bash
npx prisma generate   # re-generates client to lib/generated/prisma/
```

## Components & Patterns

| File | Type | Purpose |
|------|------|---------|
| `components/ui/*` | shadcn primitives | Radix-based UI kit |
| `components/search.jsx` | "use client" | Search input → `?search=` URL param |
| `components/pagination.jsx` | "use client" | `PaginationNav` → `?page=` URL param |
| `components/edit-access-dialog.jsx` | "use client" | Role/status/source edit modal |
| `constant/roles.js` | data | Role definitions |
| `constant/sidebar.js` | data | Sidebar nav structure |

### Key patterns:
- Client components read `useSearchParams`, `usePathname`, `useRouter` from `next/navigation`.
- URL-based state: `Search` writes `?search=`, `PaginationNav` writes `?page=` — pages read via `await searchParams`.
- Server actions use `"use server"` at the top of the file, not inline.
- Icons from `lucide-react` (e.g., `SearchIcon`, `ChevronLeftIcon`, `Check`).

## Environment

Keys in `.env` (gitignored): `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_MICROSOFT_ENTRA_ID_ID`, `AUTH_MICROSOFT_ENTRA_ID_SECRET`, `AUTH_MICROSOFT_ENTRA_ID_ISSUER`, `AUTH_TRUST_HOST`, `AUTH_URL`, `DATABASE_URL`, `NODE_ENV`.

## Import Aliases

`jsconfig.json` maps `@/*` to project root. Use `@/components/...`, `@/lib/...`, `@/app/...`.

## Known Lint Issues

The lint command has a pre-existing error in `hooks/use-mobile.js` (effect calling setState synchronously). Do not reintroduce. Generated Prisma files produce `unused eslint-disable` warnings — ignore them.

## Verifying Changes

Always run `npm run lint` after making changes. No test suite is configured.
