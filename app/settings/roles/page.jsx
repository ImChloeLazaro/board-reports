import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card"

import { roles } from "@/constant/roles"

import { PageHeader } from "./components/page-header"
import { RoleCard } from "./components/role-card"
import { UsersTable } from "./components/users-table"

const Page = async ({ searchParams }) => {
  const { page, search } = await searchParams
  const currentPage = Math.max(1, Number(page) || 1)
  const query = (search || "").toLowerCase()

  return (
    <Card className="h-full">
      <CardHeader>
        <PageHeader />
      </CardHeader>
      <CardContent className="h-full overflow-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {roles.map((role) => (
            <RoleCard key={role.title} role={role} />
          ))}
        </div>
        <UsersTable query={query} currentPage={currentPage} />
      </CardContent>
    </Card>
  )
}

export default Page
