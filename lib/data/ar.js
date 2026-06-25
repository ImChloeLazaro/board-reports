import prisma from "@/lib/db"

function valuesToArItem(values) {
  const map = Object.fromEntries(values.map((v) => [v.columnName, Number(v.amount)]))
  return {
    current: map["Current"] ?? 0,
    less1Month: map["< 1 Month"] ?? 0,
    month1: map["1 Month"] ?? 0,
    month2: map["2 Months"] ?? 0,
    month3: map["3 Months"] ?? 0,
    older: map["Older"] ?? 0,
    total: map["Total"] ?? 0,
  }
}

export async function getReportByMonth(reportingMonth) {
  if (!reportingMonth) return null

  const report = await prisma.report.findFirst({
    where: { reportingMonth, type: "AGED_RECEIVABLE" },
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
      contact: row.rowName,
      ...valuesToArItem(row.values),
    })),
    fileName: report.companyName,
    reportingMonth: report.reportingMonth,
    status: report.status,
    preparer: report.preparer?.name || report.preparer?.email || null,
    reviewer: report.reviewer?.name || report.reviewer?.email || null,
    approver: report.approver?.name || report.approver?.email || null,
  }
}
