import prisma from "@/lib/db"

export const AUDIT_PAGE_SIZE = 25

// Paginated audit-log history with optional filters. `search` matches actor
// name/email, summary, entity type and entity id (case-insensitive).
export async function getAuditLogs({
  page = 1,
  pageSize = AUDIT_PAGE_SIZE,
  action = null,
  entityType = null,
  actorId = null,
  search = null,
} = {}) {
  const where = {}
  if (action) where.action = action
  if (entityType) where.entityType = entityType
  if (actorId) where.actorId = actorId
  if (search) {
    where.OR = [
      { actorName: { contains: search, mode: "insensitive" } },
      { actorEmail: { contains: search, mode: "insensitive" } },
      { summary: { contains: search, mode: "insensitive" } },
      { entityType: { contains: search, mode: "insensitive" } },
      { entityId: { contains: search, mode: "insensitive" } },
    ]
  }

  const take = pageSize
  const currentPage = Math.max(1, Number(page) || 1)
  const skip = (currentPage - 1) * take

  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.auditLog.count({ where }),
  ])

  return {
    rows: rows.map((r) => ({
      id: r.id,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      summary: r.summary,
      changes: r.changes,
      metadata: r.metadata,
      actorName: r.actorName,
      actorEmail: r.actorEmail,
      actorRole: r.actorRole,
      createdAt: r.createdAt.toISOString(),
    })),
    total,
    page: currentPage,
    pageSize: take,
    totalPages: Math.max(1, Math.ceil(total / take)),
  }
}

// Distinct action + entity types present in the log, for the filter dropdowns.
export async function getAuditFacets() {
  const [actions, entities] = await Promise.all([
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    prisma.auditLog.findMany({ distinct: ["entityType"], select: { entityType: true }, orderBy: { entityType: "asc" } }),
  ])
  return {
    actions: actions.map((a) => a.action),
    entities: entities.map((e) => e.entityType),
  }
}
