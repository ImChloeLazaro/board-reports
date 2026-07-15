"use client"

import { useState, useCallback, useRef, useEffect } from "react"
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
import { fmtAmount } from "@/lib/format"
import { Pencil, Trash2, Plus, Upload, Download, Loader2 } from "lucide-react"

// Common Xero account types / tax codes — used as datalist suggestions on the
// form (free-text, so imported values outside these lists are still accepted).
const ACCOUNT_TYPES = [
  "Bank", "Current Asset", "Fixed Asset", "Non-current Asset", "Accounts Receivable",
  "Revenue", "Other Income", "Direct Costs", "Expense", "Overhead", "Depreciation",
  "Current Liability", "Non-current Liability", "Accounts Payable",
  "GST", "Tracking", "Historical Adjustment", "Rounding", "Retained Earnings", "Equity",
]

const TAX_CODES = [
  "GST on Income", "GST on Expenses", "GST Free Income", "GST Free Expenses",
  "GST on Capital", "GST on Capital Imports", "BAS Excluded",
]

// The official upload template — column order and labels match the export.
const TEMPLATE_HEADERS = [
  "*Code", "Report Code", "*Name", "Reporting", "*Type", "*Tax Code",
  "Description", "Dashboard", "Expense Claims", "Enable Payments", "Balance",
]
const TEMPLATE_EXAMPLE = [
  "200", "REV", "Bookkeeping - Recurring", "Revenue", "Revenue", "GST on Income",
  "Income from recurring bookkeeping", "No", "No", "No", "0.00",
]

