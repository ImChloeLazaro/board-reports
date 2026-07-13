// Pure reconciliation helpers — no I/O, no Prisma. Compares a system-computed
// consolidation (sum of principal reports) against an uploaded consolidated
// file, column-by-column across every month, at category-subtotal and
// account-line granularity.
//
// Items on both sides share the parsed shape:
//   { accountName, category, monthlyValues: [{ period, amount }] }
// `category` is one of TRADING_INCOME | COST_OF_SALES | OTHER_INCOME |
// OPERATING_EXPENSES (subtotals GROSS_PROFIT / NET_PROFIT are derived here).

export const DEFAULT_TOLERANCE = 0.01;

const BASE_CATEGORIES = [
  "TRADING_INCOME",
  "COST_OF_SALES",
  "OTHER_INCOME",
  "OPERATING_EXPENSES",
];

// Rows shown in the category reconciliation, in P&L order. `derive` builds the
// value from the base-category month totals (Gross Profit / Net Profit).
export const CATEGORY_ROWS = [
  { key: "TRADING_INCOME", label: "Trading Income" },
  { key: "COST_OF_SALES", label: "Cost of Sales" },
  { key: "GROSS_PROFIT", label: "Gross Profit", derive: (m) => m.TRADING_INCOME - m.COST_OF_SALES },
  { key: "OTHER_INCOME", label: "Other Income" },
  { key: "OPERATING_EXPENSES", label: "Operating Expenses" },
  {
    key: "NET_PROFIT",
    label: "Net Profit",
    derive: (m) => m.TRADING_INCOME - m.COST_OF_SALES + m.OTHER_INCOME - m.OPERATING_EXPENSES,
  },
];

// Normalize an account name for matching: trim, lowercase, collapse whitespace.
export function normalizeName(name) {
  return String(name ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

// { [category]: { [period]: total } } — zero-filled for every base category.
function sumByCategoryMonth(items, months) {
  const out = {};
  for (const cat of BASE_CATEGORIES) {
    out[cat] = {};
    for (const m of months) out[cat][m] = 0;
  }
  for (const item of items) {
    const cat = item.category;
    if (!out[cat]) continue; // ignore rows outside the four P&L buckets
    for (const mv of item.monthlyValues || []) {
      if (mv.period in out[cat]) out[cat][mv.period] += Number(mv.amount) || 0;
    }
  }
  return out;
}

// The value of a category row (base or derived) at a single month.
function categoryValueAt(row, catMonth, month) {
  if (row.derive) {
    const m = Object.fromEntries(BASE_CATEGORIES.map((c) => [c, catMonth[c]?.[month] ?? 0]));
    return row.derive(m);
  }
  return catMonth[row.key]?.[month] ?? 0;
}

// { [category]: { [normName]: { displayName, byMonth: { period: total }, sources: Set } } }
// `item.source` (e.g. a principal code) is collected so a discrepancy can be
// traced back to which report(s) contributed the value.
function accountsByCategory(items, months) {
  const out = {};
  for (const item of items) {
    const cat = item.category;
    if (!BASE_CATEGORIES.includes(cat)) continue;
    const key = normalizeName(item.accountName);
    (out[cat] ??= {});
    const acc = (out[cat][key] ??= { displayName: item.accountName, byMonth: {}, sources: new Set() });
    if (item.source) acc.sources.add(item.source);
    for (const mv of item.monthlyValues || []) {
      if (months.includes(mv.period)) {
        acc.byMonth[mv.period] = (acc.byMonth[mv.period] || 0) + (Number(mv.amount) || 0);
      }
    }
  }
  return out;
}

const sumValues = (byMonth, months) => months.reduce((s, m) => s + (byMonth[m] || 0), 0);

// Reconcile system vs uploaded. Returns category rows (per month + Total) and a
// list of account-level discrepancies (only rows that differ or are missing on
// one side). `ok` is true when |diff| <= tolerance for every compared cell.
export function reconcile(uploadedItems, systemItems, months, tolerance = DEFAULT_TOLERANCE) {
  const within = (d) => Math.abs(d) <= tolerance;

  const upCat = sumByCategoryMonth(uploadedItems, months);
  const sysCat = sumByCategoryMonth(systemItems, months);

  const categoryRows = CATEGORY_ROWS.map((row) => {
    const cells = months.map((month) => {
      const system = categoryValueAt(row, sysCat, month);
      const uploaded = categoryValueAt(row, upCat, month);
      const diff = uploaded - system;
      return { month, system, uploaded, diff, ok: within(diff) };
    });
    const system = cells.reduce((s, c) => s + c.system, 0);
    const uploaded = cells.reduce((s, c) => s + c.uploaded, 0);
    const totalDiff = uploaded - system;
    return {
      key: row.key,
      label: row.label,
      derived: Boolean(row.derive),
      cells,
      total: { system, uploaded, diff: totalDiff, ok: within(totalDiff) },
      ok: cells.every((c) => c.ok) && within(totalDiff),
    };
  });

  // Account-level discrepancies.
  const upAcc = accountsByCategory(uploadedItems, months);
  const sysAcc = accountsByCategory(systemItems, months);
  const accountDiscrepancies = [];
  for (const cat of BASE_CATEGORIES) {
    const keys = new Set([...Object.keys(upAcc[cat] || {}), ...Object.keys(sysAcc[cat] || {})]);
    for (const key of keys) {
      const up = upAcc[cat]?.[key];
      const sys = sysAcc[cat]?.[key];
      const upTotal = up ? sumValues(up.byMonth, months) : 0;
      const sysTotal = sys ? sumValues(sys.byMonth, months) : 0;
      const diff = upTotal - sysTotal;

      let status = null;
      if (!sys) status = "missing-in-system";
      else if (!up) status = "missing-in-upload";
      else if (!within(diff)) status = "mismatch";
      if (!status) continue;

      accountDiscrepancies.push({
        category: cat,
        accountName: up?.displayName || sys?.displayName || key,
        systemTotal: sysTotal,
        uploadedTotal: upTotal,
        diff,
        status,
        systemSources: sys ? [...sys.sources] : [],
        uploadedSources: up ? [...up.sources] : [],
      });
    }
  }
  accountDiscrepancies.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));

  const mismatchedCategories = categoryRows.filter((r) => !r.ok).length;
  return {
    months,
    tolerance,
    categoryRows,
    accountDiscrepancies,
    summary: {
      ok: mismatchedCategories === 0 && accountDiscrepancies.length === 0,
      mismatchedCategories,
      accountDiscrepancyCount: accountDiscrepancies.length,
    },
  };
}
