import { CardTitle, CardDescription } from "@/components/ui/card"
import { Search } from "@/components/search"

export function PageHeader() {
  return (
    <>
      <CardTitle>Role permissions</CardTitle>
      <Search placeholder="Search users..." />
      <CardDescription>
        Each user must be assigned exactly one role on the table below.
      </CardDescription>
    </>
  )
}
