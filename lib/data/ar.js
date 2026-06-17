import prisma from "@/lib/db"

export async function getReportByMonth(reportingMonth) {
  if (!reportingMonth) return null

  const report = await prisma.agedReceivableReport.findFirst({
    where: { reportingMonth },
    include: {
      items: true,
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
      contact: item.contact,
      current: Number(item.current),
      less1Month: Number(item.less1Month),
      month1: Number(item.month1),
      month2: Number(item.month2),
      month3: Number(item.month3),
      older: Number(item.older),
      total: Number(item.total),
    })),
    fileName: report.companyName,
    reportingMonth: report.reportingMonth,
    status: report.status,
    preparer: report.preparer?.name || report.preparer?.email || null,
    reviewer: report.reviewer?.name || report.reviewer?.email || null,
    approver: report.approver?.name || report.approver?.email || null,
  }
}
