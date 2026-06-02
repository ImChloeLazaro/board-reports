"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { updateUserAccess } from "@/lib/actions/user-actions"

const STATUSES = ["ACTIVE", "INACTIVE", "BLOCKED"]

const STATUS_LABELS = { ACTIVE: "Active", INACTIVE: "Inactive", BLOCKED: "Blocked" }

export function EditAccessModal({ user, roles }) {
  const [isPending, startTransition] = useTransition()

  function handleSubmit(formData) {
    startTransition(async () => {
      try {
        await updateUserAccess(formData)
        toast.success("User access updated")
      } catch {
        toast.error("Failed to update user access")
      }
    })
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Edit Access
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit User Access</DialogTitle>
          <DialogDescription>
            Update role, status, or source for{" "}
            <span className="font-medium text-foreground">{user.name}</span>.
          </DialogDescription>
        </DialogHeader>

        <form key={user.id + (user.role?.id ?? "") + user.status + (user.source ?? "")} action={handleSubmit}>
          <input type="hidden" name="userId" value={user.id} />
          <input type="hidden" name="name" value={user.name} />
          <input type="hidden" name="email" value={user.email} />

          <div className="grid gap-4">
            <div className="grid gap-2">
              <label htmlFor="roleId" className="text-sm font-medium">
                Role
              </label>
              <select
                id="roleId"
                name="roleId"
                defaultValue={user.role?.id ?? ""}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-transparent capitalize px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
              >
                <option value="">No role</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <label htmlFor="status" className="text-sm font-medium">
                Status
              </label>
              <select
                id="status"
                name="status"
                defaultValue={user.status}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <label htmlFor="source" className="text-sm font-medium">
                Source
              </label>
              <Input
                id="source"
                name="source"
                type="text"
                defaultValue={user.source || ""}
                placeholder="e.g. Azure AD, Manual"
              />
            </div>
          </div>

          <DialogFooter className="mt-6">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
