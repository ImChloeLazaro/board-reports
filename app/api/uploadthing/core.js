import { createUploadthing } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/db";
import * as XLSX from "xlsx";

const f = createUploadthing();

// ─── Helper: any header cell → "YYYY-MM" or null ─────────────────────────────

function monthIdFromHeader(h) {
  if (h == null) return null;

  // Excel serial date number (e.g. 45853 → "2025-07")
  if (typeof h === "number" && h > 25569 && h < 100000) {
    const ms = (h - 25569) * 86400 * 1000;
    const d = new Date(ms);
    if (!isNaN(d.getTime()) && d.getFullYear() > 2020 && d.getFullYear() < 2100) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    }
  }

  if (typeof h === "string") {
    const cleaned = h.trim();
    if (!cleaned) return null;
    // Skip FY / Total labels
    if (/^FY/i.test(cleaned) || /^total/i.test(cleaned)) return null;
    // Try native Date parse ("Jul 2025", "Jul-25", "2025-07-01", etc.)
    const d = new Date(cleaned);
    if (!isNaN(d.getTime()) && d.getFullYear() > 2020 && d.getFullYear() < 2100) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    }
  }

  return null;
}

// ─── Core parser — mirrors parseFinancialUpload from Board_Report.html ────────
//   rows: string[][] from XLSX.utils.sheet_to_json(sheet, { header: 1 })
//   Returns: { accounts, monthCols, headerRowIndex, fyCol, fy25Col } or null

function findPLHeaderRow(rows) {
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    if (rows[i]?.some((c) => typeof c === "string" && c.trim().toLowerCase() === "account")) {
      return i;
    }
  }
  return -1;
}

function identifyPLColumns(headers, rows, headerIdx) {
  let fyCol = -1;
  let fy25Col = -1;
  const monthCols = [];

  for (let j = 0; j < headers.length; j++) {
    const h = headers[j];
    if (typeof h === "string") {
      if (/FY\s*20?26/i.test(h)) { fyCol = j; continue; }
      if (/FY\s*20?25/i.test(h)) { fy25Col = j; continue; }
    }
    const mid = monthIdFromHeader(h);
    if (mid) monthCols.push({ col: j, monthId: mid });
  }

  if (monthCols.length === 0 && headerIdx > 0) {
    const above = rows[headerIdx - 1] || [];
    for (let j = 0; j < above.length; j++) {
      const mid = monthIdFromHeader(above[j]);
      if (mid) monthCols.push({ col: j, monthId: mid });
    }
  }

  return { fyCol, fy25Col, monthCols };
}

function parseAccountRows(rows, headerIdx, fyCol, fy25Col, monthCols) {
  const accounts = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;

    const rawName = row[0];
    if (!rawName || typeof rawName !== "string") continue;
    const name = rawName.trim();
    if (!name) continue;

    const fy2026 = fyCol >= 0 && typeof row[fyCol] === "number" ? row[fyCol] : null;
    const fy2025 = fy25Col >= 0 && typeof row[fy25Col] === "number" ? row[fy25Col] : null;

    const months = {};
    for (const mc of monthCols) {
      if (typeof row[mc.col] === "number") {
        months[mc.monthId] = row[mc.col];
      }
    }

    accounts.push({ name, fy2025, fy2026, months });
  }
  return accounts;
}

function parseFinancialUpload(rows) {
  const headerIdx = findPLHeaderRow(rows);
  if (headerIdx === -1) return null;

  const headers = rows[headerIdx];
  const { fyCol, fy25Col, monthCols } = identifyPLColumns(headers, rows, headerIdx);
  const accounts = parseAccountRows(rows, headerIdx, fyCol, fy25Col, monthCols);

  return { accounts, monthCols, headerRowIndex: headerIdx, fyCol, fy25Col };
}

// ─── Group inference — same keyword logic as Board_Report.html ────────────────

