"use client";

import ReportSignoff from "@/components/report-signoff";
import { useForecastReport } from "@/hooks/use-forecast-report";
import { processForecastUpload } from "@/app/upload/forecast/actions";

export default function ForecastSignoff({ user }) {
  return (
    <ReportSignoff
      user={user}
      reportType="FORECAST"
      useReport={useForecastReport}
      uploadAction={processForecastUpload}
    />
  );
}
