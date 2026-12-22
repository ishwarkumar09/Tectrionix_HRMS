# Phase 4 — Payroll and finance

Date: 22 Dec 2026  
Status: complete for the Phase 4 scope defined in `docs/PHASE0_AUDIT.md` and `docs/IMPLEMENTATION_CHECKLIST.md`.  
Phase 5 talent management is documented in `docs/PHASE5_TALENT.md`.

This phase adds compensation, benefits, statutory configuration, payroll, payslips, expenses, and travel. It reuses the existing employee records, field-level financial ACL, leave ledger, and private file storage. It does not create a second employee table. Approved overtime remains unpaid.

## 1. Features implemented and reused

Reused without replacing:

- Employee records, employment status, and organization date/timezone formatting
- Field-level financial access from Phase 1, including bank and PAN masking
- Leave requests and unpaid leave types for loss-of-pay days
- Existing RBAC roles, server-side permission checks, and audit logging
- Black-and-white UI, grouped tables, and existing form patterns
- Private file storage pattern used for employee, workforce, and hiring files

Implemented in this phase:

- Named compensation structures with fixed or percent-of components
- Compensation assignment with history; a new assignment supersedes the previous active row
- Benefit plans, enrollments, and employee contribution deductions
- Versioned statutory rules; preview uses the latest effective version and never applies built-in rates
- Monthly payroll periods with preview, submit, approve, lock, and reverse
- Payslips issued on lock, snapshotted so a later preview cannot rewrite them
- Voided payslips remain visible after reversal and re-preview
- Expense claims with optional private receipts, manager or HR review, and reimbursement on lock
- Travel requests with manager or HR review
- Payroll reports from stored period items
- Employee self-service for compensation, benefits, payslips, expenses, and travel
- Global search for payroll periods, expense titles, and travel destinations

Deferred by design:

- Payment-file generation and bank disbursement
- Hardcoded PF, ESI, PT, or TDS rates
- Payment of approved overtime
- Final-settlement payroll on exit
- Multi-organization tenancy

## 2. Routes

New:

- `/payroll/compensation` and `/payroll/compensation/[id]`
- `/payroll/my-compensation`
- `/payroll/benefits` and `/payroll/my-benefits`
- `/payroll/statutory`
- `/payroll/periods` and `/payroll/periods/[id]`
- `/payroll/payslips` and `/payroll/payslips/[id]`
- `/payroll/my-payslips`
- `/payroll/expenses` and `/payroll/my-expenses`
- `/payroll/travel` and `/payroll/my-travel`
- `/payroll/reports`
- `/api/finance-files/[kind]/[id]` — authenticated expense receipt download

Existing employee, attendance, leave, hiring, project, issue, report, settings, and notification routes remain.

## 3. Database

Migrations: `drizzle/0013_phase4_payroll.sql`, `drizzle/0014_phase4_payslip_snapshots.sql`

New tables:

- `compensation_structures`
- `compensation_components`
- `employee_compensations`
- `benefit_plans`
- `benefit_enrollments`
- `statutory_rules`
- `payroll_periods`
- `payroll_items`
- `payroll_item_lines`
- `payslips`
- `payslip_lines`
- `expense_categories`
- `expense_claims`
- `expense_claim_items`
- `travel_requests`

Money columns use `numeric(14,2)` and string mode. Calculation uses integer paise. The migrations also insert the new permission keys, map them to roles, and seed Travel, Meals, Supplies, and Other expense categories.

Schema now contains 86 tables. Existing employee, leave, attendance, hiring, project, and issue tables were not replaced.

Payslips store gross, deductions, reimbursements, net pay, unpaid-leave days, and line snapshots. Only one issued payslip is allowed per employee and period. Voided payslips keep their snapshots after a later preview rebuilds payroll items.

## 4. Services, actions, and storage

- `src/lib/money.ts` — paise math and INR formatting
- `src/lib/payroll-constants.ts` — statuses, period bounds, unpaid-leave overlap, default expense categories
- `src/services/payroll/calculate.ts` — component, statutory, benefit, reimbursement, and loss-of-pay lines
- `src/services/payroll/preview.ts` — rebuild preview items; keep voided payslips
- `src/lib/document-storage.ts` — private finance files under `storage/private/finance-files`
- `src/actions/payroll/compensation.ts`, `benefits.ts`, `statutory.ts`, `periods.ts`, and `expenses.ts`

If a structure has no components, preview uses monthly gross as a single earning. Percent-of uses the named base component, or monthly gross when the base is GROSS or missing. Statutory employee amounts are deducted. Employer amounts are recorded as employer lines and are not deducted from net pay. Net pay is gross plus reimbursements minus deductions, floored at 0.00.

