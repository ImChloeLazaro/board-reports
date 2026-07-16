// Shared en-AU number formatting for dashboards.
//
// Amounts are stored as Decimal(18,2), so values are shown to 2 decimal places
// (exact to the cent) — never rounded to whole dollars. Negatives render in
// parentheses (accounting style); null/NaN render as an em dash.

const TWO_DP = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

function abs2dp(n) {
  return Math.abs(Number(n)).toLocaleString("en-AU", TWO_DP);
}

// Plain amount: 1,234.56 / (1,234.56) for negatives. Null/NaN → "—".
export function fmtAmount(n) {
  if (n == null || Number.isNaN(Number(n))) return "—";
  const num = Number(n);
  return num < 0 ? `(${abs2dp(num)})` : abs2dp(num);
}

// Currency: $1,234.56 / -$1,234.56 for negatives. Null/NaN → "—".
export function fmtCurrency(n) {
  if (n == null || Number.isNaN(Number(n))) return "—";
  const num = Number(n);
  return num < 0 ? `-$${abs2dp(num)}` : `$${abs2dp(num)}`;
}

// Percentage. `dp` controls decimals (default 1); `sign` prefixes "+" when >= 0.
export function fmtPct(v, { dp = 1, sign = false } = {}) {
  if (v == null || Number.isNaN(Number(v))) return "—";
  const num = Number(v);
  return `${sign && num >= 0 ? "+" : ""}${num.toFixed(dp)}%`;
}

// Month label from a "YYYY-MM" key, e.g. "2026-05" → "May 2026".
export function fmtMonthYear(ym) {
  if (!ym) return "—";
  return new Date(ym + "-01").toLocaleDateString("en-AU", { month: "short", year: "numeric" });
}
