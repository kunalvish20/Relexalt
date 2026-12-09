export const currency = n => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(n||0)/100);
export const dateTime = s => new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
export function toPaise(v){ const s=String(v).trim(); if(!/^\d{1,10}(\.\d{1,2})?$/.test(s)) throw Error('Enter a positive amount with at most two decimal places.'); const [a,b='']=s.split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));if(n<=0||n>999999999999)throw Error('Amount must be between ₹0.01 and ₹9,99,99,99,999.99.');return n; }
export const fee = (amount,bps) => Number((BigInt(amount)*BigInt(bps)+5000n)/10000n);
export function summarize(rows){return rows.filter(x=>x.status==='recorded').reduce((a,x)=>{if(x.kind==='payin'){a.in+=Number(x.amount_paise);a.inCount++;}else{const f=fee(x.amount_paise,x.commission_bps);a.out+=Number(x.amount_paise);a.net+=Number(x.amount_paise)-f;a.fee+=f;a.outCount++;}a.balance=a.in-a.out;return a;},{in:0,out:0,net:0,fee:0,balance:0,inCount:0,outCount:0});}
export const roles={admin:'Admin',principal:'Principal',teacher:'Teacher',student:'Student'};
export const normalizeLogin = s => String(s).trim().toLowerCase();
export const validUsername = s => /^[a-z][a-z0-9._-]{2,31}$/.test(normalizeLogin(s));
export const canManageFinance = role => role==='admin'||role==='principal';
export const canManageUsers = role => role==='admin';
export const loginDomain = value => {const domain=String(value||'paydesk.example').trim().toLowerCase();return /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(domain)?domain:'paydesk.example';};
export const canEdit = canManageFinance;
export const canAdd = (role,kind) => (canManageFinance(role)||role==='teacher')&&['payin','payout'].includes(kind);
