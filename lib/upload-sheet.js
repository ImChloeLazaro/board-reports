import * as XLSX from "xlsx";
import {
  resolveCategory,
  monthIdFromHeader,
  deriveCategories,
} from "./pnl-utils";

const numeric = (raw) =>
  raw === "" || raw == null ? 0 : Number(String(raw).replace(/[,$]/g, "")) || 0;
const capitalize = (str) => str.toUpperCase();

export const uploader = async (file) => {
  const data = new Uint8Array(await file.arrayBuffer());
  const workbook = XLSX.read(data, { type: "array", cellFormula: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  
  console.log("Sheet Data:", sheet); // Log the raw sheet data for debugging
  
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
};

const extractPrincipal = (rows) => {
  for (const row of rows) {
    for (const cell of row) {
      const text = String(cell ?? "").trim();
      const match = text.match(/principal is\s+([^.]+)\.?/i);
      if (match) {
        return capitalize(match[1].trim());
      }
    }
  }
  return "";
};

// Fallback: pull the principal code from a filename's last parenthetical group,
// e.g. "Aretex PL - Jul-Apr (CK).xlsx" → "CK".
const principalFromFileName = (name) => {
  const base = String(name ?? "").replace(/\.[a-z0-9]+$/i, "");
  const matches = base.match(/\(([^)]+)\)/g);
  if (!matches?.length) return "";
  return matches[matches.length - 1].slice(1, -1).trim().toUpperCase();
};

export const parseExcelFile = async (file, { reportType } = {}) => {
  const rows = await uploader(file);

  // Prefer an in-sheet "principal is …" marker; else fall back to the filename.
  const principal = extractPrincipal(rows) || principalFromFileName(file.name);

  // The account-name column header is "Account" (P&L) or "Account Name"
  // (Budget/Forecast) — never "Account No." (that's the account-number column).
  const isNameHeader = (c) => {
    const s = String(c ?? "").trim().toLowerCase();
    return s === "account" || s === "account name";
  };

  const headerIndex = rows.findIndex((r) => r?.some(isNameHeader));
  if (headerIndex === -1) {
    throw new Error("No header row with an 'Account' column found.");
  }

  const header = rows[headerIndex];
  const nameCol = header.findIndex(isNameHeader);
  const accountNoCol = header.findIndex((c) =>
    /^account\s*(no\.?|#|number)$/i.test(String(c).trim()),
  );
  const monthCols = header
    .map((c, col) => ({ period: monthIdFromHeader(c), col }))
    .filter((m) => m.period);

  // Derive the section-structure category map keyed on the resolved name
  // column, so "Account No." is never mistaken for the account name.
  const categoryMap = deriveCategories(rows, nameCol);

  const items = [];
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const accountName = String(row[nameCol] ?? "").trim();
    // Skip blanks and "Total <Section>" footers (their SUM formulas are lost
    // on export, so they arrive as zeros anyway).
    if (!accountName) continue;
    if (/^total\s+/i.test(accountName)) continue;

    const monthlyValues = monthCols.map(({ period, col }) => ({
      period,
      amount: numeric(row[col]),
    }));
    // Skip section-header rows: an account name with no numeric data beside it.
    if (!monthlyValues.some((mv) => mv.amount !== 0)) continue;

    const category = resolveCategory(accountName, categoryMap);

    // Budget exports frequently bucket Trading Income / Cost of Sales rows
    // under Operating Expenses. Surface the discrepancy for manual review —
    // never auto-correct it. Compare the structural category against the
    // name-only heuristic (resolveCategory with no categoryMap).
    if (reportType === "BUDGET" && category === "OPERATING_EXPENSES") {
      const byName = resolveCategory(accountName);
      if (byName === "TRADING_INCOME" || byName === "COST_OF_SALES") {
        console.warn(
          `[Budget parse] possible miscategorization: "${accountName}" resolved to OPERATING_EXPENSES but its name suggests ${byName}. Left as-is for manual review.`,
        );
      }
    }

    items.push({
      accountNo:
        accountNoCol !== -1 ? String(row[accountNoCol] ?? "").trim() : "",
      accountName,
      category,
      monthlyValues,
    });
  }
  return { payload: { items, principal, fileName: file.name } };
};
