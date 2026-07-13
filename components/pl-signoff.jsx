"use client";

import ReportSignoff from "@/components/report-signoff";
import { usePlReport } from "@/hooks/use-pl-report";
import { processUpload } from "@/app/upload/pl/actions";

export default function PLSignoff({ user }) {
  return (
    <ReportSignoff
      user={user}
      reportType="PROFIT_LOSS"
      useReport={usePlReport}
      uploadAction={processUpload}
    />
  );
}
