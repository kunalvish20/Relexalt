# Surakshape frontend modernization

## Audit of the previous source

The previous application put login, navigation, forms, tables, settings and page-level state in a single compact JSX file. Its global stylesheet was a single minified line, mixing design primitives, responsive behavior and screen-specific styling. The desktop used two sidebars, duplicated page/section headings, multiple boxed metric cards, and tinted payout rows; narrow screens largely depended on horizontally scrolling tables. The custom modal listened for Escape but did not provide native modal focus isolation. The dashboard showed plain loading text and the role-based screens shared generic descriptions. The original backend and its manual payment model are intentionally retained.

## Design direction

A compact enterprise finance workspace: warm green brand accent, cool neutral surfaces, modest 6–8px radii, restrained dividers, typography-led hierarchy, grouped navigation, no decorative gradients or glass effects. Inter is preferred if installed; the system font fallback avoids network font loading and extra asset weight. Semantic financial status colors remain independent of the user's accent selection. The overview uses actual authorized ledger totals and a CSS comparison chart; no new fabricated data or payment integration is introduced. The pre-existing development-only fictional demo is retained, with a persistent warning. Production still uses the original connected Supabase mode.

## Architecture

- `src/main.jsx` — application entry and existing authentication flow.
- `src/components/Dashboard.jsx` — navigation, page state, existing RPC query flow, summary and history filtering.
- `src/components/Login.jsx` — login form and password visibility.
- `src/components/Forms.jsx` — existing payment and branch submission forms and validation.
- `src/components/Tables.jsx` — shared payment, branch and audit presentation.
- `src/components/UI.jsx` — native dialog, reusable actions, status, skeleton, metrics, pagination and feedback.
- `src/components/Appearance.jsx`, `src/theme.js` — local theme and accent controls with migration from prior palette.
- `src/export.js` — existing CSV logic, relocated without semantic changes.
- `src/styles/tokens.css`, `base.css`, `layout.css`, `components.css`, `responsive.css` — semantic theme tokens, baseline, layout, components, and breakpoint rules.

## UX improvements

Login: quieter two-column layout, useful identity and access context, explicit password toggle and errors. Navigation: one sidebar, logical sections, mobile native modal drawer, current-page indicator, named actions and breadcrumb. Dashboard: grouped financial metrics, actual ledger movement, no duplicate add-branch button, explicit accounting scope. Records: combined reference/date and type/branch cells, aligned currency, plain status indicators, view/edit action labels, mobile two-column stacked records, loading and empty states, export and pagination. History: labeled fields, IST dates, responsive search and reset. Forms: accessible native dialog, Escape handling, focus restoration, constrained scrolling, disabled cancellation during save. Appearance: light/dark/system, six accessible-oriented light/dark accent pairs, existing saved choices migrate. Audit: structured history and before/after dialog. Reduced-motion preferences, visible focus, keyboard access, and mobile touch controls are incorporated.

## Preserved contract

No changes to `src/data.js`, `src/finance.js`, `supabase/schema.sql`, `scripts/setup-users.mjs`, `.env.example`, `vercel.json`, `package.json` or `vite.config.js`; byte comparison passed. Existing login aliases, role checks, record types, status values, amount/commission rounding, branch scope, RPC parameter names, Supabase RLS and audit rules, local demo behavior, CSV contents and environment names remain in place. The original application uses state-based navigation rather than URL-based routes; no routing migration was introduced. The overview avoids one redundant query, and pagination corrects an out-of-range page after data changes. Theme choices retain their semantic color family but use revised contrast-oriented shades. No backend or security claim beyond the previous implementation is made. Existing known-password setup is for local testing only; use individual strong credentials and privileged MFA in production.

## Validation and release gates

- 7/7 Node tests passed (4 finance/permissions + 3 theme preference tests).
- All new JSX/JS source modules parsed and transpiled using locally installed TypeScript tooling. This is not full type checking.
- Isolated Chromium demo smoke: overview has no document horizontal overflow at all 7 requested widths; pay-in/payout, edit dialog open/cancel, history search, audit, theme, mobile navigation, and role-specific visibility passed. Actual production dependency loading was not tested: the local harness used React 18.2, placeholder icon components, in-memory storage and a test ID generator. No test stubs are in the delivered app.
- npm dependency installation blocked by registry DNS (EAI_AGAIN); `npm run build` failed because Vite could not be installed. No original lint or type-check script exists.
- Before production: install dependencies, run npm tests/build, connect a disposable Supabase project, verify RLS/RPC and actual persistence under all roles, test CSV downloads, all pages at target widths, keyboard/screen-reader and contrast conformance, final icon rendering, session recovery, concurrent writes and deployment headers. Full WCAG 2.2 AA conformance and independent security review are not certified.
