import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import * as api from '../data.js';
import { Brand, ErrorMessage } from './UI.jsx';
export default function Login({ onLogin }) {
    const [u, U] = useState(''), [p, P] = useState(''), [show, S] = useState(false), [busy, B] = useState(false), [error, E] = useState('');
    async function submit(e) { e.preventDefault(); B(true); E(''); try {
        onLogin(await api.login(u, p));
    }
    catch (e) {
        E(e.message);
    }
    finally {
        B(false);
    } }
    return <div className="login-layout"><section className="login-brand"><Brand /><div className="login-story"><div className="login-kicker">FINANCIAL OPERATIONS</div><h1>Clarity in every<br />transaction.</h1><p>A dedicated workspace for payment records, settlements and branch operations.</p><div className="login-checks"><span><CheckCircle2 size={18}/> Role-based access</span><span><CheckCircle2 size={18}/> Transparent payment history</span><span><CheckCircle2 size={18}/> Branch-level visibility</span></div></div><span className="login-bottom">Surakshape · Manual accounting workspace</span></section><main className="login-main"><form className="login-form" onSubmit={submit}><div className="mobile-brand"><Brand /></div><div><h1>Sign in to Surakshape</h1><p className="muted">Enter your workspace credentials to continue.</p></div>{api.demo && <div className="notice">Development demo · Fictional records stored on this device. Do not enter real payment data.</div>}{error && <ErrorMessage message={error}/>}<label>Username<input required autoComplete="username" value={u} onChange={e => U(e.target.value)} placeholder="Enter username"/></label><label>Password<div className="password"><input required type={show ? 'text' : 'password'} autoComplete="current-password" value={p} onChange={e => P(e.target.value)} placeholder="Enter password"/><button type="button" className="icon-btn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => S(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label><button className="primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}{!busy && <ArrowRight size={17}/>}</button><div className="login-security"><ShieldCheck size={16}/> Access is restricted to authorized users.</div></form></main></div>;
}
