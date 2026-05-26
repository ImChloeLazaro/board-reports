# Board Report — Prototype Reference

> A developer-friendly bridge between the `prototype/Board_Report.html` (single-file HTML/JS app) and this Next.js application. Use this document to understand what the prototype does, what needs to be ported, and how the data flows.

---

## 1. What the Prototype Is

`prototype/Board_Report.html` is a **fully functional single-page financial board report app** built entirely in one HTML file (~1.65 MB) with inline CSS and JS. It was iterated over 6 passes (see `prototype/CHANGELOG.md`) and represents the complete feature set intended for this Next.js project.

**It is NOT a library or framework — it is a standalone app.** The Next.js app needs to re-implement all its features using Next.js conventions (App Router, server components, server actions, shadcn/ui, Prisma, etc.).

---

## 2. Feature Inventory (prototype → Next.js)

### 2.1 Data Upload & Management

| Feature | Prototype Status | Next.js Status |
|---------|-----------------|----------------|
| **Excel file upload** (P&L, Budget, Forecast, Balance Sheet, Dept Budget, Dept Forecast, Dept Actual, Prev Year P&L, Chart of Accounts, Hours, AR) | ✅ Full via SheetJS library | ❌ Not implemented |
| **Upload cards** — show loaded file name, date/time, uploader, month coverage | ✅ Done | ❌ Not implemented |
| **Open file button** — download JSON snapshot of parsed upload | ✅ Done | ❌ Not implemented |
| **Delete upload** with role gating (Approver/Admin) | ✅ Done | ❌ Not implemented |
| **Upload history panel** (collapsible per-upload events) | ✅ Done | ❌ Not implemented |
| **Budget FY2026 lock** — locked unless Approver/Admin unlocks | ✅ Done | ❌ Not implemented |
| **Budget FY2027 placeholder** — "Upload available from 1 July 2026" | ✅ Done | ❌ Not implemented |
| **Forecast lock** — months from FY-start through current reporting month auto-locked | ✅ Done | ❌ Not implemented |
| **Forecast change log** — per-cell detail in audit log on merge | ✅ Done | ❌ Not implemented |
| **Forecast undeletable** once referenced in a saved report | ✅ Done | ❌ Not implemented |

### 2.2 Dashboards & Charts

| Feature | Prototype Status | Next.js Status |
|---------|-----------------|----------------|
| **Dashboard — Month-on-Month** (MoM bar trend + stacked revenue mix) | ✅ Done | ❌ Not implemented |
| **Dashboard — YoY** (side-by-side columns + revenue line trend) | ✅ Done | ❌ Not implemented |
| **Dashboard — YTD** (cumulative area for Revenue + NP) | ✅ Done | ❌ Not implemented |
| **YoY (Act + FCT vs Bud)** (Actual vs Budget columns + variance bars) | ✅ Done | 🔶 Placeholder page (`/dashboard`) |
| **Revenue Dashboard A+B** (donut + top 5 services bar) | ✅ Done | ❌ Not implemented |
| **KPI tiles** with hover effects | ✅ Done | ❌ Not implemented |
| **Chart clipping** — clips at current reporting month (no empty future months) | ✅ Done | ❌ Not implemented |
| **Chart types:** donut, line, bar, grouped-bar, area, stacked-column, variance bars | ✅ Done | 🔶 Only one line chart exists (`ChartLineDefault`) |

### 2.3 P&L

| Feature | Prototype Status | Next.js Status |
|---------|-----------------|----------------|
| **P&L FY2026** — full year P&L with monthly columns | ✅ Done | 🔶 Minimal page (`/profit-loss`) |
| **P&L FY2025** | ✅ Done | ❌ Not implemented |
| **P&L per Principal — Monthly** | ✅ Done | ❌ Not implemented |
| **P&L per Principal — YTD** | ✅ Done | ❌ Not implemented |
| **Balance Sheet** | ✅ Done | ❌ Not implemented |
| **Accounts Receivable** | ✅ Done | ❌ Not implemented |
| **Account mapping overrides** — resolveGroup() via overrides → COA → MAPPING table → keyword | ✅ Done | ❌ Not implemented |

### 2.4 User & Role Management

| Feature | Prototype Status | Next.js Status |
|---------|-----------------|----------------|
| **Role definitions:** Preparer, Reviewer, Approver, Principal, Admin, Read-only | ✅ Done | ✅ Defined in `constant/roles.js` (5 roles, no Read-only) |
| **Users page** — list from workbook + overrides | ✅ Done | 🔶 Mock users page (`/users`) |
| **Role management** — edit role/status/source per user | ✅ Done | ✅ `EditAccessDialog` component exists |
| **User deletion** — remove from active roster, audit-logged | ✅ Done | ❌ Not implemented |
| **Cleanup inactive users** — runs on page load for Approver/Admin | ✅ Done | ❌ Not implemented |
| **Override label** — shows "override" vs "workbook" in Source column | ✅ Done | ❌ Not implemented |
| **Workbook roster** — Excel as source of truth for users | ✅ Done | ❌ Not implemented |

