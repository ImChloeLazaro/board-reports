import * as XLSX from "xlsx";
import { resolveCategory, monthIdFromHeader, deriveCategories } from "./pnl-utils";

/**
 * Reads an Excel file and converts its first sheet to an array of row arrays.
 *
 * @param {File} file - The Excel file to parse (e.g. from an <input type="file">).
 * @returns {Promise<Array<Array<string|number>>>} Rows, each row an array of cell values.
 */
export const uploader = async (file) => {
  const data = new Uint8Array(await file.arrayBuffer());
  const workbook = XLSX.read(data, { type: "array", cellFormula: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];

  console.log("Sheet Data:", sheet); // Log the raw sheet data for debugging
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
};


/** Coerce a cell to a number, stripping commas/currency symbols; blank → 0. */
const numeric = (raw) => raw === "" || raw == null ? 0 : Number(String(raw).replace(/[,$]/g, "")) || 0;

/**
 * Parses a Xero-style P&L export into categorised account records.
 *
 * The category is not a column — it is derived from the file's SECTION
 * STRUCTURE via `deriveCategories` (section headers / "Total <Section>"
 * footers), so new accounts categorise themselves by where they sit rather
 * than by hardcoded name lists. Accounts the structure can't confidently place
 * fall back to the name heuristic in `resolveCategory`; total/computed rows
 * (e.g. "Total Trading Income") resolve to null. Each account's monthly figures
 * are read from the dated header columns.
 *
 * @param {File} file - The Excel file to parse.
 * @returns {Promise<{ payload: { items: Array<{
 *   accountNo: string, accountName: string, category: string | null,
 *   monthlyValues: Array<{ period: string, amount: number }>
 * }>, fileName: string } }>}
 */
export const parseExcelFile = async (file) => {
  const rows = await uploader(file);

  // Category map derived from the sheet's section structure (see pnl-utils).
  const categoryMap = deriveCategories(rows);

  // The header row is the one labelling the "Account" column.
  const headerIndex = rows.findIndex((r) =>
    r?.some((c) => String(c).trim().toLowerCase() === "account")
  );
  if (headerIndex === -1) {
    throw new Error("No header row with an 'Account' column found.");
  }

  const header = rows[headerIndex];
  const nameCol = header.findIndex(
    (c) => String(c).trim().toLowerCase() === "account"
  );
  const accountNoCol = header.findIndex((c) =>
    /^account\s*(no\.?|#|number)$/i.test(String(c).trim())
  );
  // Dated columns → [{ period: "YYYY-MM", col }]; skips "Total"/"Year to date".
  const monthCols = header
    .map((c, col) => ({ period: monthIdFromHeader(c), col }))
    .filter((m) => m.period);

  const items = [];
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const accountName = String(row[nameCol] ?? "").trim();
    if (!accountName) continue; // blank separator row

    items.push({
      accountNo:
        accountNoCol !== -1 ? String(row[accountNoCol] ?? "").trim() : "",
      accountName,
      category: resolveCategory(accountName, categoryMap),
      monthlyValues: monthCols.map(({ period, col }) => ({
        period,
        amount: numeric(row[col]),
      })),
    });
  }

  return { payload: { items, fileName: file.name } };
};

