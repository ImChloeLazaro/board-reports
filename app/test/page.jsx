"use client";

import { UploadButton } from "@/lib/uploadthing";
import { useState } from "react";

export default function BudgetUpload() {
  const [result, setResult] = useState(null);
  const [uploading, setUploading] = useState(false);

  function logClientResult(res) {
    if (!res || !res[0]) return;
    const { fileName, sheets } = res[0].serverData;

    console.group(`📊 Client received: ${fileName}`);
    for (const [sheetName, data] of Object.entries(sheets)) {
      console.group(`  Sheet: "${sheetName}"`);
      console.log("  Accounts found   :", data.accountCount);
      console.log("  Months detected  :", data.monthsDetected.join(", ") || "none");
      console.log("  Has FY2026 col   :", data.hasFY2026);
      console.log("  Has FY2025 col   :", data.hasFY2025);

      console.group("  Accounts (raw):");
      for (const acc of data.accounts) {
        console.log(
          `    • ${acc.name}`,
          "| FY2026:", acc.fy2026 ?? "—",
          "| FY2025:", acc.fy2025 ?? "—",
          "| Monthly:", acc.months
        );
      }
      console.groupEnd();

      console.group("  P&L Buckets:");
      for (const [group, bucket] of Object.entries(data.buckets)) {
        console.log(`    [${group}]  total: $${bucket.actual.toLocaleString()}`);
        for (const a of bucket.accounts) {
          console.log(`       └─ ${a.name}: $${a.value.toLocaleString()}`);
        }
      }
      console.groupEnd();

      console.groupEnd();
    }
    console.groupEnd();
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-24 bg-gray-50">
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold text-gray-900">Budget Upload</h1>
        <p className="mb-6 text-sm text-gray-500">
          Upload an .xlsx file with an <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs">Account</code> column.
          Parsed results will log to the server console and the browser console.
        </p>

        <UploadButton
          endpoint="xlsxUploader"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onUploadBegin={() => {
            setUploading(true);
            setResult(null);
            console.log("⏳ Upload started...");
          }}
          onClientUploadComplete={(res) => {
            setUploading(false);
            setResult(res[0]?.serverData ?? null);
            logClientResult(res);
          }}
          onUploadError={(error) => {
            setUploading(false);
            console.error("❌ Upload error:", error.message);
            alert(`Upload failed: ${error.message}`);
          }}
        />

        {uploading && (
          <p className="mt-4 text-sm text-blue-600 animate-pulse">
            Uploading and parsing…
          </p>
        )}

        {result && (
          <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4">
            <p className="text-sm font-semibold text-green-800">
              ✅ {result.fileName} parsed successfully
            </p>
            {Object.entries(result.sheets).map(([sheet, data]) => (
              <div key={sheet} className="mt-3">
                <p className="text-xs font-medium text-green-700">Sheet: {sheet}</p>
                <ul className="mt-1 space-y-0.5 text-xs text-green-700">
                  <li>Accounts: {data.accountCount}</li>
                  <li>Months: {data.monthsDetected.join(", ") || "none detected"}</li>
                  <li>FY2026 column: {data.hasFY2026 ? "✓" : "✗"}</li>
                  <li>P&L groups: {Object.keys(data.buckets).join(", ")}</li>
                </ul>
              </div>
            ))}
            <p className="mt-3 text-xs text-green-600 italic">
              Open DevTools → Console for full account-level detail
            </p>
          </div>
        )}
      </div>
    </main>
  );
}