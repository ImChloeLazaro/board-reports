"use client"

import { useState } from "react"
import { UploadDropzone } from "@/lib/uploadthing"

export default function ARUploadForm({ user }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">AR Upload</h1>
        <p className="mt-1 text-sm text-gray-500">
          Drop an .xlsx AR aging report — file uploads to UploadThing, data is extracted and saved to the database automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700">User</h3>
          <p className="mt-1 text-base font-medium text-gray-900">{user?.name || user?.email}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700">Roles</h3>
          <p className="mt-1 text-sm text-gray-600">Preparer · Reviewer · Approver</p>
          <p className="text-xs text-gray-400">All set to current user</p>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <h2 className="mb-1 text-xl font-semibold text-gray-900">Upload A/R Aging</h2>
        <p className="mb-6 text-sm text-gray-500">
          Expected columns: Contact, Current, 1–30, 31–60, 61–90, 91+, Total
        </p>

        <UploadDropzone
          endpoint="arUploader"
          onClientUploadComplete={(res) => {
            setResult(res?.[0] ?? null)
            setError(null)
          }}
          onUploadError={(err) => {
            setError(err.message)
            setResult(null)
          }}
        />
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          ✅ Saved! Report ID: <code className="font-mono">{result.reportId}</code> —{" "}
          {result.itemCount} items from <strong>{result.fileName}</strong>
        </div>
      )}

      {result?.items && result.items.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Stored Items ({result.itemCount})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 font-semibold text-gray-700">Contact</th>
                  <th className="text-right py-2 font-semibold text-gray-700">Current</th>
                  <th className="text-right py-2 font-semibold text-gray-700">1–30</th>
                  <th className="text-right py-2 font-semibold text-gray-700">31–60</th>
                  <th className="text-right py-2 font-semibold text-gray-700">61–90</th>
                  <th className="text-right py-2 font-semibold text-gray-700">91–120</th>
                  <th className="text-right py-2 font-semibold text-gray-700">121+</th>
                  <th className="text-right py-2 font-semibold text-gray-700">Total</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((item, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-1.5 text-gray-800">{item.contact}</td>
                    <td className="py-1.5 text-right font-mono">{Number(item.current).toFixed(2)}</td>
                    <td className="py-1.5 text-right font-mono">{Number(item.less1Month).toFixed(2)}</td>
                    <td className="py-1.5 text-right font-mono">{Number(item.month1).toFixed(2)}</td>
                    <td className="py-1.5 text-right font-mono">{Number(item.month2).toFixed(2)}</td>
                    <td className="py-1.5 text-right font-mono">{Number(item.month3).toFixed(2)}</td>
                    <td className="py-1.5 text-right font-mono">{Number(item.older).toFixed(2)}</td>
                    <td className="py-1.5 text-right font-mono font-semibold">{Number(item.total).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
