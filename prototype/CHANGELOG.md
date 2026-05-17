# Board Report — Change Log

**Date:** 5 May 2026
**File:** `Board_Report.html` (in this folder)

## Pass 6 — Level 1 enterprise security (5 May 2026)

Built the Level 1 hardening package on top of the existing single-file app. No backend, no SSO — fits an under-10-person internal use case.

### What got built

**Passphrase gate + encrypted vault.** First time the file opens it asks you to set a passphrase (8+ chars). Web Crypto API: PBKDF2 (SHA-256, 200,000 iterations) derives a 256-bit AES-GCM key from your passphrase plus a per-vault random salt. Every upload, audit-log entry, override, and snapshot is sealed inside that vault before being written to `localStorage`. The legacy plaintext `aretex-state` key is migrated to the vault on first setup, then deleted.

A stolen laptop, a copied browser profile, or a `localStorage` dump all yield ciphertext. Without the passphrase the file is unreadable. There is no recovery path — that is the point. An Admin can reset the vault, which destroys the local data; source XLSX files in OneDrive are unaffected.

**Lock screen.** Full-page overlay shown on boot with three modes — Setup (first run / after reset), Unlock (vault exists), Rotate (changes the passphrase, re-encrypts in place). Reset Vault is a button on the lock screen for Admins to recover from a forgotten passphrase.

**Idle auto-lock.** After 15 minutes of inactivity the in-memory state and the AES key are wiped, the lock screen reappears, passphrase re-entry is required. Triggers reset on mousemove/keydown/click/scroll/touch.

**Per-viewer watermark.** A faint diagonal watermark — signed-in user's email + timestamp + "ARETEX BOARD REPORT • CONFIDENTIAL" — tiles every page at ~5% opacity (10% when printed). Doesn't stop deliberate exfiltration but makes screenshots traceable.

**Tamper-evident audit log.** Every audit event now carries a `prev` field with the SHA-256 of the prior event's hash. The Audit Log page verifies the chain on load; if anyone has edited or deleted entries from `localStorage` or the vault the chain breaks and a red banner flags the count of broken entries at the top of the page.

### Anthropic / data privacy

The `Board_Report.html` file has zero outbound network calls — no telemetry, no analytics, no API calls to Anthropic or anyone else. It runs entirely in your browser. The data you upload stays on your machine in your OneDrive folder. Anthropic has no visibility into the file's runtime data.

The only Anthropic data path is your conversations in Cowork mode while we're building/debugging this. Under Anthropic's commercial agreements (which apply to enterprise use), inputs are not used for training by default. Under consumer Claude.ai you can opt out via Privacy Settings. For details see anthropic.com/legal — the relevant docs are the Commercial Terms of Service and the Privacy Policy.

### OneDrive hygiene checklist (do this once)

1. Set the `Aretex - Board Reports` folder to **specific people only** sharing — disable "Anyone with the link".
2. M365 admin → enable folder-level audit so opens, edits, and downloads are logged centrally.
3. Require MFA on every account that has access (conditional-access policy).
4. Disable "Anyone with the link" sharing org-wide so it can't be re-enabled by accident.

### How to use

Open the file. You'll see the lock screen — set a strong passphrase. Distribute the passphrase via your normal secure channel (1Password / shared vault / etc.) — never email it alongside the file. Anyone you share the file with needs the same passphrase to unlock; rotate it via the lock screen → Rotate when someone leaves the team.

If you forget the passphrase, the only recovery is "Reset vault" — that destroys the in-app data (uploads, audit log, overrides). Re-upload your source XLSX files to repopulate.

## Pass 5 — clip charts at current reporting month (5 May 2026, late night)

You called out that future months sitting empty in the charts looked bad. Fixed by clipping every monthly chart at `state.month` (the current reporting month from the header).

Added two helpers:
- `_monthsToCurrent()` — returns the `MONTHS` array sliced from FY-start through `state.month`.
- `_monthLabelsToCurrent()` — short-form labels (Jul, Aug, …) for the same range.

