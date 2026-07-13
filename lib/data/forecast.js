import prisma from "@/lib/db"

export async function getForecastReportByMonth(reportingMonth) {
  if (!reportingMonth) return null

  const report = await prisma.report.findFirst({
    where: { reportingMonth, type: "FORECAST" },
    include: {
      rows: {
        include: {
          values: true,
        },
      },
      preparer: true,
      reviewer: true,
      approver: true,
    },
    orderBy: { createdAt: "desc" },
  })

  if (!report) return null

  return {
    reportId: report.id,
    itemCount: report.rows.length,
    items: report.rows.map((row) => ({
      id: row.id,
      accountNo: row.rowCode,
      accountName: row.rowName,
      category: row.category,
      monthlyValues: row.values.map((v) => ({
        period: v.columnName,
        amount: Number(v.amount),
      })),
    })),
    fileName: report.companyName,
    reportingMonth: report.reportingMonth,
    principal: report.reportBy,
    status: report.status,
    preparer: report.preparer?.name || report.preparer?.email || null,
    reviewer: report.reviewer?.name || report.reviewer?.email || null,
    approver: report.approver?.name || report.approver?.email || null,
  }
}
