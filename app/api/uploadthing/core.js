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

function parseFinancialUpload(rows) {
  // 1. Find the header row — first row (within first 25) that has a cell == "account"
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    if (rows[i] && rows[i].some((c) => typeof c === "string" && c.trim().toLowerCase() === "account")) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return null;

  const headers = rows[headerIdx];

  // 2. Identify FY2026, FY2025, and per-month columns
  let fyCol = -1;    // FY2026 annual total column
  let fy25Col = -1;  // FY2025 prior year column
  const monthCols = []; // [{ col: Number, monthId: "YYYY-MM" }]

  for (let j = 0; j < headers.length; j++) {
    const h = headers[j];
    if (typeof h === "string") {
      if (/FY\s*20?26/i.test(h)) { fyCol = j; continue; }
      if (/FY\s*20?25/i.test(h)) { fy25Col = j; continue; }
    }
    const mid = monthIdFromHeader(h);
    if (mid) monthCols.push({ col: j, monthId: mid });
  }

  // 3. If no month columns on the header row, try the row above (some templates put
  //    month dates one row above the "Account" label row)
  if (monthCols.length === 0 && headerIdx > 0) {
    const above = rows[headerIdx - 1] || [];
    for (let j = 0; j < above.length; j++) {
      const mid = monthIdFromHeader(above[j]);
      if (mid) monthCols.push({ col: j, monthId: mid });
    }
  }

  // 4. Parse every account row below the header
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

    // Per-month values keyed by "YYYY-MM"
    const months = {};
    for (const mc of monthCols) {
      if (typeof row[mc.col] === "number") {
        months[mc.monthId] = row[mc.col];
      }
    }

    accounts.push({ name, fy2025, fy2026, months });
  }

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

// ─── Pretty console logger ────────────────────────────────────────────────────

function logParseResult(fileName, sheetName, parsed) {
  const { accounts, monthCols, headerRowIndex, fyCol, fy25Col } = parsed;

  console.log("\n" + "═".repeat(60));
  console.log(`📊  XLSX PARSE RESULT`);
  console.log(`    File  : ${fileName}`);
  console.log(`    Sheet : ${sheetName}`);
  console.log("═".repeat(60));

  console.log(`\n📍 Structure detected:`);
  console.log(`   Header row index : ${headerRowIndex}`);
  console.log(`   FY2026 col index : ${fyCol >= 0 ? fyCol : "not found"}`);
  console.log(`   FY2025 col index : ${fy25Col >= 0 ? fy25Col : "not found"}`);
  console.log(`   Monthly columns  : ${monthCols.length > 0 ? monthCols.map((m) => m.monthId).join(", ") : "none"}`);

  console.log(`\n📋 Accounts parsed: ${accounts.length} rows`);
  for (const acc of accounts) {
    const monthSummary = Object.entries(acc.months)
      .map(([k, v]) => `${k}: ${v.toLocaleString()}`)
      .join(" | ");
    console.log(
      `   • ${acc.name.padEnd(40)} FY26: ${acc.fy2026 != null ? String(acc.fy2026.toLocaleString()).padStart(12) : "         —"}` +
      (monthSummary ? `  [${monthSummary}]` : "")
    );
  }

  const buckets = buildBuckets(accounts);
  console.log(`\n💰 P&L Bucket Summary:`);
  for (const [group, data] of Object.entries(buckets)) {
    console.log(`   ${group.padEnd(30)} $${data.actual.toLocaleString()}`);
    for (const a of data.accounts) {
      console.log(`      └─ ${a.name.padEnd(36)} $${a.value.toLocaleString()}`);
    }
  }

  console.log("\n" + "═".repeat(60) + "\n");
}

// ─── File router ──────────────────────────────────────────────────────────────

async function savePnLToDb({ metadata, fileName, fileUrl, allSheets, type }) {
  const allMonthIds = Object.values(allSheets).flatMap((s) => s.monthsDetected);
  const latestMonth = allMonthIds.sort().pop() || "";
  const fiscalYear = allMonthIds.some((m) => m.startsWith("2026")) ? 2026 : 2025;

  await prisma.$transaction(async (tx) => {
    const upload = await tx.pnLUpload.create({
      data: {
        type,
        fileName,
        fileUrl,
        month: latestMonth,
        fiscalYear,
        uploadedBy: metadata.userId,
      },
    });

    for (const data of Object.values(allSheets)) {
      for (const acc of data.accounts) {
        await tx.pnLAccount.create({
          data: {
            uploadId: upload.id,
            name: acc.name,
            fy2025: acc.fy2025,
            fy2026: acc.fy2026,
            group: inferGroup(acc.name),
            monthValues: {
              create: Object.entries(acc.months).map(([monthId, value]) => ({
                monthId,
                value,
              })),
            },
          },
        });
      }

      for (const [groupName, bucket] of Object.entries(data.buckets)) {
        await tx.pnLBucket.create({
          data: {
            uploadId: upload.id,
            groupName,
            total: bucket.actual,
            type: "actual",
          },
        });
      }
    }
  });
}

const pnlUploadInput = {
  _input: { type: "" },
  _output: { type: "" },
  parseAsync: async (input) => {
    if (!input || typeof input.type !== "string") {
      throw new UploadThingError("Input must include a type field");
    }
    return { type: input.type };
  },
};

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
      console.log(`\n🚀 Upload triggered by userId: ${metadata.userId}`);
      console.log(`   File name : ${file.name}`);
      console.log(`   File URL  : ${file.ufsUrl}`);

      const response = await fetch(file.ufsUrl);
      const arrayBuffer = await response.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: "array" });

      const allSheets = {};

      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

        const parsed = parseFinancialUpload(rows);

        if (!parsed) {
          console.warn(`⚠️  Sheet "${sheetName}" — no "Account" header row found, skipping.`);
          continue;
        }

        logParseResult(file.name, sheetName, parsed);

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
    }),

  pnlUploader: f({
    blob: {
      maxFileSize: "16MB",
      maxFileCount: 1,
    },
  })
    .input(pnlUploadInput)
    .middleware(async (opts) => {
      const session = await auth();
      if (!session?.user) throw new UploadThingError("Unauthorized");
      return { userId: session.user.id, type: opts.input.type };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log(`\n🚀 P&L upload triggered by userId: ${metadata.userId}`);

      const response = await fetch(file.ufsUrl);
      const arrayBuffer = await response.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: "array" });

      const allSheets = {};

      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

        const parsed = parseFinancialUpload(rows);

        if (!parsed) {
          console.warn(`⚠️  Sheet "${sheetName}" — no "Account" header row found, skipping.`);
          continue;
        }

        logParseResult(file.name, sheetName, parsed);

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

      await savePnLToDb({
        metadata,
        fileName: file.name,
        fileUrl: file.ufsUrl,
        allSheets,
        type: metadata.type,
      });

      console.log(`💾 P&L data saved to database (type: ${metadata.type})`);

      return {
        uploadedBy: metadata.userId,
        fileUrl: file.ufsUrl,
        fileName: file.name,
        sheets: allSheets,
      };
    }),
};