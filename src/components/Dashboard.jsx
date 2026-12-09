import React, { useEffect, useState, useRef } from 'react';
import { Home, ArrowDownLeft, ArrowUpRight, History, Settings, LogOut, ChevronRight, Plus, RefreshCw, Menu, X, ShieldCheck, Search, Download, FileClock, CheckCircle2, Building2, Users } from 'lucide-react';
import * as api from '../data.js';
import { currency, dateTime, toPaise, fee, roles, canAdd, canManageFinance } from '../finance.js';
import { csv } from '../export.js';
import { Brand, Button, IconButton, Metric, Modal, Pagination, Skeleton, ErrorMessage, Status } from './UI.jsx';
import { EntryForm, BranchForm } from './Forms.jsx';
import { PaymentTable, BranchTable, AuditTable } from './Tables.jsx';
import Appearance from './Appearance.jsx';
import UsersPage from './UsersPage.jsx';
const initialFilters = { amount: '', reference: '', from: '', to: '' };
const emptySummary = { in: 0, out: 0, net: 0, fee: 0, balance: 0, inCount: 0, outCount: 0 };
const emptyResult = { rows: [], count: 0, summary: emptySummary };
const nav = [['home', 'Overview', Home], ['payin', 'Transactions', ArrowDownLeft], ['payout', 'Settlements', ArrowUpRight], ['payinHistory', 'Transaction history', History], ['payoutHistory', 'Settlement history', History], ['audit', 'Audit log', FileClock], ['users', 'Users', Users], ['settings', 'Appearance', Settings]];
function Sidebar({ user, page, go, onLogout }) { const visible = nav.filter(([p]) => user.role === 'admin' || (user.role === 'principal' && p !== 'users') || (user.role === 'teacher' && !['audit', 'users'].includes(p)) || (user.role === 'student' && ['home', 'payinHistory', 'settings'].includes(p))); return <div className="sidebar-inner"><button type="button" className="brand-button" onClick={() => go('home')}><Brand /></button><div className="workspace-label"><span className="workspace-icon"><Building2 size={17}/></span><div><strong>Payment workspace</strong><small>{roles[user.role]}</small></div></div><nav aria-label="Main navigation">{[['Workspace', ['home', 'payin', 'payout']], ['Records', ['payinHistory', 'payoutHistory', 'audit', 'users']], ['Preferences', ['settings']]].map(([group, keys]) => { const links = visible.filter(([p]) => keys.includes(p)); return links.length > 0 && <div className="nav-group" key={group}><span className="nav-label">{group}</span>{links.map(([p, l, I]) => <button type="button" key={p} onClick={() => go(p)} aria-current={page === p ? 'page' : undefined} className={page === p ? 'active' : ''}><I size={17}/><span>{user.role === 'student' && p === 'payinHistory' ? 'My payments' : l}</span></button>)}</div>; })}</nav><div className="side-bottom"><div className="account"><span className="avatar">{user.display_name.slice(0, 2).toUpperCase()}</span><div><strong>{user.display_name}</strong><small>{roles[user.role]}</small></div></div><button type="button" className="logout" onClick={onLogout}><LogOut size={16}/> Sign out</button></div></div>; }
function DeleteConfirm({ item, onClose, onDeleted }) {
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const isBranch = item.type === 'deleteBranch';
    const name = isBranch ? item.branch.name : item.entry.reference;
    return <Modal title={isBranch ? 'Delete branch' : 'Delete payment'} onClose={onClose} busy={busy}>
        <p>Delete <strong>{name}</strong>? This removes the record permanently. The audit log will keep a copy of the deleted record.</p>
        {isBranch && <p className="muted">Branches with payments or assigned users cannot be deleted. You can deactivate them instead.</p>}
        {error && <div className="error" role="alert">{error}</div>}
        <footer><Button onClick={onClose} disabled={busy}>Cancel</Button><Button variant="danger" disabled={busy} onClick={async () => {
            setBusy(true); setError('');
            try { if (isBranch) await api.deleteBranch(item.branch.id); else await api.deleteEntry(item.entry.id); onDeleted(); }
            catch (e) { setError(e.message); setBusy(false); }
        }}>{busy ? 'Deleting…' : 'Delete permanently'}</Button></footer>
    </Modal>;
}
function OverviewMetrics({ summary, role, loading, unavailable }) { return <div className="metrics" aria-label="Financial summary"><Metric name={role === 'student' ? 'My recorded payments' : 'Total pay-in'} value={unavailable ? '—' : currency(summary.in)} sub={`${summary.inCount} recorded transactions`} loading={loading}/>{role !== 'student' && <><Metric name="Gross settlements" value={unavailable ? '—' : currency(summary.out)} sub={`${summary.outCount} recorded payouts`} loading={loading}/><Metric name="Commission" value={unavailable ? '—' : currency(summary.fee)} sub="Recorded payout deductions" loading={loading}/><Metric name="Ledger balance" value={unavailable ? '—' : currency(summary.balance)} sub="Internal balance, not bank balance" tone="positive" loading={loading}/></>}</div>; }
function LedgerBreakdown({ summary }) { const incoming = Number(summary.in) || 0, out = Number(summary.out) || 0, den = Math.max(incoming, out, 1); return <section className="panel ledger-panel"><div className="panel-head"><div><h2>Ledger movement</h2><p className="muted">All recorded payments · gross amounts</p></div></div><div className="ledger-bars">{[['Pay-in', incoming, 'incoming'], ['Payout', out, 'outgoing']].map(([label, n, style]) => <div className="ledger-line" key={label}><div><span>{label}</span><strong>{currency(n)}</strong></div><div className="bar-track"><span className={style} style={{ width: `${Math.max(0, n / den * 100)}%` }}/></div></div>)}</div><div className="ledger-footer"><span>Net paid to recipients</span><strong>{currency(summary.net)}</strong></div></section>; }
function HistoryFilters({ draft, onChange, onSearch, onReset }) { return <section className="panel filter-panel"><form className="filters" onSubmit={e => { e.preventDefault(); onSearch(); }}>{[['amount', 'Amount (₹)', 'text'], ['reference', 'Transaction ID', 'text'], ['from', 'From date (IST)', 'date'], ['to', 'To date (IST)', 'date']].map(([k, l, t]) => <label key={k}>{l}<input type={t} inputMode={k === 'amount' ? 'decimal' : undefined} value={draft[k]} onChange={e => onChange(k, e.target.value)} placeholder={k === 'amount' ? '0.00' : k === 'reference' ? 'Search reference' : undefined}/></label>)}<div className="filter-actions"><button className="primary"><Search size={16}/> Search</button><Button onClick={onReset}>Reset</Button></div></form></section>; }
export default function Dashboard({ user, onLogout }) {
    const role = user.role;
    const [page, P] = useState('home'), [branch, BR] = useState(''), [data, D] = useState({ branches: [], students: [], audit: [] }), [result, R] = useState(emptyResult), [overview, O] = useState(emptySummary), [draft, F] = useState(initialFilters), [filters, FI] = useState(initialFilters), [limit, L] = useState(10), [offset, OF] = useState(0), [revision, REV] = useState(0), [busy, B] = useState(true), [metaBusy, MB] = useState(true), [error, E] = useState(''), [metaError, ME] = useState(''), [modal, M] = useState(null), [menu, MENU] = useState(false), [menuClosing, MC] = useState(false), [toast, T] = useState('');
    const mobileDialog = useRef(null);
    const drawerTimer = useRef(null);
    const kind = page.startsWith('payout') ? 'payout' : page.startsWith('payin') ? 'payin' : null, history = page.endsWith('History'), branchList = !!kind && !history && !branch && role !== 'student';
    const refresh = () => REV(x => x + 1);
    const closeMenu = () => {
        if (!menu || menuClosing) return;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { MENU(false); return; }
        MC(true);
        drawerTimer.current = setTimeout(() => { MENU(false); MC(false); }, 220);
    };
    const go = (p, b = '') => { P(p); BR(b); OF(0); F(initialFilters); FI(initialFilters); closeMenu(); E(''); if (p !== page || b !== branch)
        B(true); };
    useEffect(() => () => clearTimeout(drawerTimer.current), []);
    useEffect(() => api.watch(refresh), []);
    useEffect(() => { let alive = true; MB(true); ME(''); api.load().then(d => { if (alive)
        D(d); }).catch(e => { if (alive)
        ME(e.message); }).finally(() => { if (alive)
        MB(false); }); return () => { alive = false; }; }, [revision]);
    useEffect(() => { let alive = true; B(true); E(''); try {
        const q = { branch, kind, limit, offset, amount: filters.amount ? toPaise(filters.amount) : null, reference: filters.reference, from: filters.from ? new Date(filters.from + 'T00:00:00+05:30').toISOString() : null, to: filters.to ? new Date(new Date(filters.to + 'T00:00:00+05:30').getTime() + 86400000).toISOString() : null };
        const request = page === 'home' ? api.queryEntries(q).then(r => [r, r]) : Promise.all([api.queryEntries(q), api.queryEntries({ branch, limit: 1 })]);
        request.then(([r, o]) => { if (alive) {
            if (offset > 0 && offset >= r.count) {
                OF(Math.max(0, Math.floor((r.count - 1) / limit) * limit));
                return;
            }
            R(r);
            O(o.summary);
        } }).catch(e => { if (alive) {
            E(e.message);
            R(emptyResult);
            O(emptySummary);
        } }).finally(() => { if (alive)
            B(false); });
    }
    catch (e) {
        E(e.message);
        B(false);
    } return () => { alive = false; }; }, [page, branch, filters, limit, offset, revision]);
    useEffect(() => { if (!toast)
        return; const t = setTimeout(() => T(''), 3500); return () => clearTimeout(t); }, [toast]);
    useEffect(() => { if (menu) {
        const dialog = mobileDialog.current;
        dialog.showModal();
        const old = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { dialog.close(); document.body.style.overflow = old; };
    } }, [menu]);
    useEffect(() => { const mq = matchMedia('(min-width: 901px)'); const close = e => { if (e.matches) { clearTimeout(drawerTimer.current); MENU(false); MC(false); } }; mq.addEventListener('change', close); return () => mq.removeEventListener('change', close); }, []);
    const saved = () => { M(null); T('Record saved successfully'); refresh(); };
    const pageName = role === 'student' && page === 'payinHistory' ? 'My payments' : nav.find(x => x[0] === page)?.[1];
    const branchName = data.branches.find(b => b.id === branch)?.name;
    const title = branchList ? (kind === 'payin' ? 'Transaction branches' : 'Settlement branches') : branch ? (kind === 'payin' ? 'Branch transactions' : 'Branch settlements') : pageName;
    const description = page === 'home' ? (role === 'student' ? 'Review your assigned payment records.' : 'Review collections, settlements and your recorded ledger balance.') : page === 'users' ? 'Create accounts and manage access.' : page === 'settings' ? 'Personalize the appearance of your workspace.' : page === 'audit' ? 'Review the latest 100 recorded changes.' : history ? 'Find records by amount, reference or date range.' : branchList ? 'Select a branch to review its records or enter a payment.' : 'Review and manage manually recorded branch payments.';
    const add = (k, b = branch) => M({ type: 'entry', kind: k, branch: b });
    const openView = row => M({ type: 'view', row });
    const showTable = !branchList && !['audit', 'users', 'settings'].includes(page);
    return <div className="app"><a className="skip-link" href="#main-content">Skip to content</a><aside className="sidebar"><Sidebar user={user} page={page} go={go} onLogout={onLogout}/></aside><dialog ref={mobileDialog} className={"mobile-drawer" + (menuClosing ? " closing" : "")} aria-label="Navigation" onCancel={e => { e.preventDefault(); closeMenu(); }}><div className="drawer-close"><IconButton icon={X} label="Close navigation" onClick={closeMenu}/></div><Sidebar user={user} page={page} go={go} onLogout={onLogout}/></dialog><main className="workspace" id="main-content"><header className="topbar"><button type="button" className="icon-btn mobile-toggle" onClick={() => MENU(true)} aria-label="Open navigation" aria-expanded={menu}><Menu size={22}/></button><nav className="breadcrumb" aria-label="Breadcrumb"><button type="button" onClick={() => go('home')}>Workspace</button><ChevronRight size={14}/>{branch ? <><button type="button" onClick={() => go(page)}>{pageName}</button><ChevronRight size={14}/><span aria-current="page">{branchName || 'Branch'}</span></> : <span aria-current="page">{pageName}</span>}</nav><div className="top-right"><span className={'connection ' + (api.demo ? 'demo' : '')}><i />{api.demo ? 'Demo mode' : 'Supabase mode'}</span><IconButton icon={RefreshCw} label="Refresh records" onClick={refresh} disabled={busy || metaBusy}/></div></header><div className="content" key={page + ":" + branch}><div className="page-head"><div><h1>{title}</h1><p className="muted">{description}</p></div><div className="actions">{canAdd(role, kind || 'payin') && !branchList && !['audit', 'users', 'settings'].includes(page) && <Button variant="primary" icon={Plus} disabled={metaBusy || !!metaError} onClick={() => add(kind || 'payin')}>{kind === 'payout' ? 'Record payout' : 'Receive payment'}</Button>}</div></div>{api.demo && <div className="demo-banner">Development demo · Fictional data only. Do not enter real payment details.</div>}{(error || metaError) && <ErrorMessage message={[error, metaError].filter(Boolean).join(' · ')} onRetry={refresh}/>}{page === 'settings' ? <Appearance /> : page === 'users' && role === 'admin' ? <UsersPage currentUser={user} branches={data.branches} /> : page === 'audit' ? <section className="panel"><div className="panel-head"><h2>Change history</h2><span className="muted">{data.audit.length} entries</span></div>{metaBusy ? <Skeleton /> : <AuditTable rows={data.audit} onView={row => M({ type: 'audit', row })}/>}</section> : <>{page === 'home' && <><OverviewMetrics summary={overview} role={role} loading={busy} unavailable={!!error}/>{role !== 'student' && !busy && !error && <LedgerBreakdown summary={overview}/>}</>}{(branchList || page === 'home' && canManageFinance(role)) && <section className="panel"><div className="panel-head"><div><h2>Branches</h2><p className="muted">{data.branches.length} available · {data.branches.filter(b => b.active).length} active</p></div>{canManageFinance(role) && <Button icon={Plus} onClick={() => M({ type: 'branch' })}>Add branch</Button>}</div>{metaBusy ? <Skeleton rows={2}/> : <BranchTable branches={data.branches} role={role} kind={kind || 'payin'} onView={b => go(kind === 'payout' ? 'payout' : 'payin', b.id)} onAdd={b => add(kind || 'payin', b.id)} onEdit={b => M({ type: 'branch', branch: b })} onDelete={b => M({ type: 'deleteBranch', branch: b })}/>}</section>}{showTable && <>{history && <HistoryFilters draft={draft} onChange={(k, v) => F(o => ({ ...o, [k]: v }))} onSearch={() => { try {
        if (draft.amount)
            toPaise(draft.amount);
        if (draft.from && draft.to && draft.from > draft.to)
            throw Error('Start date must be before end date.');
        FI({ ...draft });
        OF(0);
        E('');
    }
    catch (e) {
        E(e.message);
    } }} onReset={() => { F(initialFilters); FI({ ...initialFilters }); OF(0); E(''); }}/>}{kind && !history && <div className="metrics compact"><Metric name="Recorded entries" value={kind === 'payin' ? result.summary.inCount : result.summary.outCount} sub="Transaction count" loading={busy}/><Metric name={kind === 'payin' ? 'Transaction amount' : 'Settlement amount'} value={currency(kind === 'payin' ? result.summary.in : result.summary.out)} sub="Gross amount" loading={busy}/>{kind === 'payout' && <Metric name="Commission" value={currency(result.summary.fee)} sub="Recorded deductions" loading={busy}/>}<Metric name="Ledger balance" value={currency(overview.balance)} sub="Branch ledger balance" tone="positive" loading={busy}/></div>}<section className="panel"><div className="panel-head"><div><h2>{page === 'home' ? 'Recent transactions' : history ? 'Search results' : 'Payment records'}</h2><p className="muted">{busy ? 'Loading records…' : `${result.count} matching records`}</p></div><Button icon={Download} disabled={!result.rows.length || busy} onClick={() => csv(result.rows)}>Export page</Button></div>{busy ? <Skeleton /> : <PaymentTable rows={result.rows} role={role} branches={data.branches} onView={openView} onEdit={entry => M({ type: 'entry', entry, kind: entry.kind })} onDelete={entry => M({ type: 'deleteEntry', entry })}/>}<Pagination count={result.count} offset={offset} limit={limit} busy={busy} onLimit={n => { L(n); OF(0); }} onOffset={OF}/></section></>}</>}<footer className="footnote"><ShieldCheck size={15}/> Manual accounting workspace. Records do not initiate or verify bank transfers.</footer></div></main>{toast && <div className="toast" role="status"><CheckCircle2 size={19}/>{toast}</div>}{modal?.type === 'entry' && <EntryForm {...modal} branches={data.branches} students={data.students} role={role} onClose={() => M(null)} onSaved={saved}/>}{modal?.type === 'branch' && <BranchForm branch={modal.branch} onClose={() => M(null)} onSaved={saved}/>}{modal?.type === 'view' && <Modal title="Payment details" onClose={() => M(null)}><div className="detail-hero"><span>Recorded amount</span><strong>{currency(modal.row.amount_paise)}</strong><Status value={modal.row.status}/></div><dl className="detail-list">{[['Reference', modal.row.reference], ['Type', modal.row.kind === 'payin' ? 'Pay-in' : 'Payout'], ['Date', dateTime(modal.row.entry_at)], ['Remark', modal.row.remark || '—'], ...(role === 'student' ? [] : [['Payer', modal.row.payer_name || '—'], ['UPI', modal.row.vpa || '—'], ['Commission', currency(fee(modal.row.amount_paise, modal.row.commission_bps))]])].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><footer><Button onClick={() => M(null)}>Close</Button></footer></Modal>}{(modal?.type === 'deleteEntry' || modal?.type === 'deleteBranch') && canManageFinance(role) && <DeleteConfirm item={modal} onClose={() => M(null)} onDeleted={() => { M(null); T('Record deleted successfully'); refresh(); }}/>} {modal?.type === 'audit' && <Modal title="Audit details" onClose={() => M(null)}><h3>Before</h3><pre>{JSON.stringify(modal.row.before_data ?? null, null, 2)}</pre><h3>After</h3><pre>{JSON.stringify(modal.row.after_data ?? null, null, 2)}</pre></Modal>}</div>;
}
