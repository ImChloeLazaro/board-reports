// Principal short-code → display name. A Report's `reportBy` stores the code;
// the UI maps it here for display, falling back to the raw code when unknown.
export const PRINCIPALS = {
  CK: "Chris Kendall",
  ADE: "Anita Da Encarnacao",
  DAS: "Daniel Schipper",
};

// Stable brand color per principal code so charts stay consistent across the
// app regardless of the order principals appear in the data.
export const PRINCIPAL_COLORS = {
  CK: "#2f45c5",
  ADE: "#f59e0b",
  DAS: "#10b981",
};

// Palette for principal codes not present in PRINCIPAL_COLORS.
const FALLBACK_COLORS = ["#6366f1", "#ec4899", "#14b8a6", "#f97316", "#8b5cf6", "#0ea5e9"];

export function principalDisplayName(code) {
  return PRINCIPALS[code] ?? code;
}

export function principalColor(code, index = 0) {
  return PRINCIPAL_COLORS[code] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}