### 2.5 Report Status Workflow

| Feature | Prototype Status | Next.js Status |
|---------|-----------------|----------------|
| **Month statuses:** Open, In Review, Approved, Closed | ✅ Done | ❌ Not implemented |
| **Delete blocked** when month is Closed or Approved | ✅ Done | ❌ Not implemented |
| **Closed-report rule** — per-month + FY-spanning uploads | ✅ Done | ❌ Not implemented |

### 2.6 Security

| Feature | Prototype Status | Next.js Status |
|---------|-----------------|----------------|
| **Passphrase gate** — PBKDF2 + AES-GCM encrypted vault in localStorage | ✅ Done | ❌ **N/A** — this is a server-side app with database sessions |
| **Lock screen** — on boot: Setup / Unlock / Rotate modes | ✅ Done | ❌ **N/A** — covered by NextAuth |
| **Idle auto-lock** — 15 min inactivity wipes in-memory state | ✅ Done | ❌ Not implemented (could use session timeout) |
| **Per-viewer watermark** — email + timestamp + "CONFIDENTIAL" overlay | ✅ Done | ❌ Not implemented |
| **Tamper-evident audit log** — SHA-256 hash chain | ✅ Done | ❌ Not implemented (audit log in DB doesn't chain) |

### 2.7 Audit Log

| Feature | Prototype Status | Next.js Status |
|---------|-----------------|----------------|
| **Audit log** — stores uploads, deletes, forecast edits, user changes, snapshots | ✅ Done | ❌ Not implemented |
| **Audit log page** — Reference section, filter by category, CSV export | ✅ Done | ❌ Not implemented |
| **Audit log chaining** — tamper-evident via prev-hash chain | ✅ Done | ❌ Not implemented |

---

## 3. Data Model (from prototype)

The prototype stores all state in a single JavaScript object. This maps roughly to what the Next.js app needs in Prisma/Postgres.

```
state = {
  // Financial data
  uploads: {
    pnl:          { fileName, uploadedAt, uploadedBy, period, data: { accounts: [...] } },
    budget:       { fileName, uploadedAt, uploadedBy, period, data: { accounts: [...] } },
    forecast:     { fileName, uploadedAt, uploadedBy, period, data: { accounts: [...] } },
    balanceSheet: { ... },
    deptBudget:   { ... },
    deptForecast: { ... },
    deptActual:   { ... },
    prevYearPnl:  { ... },
    prevYearPrincipalPnl: { ... },
    chartOfAccounts: { ... },
    hours:        { ... },
    accountsReceivable: { ... },
    arPerPrincipal: { ... },
  },

  // Account structure (per upload type)
  accounts: [
    { id, name, group, type, months: { Jul: 0, Aug: 0, ..., Jun: 0 } }
  ],

  // Dashboard
  month: "Feb",           // current reporting month (affects chart clipping)
  dashboard: "dashboard-mom", // active dashboard view

  // Users
  userList: [
    { email, name, role, status, source ("workbook"|"override"), lastActive }
  ],
  removedWorkbookEmails: [],

  // Status workflow
  reportStatus: {          // per month
    "2025-07": "Closed",
    "2025-08": "Closed",
    "2025-09": "Approved",
    // ...
    "2026-02": "Open",
  },

  // Locks
  budgetUnlocked: false,    // Admin override for FY26 budget
  forecastUsedInReports: [], // forecast version keys referenced by saved reports

  // Audit
  auditLog: [
    { id, timestamp, user, category, action, details, hash, prev }
  ],

  // Overrides
  accountOverrides: {},     // manual account mapping corrections
  userOverrides: {},        // manual user role/status corrections
}
```

### Account entry structure (core financial unit):

```js
{
  id: "4100",
  name: "Consulting Revenue",
  group: "Revenue",          // Revenue, COGS, GrossProfit, Overheads, NP
  type: "Revenue",           // Revenue or Expense
  FY2026: 1234567,           // annual total (or computed from months)
  months: {
    Jul: 95000, Aug: 102000, Sep: 98000, Oct: 101000,
    Nov: 97000, Dec: 88000, Jan: 99000, Feb: 105000,
    Mar: 0, Apr: 0, May: 0, Jun: 0
  },
  budget: { ... same month structure ... },
  forecast: { ... same month structure ... },
}
```

### Key financial months (FY July–June):
`Jul, Aug, Sep, Oct, Nov, Dec, Jan, Feb, Mar, Apr, May, Jun`

---

## 4. Key Functions to Port (from prototype JS)

The prototype has well-isolated helpers that should become server actions or lib utilities:

| Prototype Function | Purpose | Next.js Home |
|-------------------|---------|-------------|
| `aggregate(months)` | Annualizes account data, falls back to summing monthly columns | `lib/aggregation.js` |
| `_monthlyTrend(metricFn)` | Reads each month's actual value; fallback to synthetic seasonal multiplier | `lib/aggregation.js` |
| `_annualOf(a)` | Sums monthly columns when FY total column missing | `lib/aggregation.js` |
| `renderDonut()`, `renderLineChart()` etc. | Chart rendering | `components/charts/*.jsx` |
| `logAuditEvent(category, action, details)` | Write audit log entry | Server action in `actions/audit.js` |
| `verifyAuditChain()` | Validates SHA-256 chain integrity | Server action or middleware |
| `cleanupInactiveUsers()` | Remove inactive users from active roster | Server action in `actions/user.js` |
| `resolveGroup(name)` | Classifies accounts into P&L groups via override → COA → mapping → keyword | `lib/account-groups.js` |

---

## 5. Page Routing Map

| Prototype Page | Next.js Route | Current Status |
|---------------|---------------|----------------|
| Dashboard-MoM | `/dashboard?view=month-on-month` | ❌ Not implemented |
| Dashboard-YoY | `/dashboard?view=yoy` | 🔶 `/dashboard` is a placeholder |
| Dashboard-YTD | `/dashboard?view=ytd` | ❌ Not implemented |
| Dashboard-YoY (Act+FCT vs Bud) | `/dashboard` (default) | 🔶 Placeholder with ChartLineDefault |
| Revenue Dashboard A+B | `/dashboard?view=revenue` | ❌ Not implemented |
| P&L FY2026 | `/profit-loss` | 🔶 Minimal page (just queries users) |
| P&L per Principal — Monthly | `/profit-loss/per-principal/monthly` | ❌ Not implemented |
| P&L per Principal — YTD | `/profit-loss/per-principal/ytd` | ❌ Not implemented |
| Balance Sheet | `/balance-sheet` | ❌ Not implemented |
| Budget | `/planning/budget` | ❌ Not implemented |
| Forecast | `/planning/forecast` | ❌ Not implemented |
| Users | `/settings/roles` | ✅ Mock data with search + pagination |
| Upload pages (13 types) | `/uploads/*` | ❌ Not implemented |
| Audit Log | `/reference/audit-log` | ❌ Not implemented |

---

## 6. Implementation Priority (Recommended)

### P0 — Core Data Layer
- [ ] Prisma schema for uploads, accounts, monthly data
- [ ] Excel parse server action (SheetJS via `xlsx` npm package)
- [ ] Account aggregation helpers (`aggregate()`, `_monthlyTrend()`)
- [ ] Audit log model + server action

### P1 — Dashboards (replace mock data with real)
- [ ] Dashboard state management (current month, active view)
- [ ] Chart components using shadcn `chart.jsx` (wrapper around Recharts)
- [ ] KPI tiles with real data
- [ ] P&L table with monthly columns

### P2 — Workflow & Roles
- [ ] Month status state (Open → In Review → Approved → Closed)
- [ ] Closed-report deletion rules
- [ ] Budget/Forecast lock gating
- [ ] User management (real CRUD, workbook import)

### P3 — Upload Pages
- [ ] 13 upload pages with file picker, upload card, history
- [ ] Role-gated delete
- [ ] Forecast change logging

### P4 — Polish & Security
- [ ] Per-viewer watermark in dashboard layout
- [ ] Audit log page (filter, CSV export)
- [ ] Tamper-evident audit chain (optional — DB-level audit is usually sufficient)
- [ ] Session idle timeout

---

## 7. Prototype Files Summary

```
prototype/
├── Board_Report.html                  # Main app (~1.65 MB, inline all)
├── CHANGELOG.md                       # 6-pass iteration history
├── aretex-board-pack-*.json (×4)      # State snapshots with real financial data
├── Aretex_MR_Code_*.docx (×2)         # Code deliverables
├── Aretex_MR_Code_Review_Report.docx  # Code review report
└── Board_Report_Security_Notes_for_IT.docx  # Security documentation for IT
```

The JSON snapshots contain **real FY2026 P&L data** that can be used for testing. Load them into your dev database via a seed script.

---

## 8. Technology Differences

| Concern | Prototype (Board_Report.html) | Next.js App |
|---------|------------------------------|-------------|
| **Framework** | Vanilla HTML/JS | Next.js 16.2.5 App Router |
| **State** | `localStorage` (AES-GCM encrypted) | Postgres DB via Prisma |
| **Auth** | Passphrase gate | NextAuth v5 (Google + Entra ID) |
| **Charts** | Chart.js v4 | shadcn `chart.jsx` (Recharts) |
| **Excel** | SheetJS (CDN) | `xlsx` npm package |
| **CSS** | Inline CSS | Tailwind CSS v4 |
| **Components** | None (vanilla DOM) | shadcn/ui + Radix UI |
| **Security** | Client-side encryption | Server-side + DB sessions |
