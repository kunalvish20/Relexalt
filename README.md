# PayDesk — premium manual branch payment dashboard

React 18 + Vite + Supabase PostgreSQL/Auth. Premium enterprise finance interface with centralized semantic CSS tokens and role-specific navigation. No payment gateway, bank API, transfer, SMS reading or automatic payment verification is implemented or necessary for this manual accounting scope. Only enter transactions you are authorized to record and have independently verified.

## Quick start (Windows / macOS / Linux)

Prerequisite: Node.js 22 LTS and npm. Extract the ZIP and open the `payment-dashboard` directory in VS Code. Run:

```bash
npm install
npm run dev
```

Open the URL Vite prints (typically http://localhost:5173). Without an environment file the development server uses a fictional local demo. Its localStorage/sessionStorage data is not secure and must never contain real payment details. Production builds do not enable demo mode.

### Three fixed username accounts

| Role | Username | Password |
|---|---|---|
| Principal / Admin | Principal | `PRINCIPAL_PASSWORD` in `.env.local` |
| Teacher | Teacher | `TEACHER_PASSWORD` in `.env.local` |
| Student | Student | `STUDENT_PASSWORD` in `.env.local` |

Usernames are case-insensitive; passwords are case-sensitive. The sign-in screen asks only for username and password. Supabase Auth uses an internal, non-deliverable email alias for each username because its password API does not accept a bare username. No email is requested from the person signing in. Keep the initial passwords only in ignored `.env.local` during provisioning and change simple/shared passwords before storing real financial data. The optional fictional local demo (`VITE_DEMO_MODE=true` with `npm run dev`) uses `demo-principal`, `demo-teacher`, and `demo-student` instead.

## Connect Supabase for real persistence

1. In Supabase SQL Editor, run the entire `supabase/schema.sql` **once if this is a new/empty database**. It creates tables, role policies, RPC functions, audit logs, and Main Branch. If those tables already exist, do not rerun it.
   **Existing projects:** Run `supabase/migrations/20261130_role_permissions.sql` in SQL Editor once to enable Teacher payouts and Principal delete actions. Run this migration instead of rerunning `schema.sql`. The website needs the migration before its new controls will work.
2. Use `.env.local` for local setup. Copy `.env.example` if needed (PowerShell: `Copy-Item .env.example .env.local`). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from this same Supabase project, and set `VITE_DEMO_MODE=false`. The project ID in the URL must match the project whose SQL Editor you used.
3. Temporarily set `SUPABASE_SERVICE_ROLE_KEY` to the **server-only** legacy service_role key in `.env.local`. Keep `VITE_LOGIN_DOMAIN=paydesk.example` for the internal aliases unless you deliberately change it in both local and Vercel settings. Set the three password variables to the desired initial passwords. Never add `VITE_` to the service key or password variable names.
4. Run `npm install` if needed, then `npm run setup:users` locally. This calls the Supabase Admin API to create the three confirmed Auth users and their matching `public.profiles` roles. Teacher and Student are assigned to Main Branch. **Do not insert directly into `auth.users` with SQL.** Existing matching accounts are left unchanged, including their passwords.
5. In Supabase Dashboard, confirm Authentication → Users shows three users. Run `supabase/verify-users.sql` in SQL Editor; it should return Principal, Teacher, Student with `confirmed = true`. If provisioning fails after an Auth user is created, inspect that identity and profile before retrying.
6. Remove `SUPABASE_SERVICE_ROLE_KEY` and the three password variables from `.env.local` after provisioning. Disable public sign-ups in Supabase Authentication → Sign In / Providers. Restart `npm run dev`, then test the three usernames on the sign-in form. With no deliverable email, password reset must be performed by an administrator.
7. Run `npm test` and `npm run build`. For Vercel, set **only** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_LOGIN_DOMAIN=paydesk.example`, and `VITE_DEMO_MODE=false` in Production environment variables, then redeploy. `VITE_LOGIN_DOMAIN` is an internal email domain, **not the website URL**. Invalid URL-shaped values fall back to `paydesk.example`. `.env.local` does not update Vercel. Do not put the service_role key or passwords in Vercel browser variables.

Example runtime env (after provisioning):

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_BROWSER_KEY
VITE_DEMO_MODE=false
VITE_LOGIN_DOMAIN=paydesk.example
```

## Dashboard workflow

- **Principal / Admin:** Home shows recorded pay-ins, gross payouts, commission and ledger balance. Add/edit/delete branches and payment records, edit commission defaults and individual payout commission, bank metadata (only last four account digits), and active status. A branch with payments or assigned users cannot be deleted; deactivate it instead. A recorded pay-in cannot be deleted if doing so would make the branch ledger balance negative. Deletions are permanent and remain in the audit log. Records cannot move between branches or change type after creation. Search History by reference, amount, date range; export current page CSV.
- **Teacher:** Add recorded Pay-in and Payout entries for the assigned branch. Payouts use the branch's default commission. View branch payments and settlements, search histories. Cannot edit/delete existing entries, alter commission or status, add branches, or see audit history. A payout requires sufficient recorded branch balance.
- **Student:** View only their own assigned pay-ins; unassigned pay-ins are not visible. No financial mutations, branch account data, payouts or other students' data. Can change local appearance preferences and export their own displayed page.
- **All roles:** Light/dark/system appearance, primary color, responsive layout, paginated records and detail dialogs. Refresh manually if Realtime is unavailable.

### Accounting conventions

All stored monetary amounts are integer paise, commission rates are basis points (3% = 300). Payout amount is gross, commission is deducted from it; net paid = gross payout - commission. Ledger balance = recorded pay-ins - recorded gross payouts. Pending and void records do not contribute to totals. Example: ₹50,000 recorded pay-in, ₹20,000 gross payout at 3% = ₹600 commission, ₹19,400 net paid, ₹30,000 ledger balance. This is an internal accounting balance, NOT a bank balance. The default commission is copied into each payout and does not retroactively change prior records. Principal can edit historical commission on a specific payout. No GST, refund automation, accounting-grade double-entry ledger or bank reconciliation is included. Dates display in Asia/Kolkata; entry input uses the browser's local timezone; history dates use IST.

### Backend security design

- Supabase Auth stores password hashes; no production passwords in frontend configuration. Database profiles store authoritative roles, not client-editable claims.
- RLS limits authenticated direct reads to authorized records; direct financial writes are revoked. All mutations use SQL RPCs with explicit checks on authenticated user, branch and role. Student gets only assigned pay-ins. Database grants deny anonymous RPC access.
- Database checks enforce valid payment types/status, amount range, commission range, unique reference per branch/type (case-insensitive), valid student assignment; branch locks serialize writes and prevent negative recorded branch balances. Audit changes are recorded in the same transaction, no client delete/edit access to audit table.
- React escapes displayed text; CSV export neutralizes common spreadsheet formula prefixes. Financial data is not stored in localStorage in connected mode. Supabase session tokens are browser-managed by its client library; XSS remains a deployment concern. Use HTTPS, least privilege and appropriate CSP/security headers, backups, monitoring, incident recovery, MFA and periodic independent security review. There is no guarantee of absolute security.
- This project has only three initially provisioned identities; new users and branch assignment are administrative provisioning tasks in Supabase, not a user-management screen. Teacher and Student must have a branch and role in `profiles`. Do not allow clients to write that table.

## Acceptance testing before production

`npm test` covers amount parsing, fee rounding, ledger totals, front-end role rules, and appearance preference migration. In a disposable Supabase project, test actual RLS/RPC behavior (not just hidden buttons):

1. With Principal, add a recorded pay-in, assign Student, then add payout and edit commission; verify totals and audit before/after. Try duplicate references and payout beyond recorded balance: both must fail.
2. Teacher should be able to create recorded pay-ins and payouts in Main Branch, with the branch default commission. Direct calls to `save_payment` with an existing ID, another branch, or pending/void status must fail; `save_branch`, `delete_payment`, and `delete_branch` must fail. Direct REST writes to `payments`, `profiles` and `audit_logs` must fail.
3. Student should see only assigned pay-ins; direct calls to `save_payment`/`save_branch`/`delete_payment`/`delete_branch` and direct writes must fail; `dashboard_audit` must return empty. Attempt reading another student's payments with the student token: no rows.
4. Anonymous client cannot read payment rows or execute dashboard or save functions. Verify concurrency by submitting two payouts whose combined total exceeds branch balance: at most one should succeed. Confirm pending/void transitions, audit, filters, export and Realtime refresh.
5. Verify desktop/mobile layouts, session expiry, logout, recovery and deployment security headers. Use a separate test project, then repeat with production configuration.

## Verification status — frontend redesign

Seven Node tests and syntax/transpilation checks for the frontend passed. The original database schema, data adapter, finance module, environment variables, user-provisioning script, deployment settings and dependency manifest are byte-identical. An isolated Chromium harness using local React 18.2, the unchanged development demo adapter, in-memory browser storage, a test-only ID generator and placeholder icons exercised the actual redesigned components. Overview document overflow checks passed at 320, 375, 390, 768, 1024, 1440 and 1920px. Demo checks passed for login in all three roles, recording pay-in and payout, opening an edit dialog and cancelling with Escape, history filtering, theme switching, audit access, mobile drawer and read-only student visibility. No browser page errors were observed in those checks. The harness is not a production build and is not included in runtime code.

The npm registry remains inaccessible in the authoring environment (EAI_AGAIN); dependencies could not be installed, and the Vite production build could not run. No lint or type-check command was configured in the original JavaScript project. Live Supabase RLS/RPC, full accessibility conformance, final installed icon rendering and cross-browser checks remain unverified. Run the acceptance steps above before production. No guarantee of absolute security or WCAG certification is made.

See `DESIGN-AUDIT.md` for the redesign decisions, preserved functionality and remaining release checks.
