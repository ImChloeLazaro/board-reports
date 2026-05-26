import {
  Card,
  CardHeader,
  CardDescription,
  CardContent,
  CardTitle,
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
import { Search } from "@/components/search"
import { PaginationNav } from "@/components/pagination"

const MOCK_USERS = Array.from({ length: 53 }, (_, i) => ({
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
    "Emily Evans", "Aiden Edwards", "Elizabeth Collins", "Samuel Stewart",
    "Sofia Morris", "Joseph Rogers", "Avery Reed", "David Cook",
    "Scarlett Morgan", "John Bell", "Victoria Murphy", "Ryan Bailey",
    "Grace Rivera", "Nathan Cooper", "Chloe Richardson", "Caleb Cox",
    "Penelope Howard", "Dylan Ward", "Layla Torres", "Isaac Peterson",
  ][i] || `User ${i + 1}`,
  email: `user${i + 1}@example.com`,
  role: ["Admin", "Editor", "Viewer", "Manager"][i % 4],
  status: ["Active", "Active", "Active", "Inactive"][i % 4],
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
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle>Users</CardTitle>
        <CardDescription>All registered users</CardDescription>
        <Search placeholder="Search by name, email, or role..." />
      </CardHeader>
      <CardContent className="flex-1 overflow-auto">
        <Table>
          <TableHeader className="bg-blue-900">
            <TableRow className="uppercase">
              <TableHead className="text-white">Name</TableHead>
              <TableHead className="text-white">Email</TableHead>
              <TableHead className="text-white">Role</TableHead>
              <TableHead className="text-white">Status</TableHead>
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
                          : u.role === "Manager"
                            ? "bg-blue-700 text-blue-50"
                            : u.role === "Editor"
                              ? "bg-amber-700 text-amber-50"
                              : "bg-slate-700 text-slate-50"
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
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                  No users found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {start + 1}–{Math.min(start + ITEMS_PER_PAGE, filtered.length)} of{" "}
            {filtered.length}
          </span>
          <PaginationNav totalPages={totalPages} />
        </div>
      </CardContent>
    </Card>
  )
}

export default Page
