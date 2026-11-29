# PayDesk — premium manual branch payment dashboard

React 18 + Vite + Supabase PostgreSQL/Auth. Premium enterprise finance interface with centralized semantic CSS tokens and role-specific navigation. No payment gateway, bank API, transfer, SMS reading or automatic payment verification is implemented or necessary for this manual accounting scope. Only enter transactions you are authorized to record and have independently verified.

## Quick start (Windows / macOS / Linux)

Prerequisite: Node.js 22 LTS and npm. Extract the ZIP and open the `payment-dashboard` directory in VS Code. Run:

```bash
npm install
npm run dev
```

Open the URL Vite prints (typically http://localhost:5173). Without an environment file the development server uses a fictional local demo. Its localStorage/sessionStorage data is not secure and must never contain real payment details. Production builds do not enable demo mode.

### Initial demo accounts

| Role | Username | Password |
|---|---|---|
| Principal / Admin | princial (principal also accepted) | principal@123 |
| Teacher | Teacher | Teacher@123 |
| Student | Student | Student@123 |

Usernames are case-insensitive; passwords are case-sensitive. These are publicly known test credentials, not safe production passwords. Do not share a single account among multiple people in a real deployment.

## Connect Supabase for real persistence

1. Create a **new** project at https://supabase.com/dashboard. In SQL Editor, create a new query and run the entire `supabase/schema.sql` once. This creates tables, indexes, row-level policies, authorized RPC functions, audit logs, Realtime publication, and Main Branch. The script is a single transaction; do not rerun on an existing initialized database.
2. Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`; macOS/Linux: `cp .env.example .env`). In your Supabase project settings/API Keys, copy the project URL and legacy anon key (or browser-safe publishable key) into `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Set `VITE_DEMO_MODE=false`. The browser key is not a secret; RLS and RPC checks provide authorization.
3. Temporarily set `SUPABASE_SERVICE_ROLE_KEY` to the server-only legacy service_role key. Never use a `VITE_` prefix for this key. Choose unique strong passwords in `PRINCIPAL_PASSWORD`, `TEACHER_PASSWORD`, `STUDENT_PASSWORD` for real use; keep the example passwords only for a disposable test project. Use a consistent `VITE_LOGIN_DOMAIN` for username-to-email mapping. For production choose a domain you control and configure a real account recovery process; the default `paydesk.example` is a placeholder, not an email service.
4. Run `npm run setup:users` locally. The script creates the three Auth identities and matching database profiles, assigning Teacher and Student to Main Branch. Existing matching identities are not reset. If provisioning fails after Auth user creation, inspect the identity and profile manually rather than blindly reassigning permissions. Do not expose service-role secrets to the browser or hosting environment.
5. Remove the service role key and all password variables from `.env` after provisioning. In Supabase Auth settings disable public sign-ups, use suitable rate limits and configure recovery. Restart `npm run dev`. Log in with your provisioned accounts. For production, use individually assigned user accounts and strong passwords; enable an MFA enforcement policy for privileged users before making the dashboard accessible to real financial data (not implemented here).
6. Run `npm test` and `npm run build`. Deploy `dist/` to your static host or Vercel (Vite preset, output `dist`). Set only the VITE URL, anon/publishable key, login domain and demo=false on the host. No custom API server is necessary; database RPCs are the privileged backend.

Example runtime env (after provisioning):

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_BROWSER_KEY
VITE_DEMO_MODE=false
VITE_LOGIN_DOMAIN=paydesk.example
```

## Dashboard workflow

- **Principal / Admin:** Home shows recorded pay-ins, gross payouts, commission and ledger balance. Add/edit branches, commission defaults, bank metadata (only last four account digits), and active status. Open Transaction or Settlement, click the eye to view the branch or plus to record a payment. Edit payment values or status; no hard delete, use Void. Records cannot move between branches or change type after creation. Audit Log shows the most recent 100 changes with before/after values. Search History by reference, amount, date range; export current page CSV.
- **Teacher:** Receive Payment creates a new recorded pay-in for the assigned branch. Fill reference/UTR, amount, payer, VPA, entry date, optional student and remark. View branch payments and settlements, search histories. Cannot edit existing entries, create payouts, alter commission, add branches or see audit history.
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
2. Teacher should be able to create pay-in in Main Branch; direct calls to `save_payment` with payout, existing ID or another branch must fail; `save_branch` must fail. Direct REST writes to `payments`, `profiles` and `audit_logs` must fail.
3. Student should see only assigned pay-ins; direct calls to `save_payment`/`save_branch` and direct writes must fail; `dashboard_audit` must return empty. Attempt reading another student's payments with the student token: no rows.
4. Anonymous client cannot read payment rows or execute dashboard or save functions. Verify concurrency by submitting two payouts whose combined total exceeds branch balance: at most one should succeed. Confirm pending/void transitions, audit, filters, export and Realtime refresh.
5. Verify desktop/mobile layouts, session expiry, logout, recovery and deployment security headers. Use a separate test project, then repeat with production configuration.

## Verification status — frontend redesign

Seven Node tests and syntax/transpilation checks for the frontend passed. The original database schema, data adapter, finance module, environment variables, user-provisioning script, deployment settings and dependency manifest are byte-identical. An isolated Chromium harness using local React 18.2, the unchanged development demo adapter, in-memory browser storage, a test-only ID generator and placeholder icons exercised the actual redesigned components. Overview document overflow checks passed at 320, 375, 390, 768, 1024, 1440 and 1920px. Demo checks passed for login in all three roles, recording pay-in and payout, opening an edit dialog and cancelling with Escape, history filtering, theme switching, audit access, mobile drawer and read-only student visibility. No browser page errors were observed in those checks. The harness is not a production build and is not included in runtime code.

The npm registry remains inaccessible in the authoring environment (EAI_AGAIN); dependencies could not be installed, and the Vite production build could not run. No lint or type-check command was configured in the original JavaScript project. Live Supabase RLS/RPC, full accessibility conformance, final installed icon rendering and cross-browser checks remain unverified. Run the acceptance steps above before production. No guarantee of absolute security or WCAG certification is made.

See `DESIGN-AUDIT.md` for the redesign decisions, preserved functionality and remaining release checks.
