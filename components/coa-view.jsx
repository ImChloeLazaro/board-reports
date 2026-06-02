"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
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
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import { Search } from "@/components/search"
import { PaginationNav } from "@/components/pagination"
import { createChartAccount, updateChartAccount, deleteChartAccount } from "@/lib/actions/chart-of-accounts"

const ACCOUNT_TYPES = [
  "Revenue",
  "Other Income",
  "Direct Cost",
  "Expense",
  "Overhead",
  "Depreciation",
  "Fixed Asset",
  "Non-current Asset",
  "Current Liability",
  "Equity",
]

const PRESENTATION_GROUPS = [
  "Bookkeeping - Recurring",
  "DMS - POS Works",
  "Implementation and cleanup",
  "Operating Expenses",
  "Cost of Sales",
  "Other Revenue",
  "ATS",
  "DMS Other",
  "Admin-Support",
]

function AccountForm({ account, onClose }) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const isEdit = !!account

  function handleSubmit(formData) {
    startTransition(async () => {
      try {
        if (isEdit) {
          await updateChartAccount(formData)
        } else {
          await createChartAccount(formData)
        }
        router.refresh()
        toast.success(isEdit ? "Account updated" : "Account created")
        onClose?.()
      } catch {
        toast.error(isEdit ? "Failed to update account" : "Failed to create account")
      }
    })
  }

  return (
    <form action={handleSubmit}>
      {isEdit && <input type="hidden" name="id" value={account.id} />}
      <div className="grid gap-4">
        <div className="grid gap-2">
          <label htmlFor="accountCode" className="text-sm font-medium">
            Account Code
          </label>
          <Input
            id="accountCode"
            name="accountCode"
            type="number"
            defaultValue={account?.accountCode ?? ""}
            required
            placeholder="e.g. 1000"
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="account" className="text-sm font-medium">
            Account
          </label>
          <Input
            id="account"
            name="account"
            defaultValue={account?.account ?? ""}
            required
            placeholder="e.g. Consulting Revenue"
          />
        </div>

        <div className="grid gap-2">
          <label htmlFor="accountType" className="text-sm font-medium">
            Account Type
          </label>
          <select
            id="accountType"
            name="accountType"
            defaultValue={account?.accountType ?? ACCOUNT_TYPES[0]}
            className="h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
          >
            {ACCOUNT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-2">
          <label htmlFor="presentationGroup" className="text-sm font-medium">
            Presentation Group
          </label>
          <select
            id="presentationGroup"
            name="presentationGroup"
            defaultValue={account?.presentationGroup ?? PRESENTATION_GROUPS[0]}
            className="h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
          >
            {PRESENTATION_GROUPS.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </div>
      </div>

      <DialogFooter className="mt-6">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : isEdit ? "Update Account" : "Add Account"}
        </Button>
      </DialogFooter>
    </form>
  )
}

function ConfirmDelete({ account, onClose }) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleDelete() {
    startTransition(async () => {
      try {
        await deleteChartAccount(account.id)
        router.refresh()
        toast.success("Account deleted")
        onClose?.()
      } catch {
        toast.error("Failed to delete account")
      }
    })
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Are you sure you want to delete <span className="font-medium text-foreground">{account.account}</span>? This action cannot be undone.
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
          {isPending ? "Deleting..." : "Delete"}
        </Button>
      </DialogFooter>
    </div>
  )
}

export default function COAView({ accounts, totalPages, currentPage }) {
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [editTarget, setEditTarget] = useState(null)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 flex-1">
          <Search placeholder="Search accounts..." />
        </div>

        <Dialog>
          <DialogTrigger asChild>
            <Button>Add Account</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add Account</DialogTitle>
              <DialogDescription>Create a new chart of account entry.</DialogDescription>
            </DialogHeader>
            <AccountForm onClose={() => document.body.click()} />
          </DialogContent>
        </Dialog>
      </div>

      {accounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center rounded-xl border border-dashed">
          <p className="text-sm text-gray-400">No accounts found.</p>
          <p className="text-xs text-gray-300 mt-1">Click Add Account to create the first entry.</p>
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Code</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Presentation Group</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((acc) => (
                <TableRow key={acc.id}>
                  <TableCell className="font-mono text-xs text-gray-500">{acc.accountCode}</TableCell>
                  <TableCell className="font-medium">{acc.account}</TableCell>
                  <TableCell>{acc.accountType}</TableCell>
                  <TableCell>{acc.presentationGroup}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Dialog open={editTarget === acc.id} onOpenChange={(open) => setEditTarget(open ? acc.id : null)}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline">
                            Edit
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                          <DialogHeader>
                            <DialogTitle>Edit Account</DialogTitle>
                            <DialogDescription>Update the chart of account entry.</DialogDescription>
                          </DialogHeader>
                          <AccountForm account={acc} onClose={() => setEditTarget(null)} />
                        </DialogContent>
                      </Dialog>

                      <Dialog open={deleteTarget === acc.id} onOpenChange={(open) => setDeleteTarget(open ? acc.id : null)}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50">
                            Delete
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                          <DialogHeader>
                            <DialogTitle>Delete Account</DialogTitle>
                            <DialogDescription>Remove this chart of account entry.</DialogDescription>
                          </DialogHeader>
                          <ConfirmDelete account={acc} onClose={() => setDeleteTarget(null)} />
                        </DialogContent>
                      </Dialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="border-t px-4 py-3 flex items-center justify-between text-xs text-gray-400">
            <span>{accounts.length} account{accounts.length !== 1 ? "s" : ""}</span>
            <PaginationNav totalPages={totalPages} />
          </div>
        </div>
      )}
    </div>
  )
}
 