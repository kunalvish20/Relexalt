import React, { useEffect, useRef } from 'react';
import { X, Wallet, RefreshCw, ChevronLeft, ChevronRight, ArrowDownLeft, ArrowUpRight, CheckCircle2, AlertCircle } from 'lucide-react';
export function Brand() { return <div className="brand"><span className="brand-mark" aria-hidden="true"><span /><span /><span /></span><span>Surakshape<span className="brand-sub"> FINANCE</span></span></div>; }
export function Button({ icon: Icon, children, variant = 'secondary', ...props }) { return <button type="button" className={variant} {...props}>{Icon && <Icon size={16} aria-hidden="true"/>}{children}</button>; }
export function IconButton({ icon: Icon, label, ...props }) { return <button type="button" className="icon-btn" aria-label={label} title={label} {...props}><Icon size={17} aria-hidden="true"/></button>; }
export function Modal({ title, onClose, children, busy = false }) {
    const ref = useRef(null);
    const close = useRef(onClose);
    close.current = onClose;
    useEffect(() => { const dialog = ref.current; const previous = document.activeElement; dialog.showModal(); const old = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { dialog.close(); document.body.style.overflow = old; if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus(); }; }, []);
    return <dialog ref={ref} className="modal" aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); if (!busy)
        close.current(); }}><header><h2 id="dialog-title">{title}</h2><IconButton icon={X} label="Close dialog" disabled={busy} onClick={onClose}/></header><div className="modal-body">{children}</div></dialog>;
}
export function Status({ value }) { return <span className={'status ' + value}><span aria-hidden="true"/>{value}</span>; }
export function Empty({ title = 'No payment records', description = 'There are no records matching this view.', action }) { return <div className="empty"><span className="empty-icon"><Wallet size={23}/></span><h3>{title}</h3><p>{description}</p>{action}</div>; }
export function Skeleton({ rows = 5 }) { return <div className="skeleton-list" role="status" aria-label="Loading records">{Array.from({ length: rows }, (_, i) => <div className="skeleton-row" key={i}><i /><i /><i /><i /></div>)}</div>; }
export function ErrorMessage({ message, onRetry }) { return <div className="error" role="alert"><AlertCircle size={17}/><span>{message}</span>{onRetry && <Button icon={RefreshCw} onClick={onRetry}>Retry</Button>}</div>; }
export function Metric({ name, value, sub, tone = '', loading }) { return <div className={'metric ' + tone}><span className="metric-label">{name}</span>{loading ? <i className="metric-skeleton"/> : <strong>{value}</strong>}<small>{sub}</small></div>; }
export function Pagination({ count, offset, limit, busy, onLimit, onOffset }) { return <div className="pagination"><label>Rows per page <select value={limit} onChange={e => onLimit(Number(e.target.value))}>{[10, 25, 50, 100].map(n => <option key={n}>{n}</option>)}</select></label><span className="pagination-count" aria-live="polite">{count ? offset + 1 : 0}–{Math.min(offset + limit, count)} of {count}</span><div className="actions"><IconButton icon={ChevronLeft} label="Previous page" disabled={!offset || busy} onClick={() => onOffset(Math.max(0, offset - limit))}/><span className="page-number">{Math.floor(offset / limit) + 1} / {Math.max(1, Math.ceil(count / limit))}</span><IconButton icon={ChevronRight} label="Next page" disabled={offset + limit >= count || busy} onClick={() => onOffset(offset + limit)}/></div></div>; }
export function Kind({ kind }) { const I = kind === 'payin' ? ArrowDownLeft : ArrowUpRight; return <span className={'kind ' + kind}><I size={14} aria-hidden="true"/>{kind === 'payin' ? 'Pay-in' : 'Payout'}</span>; }
