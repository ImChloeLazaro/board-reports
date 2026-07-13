"use server";

import { parseExcelFile } from "@/lib/upload-sheet";

// Parses an uploaded .xlsx Forecast file on the server and returns the payload
// the client renders. Forecast exports have fewer Trading Income sub-accounts
// than Actuals — parse as-is, no reconciliation. Returns `{ error }` on
// failure so the client can toast without a thrown 500.
export async function processForecastUpload(formData) {
  const file = formData.get("file");

  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    return { error: "No file provided." };
  }

  try {
    const { payload } = await parseExcelFile(file, { reportType: "FORECAST" });

    return {
      data: {
        items: payload.items,
        itemCount: payload.items.length,
        fileName: payload.fileName,
        principal: payload.principal,
      },
    };
  } catch (err) {
    return { error: err?.message || "Failed to parse the Forecast file." };
  }
}
