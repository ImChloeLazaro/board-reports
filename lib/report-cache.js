// Optimistically apply a single month-value edit to a cached report object
// (the shape returned by /api/{type}/[month]). Pure — safe for setQueryData.
export function applyValueEdit(report, { rowId, columnName, amount }) {
  if (!report?.items) return report;
  return {
    ...report,
    items: report.items.map((item) => {
      if (item.id !== rowId) return item;
      const mvs = item.monthlyValues || [];
      const exists = mvs.some((mv) => mv.period === columnName);
      const monthlyValues = exists
        ? mvs.map((mv) => (mv.period === columnName ? { ...mv, amount } : mv))
        : [...mvs, { period: columnName, amount }];
      return { ...item, monthlyValues };
    }),
  };
}
