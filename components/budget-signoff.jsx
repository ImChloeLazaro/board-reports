"use client";

import ReportSignoff from "@/components/report-signoff";
import { useBudgetReport } from "@/hooks/use-budget-report";
import { processBudgetUpload } from "@/app/upload/budget/actions";

export default function BudgetSignoff({ user }) {
  return (
    <ReportSignoff
      user={user}
      reportType="BUDGET"
      useReport={useBudgetReport}
      uploadAction={processBudgetUpload}
    />
  );
}
