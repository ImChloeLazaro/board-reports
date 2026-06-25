"use client";

import Link from "next/link";
import { useState, useMemo, useCallback } from "react";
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

import { Loader2, Info, Upload } from "lucide-react";
import { toast } from "sonner";

import { UploadButton } from "@/lib/uploadthing";
import { usePlReport } from "@/hooks/use-pl-report";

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

export default function PLSignoff({ user }) {
  const [parsedData, setParsedData] = useState(null);
  const [savedReport, setSavedReport] = useState(null);
  const searchParams = useSearchParams();
  const month = searchParams?.get("month") ?? null;

  const { dbReport, isLoading, saveReport, isSaving, updateStatus } = usePlReport(month);

  const roleName = user?.roleName;
  const canUpload = roleName && !["principal"].includes(roleName);
  const canAct = roleName && !["principal"].includes(roleName);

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
        accessorKey: "accountName",
        header: "Account",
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
              <BreadcrumbPage>P&amp;L — Sign-off</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex items-center gap-2">
          {parsedData && (
            <button
              onClick={handleSave}
              disabled={isSaving || !!pendingAction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="size-4 animate-spin" />}
              {isSaving ? "Saving\u2026" : "Save to Database"}
            </button>
          )}
          {!parsedData && STATUS_ACTIONS[activeReport?.status]?.map((action) => (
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
            <CardTitle className="text-white">P&amp;L Upload</CardTitle>
            <CardDescription className="text-blue-100">
              Upload the P&amp;L file for the selected month, then submit
              through the Preparer \u2192 Reviewer \u2192 Approver workflow.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Reporting Month</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "\u2026" : formatMonth(displayMonth) || "-"}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Status</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "\u2026" : displayStatus}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white font-semibold">Preparer</CardTitle>
                <CardDescription className="text-blue-100 capitalize">
                  {isLoading ? "\u2026" : displayPreparer}
                </CardDescription>
              </CardHeader>
            </Card>
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Approver</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "\u2026" : displayApprover}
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
            <UploadButton
              className="w-full ut-button:bg-white ut-button:text-blue-800 ut-button:font-semibold ut-button:ring-1 ut-button:ring-blue-200 ut-button:rounded-lg ut-button:shadow-sm
                ut-allowed-content:text-gray-500 ut-allowed-content:text-xs
                ut-container:flex ut-container:flex-col ut-container:items-center ut-container:gap-2"
              appearance={{ button: "w-auto" }}
              endpoint="plUploader"
              content={{
                button({ ready, isUploading }) {
                  if (isUploading) return (
                    <div className="flex items-center gap-2 m-2">
                      <Loader2 className="size-5 animate-spin" />
                      <h5>Uploading\u2026</h5>
                    </div>
                  );
                  if (ready) return (
                    <div className="flex items-center gap-2 m-2">
                      <Upload className="size-5" />
                      <h5>Upload P&amp;L file</h5>
                    </div>
                  );
                  return "Getting ready...";
                },
                allowedContent({ ready, isUploading }) {
                  if (!ready) return "Checking what you allow";
                  return "Click to upload an .xlsx P&L file";
                },
              }}
              onClientUploadComplete={(res) => {
                const data = res?.[0]?.serverData;
                if (data) {
                  setParsedData(data);
                  setSavedReport(null);
                  toast.success(`Parsed ${data.itemCount} items from ${data.fileName}`, {
                    description: "Review the data below, then click Save to Database",
                  });
                }
              }}
              onUploadError={(err) => {
                toast.error("Upload failed", { description: err.message });
              }}
            />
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
          Loading report\u2026
        </div>
      )}

      <FloatingActionBar
        selectedCount={selectedCount}
        onDelete={handleDeleteSelected}
        onClear={() => setSelectedRowKeys({})}
        isDeleting={false}
        showDelete={canAct}
      />
    </div>
  );
}
