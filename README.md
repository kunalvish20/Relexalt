# Surakshape

Surakshape is a manual branch payment CRM built with React, Vite, Supabase Auth, and PostgreSQL. It records pay-ins, payouts, commissions, branches, and an audit trail. It does not move or verify bank funds.

## Access

| Role | Access |
|---|---|
| Admin | Create, edit, deactivate, and delete user accounts; full branch, pay-in, payout, commission, and audit access. |
| Principal | Full financial and branch management, including edit and delete. Cannot manage user accounts. |
| Teacher | Create recorded pay-ins and payouts in their assigned branch; view branch records. Cannot edit or delete existing records or change commission. |
| Student | View only pay-ins assigned to their account. Cannot create, edit, or delete records. |

Accounts with linked payments or audit history cannot be deleted because those records must retain their actor. Deactivate those accounts in **Users** instead. Branches with payments or assigned users must likewise be deactivated. A pay-in deletion that would make the recorded branch balance negative is blocked.

## Website domain

The public site address is **https://surakshape.com/**. Attach this custom domain to the hosting project and point its DNS records there before using it in production. The internal Supabase Auth alias domain remains `paydesk.example` so existing usernames keep working; it is not the website address.

## Run locally

Use Node.js 22 and run `npm install` then `npm run dev`. Without Supabase credentials, development uses fictional demo data. Demo logins are `admin`, `principal`, `teacher`, and `student`, each with password `demo-<username>`. Demo data lives in browser storage and must not contain real payment information.

## Set up Supabase

1. For a new empty project, run [supabase/schema.sql](supabase/schema.sql) in SQL Editor. For an existing project, run [supabase/migrations/20261130_role_permissions.sql](supabase/migrations/20261130_role_permissions.sql) if it has not already been applied, then [supabase/migrations/20261209_surakshape_admin.sql](supabase/migrations/20261209_surakshape_admin.sql). Do not rerun the fresh schema against existing tables.
2. Copy `.env.example` to ignored `.env.local`. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DEMO_MODE=false`, and `VITE_LOGIN_DOMAIN=paydesk.example`. The login domain is an internal Auth alias, not a website URL. Keep it consistent across the browser, provisioning script, and Edge Function.
3. Temporarily set `SUPABASE_SERVICE_ROLE_KEY` and `ADMIN_PASSWORD`, `PRINCIPAL_PASSWORD`, `TEACHER_PASSWORD`, `STUDENT_PASSWORD` in `.env.local`. Run `npm run setup:users` to create the four bootstrap accounts. The script leaves existing matching users and passwords unchanged. Run [supabase/verify-users.sql](supabase/verify-users.sql) to inspect profiles.
4. Deploy the user-management function with the Supabase CLI: `supabase functions deploy manage-users`. Set the function secret `LOGIN_DOMAIN=paydesk.example` if you use a custom login domain. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Keep JWT verification enabled.
5. Remove the service role key and bootstrap passwords from `.env.local` after provisioning. Never put the service key in a `VITE_` variable or browser deployment settings. Disable public sign-ups in Supabase Auth. Browser deployment needs only the four `VITE_` values from step 2.
6. Run `npm test` and `npm run build`. Verify all four roles in a disposable Supabase project before production use.

Admin creates more accounts from **Users**. Usernames have 3–32 characters, start with a letter, and allow lowercase letters, numbers, dots, underscores, and hyphens. Passwords are managed by Supabase Auth. Changing or resetting a password is available in the Admin user editor; there is no email reset flow for the internal aliases.

## Accounting

Amounts are stored as integer paise. Commission is in basis points (300 = 3%). A payout's default commission is copied when it is recorded; editing a branch default does not change older payouts. Ledger balance is recorded pay-ins minus gross recorded payouts. Pending and void records do not affect totals. Payouts cannot exceed the recorded branch balance. This ledger is an internal accounting record, not a bank balance.

Database RLS limits reads, and SECURITY DEFINER RPCs check the signed-in profile, active status, role, and branch. Direct writes to financial tables and profiles are revoked from browser users. The Admin user-management Edge Function verifies the caller's JWT and active Admin profile before using the service role key server-side. Test those server-side checks with real user tokens; hidden buttons alone are insufficient.
