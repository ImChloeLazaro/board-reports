"use client";

import Link from "next/link";
import { useState, useMemo, useCallback, useTransition } from "react";
import { useSearchParams } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

import { Item, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import { DataTable } from "@/components/data-table";
import { FloatingActionBar } from "@/components/floating-action-bar";
import { UploadedReportsDrawer } from "@/components/uploaded-reports-drawer";

import { Loader2, Info, Upload } from "lucide-react";
import { toast } from "sonner";

import { fmtAmount } from "@/lib/format";

const CATEGORY_LABELS = {
  TRADING_INCOME: "Trading Income",
  COST_OF_SALES: "Cost of Sales",
  OPERATING_EXPENSES: "Operating Expenses",
};

// Per-report-type copy. Everything else is identical across P&L / Budget /
// Forecast, so the three signoff components are thin wrappers around this one.
const REPORT_CONFIG = {
  PROFIT_LOSS: { noun: "P&L", breadcrumb: "P&L — Sign-off", cardTitle: "P&L Upload" },
  BUDGET: { noun: "Budget", breadcrumb: "Budget — Sign-off", cardTitle: "Budget Upload" },
  FORECAST: { noun: "Forecast", breadcrumb: "Forecast — Sign-off", cardTitle: "Forecast Upload" },
};

function formatMonthLong(ym) {
  if (!ym) return null;
  return new Date(ym + "-01").toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

// Compact month label for table column headers, e.g. "2025-07" → "Jul 2025".
function formatMonthShort(ym) {
  if (!ym) return ym;
  return new Date(ym + "-01").toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

// Inline-editable month value cell (TanStack `cell`). Displays the formatted
// amount; on click it becomes a number input. Commits on blur / Enter, reverts
// on Escape, and calls `table.options.meta.updateData(rowIndex, columnId, num)`.
// When `meta.canEdit` is false it renders read-only text.
function EditableMonthCell({ getValue, row, column, table }) {
  const raw = getValue();
  const meta = table.options.meta || {};
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  if (!meta.canEdit) {
    return <span className="tabular-nums">{raw != null ? fmtAmount(raw) : "—"}</span>;
  }

  function startEdit() {
    setDraft(raw != null ? String(raw) : "");
    setEditing(true);
  }

  function commit() {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed === "") return; // empty → treat as no change
    const num = Number(trimmed);
    if (Number.isNaN(num)) {
      toast.error("Enter a valid number");
      return;
    }
    if (num === (raw ?? null)) return; // unchanged
    meta.updateData?.(row.index, column.id, num);
  }

  const display = raw != null ? fmtAmount(raw) : "—";

  if (!editing) {
    // Border matches the editing state (transparent here) so switching to edit
    // adds no width. Hover ring is a box-shadow → never affects layout.
    return (
      <button
        type="button"
        onClick={startEdit}
        title="Click to edit"
        className="w-full rounded border border-transparent px-1 text-right tabular-nums hover:bg-blue-50 hover:ring-1 hover:ring-blue-200"
      >
        {display}
      </button>
    );
  }

  // The input is absolutely positioned (out of flow), so it can't affect the
  // column width. An invisible in-flow sizer holds the exact display width, so
  // the cell/column stays identical whether displaying or editing.
  return (
    <span className="relative block">
      <span aria-hidden className="invisible block px-1 text-right tabular-nums">
        {display}
      </span>
      <input
        autoFocus
        type="number"
        step="0.01"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            setEditing(false);
          }
        }}
        className="absolute inset-0 h-full w-full rounded border border-blue-400 bg-white px-1 text-right tabular-nums outline-none focus:ring-1 focus:ring-blue-400 [appearance:textfield] [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none"
      />
    </span>
  );
}

const STATUS_ACTIONS = {
  OPEN: [{ label: "Submit for Review", status: "FOR_REVIEW", className: "bg-orange-600 hover:bg-orange-500" }],
  FOR_REVIEW: [
    { label: "Approve", status: "APPROVED", className: "bg-green-700 hover:bg-green-600" },
    { label: "Reject", status: "REJECTED", className: "bg-red-700 hover:bg-red-600" },
  ],
  APPROVED: [
    { label: "Close Month", status: "CLOSED", className: "bg-blue-800 hover:bg-blue-700" },
    { label: "Re-open", status: "OPEN", className: "bg-gray-500 hover:bg-gray-400" },
  ],
  REJECTED: [{ label: "Re-open", status: "OPEN", className: "bg-gray-500 hover:bg-gray-400" }],
  CLOSED: [{ label: "Re-open", status: "OPEN", className: "bg-gray-500 hover:bg-gray-400" }],
};

