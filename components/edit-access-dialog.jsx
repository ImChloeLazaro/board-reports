"use client"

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

const ROLES = ["Preparer", "Reviewer", "Approver", "Principal", "Admin"]
const STATUSES = ["Active", "Inactive"]

export function EditAccessDialog({ user }) {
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

        <form action={updateUserAccess}>
          <input type="hidden" name="userId" value={user.id} />
          <input type="hidden" name="name" value={user.name} />
          <input type="hidden" name="email" value={user.email} />

          <div className="grid gap-4">
            <div className="grid gap-2">
              <label htmlFor="role" className="text-sm font-medium">
                Role
              </label>
              <select
                id="role"
                name="role"
                defaultValue={user.role}
                className="h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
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
                    {status}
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
            <Button type="submit">Save Changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
