import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ShieldBan } from "lucide-react"

const BannedPage = async () => {
  const session = await auth()
  if (session && session.user?.status !== "BLOCKED") redirect("/dashboard")

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Card accent="red">
          <CardHeader>
            <div className="mb-2 flex items-center gap-2">
              <ShieldBan className="size-6 text-apple-red" />
              <CardTitle>Account Blocked</CardTitle>
            </div>
            <CardDescription>
              Your account has been blocked. Please contact your administrator.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            If you believe this is an error, reach out to your system administrator for assistance.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default BannedPage
