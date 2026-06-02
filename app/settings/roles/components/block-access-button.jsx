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
import { Loader2 } from "lucide-react"
import { toggleUserBlock } from "@/lib/actions/user-actions"

export function BlockAccessButton({ userId, userName, isBlocked }) {
  const [isPending, startTransition] = useTransition()

  function handleToggle() {
    startTransition(async () => {
      try {
        await toggleUserBlock(userId, userName, isBlocked)
        toast.success(
          isBlocked
            ? `${userName} has been unblocked`
            : `${userName} has been blocked`,
        )
      } catch {
        toast.error("Failed to update user")
      }
    })
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant={isBlocked ? "outline" : "destructive"}
          disabled={isPending}
        >
          {isPending && <Loader2 className="size-4 animate-spin" />}
          {isBlocked ? "Unblock" : "Block"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isBlocked ? "Unblock" : "Block"} user
          </DialogTitle>
          <DialogDescription>
            {isBlocked
              ? `Are you sure you want to unblock ${userName}? They will regain access to the system.`
              : `Are you sure you want to block ${userName}? They will lose access to the system until unblocked.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogTrigger asChild>
            <Button variant="outline">Cancel</Button>
          </DialogTrigger>
          <Button
            variant={isBlocked ? "outline" : "destructive"}
            onClick={handleToggle}
            disabled={isPending}
          >
            {isPending && <Loader2 className="size-4 animate-spin" />}
            {isBlocked ? "Unblock" : "Block"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