function inferGroup(name) {
  if (!name) return null;
  const lower = name.toLowerCase().trim();

  // Skip computed / total rows
  if (/^(gross profit|operating profit|net profit|gross margin)$/i.test(lower)) return null;
  if (lower.startsWith("total ")) return null;

  // Explicit section name passthrough
  if (lower === "cost of sales") return "Cost of Sales";
  if (lower === "operating expenses") return "Operating Expenses";
  if (lower === "other income") return "Other Income";
  if (lower === "income tax" || lower === "income tax expense") return "Income Tax";
  if (lower === "trading income") return null;

  // Cost of Sales / OpEx overrides
  if (lower.includes("consulting") && lower.includes("philippines")) return "Operating Expenses";
  if (lower.includes("consulting service")) return "Operating Expenses";
  if (/\bservices?\s*$/i.test(lower)) return "Cost of Sales";
  if ((lower.includes("bookkeeping") || lower.includes("bokkeeping")) &&
      (lower.includes("service") || lower.includes("cogs") || lower.includes("cost"))) return "Cost of Sales";
  if (lower.includes("client expenses")) return "Cost of Sales";

  // Revenue subcategories
  if (lower.includes("admin support")) return "Admin Support";
  if (lower === "ats" || lower.startsWith("ats ") || lower.startsWith("ats-")) return "ATS";
  if (lower.includes("bookkeeping") || lower.includes("bokkeeping")) {
    return lower.includes("recurring") ? "Bookkeeping - Recurring" : "Cost of Sales";
  }
  if (lower.includes("consulting")) return "Consulting";
  if (lower.includes("dms - pos") || (lower.includes("dms") && lower.includes("pos"))) return "DMS - POS Works";
  if (lower.includes("dms")) return "DMS - Other";
  if (lower.includes("implementation")) return "Implementation and cleanup";
  if (lower.includes("write-off") || lower.includes("write off")) return "Write-offs";
  if (lower.includes("other revenue")) return "Other Revenue";
  if (lower.includes("interest income")) return "Other Income";
  if (lower.includes("income tax") || lower === "tax expense") return "Income Tax";

  // Default
  return "Operating Expenses";
}

// ─── Aggregate all accounts into P&L buckets ─────────────────────────────────

function buildBuckets(accounts) {
  const buckets = {};
  for (const acc of accounts) {
    const group = inferGroup(acc.name);
    if (!group) continue;
    if (!buckets[group]) buckets[group] = { actual: 0, accounts: [] };

    const value = acc.fy2026 ?? (Object.values(acc.months).reduce((a, b) => a + b, 0) || 0);
    buckets[group].actual += value;
    buckets[group].accounts.push({ name: acc.name, value });
  }
  return buckets;
}

// ─── File router ──────────────────────────────────────────────────────────────

// ─── AR Aging Parser ──────────────────────────────────────────────────────────

function findHeaderRow(rows) {
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const row = rows[i];
    if (!row) continue;
    const cells = row.map((c) => String(c ?? "").toLowerCase().trim());
    if (cells.some((c) => /contact|customer|name|account/i.test(c))) return i;
  }
  return -1;
}

function colIndex(row, patterns) {
  for (const p of patterns) {
    const idx = row.findIndex((c) => {
      const s = String(c ?? "").toLowerCase().trim();
      return typeof p === "string" ? s === p : p.test(s);
    });
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseNumber(v) {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^0-9.\-]/g, ""));
  return isNaN(n) ? 0 : n;
}

function parseARFile(rows) {
  const headerIdx = findHeaderRow(rows);
  if (headerIdx === -1) throw new Error("Could not find header row");

  const header = rows[headerIdx].map((c) => String(c ?? "").toLowerCase().trim());

  const contactCol = colIndex(header, [/^contact/, /^customer/, /^name/, /^account/]);
  const currentCol = colIndex(header, [/^current$/]);
  const less1Col = colIndex(header, [/^1[-\s]?30/, /^0[-\s]?30/, /^less\s*1/, /^<\s*1/, /^<1\s*month/]);
  const month1Col = colIndex(header, [/^31[-\s]?60/, /^30[-\s]?60/, /^1[-\s]?2\s*months/, /^1\s*month/]);
  const month2Col = colIndex(header, [/^61[-\s]?90/, /^60[-\s]?90/, /^2[-\s]?3\s*months/, /^2\s*months/]);
  const month3Col = colIndex(header, [/^91[-\s]?120/, /^90[-\s]?120/, /^3[-\s]?4\s*months/, /^3\s*months/]);
  const olderCol = colIndex(header, [/^12[01]/, /^over\s*90/, /^91\+/, /^older/, />\s*90/]);
  const totalCol = colIndex(header, [/^total$/]);

  const items = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !row[contactCol]) continue;
    const contact = String(row[contactCol]).trim();
    if (!contact || contact.toLowerCase().startsWith("total")) continue;

    const current = parseNumber(row[currentCol]);
    const less1Month = parseNumber(row[less1Col]);
    const month1 = parseNumber(row[month1Col]);
    const month2 = parseNumber(row[month2Col]);
    const month3 = parseNumber(row[month3Col]);
    const older = parseNumber(row[olderCol]);
    const total = totalCol >= 0
      ? parseNumber(row[totalCol])
      : current + less1Month + month1 + month2 + month3 + older;

    items.push({ contact, current, less1Month, month1, month2, month3, older, total });
  }

  return items;
}

