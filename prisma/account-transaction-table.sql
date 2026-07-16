-- (Re)create the AccountTransaction table for the Xero "Account Transactions"
-- export shape. Table is empty, so a clean drop/create is safe.
DROP TABLE IF EXISTS "AccountTransaction";
CREATE TABLE "AccountTransaction" (
  "id"             text PRIMARY KEY,
  "reportingMonth" text NOT NULL,
  "year"           integer NOT NULL,
  "month"          integer NOT NULL,
  "date"           timestamp(3),
  "account"        text NOT NULL,
  "source"         text,
  "contact"        text NOT NULL,
  "description"    text,
  "reference"      text,
  "currency"       text,
  "debit"          numeric(18,2),
  "credit"         numeric(18,2),
  "net"            numeric(18,2) NOT NULL,
  "principal"      text,
  "createdAt"      timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AccountTransaction_reportingMonth_idx" ON "AccountTransaction" ("reportingMonth");
CREATE INDEX "AccountTransaction_principal_idx" ON "AccountTransaction" ("principal");
CREATE INDEX "AccountTransaction_account_idx" ON "AccountTransaction" ("account");
CREATE INDEX "AccountTransaction_contact_idx" ON "AccountTransaction" ("contact");
