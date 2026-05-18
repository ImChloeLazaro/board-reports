import {
  Card,
  CardHeader,
  CardDescription,
  CardContent,
  CardTitle
} from "@/components/ui/card"

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import { Check } from "lucide-react"

import { roles } from "@/constant/roles"

const Page = () => {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Role permissions</CardTitle>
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
              <TableRow>
                <TableCell className="font-medium">Chloe Lazaro</TableCell>
                <TableCell>chloe.lazaro@aretex.com.au</TableCell>
                <TableCell>
                  <Badge className="bg-purple-700 text-purple-50">
                    Admin
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge className="bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300">Active</Badge>
                </TableCell>
                <TableCell>
                  -
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="outline">Edit Access</Button>
                  <Button size="sm" variant="destructive">Block</Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

export default Page