export const ourFileRouter = {
  xlsxUploader: f({
    blob: {
      maxFileSize: "16MB",
      maxFileCount: 1,
    },
  })
    .middleware(async () => {
      const session = await auth();
      if (!session?.user) throw new UploadThingError("Unauthorized");
      return { userId: session.user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      try {
        const response = await fetch(file.ufsUrl);
        if (!response.ok) throw new Error(`Failed to fetch file: ${response.status}`);
        const arrayBuffer = await response.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: "array", cellFormula: false });

        const allSheets = {};

        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

          const parsed = parseFinancialUpload(rows);

          if (!parsed) continue;

          const buckets = buildBuckets(parsed.accounts);

          allSheets[sheetName] = {
            accountCount: parsed.accounts.length,
            monthsDetected: parsed.monthCols.map((m) => m.monthId),
            hasFY2026: parsed.fyCol >= 0,
            hasFY2025: parsed.fy25Col >= 0,
            accounts: parsed.accounts,
            buckets,
          };
        }

        return {
          uploadedBy: metadata.userId,
          fileUrl: file.ufsUrl,
          fileName: file.name,
          sheets: allSheets,
        };
      } catch (err) {
        console.error("[XLSX Upload] Processing failed:", err);
        throw new UploadThingError(`Failed to process file: ${err.message}`);
      }
    }),

  // ─── AR Aging Uploader ─────────────────────────────────────────────────────

  arUploader: f({
    blob: {
      maxFileSize: "16MB",
      maxFileCount: 1,
    },
  })
    .input({
      _input: { reportingMonth: "" },
      _output: { reportingMonth: "" },
      parseAsync: async (input) => {
        return { reportingMonth: input?.reportingMonth || "" };
      },
    })
    .middleware(async (opts) => {
      const session = await auth();
      if (!session?.user) throw new UploadThingError("Unauthorized");
      return { userId: session.user.id, reportingMonth: opts.input.reportingMonth };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      try {
        const response = await fetch(file.ufsUrl);
        if (!response.ok) throw new Error(`Failed to fetch file: ${response.status}`);
        const arrayBuffer = await response.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: "array", cellFormula: false });
        const sheetName = workbook.SheetNames[0];
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: "" });

        const items = parseARFile(rows);

        const now = new Date();
        const reportingMonth = metadata.reportingMonth || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

        return {
          items,
          itemCount: items.length,
          fileName: file.name,
          fileUrl: file.ufsUrl,
          reportingMonth,
        };
      } catch (err) {
        console.error("[AR Upload] Processing failed:", err);
        throw new UploadThingError(`Failed to process AR file: ${err.message}`);
      }
    }),

  // ─── PL Uploader ────────────────────────────────────────────────────────────

  plUploader: f({
    blob: {
      maxFileSize: "16MB",
      maxFileCount: 1,
    },
  })
    .middleware(async () => {
      const session = await auth();
      if (!session?.user) throw new UploadThingError("Unauthorized");
      return { userId: session.user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      try {
        const response = await fetch(file.ufsUrl);
        if (!response.ok) throw new Error(`Failed to fetch file: ${response.status}`);
        const arrayBuffer = await response.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: "array", cellFormula: false });

        const allItems = [];

        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

          const parsed = parseFinancialUpload(rows);
          if (!parsed) continue;

          for (const acc of parsed.accounts) {
            const group = inferGroup(acc.name);
            if (!group) continue;

            let category;
            if (group === "Cost of Sales") category = "COST_OF_SALES";
            else if (["ATS", "Admin Support", "Bookkeeping - Recurring", "Consulting", "DMS - Other", "DMS - POS Works", "Implementation and cleanup", "Write-offs", "Other Revenue"].includes(group)) category = "TRADING_INCOME";
            else category = "OPERATING_EXPENSES";

            const monthlyValues = parsed.monthCols
              .filter((mc) => acc.months[mc.monthId] != null)
              .map((mc) => ({
                period: mc.monthId,
                amount: acc.months[mc.monthId],
              }));

            allItems.push({
              accountName: acc.name,
              category,
              monthlyValues,
            });
          }
        }

        return {
          items: allItems,
          itemCount: allItems.length,
          fileName: file.name,
          fileUrl: file.ufsUrl,
        };
      } catch (err) {
        console.error("[PL Upload] Processing failed:", err);
        throw new UploadThingError(`Failed to process P&L file: ${err.message}`);
      }
    }),
};