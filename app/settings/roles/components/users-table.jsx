import prisma from "@/lib/db"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { EditAccessModal } from "./edit-access-modal"
import { BlockAccessButton } from "./block-access-button"
import { PaginationNav } from "@/components/pagination"

const ITEMS_PER_PAGE = 10

function roleBadgeClass(role) {
  const map = {
    Admin: "bg-purple-700 text-purple-50",
    Approver: "bg-green-600 text-green-50",
    Reviewer: "bg-blue-500 text-blue-50",
    Preparer: "bg-blue-800 text-blue-50",
  }
  return map[role] || "bg-orange-400 text-orange-50"
}

function statusBadgeClass(status) {
  return status === "ACTIVE"
    ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
    : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"
}

function statusLabel(status) {
  const map = { ACTIVE: "Active", INACTIVE: "Inactive", BLOCKED: "Blocked" }
  return map[status] || status
}

export async function UsersTable({ query = "", currentPage = 1 }) {
  const where = query
    ? {
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
        { role: { name: { contains: query, mode: "insensitive" } } },
      ],
    }
    : {}

  const [[total, users], roles] = await Promise.all([
    Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        include: { role: true },
        skip: (currentPage - 1) * ITEMS_PER_PAGE,
        take: ITEMS_PER_PAGE,
        orderBy: { name: "asc" },
      }),
    ]),
    prisma.role.findMany({ orderBy: { name: "asc" } }),
  ])

  const totalPages = Math.ceil(total / ITEMS_PER_PAGE)
  const start = (currentPage - 1) * ITEMS_PER_PAGE

  return (
    <div className="mt-10 h-3/4">
      <div className="my-3">
        <h1 className="text-lg">Users & Access</h1>
        <h5 className="text-xs">Manage user roles and permissions</h5>
      </div>
      <Table>
        <TableHeader className="bg-blue-900">
          <TableRow className="uppercase">
            <TableHead className="w-25 text-white">Name</TableHead>
            <TableHead className="text-white">Email</TableHead>
            <TableHead className="text-white">Role</TableHead>
            <TableHead className="text-white">Status</TableHead>
            <TableHead className="text-white">Source</TableHead>
            <TableHead className="text-right text-white">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length > 0 ? (
            users.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.name}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>
                  <Badge className={`${roleBadgeClass(u.role?.name)} capitalize`}>
                    {u.role?.name}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge className={statusBadgeClass(u.status)}>
                    {statusLabel(u.status)}
                  </Badge>
                </TableCell>
                <TableCell>
                  {u.source || (
                    <span className="text-muted-foreground">&mdash;</span>
                  )}
                </TableCell>
                <TableCell className="text-right space-x-2">
                  <EditAccessModal user={u} roles={roles} />
                  <BlockAccessButton userId={u.id} userName={u.name} isBlocked={u.status === "BLOCKED"} />
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={6}
                className="text-center py-8 text-muted-foreground"
              >
                No users found
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Showing {start + 1}&ndash;
          {Math.min(start + ITEMS_PER_PAGE, total)} of {total}
        </span>
        <PaginationNav totalPages={totalPages} />
      </div>
    </div>
  )
}
