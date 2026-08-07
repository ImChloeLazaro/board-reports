import "server-only"

import { after } from "next/server"
import prisma from "@/lib/db"
import { auth } from "@/lib/auth"

// Canonical audit action values (mirror the Prisma AuditAction enum).
export const AuditAction = {
  CREATE: "CREATE",
  UPLOAD: "UPLOAD",
  UPDATE: "UPDATE",
  STATUS_CHANGE: "STATUS_CHANGE",
  DELETE: "DELETE",
  SYNC: "SYNC",
  VIEW: "VIEW",
}

// Build an actor object from a session user (+ optional role) for recordAudit.
export function actorFrom(sessionUser, roleName = null) {
  if (!sessionUser) return null
  return {
    id: sessionUser.id ?? null,
    name: sessionUser.name ?? null,
    email: sessionUser.email ?? null,
    role: roleName,
  }
}

// Record an audit entry WITHOUT blocking the request.
//
// The DB write is scheduled with next/server `after()`, so it runs *after* the
// response is flushed to the user but is still guaranteed to complete before the
// (serverless) invocation ends — the request never waits on it. Any failure is
// swallowed: auditing must never break the action it observes.
//
//   recordAudit({ action, entityType, entityId?, summary?, changes?, metadata?, actor? })
//
// Pass `actor` (via actorFrom) when the caller already loaded the user/role — it
// avoids a second lookup. If omitted, the actor is resolved from the session.
export function recordAudit(entry) {
  const {
    action,
    entityType,
    entityId = null,
    summary = null,
    changes = null,
    metadata = null,
    actor = null,
  } = entry || {}

  try {
    after(async () => {
      try {
        let a = actor
        if (!a) {
          const session = await auth()
          a = actorFrom(session?.user)
        }
        await prisma.auditLog.create({
          data: {
            action,
            entityType,
            entityId,
            summary,
            changes: changes ?? undefined,
            metadata: metadata ?? undefined,
            actorId: a?.id ?? null,
            actorName: a?.name ?? null,
            actorEmail: a?.email ?? null,
            actorRole: a?.role ?? null,
          },
        })
      } catch (err) {
        // Never surface audit failures to the user — just log server-side.
        console.error("[audit] write failed:", err?.message)
      }
    })
  } catch (err) {
    // `after()` throws if called outside a request scope; don't break the action.
    console.error("[audit] schedule failed:", err?.message)
  }
}

// Convenience wrapper for page-access ("VIEW") events.
export function recordView({ path, actor = null }) {
  if (!path) return
  recordAudit({
    action: AuditAction.VIEW,
    entityType: "Page",
    entityId: path,
    summary: `Viewed ${path}`,
    actor,
  })
}
