# Deploying to AWS Amplify (Git-connected, SSR)

This app **requires SSR** (NextAuth database sessions, Server Actions, per-request
Prisma queries). A static export is not possible. Deploy as **WEB_COMPUTE**.

## 1. Connect the repo
1. Amplify Console → **New app → Host web app** → connect the Git provider/branch.
2. Amplify should detect Next.js and commit the included **`amplify.yml`**.
3. **Confirm the platform is `WEB_COMPUTE` (Next.js SSR)**, not a static site. If the
   app was first created as static, change it:
   `aws amplify update-app --app-id <APP_ID> --platform WEB_COMPUTE`

## 2. Build settings (already wired)
- **`amplify.yml`** — enables pnpm via corepack, `pnpm install --frozen-lockfile`,
  `prisma generate` (the client in `lib/generated/prisma` is gitignored, so it MUST
  be generated in CI), then `pnpm run build`.
- **`.nvmrc`** pins Node 20. Ensure the Amplify build image is **Amazon Linux 2023**
  (Node ≥ 20 — required by Next 16).
- **`package.json`** pins `pnpm@11.5.0` and runs `prisma generate` on `postinstall`.

## 3. Environment variables (Amplify → Hosting → Environment variables)
Set all of these (values come from your local `.env`, which is gitignored):

| Variable | Notes |
|----------|-------|
| `DATABASE_URL` | Neon **pooled** connection string (SSR runs on Lambda → many short connections) |
| `AUTH_SECRET` | NextAuth secret |
| `AUTH_URL` | The deployed URL, e.g. `https://main.<app-id>.amplifyapp.com` (or custom domain) |
| `AUTH_TRUST_HOST` | `true` |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google OAuth |
| `AUTH_MICROSOFT_ENTRA_ID_ID` / `_SECRET` / `_ISSUER` | Microsoft Entra ID |
| `NODE_ENV` | `production` |

## 4. OAuth redirect URIs (do this or sign-in fails at runtime)
Add the deployed callback URLs to each provider's console:
- Google: `https://<domain>/api/auth/callback/google`
- Microsoft Entra ID: `https://<domain>/api/auth/callback/microsoft-entra-id`

## 5. Known limits / caveats
- **Next.js 16 on Amplify's managed runtime:** Next 16 is new and Amplify's managed
  SSR support can trail Next releases. If the build is green but SSR/Server Actions
  fail at runtime, the managed runtime likely doesn't support 16 yet — fall back to
  **OpenNext + SST** (deploys the same build to Lambda/S3/CloudFront) or **Vercel**.
- **Server Action uploads** (consolidation check, P&L/Budget/Forecast uploads) pass
  through a Lambda payload limit (~6 MB via the Amplify adapter). Fine for these
  spreadsheets; just a ceiling to know.
- **`next/image`** uses `sharp`, which builds correctly on Amazon Linux.
