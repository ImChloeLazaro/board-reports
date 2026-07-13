// TEMPORARY diagnostic endpoint. Hit /api/health on the deployed site to see
// whether env vars reached the SSR runtime and whether the database connects.
// Reports only booleans for secrets (never their values). Remove after debugging.

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  // Secrets → booleans only. AUTH_URL / AUTH_TRUST_HOST / NODE_ENV are not
  // secret, so their values are safe to echo back.
  const env = {
    DATABASE_URL: Boolean(process.env.DATABASE_URL),
    AUTH_SECRET: Boolean(process.env.AUTH_SECRET),
    AUTH_URL: process.env.AUTH_URL ?? null,
    AUTH_TRUST_HOST: process.env.AUTH_TRUST_HOST ?? null,
    AUTH_GOOGLE_ID: Boolean(process.env.AUTH_GOOGLE_ID),
    AUTH_GOOGLE_SECRET: Boolean(process.env.AUTH_GOOGLE_SECRET),
    AUTH_MICROSOFT_ENTRA_ID_ID: Boolean(process.env.AUTH_MICROSOFT_ENTRA_ID_ID),
    AUTH_MICROSOFT_ENTRA_ID_SECRET: Boolean(process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET),
    AUTH_MICROSOFT_ENTRA_ID_ISSUER: Boolean(process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER),
    NODE_ENV: process.env.NODE_ENV ?? null,
  }

  // Dynamic import inside try/catch so a Prisma module/bundle failure on Lambda
  // is reported as JSON too, instead of crashing into a masked 500.
  let db = { ok: false }
  try {
    const { default: prisma } = await import("@/lib/db")
    const rows = await prisma.$queryRaw`SELECT 1 as ok`
    db = { ok: true, rows }
  } catch (e) {
    db = {
      ok: false,
      name: e?.name ?? null,
      code: e?.code ?? null,
      message: (e?.message ?? String(e)).slice(0, 800),
    }
  }

  return Response.json({ env, db }, { status: 200 })
}
