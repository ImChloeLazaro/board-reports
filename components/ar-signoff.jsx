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
import { useArReport } from "@/hooks/use-ar-report";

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

const columns = [
  {
    accessorKey: "contact",
    header: "Contact",
    meta: { className: "text-left" },
  },
  {
    accessorKey: "current",
    header: "Current",
    meta: { className: "text-right font-mono", cellClassName: "text-right font-mono" },
    cell: ({ getValue }) => Number(getValue()).toFixed(2),
  },
  {
    accessorKey: "less1Month",
    header: "1–30",
    meta: { className: "text-right font-mono", cellClassName: "text-right font-mono" },
    cell: ({ getValue }) => Number(getValue()).toFixed(2),
  },
  {
    accessorKey: "month1",
    header: "31–60",
    meta: { className: "text-right font-mono", cellClassName: "text-right font-mono" },
    cell: ({ getValue }) => Number(getValue()).toFixed(2),
  },
  {
    accessorKey: "month2",
    header: "61–90",
    meta: { className: "text-right font-mono", cellClassName: "text-right font-mono" },
    cell: ({ getValue }) => Number(getValue()).toFixed(2),
  },
  {
    accessorKey: "month3",
    header: "91–120",
    meta: { className: "text-right font-mono", cellClassName: "text-right font-mono" },
    cell: ({ getValue }) => Number(getValue()).toFixed(2),
  },
  {
    accessorKey: "older",
    header: "121+",
    meta: { className: "text-right font-mono", cellClassName: "text-right font-mono" },
    cell: ({ getValue }) => Number(getValue()).toFixed(2),
  },
  {
    accessorKey: "total",
    header: "Total",
    meta: { className: "text-right font-mono font-semibold", cellClassName: "text-right font-mono font-semibold" },
    cell: ({ getValue }) => Number(getValue()).toFixed(2),
  },
];

export default function ARSignoff({ user }) {
  const [parsedData, setParsedData] = useState(null);
  const [savedReport, setSavedReport] = useState(null);
  const searchParams = useSearchParams();
  const month = searchParams?.get("month") ?? null;

  const { dbReport, isLoading, saveReport, isSaving, updateStatus, deleteItems, isDeleting } = useArReport(month);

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
    try {
      const report = await saveReport(parsedData);
      if (report) {
        setSavedReport(report);
        setParsedData(null);
        setSelectedRowKeys({});
      }
    } catch (err) {
      toast.error("Failed to save report", { description: err.message });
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
              <BreadcrumbPage>AR — Sign-off</BreadcrumbPage>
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
            <CardTitle className="text-white">A/R Aging Upload</CardTitle>
            <CardDescription className="text-blue-100">
              Upload the AR aging file for the selected month, then submit
              through the Preparer → Reviewer → Approver workflow.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <Card size="sm" className="border-0 bg-white/10 text-white backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Reporting Month</CardTitle>
                <CardDescription className="text-blue-100">
                  {isLoading ? "…" : formatMonth(displayMonth) || "-"}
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
              endpoint="arUploader"
              input={month ? { reportingMonth: month } : undefined}
              content={{
                button({ ready, isUploading }) {
                  if (isUploading) return (
                    <div className="flex items-center gap-2 m-2">
                      <Loader2 className="size-5 animate-spin" />
                      <h5>Uploading…</h5>
                    </div>
                  );
                  if (ready) return (
                    <div className="flex items-center gap-2 m-2">
                      <Upload className="size-5" />
                      <h5>Upload Accounts Receivable file</h5>
                    </div>
                  );
                  return "Getting ready...";
                },
                allowedContent({ ready, isUploading }) {
                  if (!ready) return "Checking what you allow";
                  return "Click to upload an .xlsx file (use the Aretex template format)";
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
          Loading report…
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