function YesNo({ value }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        value ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
      }`}
    >
      {value ? "Yes" : "No"}
    </span>
  )
}

// Description cell: clamps to one line and shows a "more/less" toggle only when
// the text is actually truncated (measured via scrollWidth vs clientWidth).
function DescriptionCell({ getValue }) {
  const text = getValue() || ""
  const ref = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const [truncated, setTruncated] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (el) setTruncated(el.scrollWidth > el.clientWidth)
  }, [text])

  if (!text) return <span className="text-gray-300">—</span>

  return (
    <div className="flex items-start gap-1">
      <span
        ref={ref}
        className={expanded ? "whitespace-normal wrap-break-word" : "block truncate"}
      >
        {text}
      </span>
      {(truncated || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="shrink-0 font-medium text-blue-600 hover:underline"
        >
          {expanded ? "less" : "more"}
        </button>
      )}
    </div>
  )
}

// Uniform typography: every column is text-xs (set on the wrapper); only role
// hints differ — codes/balance monospace, name medium-weight, muted helpers.
const COLUMNS = [
  { accessorKey: "code", header: "Code", meta: { className: "w-20", cellClassName: "font-mono" } },
  { accessorKey: "reportCode", header: "Report Code", meta: { cellClassName: "font-mono text-gray-500" } },
  { accessorKey: "name", header: "Name", meta: { cellClassName: "font-medium" } },
  { accessorKey: "reporting", header: "Reporting", meta: { cellClassName: "text-gray-500" } },
  { accessorKey: "type", header: "Type" },
  { accessorKey: "taxCode", header: "Tax Code", meta: { cellClassName: "text-gray-500" } },
  {
    accessorKey: "description",
    header: "Description",
    cell: DescriptionCell,
    meta: { className: "w-56", cellClassName: "max-w-56 text-gray-500" },
  },
  { accessorKey: "dashboard", header: "Dashboard", cell: ({ getValue }) => <YesNo value={getValue()} />, meta: { className: "text-center", cellClassName: "text-center" } },
  { accessorKey: "expenseClaims", header: "Expense Claims", cell: ({ getValue }) => <YesNo value={getValue()} />, meta: { className: "text-center", cellClassName: "text-center" } },
  { accessorKey: "enablePayments", header: "Enable Payments", cell: ({ getValue }) => <YesNo value={getValue()} />, meta: { className: "text-center", cellClassName: "text-center" } },
  {
    accessorKey: "balance",
    header: "Balance",
    cell: ({ getValue }) => {
      const v = getValue()
      return v == null || v === "" ? "—" : fmtAmount(Number(v))
    },
    meta: { className: "text-right", cellClassName: "text-right font-mono" },
  },
]

const inputClass =
  "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

function Field({ label, children }) {
  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-medium">{label}</label>
      {children}
    </div>
  )
}

function AccountForm({ account, onClose, mutation }) {
  const [isPending, setIsPending] = useState(false)
  const isEdit = !!account

  async function handleSubmit(e) {
    e.preventDefault()
    setIsPending(true)
    const formData = new FormData(e.target)
    try {
      await mutation.mutateAsync(formData)
      onClose?.()
    } catch {
      // error handled by mutation.onError
    } finally {
      setIsPending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-h-[70vh] overflow-y-auto pr-1">
      {isEdit && <input type="hidden" name="id" value={account.id} />}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Code *">
          <Input name="code" defaultValue={account?.code ?? ""} required placeholder="e.g. 200 or PTRN-AUD" />
        </Field>
        <Field label="Report Code">
          <Input name="reportCode" defaultValue={account?.reportCode ?? ""} placeholder="e.g. REV, EXP.COS" />
        </Field>
        <Field label="Name *">
          <Input name="name" defaultValue={account?.name ?? ""} required placeholder="e.g. Consulting" />
        </Field>
        <Field label="Reporting">
          <Input name="reporting" defaultValue={account?.reporting ?? ""} placeholder="Report group" />
        </Field>
        <Field label="Type *">
          <input name="type" list="coa-types" defaultValue={account?.type ?? ""} required placeholder="e.g. Revenue" className={inputClass} />
          <datalist id="coa-types">
            {ACCOUNT_TYPES.map((t) => <option key={t} value={t} />)}
          </datalist>
        </Field>
        <Field label="Tax Code">
          <input name="taxCode" list="coa-taxcodes" defaultValue={account?.taxCode ?? ""} placeholder="e.g. GST on Income" className={inputClass} />
          <datalist id="coa-taxcodes">
            {TAX_CODES.map((t) => <option key={t} value={t} />)}
          </datalist>
        </Field>
        <Field label="Balance">
          <Input name="balance" type="number" step="0.01" defaultValue={account?.balance ?? ""} placeholder="0.00" />
        </Field>
        <div className="col-span-2">
          <Field label="Description">
            <Input name="description" defaultValue={account?.description ?? ""} placeholder="Optional description" />
          </Field>
        </div>
        <div className="col-span-2 flex flex-wrap gap-6 rounded-md border border-dashed p-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="dashboard" defaultChecked={account?.dashboard ?? false} className="size-4" />
            Dashboard
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="expenseClaims" defaultChecked={account?.expenseClaims ?? false} className="size-4" />
            Expense Claims
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="enablePayments" defaultChecked={account?.enablePayments ?? false} className="size-4" />
            Enable Payments
          </label>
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
        Are you sure you want to delete <span className="font-medium text-foreground">{account.name}</span>? This action cannot be undone.
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
          {isPending ? "Deleting..." : "Delete"}
        </Button>
      </DialogFooter>
    </div>
  )
}

// Header → field. normalizeHeader strips spaces, underscores and the leading "*".
const HEADER_MAP = {
  code: "code",
  reportcode: "reportCode",
  name: "name",
  reporting: "reporting",
  type: "type",
  taxcode: "taxCode",
  description: "description",
  dashboard: "dashboard",
  expenseclaims: "expenseClaims",
  enablepayments: "enablePayments",
  balance: "balance",
}
const REQUIRED_COLUMNS = ["code", "name", "type"]
const BOOL_FIELDS = new Set(["dashboard", "expenseClaims", "enablePayments"])

function normalizeHeader(h) {
  return String(h).replace(/[\s_*]+/g, "").toLowerCase()
}

function toBool(v) {
  const s = String(v ?? "").trim().toLowerCase()
  return s === "yes" || s === "true" || s === "1" || s === "y"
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

        // Map each column index → field name via HEADER_MAP.
        const fieldAt = {}
        for (let i = 0; i < headerRow.length; i++) {
          const field = HEADER_MAP[normalizeHeader(headerRow[i])]
          if (field) fieldAt[field] = i
        }

        const missing = REQUIRED_COLUMNS.filter((c) => fieldAt[c] == null)
        if (missing.length) {
          setError(`Missing required columns: ${missing.join(", ")}`)
          return
        }

        const accounts = []
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i]
          if (!row || row.every((c) => c === "" || c == null)) continue
          const code = String(row[fieldAt.code] ?? "").trim()
          if (!code) continue

          const rec = { code }
          for (const [field, idx] of Object.entries(fieldAt)) {
            if (field === "code") continue
            const raw = row[idx]
            if (BOOL_FIELDS.has(field)) rec[field] = toBool(raw)
            else if (field === "balance") {
              const s = String(raw ?? "").replace(/[,$]/g, "").trim()
              rec.balance = s === "" || Number.isNaN(Number(s)) ? null : Number(s)
            } else rec[field] = String(raw ?? "").trim()
          }
          accounts.push(rec)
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
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Import Chart of Accounts</DialogTitle>
          <DialogDescription>
            Upload an .xlsx using the official template columns: *Code, Report Code, *Name,
            Reporting, *Type, *Tax Code, Description, Dashboard, Expense Claims, Enable Payments, Balance.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          <Input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={handleFile} />

          {error && <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">{error}</p>}

          {parsed && (
            <div className="flex-1 overflow-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Tax Code</TableHead>
                    <TableHead>Reporting</TableHead>
                    <TableHead className="text-center">Dash</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsed.slice(0, 50).map((a, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-xs">{a.code}</TableCell>
                      <TableCell>{a.name}</TableCell>
                      <TableCell>{a.type}</TableCell>
                      <TableCell className="text-xs">{a.taxCode}</TableCell>
                      <TableCell>{a.reporting}</TableCell>
                      <TableCell className="text-center"><YesNo value={a.dashboard} /></TableCell>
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
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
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

// Build the export/template row array from an account (template column order).
function toRow(a) {
  return [
    a.code, a.reportCode ?? "", a.name, a.reporting ?? "", a.type, a.taxCode ?? "",
    a.description ?? "", a.dashboard ? "Yes" : "No", a.expenseClaims ? "Yes" : "No",
    a.enablePayments ? "Yes" : "No", a.balance ?? "",
  ]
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
    onError: (err) => toast.error("Failed to create account", { description: err.message }),
  })

  const updateMutation = useMutation({
    mutationFn: (formData) => updateChartAccount(formData),
    onSuccess: () => { invalidate(); toast.success("Account updated") },
    onError: (err) => toast.error("Failed to update account", { description: err.message }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteChartAccount(id),
    onSuccess: () => { invalidate(); toast.success("Account deleted") },
    onError: () => toast.error("Failed to delete account"),
  })

  const accounts = data?.accounts ?? []
  const totalPages = data?.totalPages ?? 1

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [editTarget, setEditTarget] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState({})
  const [isDeletingBulk, setIsDeletingBulk] = useState(false)

  const importMutation = useMutation({
    mutationFn: (accts) => bulkCreateChartAccounts(accts),
    onSuccess: (result) => { invalidate(); toast.success(`Imported ${result.count} accounts`) },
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

  // Download the official blank template (headers + one example row).
  function handleTemplate() {
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, TEMPLATE_EXAMPLE])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Chart of Accounts")
    XLSX.writeFile(wb, "chart-of-accounts-template.xlsx")
  }

  function handleExport() {
    const selected = accounts.filter((a) => selectedRowKeys[String(a.id)])
    if (!selected.length) return
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ...selected.map(toRow)])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Chart of Accounts")
    XLSX.writeFile(wb, `chart-of-accounts-export-${selected.length}.xlsx`)
  }

  async function handleBulkDelete() {
    const ids = Object.entries(selectedRowKeys).filter(([, v]) => v).map(([k]) => k)
    if (!ids.length) return
    setIsDeletingBulk(true)
    try {
      await bulkDeleteMutation.mutateAsync(ids.map(Number))
    } finally {
      setIsDeletingBulk(false)
    }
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
          <Button variant="outline" onClick={handleTemplate}>
            <Download className="size-4 mr-1" />
            Template
          </Button>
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
            <DialogContent className="sm:max-w-2xl">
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
          <p className="text-xs text-gray-300 mt-1">Import the template or click Add Account to start.</p>
        </div>
      ) : (
        <div className="rounded-xl border overflow-x-auto text-xs [&_td]:py-2 [&_td]:text-xs [&_th]:text-xs [&_th]:font-medium [&_th]:text-gray-500">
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

      <Dialog open={!!editTarget} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Account</DialogTitle>
            <DialogDescription>Update the chart of account entry.</DialogDescription>
          </DialogHeader>
          {editAccount && (
            <AccountForm account={editAccount} onClose={() => setEditTarget(null)} mutation={updateMutation} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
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

      <CoaImportModal open={importOpen} onClose={() => setImportOpen(false)} mutation={importMutation} />

      <FloatingActionBar
        selectedCount={selectedCount}
        onExport={handleExport}
        onDelete={handleBulkDelete}
        onClear={() => setSelectedRowKeys({})}
        isDeleting={isDeletingBulk}
        showDelete={true}
      />
    </div>
  )
}
