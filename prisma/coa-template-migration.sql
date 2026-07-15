-- Data-preserving migration for the new Chart of Accounts template.
-- Renames existing columns, converts the code to text, and adds the new
-- template columns. Existing rows are kept; new columns default empty/false.
BEGIN;

-- code: Int -> text, then rename accountCode -> code (+ rename its unique index)
ALTER TABLE "ChartAccount" ALTER COLUMN "accountCode" TYPE text USING "accountCode"::text;
ALTER TABLE "ChartAccount" RENAME COLUMN "accountCode" TO "code";
ALTER INDEX IF EXISTS "ChartAccount_accountCode_key" RENAME TO "ChartAccount_code_key";

-- rename existing text columns
ALTER TABLE "ChartAccount" RENAME COLUMN "account" TO "name";
ALTER TABLE "ChartAccount" RENAME COLUMN "accountType" TO "type";
ALTER TABLE "ChartAccount" RENAME COLUMN "presentationGroup" TO "reporting";
ALTER TABLE "ChartAccount" ALTER COLUMN "reporting" DROP NOT NULL;

-- new template columns
ALTER TABLE "ChartAccount"
  ADD COLUMN IF NOT EXISTS "reportCode" text,
  ADD COLUMN IF NOT EXISTS "taxCode" text,
  ADD COLUMN IF NOT EXISTS "description" text,
  ADD COLUMN IF NOT EXISTS "dashboard" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "expenseClaims" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "enablePayments" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "balance" numeric(18,2);

COMMIT;
