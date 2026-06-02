import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Check } from "lucide-react"

export function RoleCard({ role }) {
  return (
    <Card className={`border-t-4 ${role.color} rounded-lg shadow-sm`}>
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
  )
}
