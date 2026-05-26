import {
  Card,
  CardHeader,
  CardDescription,
  CardContent,
  CardTitle,
  CardFooter
} from "@/components/ui/card"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { Badge } from "@/components/ui/badge"

import { Button } from "@/components/ui/button"
import { EditAccessDialog } from "@/components/edit-access-dialog"

import { Check } from "lucide-react"

import { roles } from "@/constant/roles"

import { Search } from "@/components/search"
import { PaginationNav } from "@/components/pagination"

const MOCK_USERS = Array.from({ length: 35 }, (_, i) => ({
  id: i + 1,
  name: [
    "Chloe Lazaro", "James Wilson", "Emily Chen", "Michael Brown",
    "Sarah Davis", "David Martinez", "Lisa Anderson", "John Taylor",
    "Anna White", "Robert Lee", "Maria Garcia", "Kevin Johnson",
    "Rachel Kim", "Daniel Moore", "Sophia Patel", "William Clark",
    "Olivia Wright", "Ethan Hall", "Isabella Allen", "Mason Scott",
    "Mia Adams", "Logan Baker", "Charlotte Nelson", "Lucas Hill",
    "Amelia Green", "Henry Carter", "Harper Mitchell", "Sebastian Roberts",
    "Evelyn Turner", "Jack Phillips", "Abigail Campbell", "Owen Parker",
    "Emily Evans", "Aiden Edwards", "Elizabeth Collins",
  ][i],
  email: `user${i + 1}@aretex.com.au`,
  role: ["Preparer", "Reviewer", "Approver", "Principal", "Admin"][i % 5],
  status: ["Active", "Active", "Active", "Inactive", "Active"][i % 5],
  source: ["Azure AD", "Manual", "Google SSO", ""][i % 4],
}))

const ITEMS_PER_PAGE = 10

const Page = async ({ searchParams }) => {
  const { page, search } = await searchParams
  const currentPage = Math.max(1, Number(page) || 1)
  const query = (search || "").toLowerCase()

  const filtered = query
    ? MOCK_USERS.filter(
      (u) =>
        u.name.toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query) ||
        u.role.toLowerCase().includes(query),
    )
    : MOCK_USERS

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE)
  const start = (currentPage - 1) * ITEMS_PER_PAGE
  const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE)

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Role permissions</CardTitle>
        <Search placeholder="Search users..." />
        <CardDescription>Each user must be assigned exactly one role on the table below.</CardDescription>
      </CardHeader>
      <CardContent className="h-full overflow-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {roles.map((role) => (
            <Card
              key={role.title}
              className={`border-t-4 ${role.color} rounded-lg shadow-sm`}
            >
              <CardHeader>
                <CardTitle className={`text-md font-bold ${role.titleColor}`}>
                  {role.title}
                </CardTitle>
                <p className="text-xs text-muted-foreground">{role.description}</p>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {role.permissions.map((perm) => (
                    <li key={perm} className="flex items-start gap-2 text-xs">
                      <Check className={`size-4 mt-0.5 shrink-0 ${role.titleColor}`} />
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="mt-10 h-3/4">
          <div className="my-3">
            <h1 className="text-lg">Users & Access</h1>
            <h5 className="text-xs">Manage user roles and permissions</h5>
          </div>
          <Table>
            <TableHeader className="bg-blue-900">
              <TableRow className="uppercase ">
                <TableHead className="w-25 text-white">Name</TableHead>
                <TableHead className="text-white">Email</TableHead>
                <TableHead className="text-white">Role</TableHead>
                <TableHead className="text-white">Status</TableHead>
                <TableHead className="text-white">Source</TableHead>
                <TableHead className="text-right text-white">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageItems.length > 0 ? (
                pageItems.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.name}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          u.role === "Admin"
                            ? "bg-purple-700 text-purple-50"
                            : u.role === "Approver"
                              ? "bg-green-600 text-green-50"
                              : u.role === "Reviewer"
                                ? "bg-blue-500 text-blue-50"
                                : u.role === "Preparer"
                                  ? "bg-blue-800 text-blue-50"
                                  : "bg-orange-400 text-orange-50"
                        }
                      >
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          u.status === "Active"
                            ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
                            : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"
                        }
                      >
                        {u.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{u.source || <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-right">
                      <EditAccessDialog user={u} />
                      <Button size="sm" variant="destructive">Block</Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>


      </CardContent>
      <CardFooter>
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {start + 1}–{Math.min(start + ITEMS_PER_PAGE, filtered.length)} of {filtered.length}
          </span>
          <PaginationNav totalPages={totalPages} />
        </div>
      </CardFooter>
    </Card>
  )
}

export default Page