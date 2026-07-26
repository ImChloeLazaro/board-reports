CREATE TABLE IF NOT EXISTS "Subscription" (
  "id"               text PRIMARY KEY,
  "fiscalYear"       text,
  "area"             text NOT NULL,
  "vendor"           text NOT NULL,
  "description"      text,
  "frequency"        text,
  "currency"         text,
  "plClassification" text,
  "month"            text NOT NULL,
  "amount"           numeric(18,2) NOT NULL,
  "createdAt"        timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "Subscription_month_idx" ON "Subscription" ("month");
CREATE INDEX IF NOT EXISTS "Subscription_vendor_idx" ON "Subscription" ("vendor");
CREATE INDEX IF NOT EXISTS "Subscription_area_idx" ON "Subscription" ("area");
