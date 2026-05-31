"use client";

import { UploadButton } from "@/lib/uploadthing";

export default function BudgetUpload() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between p-24">
      <UploadButton
        endpoint="xlsxUploader"            // matches the key in core.ts
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onClientUploadComplete={(res) => {
          console.log("Uploaded file:", res);
          // res[0].url  → CDN link to the file
          // res[0].name → original filename
          alert("Budget uploaded!");
        }}
        onUploadError={(error) => {
          alert(`Upload failed: ${error.message}`);
        }}
      />
    </main>
  );
}