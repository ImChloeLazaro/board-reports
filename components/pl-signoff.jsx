"use client";

import { useState, useRef, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
import Link from "next/link";
import { parseFinancialUpload, buildBuckets, bucketTotals, fmtMoney } from "@/lib/pnl-utils";
import { saveUpload, getUpload } from "@/lib/local-store";
import { getMonthStatus, setMonthStatus, getMonthPreparer, getMonthApprover } from "@/lib/workflow-store";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const STATUS_STYLES = {
  Open: "bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-100",
  "In Review": "bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100",
  Approved: "bg-green-100 text-green-800 border-green-200 hover:bg-green-100",
  Closed: "bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-100",
};

function formatMonth(monthValue) {
  if (!monthValue) return null;
  const [y, m] = monthValue.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export default function PLSignoff({ userName }) {
  const searchParams = useSearchParams();
  const month = searchParams?.get("month") ?? null;

  const [status, setStatus] = useState("Open");
  const [preparer, setPreparer] = useState(null);
  const [approver, setApprover] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [parsed, setParsed] = useState(null);

  // Read persisted upload from localStorage after mount — intentional
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setParsed(getUpload("pnl")); }, []);

  const prevMonth = useRef(month);
  if (prevMonth.current !== month) {
    prevMonth.current = month;
    if (month) {
      setStatus(getMonthStatus(month));
      setPreparer(getMonthPreparer(month));
      setApprover(getMonthApprover(month));
    }
  }

  function handleWorkflowAction(newStatus) {
    if (!month) return;
    setMonthStatus(month, newStatus, userName);
    setStatus(newStatus);
    setPreparer(getMonthPreparer(month));
    setApprover(getMonthApprover(month));
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const allSheets = {};

        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
          const result = parseFinancialUpload(rows);
          if (!result) continue;

          const buckets = buildBuckets(result.accounts);
          allSheets[sheetName] = {
            accountCount: result.accounts.length,
            monthsDetected: result.monthCols.map((m) => m.monthId),
            hasFY2026: result.fyCol >= 0,
            hasFY2025: result.fy25Col >= 0,
            accounts: result.accounts,
            buckets,
          };
        }

        const uploadData = {
          fileName: file.name,
          fileSize: file.size,
          sheets: allSheets,
        };

        saveUpload("pnl", uploadData);
        setParsed(uploadData);
        setUploading(false);
      } catch (err) {
        alert("Parse failed: " + err.message);
        setUploading(false);
      }
    };

    reader.readAsArrayBuffer(file);
  }

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <Breadcrumb>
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

      <div>
        <h1 className="text-2xl font-semibold text-gray-900">P&amp;L — Sign-off</h1>
        <p className="mt-1 text-sm text-gray-500">
          Upload the P&amp;L file for the selected month, then submit through the Preparer → Reviewer →
          Approver workflow.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Reporting Month</CardTitle>
            <CardDescription>
              The selected reporting period for P&amp;L sign-off
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-base font-medium text-gray-900">
              {month ? formatMonth(month) : "\u2014"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
            <CardDescription>Current workflow state</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Badge className={STATUS_STYLES[status] || ""} variant="outline">
              {status}
            </Badge>
            <div className="flex flex-wrap gap-2">
              {status === "Open" && (
                <Button size="sm" onClick={() => handleWorkflowAction("In Review")}>
                  Submit for Review
                </Button>
              )}
              {status === "In Review" && (
                <>
                  <Button size="sm" onClick={() => handleWorkflowAction("Approved")}>
                    Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleWorkflowAction("Open")}>
                    Reject
                  </Button>
                </>
              )}
              {status === "Approved" && (
                <Button size="sm" onClick={() => handleWorkflowAction("Closed")}>
                  Close Month
                </Button>
              )}
              {status === "Closed" && (
                <Button size="sm" variant="outline" onClick={() => handleWorkflowAction("Open")}>
                  Re-open
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Prepared by</CardTitle>
            <CardDescription>Person who prepared the P&amp;L</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-base font-medium text-gray-900">
              {preparer || "\u2014"}
            </p>
            {!preparer && (
              <p className="mt-1 text-xs text-gray-400">Not yet prepared</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Approved by</CardTitle>
            <CardDescription>Person who approved the P&amp;L</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-base font-medium text-gray-900">
              {approver || "\u2014"}
            </p>
            {!approver && (
              <p className="mt-1 text-xs text-gray-400">Not yet approved</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <h2 className="mb-1 text-xl font-semibold text-gray-900">Upload P&amp;L</h2>
        <p className="mb-6 text-sm text-gray-500">
          Upload an .xlsx profit &amp; loss statement with an{" "}
          <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs">Account</code> column.
        </p>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 p-8 transition hover:bg-blue-100">
          <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFile} />
          <span className="text-sm font-medium text-blue-700">Click to upload or drag &amp; drop</span>
          <span className="mt-1 text-xs text-blue-500">.xlsx files only</span>
        </label>

        {uploading && (
          <p className="mt-4 text-sm text-blue-600 animate-pulse">Parsing file…</p>
        )}
      </div>

      {parsed && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upload Summary</CardTitle>
              <CardDescription>
                ✅ {parsed.fileName} stored locally
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-green-600">
                {Object.keys(parsed.sheets).length} sheet(s) parsed
              </p>
            </CardContent>
          </Card>

          {Object.entries(parsed.sheets).map(([sheet, data]) => {
            const totals = bucketTotals(data.buckets);
            return (
              <Card key={sheet}>
                <CardHeader>
                  <CardTitle>{sheet}</CardTitle>
                  <CardDescription>
                    {data.accountCount} accounts · {data.monthsDetected.length} months detected
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg bg-blue-50 p-3">
                      <p className="text-xs text-blue-600 font-medium">Revenue</p>
                      <p className="text-lg font-bold text-blue-900">
                        ${fmtMoney(totals.revenue, false)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-green-50 p-3">
                      <p className="text-xs text-green-600 font-medium">Gross Profit</p>
                      <p className="text-lg font-bold text-green-900">
                        ${fmtMoney(totals.gp, false)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-orange-50 p-3">
                      <p className="text-xs text-orange-600 font-medium">OpEx</p>
                      <p className="text-lg font-bold text-orange-900">
                        ${fmtMoney(totals.opex, false)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-purple-50 p-3">
                      <p className="text-xs text-purple-600 font-medium">Net Profit</p>
                      <p className="text-lg font-bold text-purple-900">
                        ${fmtMoney(totals.np, false)}
                      </p>
                    </div>
                  </div>

                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-2 font-semibold text-gray-700">Group</th>
                        <th className="text-right py-2 font-semibold text-gray-700">Actual</th>
                        <th className="text-right py-2 font-semibold text-gray-700">Accounts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(data.buckets).map(([group, bucket]) => (
                        <tr key={group} className="border-b border-gray-100">
                          <td className="py-1.5 text-gray-800 font-medium">{group}</td>
                          <td className="py-1.5 text-right font-mono">
                            ${fmtMoney(bucket.actual)}
                          </td>
                          <td className="py-1.5 text-right text-gray-500">
                            {bucket.accounts.length}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
