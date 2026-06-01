"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import { parseFinancialUpload, buildBuckets, bucketTotals, fmtMoney } from "@/lib/pnl-utils";
import { saveUpload, getUpload } from "@/lib/local-store";

export default function PLUpload() {
  const [uploading, setUploading] = useState(false);
  const [parsed, setParsed] = useState(() => getUpload("pnl"));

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

  const result = parsed;

  return (
    <div className="flex h-full items-start justify-center p-6">
      <div className="w-full max-w-2xl space-y-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <h1 className="mb-1 text-xl font-semibold text-gray-900">P&amp;L Upload</h1>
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

        {result && (
          <div className="space-y-4">
            <div className="rounded-xl border border-green-200 bg-green-50 p-4">
              <p className="text-sm font-semibold text-green-800">
                ✅ {result.fileName} stored locally
              </p>
              <p className="mt-1 text-xs text-green-600">
                {Object.keys(result.sheets).length} sheet(s) parsed
              </p>
            </div>

            {Object.entries(result.sheets).map(([sheet, data]) => {
              const totals = bucketTotals(data.buckets);
              return (
                <div key={sheet} className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                  <h2 className="text-base font-semibold text-gray-900">{sheet}</h2>
                  <p className="text-xs text-gray-500 mb-4">
                    {data.accountCount} accounts ·{" "}
                    {data.monthsDetected.length} months detected
                  </p>

                  <div className="grid grid-cols-2 gap-3 mb-4 sm:grid-cols-4">
                    <div className="rounded-lg bg-blue-50 p-3">
                      <p className="text-xs text-blue-600 font-medium">Revenue</p>
                      <p className="text-lg font-bold text-blue-900">${fmtMoney(totals.revenue, false)}</p>
                    </div>
                    <div className="rounded-lg bg-green-50 p-3">
                      <p className="text-xs text-green-600 font-medium">Gross Profit</p>
                      <p className="text-lg font-bold text-green-900">${fmtMoney(totals.gp, false)}</p>
                    </div>
                    <div className="rounded-lg bg-orange-50 p-3">
                      <p className="text-xs text-orange-600 font-medium">OpEx</p>
                      <p className="text-lg font-bold text-orange-900">${fmtMoney(totals.opex, false)}</p>
                    </div>
                    <div className="rounded-lg bg-purple-50 p-3">
                      <p className="text-xs text-purple-600 font-medium">Net Profit</p>
                      <p className="text-lg font-bold text-purple-900">${fmtMoney(totals.np, false)}</p>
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
                          <td className="py-1.5 text-right font-mono">${fmtMoney(bucket.actual)}</td>
                          <td className="py-1.5 text-right text-gray-500">{bucket.accounts.length}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