Unpaid approved leave overlapping the period reduces gross by daily gross. Approved overtime is not paid.

Payroll period statuses are Draft → Preview → Pending approval → Approved → Locked. A locked period can be reversed. Preview refuses when no employee has active compensation. Duplicate year and month is rejected. Lock requires Approved status and existing items, issues payslips, and marks approved unpaid expenses Reimbursed against the period. Reverse voids issued payslips and restores those expenses to Approved.

## 5. Permissions

New keys:

- `compensation.read_self`
- `compensation.manage`
- `benefits.read_self`
- `benefits.manage`
- `payroll.read_self`
- `payroll.read`
- `payroll.manage`
- `payroll.approve`
- `statutory.manage`
- `expenses.read_self`
- `expenses.apply`
- `expenses.approve`
- `expenses.manage`

Role mapping in the catalog:

- Super Admin, Admin, HR: all new keys
- Manager and Team Lead: self keys plus `expenses.approve`
- Employee: self keys plus `expenses.apply`
- Viewer: none of the new keys

Managers cannot open compensation administration or another employee’s salary. Receipt download is limited to the owner, payroll managers, or a team-scoped approver. Authorization remains server-side. Navigation hiding is not treated as access control.

## 6. UI

Self-service:

- Employees can view their compensation, benefits, and payslips
- Employees can submit expense claims and travel requests
- Employees cannot open compensation, statutory, period, report, or review pages

Manager and Team Lead:

- Can review expenses and travel for people in their team scope
- Cannot administer compensation, benefits, statutory rules, or payroll periods

HR and administrators:

- Create structures and components, assign compensation, administer benefits, and save statutory versions
- Create, preview, submit, approve, lock, and reverse payroll periods
- Review all expenses and travel, and open payroll reports

Empty, loading, validation, and access-denied states follow the existing page patterns. Dates use the organization date format. Amounts use INR formatting.

## 7. Tests and verification

Automated:

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test` — 20 files, 135 tests, passed
- `npm run build` — passed, including payroll routes and `/api/finance-files/[kind]/[id]`

`src/tests/payroll.test.ts` covers money math, period bounds, configured statutory and unpaid-leave calculation, and payroll navigation by role. Navigation and journey tests confirm employee, manager, and HR payroll routes.

Browser workflows verified on localhost:

- HR: created structure Standard monthly; added BASIC 20000.00 and HRA 50% of BASIC; assigned Priya Shah EMP-0104 annual CTC 480000.00 and monthly gross 40000.00; created Health cover with 500.00 employee and employer contributions; saved PF as 10% of BASIC with a 15000.00 ceiling; created Dec 2026; duplicate create showed the existing-month message; previewed, submitted, approved, locked, and reversed; re-preview kept the voided payslip and included the approved 850.00 meal claim; lock reissued a payslip with net 28850.00 and marked the claim Reimbursed
- First issued payslip: gross 30000.00, deductions 2000.00, net 28000.00, PF 1500.00 on the ceiling, Health cover 500.00
- Employee: My compensation, My benefits, My payslips, My expenses, and My travel; compensation, periods, statutory, reports, and expense review denied
- Team Lead: approved Priya’s meal claim and Pune travel request; compensation administration denied
- Manager: compensation administration denied; expenses review opened

Not claimed as browser-tested in this closeout:

- Receipt upload and download
- Unpaid-leave loss of pay on a live leave request
- Command palette search for payroll records
- Mobile viewport pass
- Production deployment

## 8. Outstanding issues and limitations

- Statutory rates exist only after an administrator saves them; preview applies no built-in PF, ESI, PT, or TDS rates
- Approved overtime remains unpaid
- Travel approval does not create an expense claim; reimbursement still requires an approved claim
- Document storage remains local private filesystem storage
- Forgot-password remains a stub
- Offer email remains disabled
- Cursor’s `data-cursor-ref` hydration overlay on the app shell is an inspector artifact, not an application regression
- Earlier product decisions remain open: sprint capacity parent+child counting, cookie-cache duration, overdue KPI destination, attendance percent, employees-on-leave KPI, HR project visibility, Team Lead leave reminders, seeded approved-leave side effects

## 9. Technical debt

- Compensation structures and benefit plans use create and assign rather than full edit forms
- Statutory administration saves a new version rather than editing an existing version in place
- Expense claims store one amount and one optional receipt rather than a multi-line receipt pack
- Payroll reports show period totals and do not yet export a bank file

Phase 5 talent management is complete in `docs/PHASE5_TALENT.md`. Phase 6 employee experience is complete in `docs/PHASE6_EXPERIENCE.md`.
