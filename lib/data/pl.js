import prisma from "@/lib/db"

export async function getPLReportByMonth(reportingMonth) {
  if (!reportingMonth) return null

  const report = await prisma.profitLossReport.findFirst({
    where: { reportingMonth },
    include: {
      items: {
        include: {
          monthlyValues: true,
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
    itemCount: report.items.length,
    items: report.items.map((item) => ({
      id: item.id,
      accountName: item.accountName,
      category: item.category,
      monthlyValues: item.monthlyValues.map((mv) => ({
        period: mv.period,
        amount: Number(mv.amount),
      })),
    })),
    fileName: report.companyName,
    reportingMonth: report.reportingMonth,
    status: report.status,
    preparer: report.preparer?.name || report.preparer?.email || null,
    reviewer: report.reviewer?.name || report.reviewer?.email || null,
    approver: report.approver?.name || report.approver?.email || null,
  }
}
