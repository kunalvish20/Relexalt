import React, { useState } from 'react';
import * as api from '../data.js';
import { currency, toPaise, fee } from '../finance.js';
import { Modal } from './UI.jsx';
const localDateTime = (s = new Date().toISOString()) => { const d = new Date(s); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
export function EntryForm({ entry, kind, branch, branches, students, role, onClose, onSaved }) {
    const [v, V] = useState(() => ({ id: entry?.id, branch_id: entry?.branch_id || branch || branches.find(b => b.active)?.id || '', kind: entry?.kind || kind, amount: entry ? String(entry.amount_paise / 100) : '', reference: entry?.reference || '', payer_name: entry?.payer_name || '', vpa: entry?.vpa || '', remark: entry?.remark || '', student_id: entry?.student_id || '', status: entry?.status || 'recorded', commission: entry ? String(entry.commission_bps / 100) : String((branches.find(b => b.id === (branch || branches.find(b => b.active)?.id))?.commission_bps || 0) / 100), entry_at: localDateTime(entry?.entry_at) }));
    const [busy, B] = useState(false), [err, E] = useState('');
    const set = (k, x) => V(o => ({ ...o, [k]: x }));
    let preview = 0;
    try {
        preview = toPaise(v.amount);
    }
    catch { }
    ;
    const effectiveCommission = role === 'teacher' ? String((branches.find(b => b.id === v.branch_id)?.commission_bps ?? 0) / 100) : v.commission;
    const previewRate = Number.isFinite(Number(effectiveCommission)) ? Math.max(0, Math.min(10000, Math.round(Number(effectiveCommission) * 100))) : 0;
    return <Modal title={`${entry ? 'Edit' : 'Record'} ${v.kind === 'payin' ? 'pay-in' : 'payout'}`} onClose={onClose} busy={busy}><form onSubmit={async (e) => {
            e.preventDefault();
            B(true);
            E('');
            try {
                const commission = role === 'teacher' ? (branches.find(b => b.id === v.branch_id)?.commission_bps ?? 0) / 100 : Number(v.commission);
                if (v.kind === 'payout' && (!Number.isFinite(commission) || commission < 0 || commission > 100 || !/^\d{1,3}(\.\d{1,2})?$/.test(effectiveCommission)))
                    throw Error('Invalid commission percentage.');
                await api.saveEntry({ ...v, amount_paise: toPaise(v.amount), commission_bps: v.kind === 'payout' ? Math.round(commission * 100) : 0, entry_at: new Date(v.entry_at).toISOString(), reference: v.reference.trim() });
                onSaved();
            }
            catch (e) {
                E(e.message);
            }
            finally {
                B(false);
            }
        }}><div className="notice">Manual record only. This does not transfer or verify bank funds.</div>{err && <div className="error" role="alert">{err}</div>}<div className="form-grid"><label>Branch<select required value={v.branch_id} disabled={!!entry || role === 'teacher'} onChange={e => { const b = branches.find(b => b.id === e.target.value); V(o => ({ ...o, branch_id: e.target.value, student_id: '', commission: String((b?.commission_bps || 0) / 100) })); }}><option value="">Select branch</option>{branches.filter(b => b.active || b.id === v.branch_id).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Amount (₹)<input required inputMode="decimal" value={v.amount} onChange={e => set('amount', e.target.value)} placeholder="0.00"/></label><label>Transaction ID / UTR<input required maxLength={120} value={v.reference} onChange={e => set('reference', e.target.value)} placeholder="Unique reference"/></label><label>Entry date & time<input required type="datetime-local" value={v.entry_at} onChange={e => set('entry_at', e.target.value)}/></label>{v.kind === 'payin' ? <><label>Payer name<input maxLength={120} value={v.payer_name} onChange={e => set('payer_name', e.target.value)}/></label><label>VPA / UPI ID<input maxLength={120} value={v.vpa} onChange={e => set('vpa', e.target.value)}/></label><label>Assign student<select value={v.student_id} onChange={e => set('student_id', e.target.value)}><option value="">Unassigned</option>{students.filter(s => s.branch_id === v.branch_id).map(s => <option value={s.id} key={s.id}>{s.display_name}</option>)}</select></label></> : <label>Commission (%)<input required inputMode="decimal" value={role === 'teacher' ? String((branches.find(b => b.id === v.branch_id)?.commission_bps ?? 0) / 100) : v.commission} disabled={role === 'teacher'} onChange={e => set('commission', e.target.value)}/></label>}<label>Status<select value={v.status} disabled={role === 'teacher'} onChange={e => set('status', e.target.value)}><option value="recorded">Recorded</option><option value="pending">Pending</option><option value="void">Void</option></select></label><label className="span-two">Remark<textarea maxLength={1000} value={v.remark} onChange={e => set('remark', e.target.value)} rows={3}/></label></div>{v.kind === 'payout' && <div className="notice">Commission: {currency(fee(preview, previewRate))} · Net paid: {currency(preview - fee(preview, previewRate))}</div>}<footer><button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save record'}</button></footer></form></Modal>;
}
export function BranchForm({ branch, onClose, onSaved }) {
    const [v, V] = useState({ id: branch?.id, name: branch?.name || '', mobile: branch?.mobile || '', bank: branch?.bank || '', account_last4: branch?.account_last4 || '', upi: branch?.upi || '', commission: String((branch?.commission_bps ?? 300) / 100), active: branch?.active ?? true });
    const [busy, B] = useState(false), [err, E] = useState('');
    return <Modal title={branch ? 'Edit branch' : 'Add branch'} onClose={onClose} busy={busy}><form onSubmit={async (e) => {
            e.preventDefault();
            B(true);
            E('');
            try {
                if (!/^\d{1,3}(\.\d{1,2})?$/.test(v.commission) || Number(v.commission) > 100)
                    throw Error('Invalid commission.');
                await api.saveBranch({ ...v, commission_bps: Math.round(Number(v.commission) * 100) });
                onSaved();
            }
            catch (e) {
                E(e.message);
            }
            finally {
                B(false);
            }
        }}>{err && <div className="error" role="alert">{err}</div>}<div className="form-grid">{[['name', 'Branch name'], ['mobile', 'Mobile'], ['bank', 'Bank name'], ['account_last4', 'Account last 4 digits'], ['upi', 'UPI ID'], ['commission', 'Default commission (%)']].map(([k, l]) => <label key={k}>{l}<input required={k === 'name' || k === 'commission'} maxLength={k === 'account_last4' ? 4 : 120} pattern={k === 'account_last4' ? '[0-9]{4}' : undefined} value={v[k]} onChange={e => V(o => ({ ...o, [k]: e.target.value }))}/></label>)}<label className="check"><input type="checkbox" checked={v.active} onChange={e => V(o => ({ ...o, active: e.target.checked }))}/>Active branch</label></div><footer><button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save branch'}</button></footer></form></Modal>;
}
