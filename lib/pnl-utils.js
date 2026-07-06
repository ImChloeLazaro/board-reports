export function inferGroup(name) {
  if (!name) return null;
  const lower = name.toLowerCase().trim();

  if (/^(gross profit|operating profit|net profit|gross margin)$/i.test(lower)) return null;
  if (lower.startsWith("total ")) return null;

  if (lower === "cost of sales") return "Cost of Sales";
  if (lower === "operating expenses") return "Operating Expenses";
  if (lower === "other income") return "Other Income";
  if (lower === "income tax" || lower === "income tax expense") return "Income Tax";
  if (lower === "trading income") return null;

  if (lower.includes("consulting") && lower.includes("philippines")) return "Operating Expenses";
  if (lower.includes("consulting service")) return "Operating Expenses";
  if (/\bservices?\s*$/i.test(lower)) return "Cost of Sales";
  if ((lower.includes("bookkeeping") || lower.includes("bokkeeping")) &&
      (lower.includes("service") || lower.includes("cogs") || lower.includes("cost"))) return "Cost of Sales";
  if (lower.includes("client expenses")) return "Cost of Sales";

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

  return "Operating Expenses";
}

const TRADING_INCOME_GROUPS = ["ATS", "Admin Support", "Bookkeeping - Recurring", "Consulting", "DMS - Other", "DMS - POS Works", "Implementation and cleanup", "Write-offs", "Other Revenue"];

// Maps an account name to one of the report category codes (TRADING_INCOME,
// COST_OF_SALES, OPERATING_EXPENSES). Mirrors the group→category mapping used
// by the P&L uploader in app/api/uploadthing/core.js. Returns null for computed
// or total rows that inferGroup ignores.
export function resolveCategory(name) {
  const group = inferGroup(name);
  if (!group) return null;
  if (group === "Cost of Sales") return "COST_OF_SALES";
  if (TRADING_INCOME_GROUPS.includes(group)) return "TRADING_INCOME";
  return "OPERATING_EXPENSES";
}

export function buildBuckets(accounts) {
  const buckets = {};
  for (const acc of accounts) {
    const group = inferGroup(acc.name);
    if (!group) continue;
    if (!buckets[group]) buckets[group] = { actual: 0, budget: 0, accounts: [] };
    const value = acc.fy2026 ?? (Object.values(acc.months).reduce((a, b) => a + b, 0) || 0);
    const budget = acc.budget ?? value;
    buckets[group].actual += value;
    buckets[group].budget += budget;
    buckets[group].accounts.push({ name: acc.name, value, budget });
  }
  return buckets;
}

export function bucketTotals(buckets) {
  const revenueGroups = ["Admin Support", "ATS", "Bookkeeping - Recurring", "Consulting", "DMS - Other", "DMS - POS Works", "Implementation and cleanup", "Write-offs", "Other Revenue"];
  let revenue = 0; let revenueBud = 0;
  for (const g of revenueGroups) {
    if (buckets[g]) { revenue += buckets[g].actual; revenueBud += buckets[g].budget; }
  }
  const cos = buckets["Cost of Sales"]?.actual || 0;
  const cosBud = buckets["Cost of Sales"]?.budget || 0;
  const gp = revenue - cos;
  const gpBud = revenueBud - cosBud;
  const opex = buckets["Operating Expenses"]?.actual || 0;
  const opexBud = buckets["Operating Expenses"]?.budget || 0;
  const otherIncome = buckets["Other Income"]?.actual || 0;
  const otherIncomeBud = buckets["Other Income"]?.budget || 0;
  const op = gp - opex + otherIncome;
  const opBud = gpBud - opexBud + otherIncomeBud;
  const tax = buckets["Income Tax"]?.actual || 0;
  const taxBud = buckets["Income Tax"]?.budget || 0;
  const np = op - tax;
  const npBud = opBud - taxBud;

  return { revenue, revenueBud, cos, cosBud, gp, gpBud, opex, opexBud, otherIncome, otherIncomeBud, op, opBud, tax, taxBud, np, npBud, grossMargin: revenue ? gp / revenue : 0, grossMarginBud: revenueBud ? gpBud / revenueBud : 0 };
}

export const SAMPLE_ACCOUNTS = [
  { name: "Admin Support", fy2026: 1485000, budget: 1500000, months: {} },
  { name: "ATS", fy2026: 720000, budget: 700000, months: {} },
  { name: "Bookkeeping - Recurring", fy2026: 960000, budget: 1000000, months: {} },
  { name: "Consulting", fy2026: 420000, budget: 400000, months: {} },
  { name: "DMS - Other", fy2026: 240000, budget: 250000, months: {} },
  { name: "DMS - POS Works", fy2026: 180000, budget: 200000, months: {} },
  { name: "Implementation and cleanup", fy2026: 150000, budget: 120000, months: {} },
  { name: "Write-offs", fy2026: -15000, budget: -10000, months: {} },
  { name: "Other Revenue", fy2026: 60000, budget: 50000, months: {} },
  { name: "Cost of Sales", fy2026: 520000, budget: 500000, months: {} },
  { name: "Consulting service", fy2026: 180000, budget: 160000, months: {} },
  { name: "Client expenses", fy2026: 95000, budget: 90000, months: {} },
  { name: "Bookkeeping service", fy2026: 120000, budget: 110000, months: {} },
  { name: "Salary and Wages", fy2026: 420000, budget: 400000, months: {} },
  { name: "Rent and Utilities", fy2026: 96000, budget: 96000, months: {} },
  { name: "Professional Fees", fy2026: 48000, budget: 50000, months: {} },
  { name: "Software and Subscriptions", fy2026: 72000, budget: 65000, months: {} },
  { name: "Travel and Entertainment", fy2026: 36000, budget: 40000, months: {} },
  { name: "Marketing and Advertising", fy2026: 24000, budget: 30000, months: {} },
  { name: "Insurance", fy2026: 18000, budget: 18000, months: {} },
  { name: "Other Operating Expenses", fy2026: 30000, budget: 35000, months: {} },
  { name: "Interest Income", fy2026: 8000, budget: 5000, months: {} },
  { name: "Income Tax Expense", fy2026: 45000, budget: 42000, months: {} },
];

export function getDefaultBuckets() {
  return buildBuckets(SAMPLE_ACCOUNTS);
}

export function monthIdFromHeader(h) {
  if (h == null) return null;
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
    if (/^FY/i.test(cleaned) || /^total/i.test(cleaned)) return null;
    const d = new Date(cleaned);
    if (!isNaN(d.getTime()) && d.getFullYear() > 2020 && d.getFullYear() < 2100) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    }
  }
  return null;
}

export function parseFinancialUpload(rows) {
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    if (rows[i] && rows[i].some((c) => typeof c === "string" && c.trim().toLowerCase() === "account")) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) return null;

  const headers = rows[headerIdx];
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

  return { accounts, monthCols, headerRowIndex: headerIdx, fyCol, fy25Col };
}

export function fmtMoney(v, dashZero = true) {
  if (v == null) return "\u2014";
  if (v === 0 && dashZero) return "\u2014";
  if (v < 0) return "(" + Math.round(Math.abs(v)).toLocaleString() + ")";
  return Math.round(v).toLocaleString();
}

export function fmtPct(v) {
  if (v == null) return "\u2014";
  const s = v >= 0 ? "+" : "";
  return s + (v * 100).toFixed(1) + "%";
}
