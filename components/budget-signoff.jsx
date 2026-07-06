"use client";

import Link from "next/link";
import { useState, useMemo, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";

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

import { Loader2, Info, Upload } from "lucide-react";
import { toast } from "sonner";

import { useBudgetReport } from "@/hooks/use-budget-report";
import { resolveCategory, monthIdFromHeader, deriveCategories } from "@/lib/pnl-utils";

const CATEGORY_LABELS = {
  TRADING_INCOME: "Trading Income",
  COST_OF_SALES: "Cost of Sales",
  OPERATING_EXPENSES: "Operating Expenses",
};

function formatMonth(ym) {
  if (!ym) return null;
  return new Date(ym + "-01").toLocaleDateString("en-US", { month: "long", year: "numeric" });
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
}

function parseBudgetSheet(rows) {
  const headerRow = rows.find((r) =>
    r.some((c) => String(c).toLowerCase().includes("account"))
  )
  if (!headerRow) return null

  const headerIndex = rows.indexOf(headerRow)
  const colMap = {}
  headerRow.forEach((cell, i) => {
    const label = String(cell).trim()
    colMap[label] = i
  })

  const accountNoCol = colMap["Account No."] ?? colMap["Account No"] ?? colMap["Account #"] ?? null
  const accountNameCol = colMap["Account Name"] ?? colMap["Account"] ?? null
  if (accountNameCol === null) return null

  // Category map derived from the sheet's section structure (headers /
  // "Total <Section>" footers) rather than hardcoded account names.
  const categoryMap = deriveCategories(rows, accountNameCol)

  const periodLabels = []
  headerRow.forEach((cell, i) => {
    const label = String(cell).trim()
    if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}$/i.test(label)) {
      periodLabels.push({ period: monthIdFromHeader(label) ?? label, col: i })
    }
  })

  const items = []
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const row = rows[i]
    const name = String(row[accountNameCol] ?? "").trim()
    if (!name || name === "Total") continue

    const monthlyValues = []
    for (const { period, col } of periodLabels) {
      const raw = row[col]
      const amount = raw != null && raw !== "" ? Number(String(raw).replace(/[,$]/g, "")) : 0
      monthlyValues.push({ period, amount })
    }

    items.push({
      accountNo: accountNoCol !== null ? String(row[accountNoCol] ?? "").trim() : "",
      accountName: name,
      category: resolveCategory(name, categoryMap),
      monthlyValues,
    })
  }

  if (!items.length) return null

  return { items, itemCount: items.length }
}

export default function BudgetSignoff({ user }) {
  const [parsedData, setParsedData] = useState(null);
  const [savedReport, setSavedReport] = useState(null);
  const [isParsing, setIsParsing] = useState(false);
  const searchParams = useSearchParams();
  const month = searchParams?.get("month") ?? null;

  const { dbReport, isLoading, saveReport, isSaving, updateStatus, deleteItems, isDeleting } = useBudgetReport(month);

  const roleName = user?.roleName;
  const canUpload = roleName && !["principal"].includes(roleName);
  const canAct = roleName && !["principal"].includes(roleName);

  const activeReport = savedReport || dbReport;
  const isSavedData = !parsedData;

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

  const columns = useMemo(() => {
    const cols = [
      {
        accessorKey: "accountNo",
        header: "Account No.",
        meta: { className: "text-left font-mono text-gray-500", cellClassName: "text-left font-mono text-gray-500" },
      },
      {
        accessorKey: "accountName",
        header: "Account Name",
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
        header: p,
        accessorFn: (row) => {
          const mv = (row.monthlyValues || []).find((m) => m.period === p);
          return mv ? Number(mv.amount) : null;
        },
        cell: ({ getValue }) => {
          const v = getValue();
          return v != null ? Number(v).toFixed(2) : "\u2014";
        },
        meta: { className: "text-right font-mono", cellClassName: "text-right font-mono" },
      })),
    ];
    return cols;
  }, [periods]);

  const tableItems = useMemo(
    () => savedReport?.items || parsedData?.items || dbReport?.items || [],
    [savedReport, parsedData, dbReport]
  );

  const tableTitle = savedReport
    ? `Saved Items (${savedReport.itemCount})`
    : parsedData
      ? `Uploaded Items (${parsedData.itemCount})`
      : dbReport
        ? `Stored Items (${dbReport.itemCount})`
        : null;

  async function handleSave() {
    if (!parsedData) return;
    const payload = {
      items: parsedData.items,
      fileName: parsedData.fileName,
      reportingMonth: month,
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
    } else {
      try {
        await deleteItems(keys);
      } catch (err) {
        toast.error("Failed to delete items", { description: err.message });
        return;
      }
    }
    setSelectedRowKeys({});
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array", cellFormula: false });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

        const result = parseBudgetSheet(rows);
        if (!result) {
          toast.error("Parse failed", {
            description: "Could not find expected columns (Account No., Account Name, and monthly columns). Please check the file format.",
          });
          setIsParsing(false);
          return;
        }

        setParsedData({ ...result, fileName: file.name, reportingMonth: month });
        setSavedReport(null);
        setSelectedRowKeys({});
        setIsParsing(false);

        toast.success(`Parsed ${result.itemCount} items from ${file.name}`, {
          description: "Review the data below, then click Save to Database",
        });
      } catch (err) {
        toast.error("Parse failed", { description: err.message });
        setIsParsing(false);
      }
    };

    reader.readAsArrayBuffer(file);
    e.target.value = "";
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
              <BreadcrumbPage>Budget — Sign-off</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex items-center gap-2">
          {parsedData && canAct && (
            <button
              onClick={handleSave}
              disabled={isSaving || !!pendingAction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="size-4 animate-spin" />}
              {isSaving ? "Saving " : "Save to Database"}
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
            <CardTitle className="text-white">Budget Upload</CardTitle>
            <CardDescription className="text-blue-100">
              Upload the budget file for the selected month, then submit
              through the Preparer → Reviewer → Approver workflow.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Reporting Month</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "" : formatMonth(displayMonth) || "-"}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Status</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "" : displayStatus}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white font-semibold">Preparer</CardTitle>
                <CardDescription className="text-blue-100 capitalize">
                  {isLoading ? " " : displayPreparer}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Approver</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? " " : displayApprover}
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
            <label className="flex cursor-pointer flex-col items-center justify-center py-4">
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFile}
                disabled={isParsing}
              />
              <div className="flex items-center gap-2 text-blue-800 font-semibold">
                {isParsing ? (
                  <>
                    <Loader2 className="size-5 animate-spin" />
                    <h5>Parsing</h5>
                  </>
                ) : (
                  <>
                    <Upload className="size-5" />
                    <h5>Upload Budget file</h5>
                  </>
                )}
              </div>
              <span className="mt-1 text-xs text-gray-500">
                Click to upload an .xlsx Budget file
              </span>
            </label>
          </CardContent>
        </Card>
      </div>}

      {tableItems.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">{tableTitle}</h2>
          <DataTable
            columns={columns}
            data={tableItems}
            getRowId={getRowId}
            onSelectedRowsChange={setSelectedRowKeys}
            enableRowSelection={canAct}
          />
        </div>
      )}

      {isLoading && month && (
        <div className="flex items-center justify-center py-8 text-sm text-gray-500">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Loading report 
        </div>
      )}

      <FloatingActionBar
        selectedCount={selectedCount}
        onDelete={handleDeleteSelected}
        onClear={() => setSelectedRowKeys({})}
        isDeleting={isDeleting}
        showDelete={canAct}
      />
    </div>
  );
}
