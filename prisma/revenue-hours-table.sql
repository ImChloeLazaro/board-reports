CREATE TABLE IF NOT EXISTS "RevenueHour" (
  "id"             text PRIMARY KEY,
  "reportingMonth" text NOT NULL,
  "fiscalYear"     text,
  "principal"      text,
  "businessStream" text NOT NULL,
  "actualHrs"      numeric(18,4),
  "billableHrs"    numeric(18,4),
  "revenue"        numeric(18,2),
  "createdAt"      timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "RevenueHour_reportingMonth_idx" ON "RevenueHour" ("reportingMonth");
CREATE INDEX IF NOT EXISTS "RevenueHour_principal_idx" ON "RevenueHour" ("principal");
CREATE INDEX IF NOT EXISTS "RevenueHour_businessStream_idx" ON "RevenueHour" ("businessStream");