Updated every monthly chart helper to use them:
- `_monthlyTrend()` (drives sparkline + line charts) — now slices to current.
- `renderHero()` sparkline — passes clipped labels with the data.
- `renderLineChart()` — clipped labels.
- `renderMoMBarChart()` — clipped.
- `renderYTDAreaChart()` — clipped (cumulative ends at current month, not flatlines through Jun).
- `renderRevenueMixStack()` — only stacks months we actually have data for.
- `renderActualVsBudgetMonthly()` — only the months you can compare.
- The Chart.js sparkline dispatcher now reads `cfg.labels` when supplied (fallback to full MONTHS otherwise, so older callers still work).

Result: every chart now reads from Jul to whichever month you're reporting on (currently Feb 2026 in your screenshot). Move the reporting month forward in the header and the charts extend automatically.

## Pass 4 — distinct charts per dashboard (5 May 2026, night)

You said the dashboards were consistent but boring — same donut + line everywhere. Fixed by giving each dashboard a chart pair that matches its purpose.

**New chart helpers** (additive, didn't touch the existing `renderDonut` / `renderLineChart`):
- `renderMoMBarChart` — month-over-month bar trend, bars darken on improvement, orange when slipping.
- `renderYoYColumns` — current FY vs prior FY side-by-side columns per service line.
- `renderYTDAreaChart` — cumulative YTD area chart.
- `renderVarianceBars` — horizontal bars with green/red fill for favourable/unfavourable variance.
- `renderRevenueMixStack` — stacked monthly revenue by service line.
- `renderTopServicesBar` — Top-N revenue contributors as horizontal bars.
- `renderActualVsBudgetMonthly` — Actual vs Budget side-by-side monthly columns.

Plus three new chart types in the Chart.js dispatcher (`bar`, `grouped-bar`, `area`, `stacked-column`) so future helpers can reuse them.

**New chart pairings per dashboard:**

| Dashboard | Chart 1 | Chart 2 |
|---|---|---|
| Dashboard - Month-on-Month | MoM bar trend | Stacked monthly revenue mix |
| Dashboard-YoY | YoY side-by-side columns | Revenue line trend |
| Dashboard-YTD | YTD Revenue cumulative area | YTD NP cumulative area |
| YoY (Act + FCT vs Bud) | Actual vs Budget monthly columns | Variance bars per group |
| Revenue Dashboard A+B | Revenue donut | Top 5 service lines bar |

Hard-refresh and click through them — each dashboard should now visually telegraph what it's actually analysing.

## Pass 3 — chart + trend fixes across every dashboard (5 May 2026, late evening)

You showed me the YoY (Act + FCT vs Bud) dashboard with broken Monthly Trend, Revenue Mix donut, and Net Profit Monthly Trend charts. The KPIs read fine but the charts were flat/empty.

**Root cause** — two compounding bugs:

1. **`aggregate()` only honored the `FY2026` total column.** If your P&L file has only monthly columns (Jul, Aug, …, Jun) and no `FY2026` total, every account was skipped. KPIs survived because their dashboard code reads monthly columns directly; the charts didn't.
2. **All trend lines and donuts ran through `aggregate(month.mult)` — the synthetic-data path.** That returns `(FY total / 12) × seasonal_multiplier`, which is meaningless when real monthly data exists.

**Fix:**

- `aggregate()` now falls back to summing monthly columns when `FY2026` is missing (new `_annualOf(a)` helper). So full-year totals work whether your XLSX has the FY column or just months.
- New `_monthlyTrend(metricFn)` helper. When uploads are present, it reads each month's actual value via `aggregateMonth(m.id)`. When no uploads exist, it falls back to the synthetic multiplier path.
- Every trend line in the codebase now uses `_monthlyTrend()` — replaced 7 call sites: hero sparklines on YoY (Act+FCT vs Bud), Dashboard-MoM, Dashboard-YoY, Dashboard-YTD, Revenue Dashboard A+B, MoM vs Forecast, YTD vs Budget/Forecast, plus the per-Principal NP trend and the generic `renderLineChart` used everywhere.
- The Revenue Mix donut and Full-year Net Profit hero now populate because their `aggregate(12.0)` call returns real FY totals (sum of monthly columns) rather than zero.

After a hard-refresh (Ctrl+F5), the broken charts on YoY (Act+FCT vs Bud) should populate with real data, and the same fix is applied across every other dashboard so they don't show the same problem when you click into them.

## Pass 2 — closed-report rule + user management (5 May 2026, evening)

### Closed-report deletion rule (applies to ALL uploads)

Every upload page now respects a uniform rule: **an upload cannot be deleted while its associated report is closed**.

- **Per-month uploads** (P&L, Departmental Actual, Balance Sheet): blocked from deletion when the upload's reporting month has status `Closed` or `Approved`.
- **FY-spanning uploads** (Budget, Forecast, Departmental Budget, Departmental Forecast, Previous Year P&L, Previous Year Principal P&L, Chart of Accounts): blocked from deletion when *any* month in the FY is `Closed` or `Approved` — because they could be feeding any closed monthly report.
- **Forecast** has the additional rule (already there): once referenced in a saved report snapshot, it can never be deleted (future months still editable via re-upload).
- **Budget FY26** stays additionally locked unless an Approver/Admin uses "Unlock for correction".

The `Delete` button on each Upload card now reflects this:
- Allowed → red "Delete" button
- Blocked → disabled "🔒 Delete (locked)" button with a tooltip explaining exactly which reports are protecting it

When deletion *is* allowed and you proceed, the cascade clears completely: every dashboard reading from `state.uploads.<key>` shows zero/empty next render. The audit log records what was deleted, who deleted it, the reporting month, and how many account/line rows were removed.

### Users — Chris promoted to Admin + real deletions

- **Chris Corpuz is now Admin** in the workbook USERS roster (was Approver). After a hard-refresh, Chris's role badge and all role-gated actions (delete users, delete uploads, unlock budget, etc.) reflect Admin.
- **Workbook users can now be removed from the active roster** — the Delete button in Users now shows for *every* user (Admin only). Workbook-sourced users go into `state.removedWorkbookEmails` (the workbook stays the source of truth, so a re-import would re-surface them; this is the intended behaviour).
- **`cleanupInactiveUsers()` now deletes both** state.userList entries with status ≠ Active *and* workbook users with status ≠ Active. Runs on every page load for Approver/Admin and surfaces a toast with the count.
- **Override label** — when a workbook user has been overridden via state.userList (e.g. role changed in-app), the Source column now shows `override` instead of `workbook`, so it's obvious the role is no longer source-of-truth.

### How to use after this pass

1. Hard-refresh (Ctrl+F5) to pick up the new USERS roster (Chris = Admin).
2. Go to Reference → Masterdata → Users. Anyone with status ≠ Active gets cleaned up automatically on load. To remove anyone else, click Delete next to their row.
3. Try deleting an upload while its month is set to Approved/Closed (Board Packs → status badge) — the Delete button should be disabled with a tooltip.
4. Re-open the month → the Delete button becomes active again.

---

## Pass 1 — initial pass (5 May 2026, morning)

### What changed in this pass

### 1. Audit Log
- New `state.auditLog` array stores every notable event (uploads, deletes, forecast edits, user changes, snapshots, system events).
- New helper `logAuditEvent(category, action, details)` — called automatically on commit upload, delete upload, forecast merge, unlock budget, delete user, and forecast snapshot use.
- New `Audit Log` page accessible from the **Reference** section (sidebar). Filters by category, exports to CSV, shows newest first. Capped at 1,000 most recent events to keep storage bounded.

### 2. Upload cards (every upload page)
- Each upload page now shows a **currently-loaded card** beneath the upload zone with file name, upload date/time, who uploaded, and which reporting month it covers.
- **Open file** button — downloads a JSON snapshot of the parsed payload (since raw bytes aren't retained, this is the audit-grade proof of what was imported).
- **Delete** button — Approver/Admin only; logs the deletion to the audit log.
- A collapsible **History** panel shows per-upload event history.
- **Save state warning** — `saveState()` now surfaces a toast on failure (was silently swallowing errors).

### 3. Budget FY2026 lock
- Existing FY26 lock retained (it was already there — `state.budgetUnlocked` gate). Added a lock badge on the Planning > Budget banner and an FY status panel on the Upload Budget page.
- A **disabled FY 2027 placeholder card** sits beside the FY26 panel, advertised as "Upload available from 1 July 2026". When the new FY opens, this is the spot to wire up an FY27 upload slot.
- Unlocking is now logged to the audit log.

### 4. Forecast lock + change log
- The existing `getLockedForecastMonths()` rule (FY-start through current reporting month auto-locked) is unchanged.
- Every forecast merge now writes to the global audit log: a summary entry plus per-cell detail entries for the first 25 changes and the first 10 blocked attempts.
- Once a Forecast version is referenced in a saved report (call `markForecastUsedInReport(reportKey)` from any future report-export flow), the Forecast upload becomes undeletable — future months remain editable via re-upload, but the underlying file is preserved.
- **Delete Upload** for `forecast` is gated against this rule and against the budget lock for `budget`.

### 5. Users
- One-shot `cleanupInactiveUsers()` runs on every page load for Approver-or-better users, removing every user with status ≠ Active from `state.userList`. Workbook-loaded users with non-Active status are left in place but won't be picked by default — they're authoritative source-of-truth from the Excel master.
- `deleteUser()` now logs to the audit log.

### 6. Dashboards (polish pass)
- **Additive CSS only** — I did not redefine existing dashboard styles, only added subtle hover effects (KPI tiles lift on hover, chart cards get a soft shadow on hover, P&L table rows highlight on hover) plus the new component classes (`.lock-badge`, `.btn-danger`, `.category-pill`, etc.).
- I deliberately did **not** restyle `.dash-section-title`, `.kpi-row`, `.chart-row`, `.chart-card`, or `.chart-wrap` — the existing rules are tuned for specific dashboard layouts and rewriting them risks breaking the asymmetric chart row (`1fr 1.3fr`) and tight KPI rhythm. If you want a deeper restyle, send me a reference dashboard you like and I'll align to it.

### 7. P&L per Principal (already shipped earlier today)
- The earlier fix is still in. Renderer classifies each dept-actual detail row through `resolveGroup(name)` — the same mapping the consolidated P&L view uses (Account Overrides → COA upload → MAPPING table → keyword inference). Totals always reconcile to detail rows; no proportional splits.

### 8. Code review pass
- `var` usage is now down to 6 instances (was 134); `let` + `const` cover everything else.
- Empty `catch(e){}` blocks reviewed: 10 total, all are intentional defensive guards (chart resize, init bootstraps, localStorage probes). Left in place.
- No console.error / console.warn swallowing detected; saveState now warns on failure.

## What was NOT changed (and why)

- **Deeper dashboard redesign** — held back. The existing dashboards have specific layout tuning (asymmetric chart rows, compact KPI tiles) that would need design alignment before I overwrite them. Send me one dashboard you like and I'll match the rest.
- **FY2027 budget data path** — the upload page advertises FY27 as "available from 1 July 2026" but the routing logic (separate `state.uploads.budget_fy2027` slot) isn't wired yet. We can build that once you confirm the data schema.
- **Per-cell forecast change UI** — changes are logged to the audit log, but the inline cell-history popover wasn't built. The audit log is the central record for now.

## Files

- `Board_Report.html` — the patched application (single file, ~1.65 MB)
- `CHANGELOG.md` — this file
- `Aretex_MR_Code_Review_Report.docx` — earlier code-review report (still relevant)
- `Aretex MR-05.05.26-129AM.docx` — original source upload

Open `Board_Report.html`, hard-refresh (Ctrl+F5) to clear cached state, and walk through:

1. Upload a file (any) → check the new card appears with filename, date, Open, Delete
2. Delete an upload → check the Audit Log catches it (Reference → Audit Log)
3. Try uploading Budget twice → confirm the lock blocks the second one
4. Navigate to Planning → Budget / Forecast → confirm the lock badges show
5. Navigate to Reference → Audit Log → confirm filters and CSV export work
