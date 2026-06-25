"use client"

import { useState, useCallback, useRef } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import * as XLSX from "xlsx"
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
import { DataTable } from "@/components/data-table"
import { Search } from "@/components/search"
import { PaginationNav } from "@/components/pagination"
import { createChartAccount, updateChartAccount, deleteChartAccount, bulkCreateChartAccounts, bulkDeleteChartAccounts } from "@/lib/actions/chart-of-accounts"
import { FloatingActionBar } from "@/components/floating-action-bar"
import { Pencil, Trash2, Plus, Upload, Loader2 } from "lucide-react"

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

const COLUMNS = [
  {
    accessorKey: "accountCode",
    header: "Code",
    meta: { className: "w-24 font-mono text-xs" },
  },
  {
    accessorKey: "account",
    header: "Account",
    meta: { className: "font-medium" },
  },
  { accessorKey: "accountType", header: "Type" },
  { accessorKey: "presentationGroup", header: "Presentation Group" },
]

function AccountForm({ account, onClose, mutation }) {
  const [isPending, setIsPending] = useState(false)
  const isEdit = !!account

  async function handleSubmit(e) {
    e.preventDefault()
    setIsPending(true)
    const formData = new FormData(e.target)
    try {
      if (isEdit) {
        await mutation.mutateAsync(formData)
      } else {
        await mutation.mutateAsync(formData)
      }
      onClose?.()
    } catch {
      // error handled by mutation.onError
    } finally {
      setIsPending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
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

function ConfirmDelete({ account, onClose, mutation }) {
  const [isPending, setIsPending] = useState(false)

  async function handleDelete() {
    setIsPending(true)
    try {
      await mutation.mutateAsync(account.id)
      onClose?.()
    } catch {
      // error handled by mutation.onError
    } finally {
      setIsPending(false)
    }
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

const REQUIRED_COLUMNS = ["accountcode", "account", "accounttype", "presentationgroup"]

function normalizeHeader(h) {
  return String(h).replace(/[\s_]+/g, "").toLowerCase()
}

function CoaImportModal({ open, onClose, mutation }) {
  const fileRef = useRef(null)
  const [parsed, setParsed] = useState(null)
  const [error, setError] = useState(null)

  function handleFile(e) {
    setError(null)
    setParsed(null)
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result)
        const workbook = XLSX.read(data, { type: "array", cellFormula: false })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" })

        const headerRow = rows[0]
        if (!headerRow?.length) {
          setError("The file appears to be empty")
          return
        }

        const colIndex = {}
        for (let i = 0; i < headerRow.length; i++) {
          const key = normalizeHeader(headerRow[i])
          colIndex[key] = i
        }

        const missing = REQUIRED_COLUMNS.filter((c) => colIndex[c] == null)
        if (missing.length) {
          setError(`Missing required columns: ${missing.join(", ")}`)
          return
        }

        const accounts = []
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i]
          if (!row || row.every((c) => !c)) continue
          const accountCode = parseInt(row[colIndex["accountcode"]], 10)
          if (isNaN(accountCode)) continue
          accounts.push({
            accountCode,
            account: String(row[colIndex["account"]] ?? "").trim(),
            accountType: String(row[colIndex["accounttype"]] ?? "").trim(),
            presentationGroup: String(row[colIndex["presentationgroup"]] ?? "").trim(),
          })
        }

        if (!accounts.length) {
          setError("No valid account rows found")
          return
        }

        setParsed(accounts)
      } catch {
        setError("Failed to parse the file. Make sure it is a valid .xlsx file.")
      }
    }
    reader.readAsArrayBuffer(file)
  }

  async function handleImport() {
    if (!parsed?.length) return
    try {
      await mutation.mutateAsync(parsed)
      setParsed(null)
      if (fileRef.current) fileRef.current.value = ""
      onClose()
    } catch {
      // handled by mutation.onError
    }
  }

  function handleClose() {
    setParsed(null)
    setError(null)
    if (fileRef.current) fileRef.current.value = ""
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Import Chart of Accounts</DialogTitle>
          <DialogDescription>
            Upload an .xlsx file with columns: Account Code, Account, Account Type, Presentation Group.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          <Input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFile}
          />

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">{error}</p>
          )}

          {parsed && (
            <div className="flex-1 overflow-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Account Code</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Presentation Group</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsed.slice(0, 50).map((acc, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-xs">{acc.accountCode}</TableCell>
                      <TableCell>{acc.account}</TableCell>
                      <TableCell>{acc.accountType}</TableCell>
                      <TableCell>{acc.presentationGroup}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {parsed.length > 50 && (
                <p className="text-xs text-gray-400 text-center py-2 border-t">
                  Showing 50 of {parsed.length} rows
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="border-t pt-4">
          <p className="text-xs text-gray-400 mr-auto">
            {parsed ? `${parsed.length} account${parsed.length !== 1 ? "s" : ""} found` : ""}
          </p>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={!parsed || mutation.isPending}>
            {mutation.isPending ? (
              <><Loader2 className="size-4 mr-1 animate-spin" /> Importing...</>
            ) : (
              `Import${parsed ? ` (${parsed.length})` : ""}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function COAView() {
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()

  const search = searchParams?.get("search") ?? ""
  const page = Math.max(1, Number(searchParams?.get("page")) || 1)

  const { data, isLoading } = useQuery({
    queryKey: ["chart-accounts", search.toLowerCase(), page],
    queryFn: async () => {
      const res = await fetch(`/api/chart-of-accounts?search=${encodeURIComponent(search)}&page=${page}`)
      if (!res.ok) throw new Error("Failed to fetch accounts")
      return res.json()
    },
  })

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["chart-accounts"] })
  }, [queryClient])

  const createMutation = useMutation({
    mutationFn: (formData) => createChartAccount(formData),
    onSuccess: () => { invalidate(); toast.success("Account created") },
    onError: () => toast.error("Failed to create account"),
  })

  const updateMutation = useMutation({
    mutationFn: (formData) => updateChartAccount(formData),
    onSuccess: () => { invalidate(); toast.success("Account updated") },
    onError: () => toast.error("Failed to update account"),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteChartAccount(id),
    onSuccess: () => { invalidate(); toast.success("Account deleted") },
    onError: () => toast.error("Failed to delete account"),
  })

  const accounts = data?.accounts ?? []
  const totalPages = data?.totalPages ?? 1
  const currentPage = data?.currentPage ?? 1

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [editTarget, setEditTarget] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState({})
  const [isDeletingBulk, setIsDeletingBulk] = useState(false)

  const importMutation = useMutation({
    mutationFn: (accounts) => bulkCreateChartAccounts(accounts),
    onSuccess: (result) => {
      invalidate()
      toast.success(`Imported ${result.count} accounts`)
    },
    onError: (err) => toast.error("Import failed", { description: err.message }),
  })

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids) => bulkDeleteChartAccounts(ids),
    onSuccess: (result) => {
      invalidate()
      setSelectedRowKeys({})
      toast.success(`Deleted ${result.deletedCount} accounts`)
    },
    onError: (err) => toast.error("Bulk delete failed", { description: err.message }),
  })

  function handleExport() {
    const selected = accounts.filter((a) => selectedRowKeys[String(a.id)])
    if (!selected.length) return

    const ws = XLSX.utils.json_to_sheet(
      selected.map((a) => ({
        "Account Code": a.accountCode,
        Account: a.account,
        "Account Type": a.accountType,
        "Presentation Group": a.presentationGroup,
      }))
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Chart of Accounts")
    XLSX.writeFile(wb, `chart-of-accounts-export-${Date.now()}.xlsx`)
  }

  async function handleBulkDelete() {
    const ids = Object.entries(selectedRowKeys)
      .filter(([, v]) => v)
      .map(([k]) => k)
    if (!ids.length) return
    setIsDeletingBulk(true)
    try {
      await bulkDeleteMutation.mutateAsync(ids.map(Number))
    } finally {
      setIsDeletingBulk(false)
    }
  }

  function handleClearSelection() {
    setSelectedRowKeys({})
  }

  const selectedCount = Object.values(selectedRowKeys).filter(Boolean).length

  const editAccount = accounts.find((a) => a.id === editTarget)
  const deleteAccount = accounts.find((a) => a.id === deleteTarget)

  const getRowId = useCallback((row) => String(row.id), [])

  const actionsColumn = {
    id: "actions",
    header: "",
    meta: { className: "text-right w-24" },
    cell: ({ row }) => {
      const acc = row.original
      return (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setEditTarget(acc.id)}>
            <Pencil className="size-4" />
          </Button>
          <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDeleteTarget(acc.id)}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      )
    },
  }

  const allColumns = [...COLUMNS, actionsColumn]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 flex-1">
          <Search placeholder="Search accounts..." />
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="size-4 mr-1" />
            Import
          </Button>

          <Dialog>
            <DialogTrigger asChild>
              <Button>
                <Plus className="size-4 mr-1" />
                Add Account
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Add Account</DialogTitle>
                <DialogDescription>Create a new chart of account entry.</DialogDescription>
              </DialogHeader>
              <AccountForm onClose={() => document.body.click()} mutation={createMutation} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-24 text-sm text-gray-400">
          Loading accounts...
        </div>
      ) : accounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center rounded-xl border border-dashed">
          <p className="text-sm text-gray-400">No accounts found.</p>
          <p className="text-xs text-gray-300 mt-1">Click Add Account to create the first entry.</p>
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden">
          <DataTable
            columns={allColumns}
            data={accounts}
            getRowId={getRowId}
            enableRowSelection={true}
            rowSelection={selectedRowKeys}
            onSelectedRowsChange={setSelectedRowKeys}
          />
          <div className="border-t px-4 py-3 flex items-center justify-between text-xs text-gray-400">
            <span>{accounts.length} account{accounts.length !== 1 ? "s" : ""}</span>
            <PaginationNav totalPages={totalPages} />
          </div>
        </div>
      )}

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Account</DialogTitle>
            <DialogDescription>Update the chart of account entry.</DialogDescription>
          </DialogHeader>
          {editAccount && (
            <AccountForm account={editAccount} onClose={() => setEditTarget(null)} mutation={updateMutation} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Account</DialogTitle>
            <DialogDescription>Remove this chart of account entry.</DialogDescription>
          </DialogHeader>
          {deleteAccount && (
            <ConfirmDelete account={deleteAccount} onClose={() => setDeleteTarget(null)} mutation={deleteMutation} />
          )}
        </DialogContent>
      </Dialog>

      <CoaImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        mutation={importMutation}
      />

      <FloatingActionBar
        selectedCount={selectedCount}
        onExport={handleExport}
        onDelete={handleBulkDelete}
        onClear={handleClearSelection}
        isDeleting={isDeletingBulk}
        showDelete={true}
      />
    </div>
  )
}