// Shared upload + sign-off surface for every financial report type.
//   reportType   — "PROFIT_LOSS" | "BUDGET" | "FORECAST"
//   useReport    — the matching React Query hook (usePlReport / useBudgetReport / useForecastReport)
//   uploadAction — the matching Server Action (processUpload / processBudgetUpload / processForecastUpload)
export default function ReportSignoff({ user, reportType, useReport, uploadAction }) {
  const config = REPORT_CONFIG[reportType] ?? REPORT_CONFIG.PROFIT_LOSS;

  const [parsedData, setParsedData] = useState(null);
  const [savedReport, setSavedReport] = useState(null);
  const [isUploading, startUpload] = useTransition();
  const searchParams = useSearchParams();
  const month = searchParams?.get("month") ?? null;

  const { dbReport, isLoading, saveReport, isSaving, updateStatus, deleteItems, isDeleting, updateValue } =
    useReport(month);

  const roleName = user?.roleName;
  const canUpload = roleName && !["principal"].includes(roleName);
  const canAct = roleName && !["principal"].includes(roleName);
  // Editing values mirrors the server-side gate: principals and read-only can't.
  const canEdit = roleName && !["principal", "read-only"].includes(roleName);

  const activeReport = savedReport || dbReport;

  const [selectedRowKeys, setSelectedRowKeys] = useState({});
  const [pendingAction, setPendingAction] = useState(null);

  function handleStatusUpdate(newStatus) {
    setPendingAction(newStatus);
    updateStatus({ reportId: activeReport.reportId, newStatus })
      .then(() => setSavedReport(null))
      .finally(() => setPendingAction(null));
  }

  const getRowId = useCallback((row, index) => row.id ?? String(index), []);

  const displayMonth = savedReport?.reportingMonth || parsedData?.reportingMonth || dbReport?.reportingMonth || month;
  const displayStatus = savedReport?.status || dbReport?.status || (parsedData ? "PENDING SAVE" : "-");
  const displayPreparer = savedReport?.preparer || dbReport?.preparer || (parsedData ? user?.name || user?.email : "-");
  const displayApprover = savedReport?.approver || dbReport?.approver || "-";
  const displayPrincipal = savedReport?.principal || parsedData?.principal || dbReport?.principal || "-";

  const periods = useMemo(() => {
    const source = savedReport?.items || parsedData?.items || dbReport?.items || [];
    const set = new Set();
    for (const item of source) {
      for (const mv of (item.monthlyValues || [])) {
        set.add(mv.period);
      }
    }
    return [...set].sort();
  }, [savedReport, parsedData, dbReport]);

  const tableItems = useMemo(() => {
    const source = savedReport?.items || parsedData?.items || dbReport?.items || [];
    // Safety net for reports saved before parseExcelFile filtered these out:
    // drop blanks, "Total <Section>" footers, and value-less section headers.
    return source.filter((item) => {
      const name = (item.accountName || "").trim();
      if (!name) return false;
      if (/^total\s+/i.test(name)) return false;
      return (item.monthlyValues || []).some((mv) => Number(mv.amount) !== 0);
    });
  }, [savedReport, parsedData, dbReport]);

  // Commit an inline month-value edit. Unsaved uploads edit local state only;
  // saved/stored rows persist to the DB (optimistically) via the hook mutation.
  const handleUpdateData = useCallback(
    (rowIndex, columnId, amount) => {
      const target = tableItems[rowIndex];
      if (!target) return;

      const patch = (item) => {
        const mvs = item.monthlyValues || [];
        const exists = mvs.some((mv) => mv.period === columnId);
        const monthlyValues = exists
          ? mvs.map((mv) => (mv.period === columnId ? { ...mv, amount } : mv))
          : [...mvs, { period: columnId, amount }];
        return { ...item, monthlyValues };
      };

      // Unsaved parsed upload: no DB row yet → local only.
      if (parsedData) {
        setParsedData((pd) => pd && { ...pd, items: pd.items.map((it) => (it === target ? patch(it) : it)) });
        return;
      }

      // Saved report is rendered from local state (shadows the query cache), so
      // patch it locally too; the row id drives DB persistence below.
      if (savedReport) {
        setSavedReport((sr) => sr && { ...sr, items: sr.items.map((it) => (it === target ? patch(it) : it)) });
      }

      if (target.id) {
        updateValue?.({ rowId: target.id, columnName: columnId, amount });
      }
    },
    [tableItems, parsedData, savedReport, updateValue]
  );

  // Show the Account No. column only when the data carries account numbers
  // (Budget/Forecast exports do; the P&L export typically does not).
  const hasAccountNo = useMemo(
    () => tableItems.some((item) => (item.accountNo || "").trim() !== ""),
    [tableItems]
  );

  const columns = useMemo(() => {
    const cols = [];
    if (hasAccountNo) {
      cols.push({
        accessorKey: "accountNo",
        header: "Account No.",
        meta: { className: "text-left font-mono text-gray-500", cellClassName: "text-left font-mono text-gray-500" },
      });
    }
    cols.push(
      {
        accessorKey: "accountName",
        header: hasAccountNo ? "Account Name" : "Account",
        meta: { className: "text-left font-medium" },
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ getValue }) => CATEGORY_LABELS[getValue()] || getValue(),
        meta: { className: "text-left" },
      },
      ...periods.map((p) => ({
        id: p,
        header: formatMonthShort(p),
        accessorFn: (row) => {
          const mv = (row.monthlyValues || []).find((m) => m.period === p);
          return mv ? Number(mv.amount) : null;
        },
        cell: EditableMonthCell,
        meta: { className: "text-right font-mono", cellClassName: "text-right font-mono" },
      }))
    );
    return cols;
  }, [periods, hasAccountNo]);

  // Month the summary cards report on: the URL month, else the latest period present.
  const summaryMonth = useMemo(() => {
    if (displayMonth) return displayMonth;
    const set = new Set();
    for (const item of tableItems) {
      for (const mv of item.monthlyValues || []) set.add(mv.period);
    }
    return [...set].sort().at(-1) ?? null;
  }, [displayMonth, tableItems]);

  // Per-category totals for the summary month — never persisted, always
  // recomputed from the rows on display. Accumulates every real category
  // present (including OTHER_INCOME) so the computed cards below can read them.
  const categoryTotals = useMemo(() => {
    const totals = {};
    for (const item of tableItems) {
      const mv = (item.monthlyValues || []).find((m) => m.period === summaryMonth);
      if (mv) totals[item.category] = (totals[item.category] || 0) + (Number(mv.amount) || 0);
    }
    return totals;
  }, [tableItems, summaryMonth]);

  // Computed subtotals — derived at display time, NOT categories. These are
  // deliberately kept out of CATEGORY_LABELS (which maps real ReportRow
  // categories); missing categories fall back to 0, never NaN.
  const grossProfit =
    (categoryTotals.TRADING_INCOME ?? 0) - (categoryTotals.COST_OF_SALES ?? 0);
  const netProfit =
    grossProfit + (categoryTotals.OTHER_INCOME ?? 0) - (categoryTotals.OPERATING_EXPENSES ?? 0);

  // Summary cards in P&L order. `accent` marks the computed (non-category)
  // cards; Other Income only appears when it has a non-zero total.
  const summaryCards = [
    { key: "TRADING_INCOME", label: "Trading Income", value: categoryTotals.TRADING_INCOME ?? 0, accent: "border-l-4 border-blue-600" },
    { key: "COST_OF_SALES", label: "Cost of Sales", value: categoryTotals.COST_OF_SALES ?? 0, accent: "border-l-4 border-amber-500" },
    { key: "GROSS_PROFIT", label: "Gross Profit", value: grossProfit, accent: "border-l-4 border-emerald-600" },
    ...((categoryTotals.OTHER_INCOME ?? 0) !== 0
      ? [{ key: "OTHER_INCOME", label: "Other Income", value: categoryTotals.OTHER_INCOME, accent: "border-l-4 border-sky-500" }]
      : []),
    { key: "OPERATING_EXPENSES", label: "Operating Expenses", value: categoryTotals.OPERATING_EXPENSES ?? 0, accent: "border-l-4 border-rose-500" },
    { key: "NET_PROFIT", label: "Net Profit", value: netProfit, accent: "border-l-4 border-indigo-700" },
  ];

  const tableTitle = savedReport
    ? `Saved Items (${savedReport.itemCount})`
    : parsedData
      ? `Uploaded Items (${parsedData.itemCount})`
      : dbReport
        ? `Stored Items (${dbReport.itemCount})`
        : null;

  function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    // Reset so re-selecting the same file still fires onChange.
    e.target.value = "";

    startUpload(async () => {
      const result = await uploadAction(formData);
      if (result?.error) {
        toast.error("Upload failed", { description: result.error });
        return;
      }
      const data = result.data;
      setParsedData(data);
      setSavedReport(null);
      setSelectedRowKeys({});
      toast.success(`Parsed ${data.itemCount} items from ${data.fileName}`, {
        description: "Review the data below, then click Save to Database",
      });
    });
  }

  async function handleSave() {
    if (!parsedData) return;
    const payload = {
      items: parsedData.items,
      fileName: parsedData.fileName,
      reportingMonth: month,
      reportBy: parsedData.principal ?? null,
    };
    const report = await saveReport(payload);
    if (report) {
      setSavedReport(report);
      setParsedData(null);
      setSelectedRowKeys({});
    }
  }

  async function handleDeleteSelected() {
    const keys = Object.keys(selectedRowKeys).filter((k) => selectedRowKeys[k]);
    if (!keys.length) return;

    if (parsedData) {
      const remaining = parsedData.items.filter((_, i) => !selectedRowKeys[String(i)]);
      setParsedData({ ...parsedData, items: remaining, itemCount: remaining.length });
    } else if (deleteItems) {
      try {
        await deleteItems(keys);
      } catch (err) {
        toast.error("Failed to delete items", { description: err.message });
        return;
      }
    }
    setSelectedRowKeys({});
  }

  const selectedCount = Object.values(selectedRowKeys).filter(Boolean).length;

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-6">
      <div className="flex items-center justify-between shrink-0">
        <Breadcrumb size="sm">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/">Home</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/upload">Uploads</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{config.breadcrumb}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex items-center gap-2">
          <UploadedReportsDrawer />
          {parsedData && canAct && (
            <button
              onClick={handleSave}
              disabled={isSaving || !!pendingAction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="size-4 animate-spin" />}
              {isSaving ? "Saving…" : "Save to Database"}
            </button>
          )}
          {canAct && !parsedData && STATUS_ACTIONS[activeReport?.status]?.map((action) => (
            <button
              key={action.status}
              onClick={() => handleStatusUpdate(action.status)}
              disabled={!!pendingAction}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${action.className}`}
            >
              {pendingAction === action.status && <Loader2 className="size-4 animate-spin" />}
              {action.label}
            </button>
          ))}
        </div>
      </div>

      <div className="shrink-0">
        <Card className="border-0 bg-gradient-to-br from-blue-900 to-blue-800 text-white">
          <CardHeader>
            <CardTitle className="text-white">{config.cardTitle}</CardTitle>
            <CardDescription className="text-blue-100">
              Upload the {config.noun} file for the selected month, then submit
              through the Preparer &rarr; Reviewer &rarr; Approver workflow.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-5 gap-2">
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Reporting Month</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "…" : formatMonthLong(displayMonth) || "-"}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Status</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "…" : displayStatus}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white font-semibold">Preparer</CardTitle>
                <CardDescription className="text-blue-100 capitalize">
                  {isLoading ? "…" : displayPreparer}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Approver</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "…" : displayApprover}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Principal</CardTitle>
                <CardDescription className="text-blue-100 capitalize">
                  {isLoading ? "…" : displayPrincipal}
                </CardDescription>
              </CardHeader>
            </Card>
          </CardContent>
        </Card>
      </div>

      <div className="shrink-0">
        <Item variant="outline" size="sm">
          <ItemMedia>
            <Info className="size-5" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle className="text-sm text-gray-700">
              <span className="font-semibold">Preparers, Reviewers, Approvers,</span>{" "}
              and <span className="font-semibold">Admins</span> can upload files.{" "}
              <span className="font-semibold">Principals</span> and{" "}
              <span className="font-semibold">read-only users</span> can view only.
            </ItemTitle>
          </ItemContent>
        </Item>
      </div>

      {canUpload && <div className="shrink-0">
        <Card size="sm" className="border-2 border-dashed border-blue-500 bg-blue-100">
          <CardContent>
            <form className="flex flex-col items-center gap-2">
              <label
                className={`inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 font-semibold text-blue-800 shadow-sm ring-1 ring-blue-200 transition-colors hover:bg-blue-50 ${
                  isUploading ? "cursor-wait opacity-70" : "cursor-pointer"
                }`}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="size-5 animate-spin" />
                    <h5>Uploading…</h5>
                  </>
                ) : (
                  <>
                    <Upload className="size-5" />
                    <h5>Upload {config.noun} file</h5>
                  </>
                )}
                <input
                  type="file"
                  name="file"
                  accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={handleUpload}
                />
              </label>
              <p className="text-xs text-gray-500">
                Click to upload an .xlsx {config.noun} file
              </p>
            </form>
          </CardContent>
        </Card>
      </div>}

      {tableItems.length > 0 && (
        <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
          {summaryCards.map((card) => (
            <Card key={card.key} size="sm" className={card.accent}>
              <CardHeader>
                <CardTitle>{card.label}</CardTitle>
                <CardDescription>
                  {Number(card.value || 0).toLocaleString("en-AU", {
                    style: "currency",
                    currency: "AUD",
                  })}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}

      {tableItems.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">{tableTitle}</h2>
          <DataTable
            columns={columns}
            data={tableItems}
            getRowId={getRowId}
            onSelectedRowsChange={setSelectedRowKeys}
            enableRowSelection={canAct}
            meta={{ updateData: handleUpdateData, canEdit }}
          />
        </div>
      )}

      {isLoading && month && (
        <div className="flex items-center justify-center py-8 text-sm text-gray-500">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Loading report…
        </div>
      )}

      <FloatingActionBar
        selectedCount={selectedCount}
        onDelete={handleDeleteSelected}
        onClear={() => setSelectedRowKeys({})}
        isDeleting={!!isDeleting}
        showDelete={canAct}
      />
    </div>
  );
}
