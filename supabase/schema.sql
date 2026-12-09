-- Run once in a NEW Supabase project using SQL Editor. All money is integer paise.
begin;
create table public.branches (
 id uuid primary key default gen_random_uuid(), name text not null unique check(length(trim(name)) between 1 and 120), mobile text not null default '', bank text not null default '', account_last4 text not null default '' check(account_last4 ~ '^([0-9]{4})?$'), upi text not null default '', commission_bps integer not null default 300 check(commission_bps between 0 and 10000), active boolean not null default true, created_at timestamptz not null default now()
);
create table public.profiles (
 id uuid primary key references auth.users(id) on delete restrict, role text not null check(role in ('admin','principal','teacher','student')), display_name text not null, username text not null unique check(username ~ '^[a-z][a-z0-9._-]{2,31}$'), active boolean not null default true, branch_id uuid references public.branches(id), check(role in ('admin','principal') or branch_id is not null)
);
create table public.payments (
 id uuid primary key default gen_random_uuid(), branch_id uuid not null references public.branches(id), student_id uuid references public.profiles(id), kind text not null check(kind in ('payin','payout')), amount_paise bigint not null check(amount_paise between 1 and 999999999999), commission_bps integer not null default 0 check(commission_bps between 0 and 10000), reference text not null check(length(trim(reference)) between 1 and 120), payer_name text not null default '', vpa text not null default '', remark text not null default '', status text not null check(status in ('recorded','pending','void')), entry_at timestamptz not null, created_by uuid not null references public.profiles(id), updated_at timestamptz not null default now(), created_at timestamptz not null default now(), check(kind='payout' or commission_bps=0), check(kind='payin' or student_id is null)
);
create unique index payments_reference_unique on public.payments(branch_id,kind,lower(reference));
create index payments_branch_date on public.payments(branch_id,entry_at desc,id);
create index payments_student_date on public.payments(student_id,entry_at desc);
create table public.audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid not null references public.profiles(id), action text not null, entity text not null, before_data jsonb, after_data jsonb, created_at timestamptz not null default now());
alter table public.profiles enable row level security;
alter table public.branches enable row level security;
alter table public.payments enable row level security;
alter table public.audit_logs enable row level security;
revoke all on public.profiles, public.branches, public.payments, public.audit_logs from anon, authenticated;
grant select on public.profiles, public.payments to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=auth.uid());
create policy payment_read on public.payments for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and (p.role in ('admin','principal') or (p.branch_id=payments.branch_id and (p.role='teacher' or (p.role='student' and payments.student_id=p.id and payments.kind='payin'))))));
-- Explicit authorization in every SECURITY DEFINER RPC; no client-controlled roles.
create function public.dashboard_branches() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.profiles; result jsonb; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or not p.active then raise exception 'Access denied'; end if;
 select coalesce(jsonb_agg(case when p.role='student' then jsonb_build_object('id',b.id,'name',b.name,'active',b.active) else to_jsonb(b) end order by b.name),'[]'::jsonb) into result from public.branches b where p.role in ('admin','principal') or b.id=p.branch_id; return result;
end $$;
create function public.dashboard_students() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.profiles; result jsonb; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or not p.active then raise exception 'Access denied'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'display_name',s.display_name,'branch_id',s.branch_id) order by s.display_name),'[]'::jsonb) into result from public.profiles s where s.role='student' and s.active and (p.role in ('admin','principal') or (p.role='teacher' and p.branch_id=s.branch_id)); return result;
end $$;
create function public.dashboard_audit() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.profiles; result jsonb; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or not p.active then raise exception 'Access denied'; end if; if p.role not in ('admin','principal') then return '[]'::jsonb; end if;
 select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc),'[]'::jsonb) into result from (select l.*,u.display_name actor from public.audit_logs l join public.profiles u on u.id=l.actor_id order by l.created_at desc limit 100) a; return result;
end $$;
create function public.dashboard_entries(p_branch uuid default null,p_kind text default null,p_amount bigint default null,p_reference text default null,p_from timestamptz default null,p_to timestamptz default null,p_limit integer default 10,p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.profiles; result jsonb; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or not p.active then raise exception 'Access denied'; end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset<0 then raise exception 'Invalid pagination'; end if;
 with filtered as materialized (select e.* from public.payments e where (p.role in ('admin','principal') or (e.branch_id=p.branch_id and (p.role='teacher' or (p.role='student' and e.student_id=p.id and e.kind='payin')))) and (p_branch is null or e.branch_id=p_branch) and (p_kind is null or e.kind=p_kind) and (p_amount is null or e.amount_paise=p_amount) and (p_reference is null or strpos(lower(e.reference),lower(p_reference))>0) and (p_from is null or e.entry_at>=p_from) and (p_to is null or e.entry_at<p_to)),
 totals as (select count(*) n,coalesce(sum(amount_paise) filter(where kind='payin' and status='recorded'),0) incoming,coalesce(sum(amount_paise) filter(where kind='payout' and status='recorded'),0) outgoing,coalesce(sum((amount_paise*commission_bps+5000)/10000) filter(where kind='payout' and status='recorded'),0) commission,count(*) filter(where kind='payin' and status='recorded') incount,count(*) filter(where kind='payout' and status='recorded') outcount from filtered),
 page as (select * from filtered order by entry_at desc,id limit p_limit offset p_offset)
 select jsonb_build_object('count',t.n,'summary',jsonb_build_object('in',t.incoming,'out',t.outgoing,'fee',t.commission,'net',t.outgoing-t.commission,'balance',t.incoming-t.outgoing,'inCount',t.incount,'outCount',t.outcount),'rows',coalesce((select jsonb_agg(to_jsonb(page) order by entry_at desc,id) from page),'[]'::jsonb)) into result from totals t;
 return result;
end $$;
create function public.save_branch(p_id uuid,p_name text,p_mobile text,p_bank text,p_last4 text,p_upi text,p_commission integer,p_active boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.profiles; oldrow public.branches; newrow public.branches; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or not p.active or p.role not in ('admin','principal') then raise exception 'Access denied'; end if;
 if length(coalesce(p_mobile,''))>120 or length(coalesce(p_bank,''))>120 or length(coalesce(p_upi,''))>120 then raise exception 'Branch field too long'; end if;
 if p_id is null then insert into public.branches(name,mobile,bank,account_last4,upi,commission_bps,active) values(trim(p_name),p_mobile,p_bank,p_last4,p_upi,p_commission,p_active) returning * into newrow;
 else select * into oldrow from public.branches where id=p_id for update; if oldrow.id is null then raise exception 'Branch not found'; end if; update public.branches set name=trim(p_name),mobile=p_mobile,bank=p_bank,account_last4=p_last4,upi=p_upi,commission_bps=p_commission,active=p_active where id=p_id returning * into newrow; end if;
 insert into public.audit_logs(actor_id,action,entity,before_data,after_data) values(p.id,case when p_id is null then 'branch.created' else 'branch.updated' end,newrow.name,to_jsonb(oldrow),to_jsonb(newrow)); return newrow.id;
end $$;
create function public.save_payment(p_id uuid,p_branch uuid,p_kind text,p_amount bigint,p_reference text,p_payer text,p_vpa text,p_remark text,p_student uuid,p_status text,p_commission integer,p_entry_at timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.profiles; b public.branches; oldrow public.payments; newrow public.payments; c integer; bal numeric; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or not p.active or p.role not in ('admin','principal','teacher') then raise exception 'Access denied'; end if;
 if p.role='teacher' and (p_id is not null or p_branch is distinct from p.branch_id or p_status is distinct from 'recorded') then raise exception 'Teacher may only record new pay-ins and payouts for assigned branch'; end if;
 if length(coalesce(p_payer,''))>120 or length(coalesce(p_vpa,''))>120 or length(coalesce(p_remark,''))>1000 then raise exception 'Payment field too long'; end if;
 if p_kind is null or p_kind not in ('payin','payout') or p_status is null or p_status not in ('recorded','pending','void') or p_amount is null or p_amount not between 1 and 999999999999 or p_entry_at is null then raise exception 'Invalid payment data'; end if;
 -- Branch row lock serializes all changes, preventing concurrent overspending.
 select * into b from public.branches where id=p_branch for update; if b.id is null or (not b.active and p_id is null) then raise exception 'Branch not available'; end if;
 if p_id is not null then select * into oldrow from public.payments where id=p_id for update; if oldrow.id is null or oldrow.branch_id<>p_branch or oldrow.kind<>p_kind then raise exception 'Cannot move or change payment type'; end if; end if;
 if p_student is not null and (p_kind<>'payin' or not exists(select 1 from public.profiles s where s.id=p_student and s.role='student' and s.active and s.branch_id=p_branch)) then raise exception 'Invalid student assignment'; end if;
 c=case when p_kind='payin' then 0 when p.role='teacher' then b.commission_bps else coalesce(p_commission,b.commission_bps) end;
 if c not between 0 and 10000 then raise exception 'Invalid commission'; end if;
 select coalesce(sum(case when kind='payin' then amount_paise else -amount_paise end),0) into bal from public.payments where branch_id=p_branch and status='recorded' and id is distinct from p_id;
 if p_status='recorded' then bal=bal+case when p_kind='payin' then p_amount else -p_amount end; end if;
 if bal<0 then raise exception 'Insufficient recorded branch balance'; end if;
 if p_id is null then insert into public.payments(branch_id,student_id,kind,amount_paise,commission_bps,reference,payer_name,vpa,remark,status,entry_at,created_by) values(p_branch,p_student,p_kind,p_amount,c,trim(p_reference),coalesce(p_payer,''),coalesce(p_vpa,''),coalesce(p_remark,''),p_status,p_entry_at,p.id) returning * into newrow;
 else update public.payments set student_id=p_student,amount_paise=p_amount,commission_bps=c,reference=trim(p_reference),payer_name=coalesce(p_payer,''),vpa=coalesce(p_vpa,''),remark=coalesce(p_remark,''),status=p_status,entry_at=p_entry_at,updated_at=now() where id=p_id returning * into newrow; end if;
 insert into public.audit_logs(actor_id,action,entity,before_data,after_data) values(p.id,case when p_id is null then 'payment.created' else 'payment.updated' end,newrow.reference,to_jsonb(oldrow),to_jsonb(newrow)); return newrow.id;
end $$;
create or replace function public.delete_payment(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare p public.profiles; oldrow public.payments; bal numeric; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or not p.active or p.role not in ('admin','principal') then raise exception 'Access denied'; end if;
 select * into oldrow from public.payments where id=p_id; if oldrow.id is null then raise exception 'Payment not found'; end if;
 perform 1 from public.branches where id=oldrow.branch_id for update;
 select * into oldrow from public.payments where id=p_id for update; if oldrow.id is null then raise exception 'Payment not found'; end if;
 select coalesce(sum(case when kind='payin' then amount_paise else -amount_paise end),0) into bal from public.payments where branch_id=oldrow.branch_id and status='recorded' and id<>p_id;
 if bal<0 then raise exception 'Cannot delete payment: branch balance would be negative'; end if;
 delete from public.payments where id=p_id;
 insert into public.audit_logs(actor_id,action,entity,before_data,after_data) values(p.id,'payment.deleted',oldrow.reference,to_jsonb(oldrow),null);
end $$;

create or replace function public.delete_branch(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare p public.profiles; oldrow public.branches; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or not p.active or p.role not in ('admin','principal') then raise exception 'Access denied'; end if;
 select * into oldrow from public.branches where id=p_id for update; if oldrow.id is null then raise exception 'Branch not found'; end if;
 if exists(select 1 from public.payments where branch_id=p_id) or exists(select 1 from public.profiles where branch_id=p_id) then raise exception 'Branch has payments or assigned users; deactivate it instead'; end if;
 delete from public.branches where id=p_id;
 insert into public.audit_logs(actor_id,action,entity,before_data,after_data) values(p.id,'branch.deleted',oldrow.name,to_jsonb(oldrow),null);
end $$;

revoke all on function public.dashboard_branches(),public.dashboard_students(),public.dashboard_audit(),public.dashboard_entries(uuid,text,bigint,text,timestamptz,timestamptz,integer,integer),public.save_branch(uuid,text,text,text,text,text,integer,boolean),public.save_payment(uuid,uuid,text,bigint,text,text,text,text,uuid,text,integer,timestamptz),public.delete_payment(uuid),public.delete_branch(uuid) from public,anon,authenticated;
grant execute on function public.dashboard_branches(),public.dashboard_students(),public.dashboard_audit(),public.dashboard_entries(uuid,text,bigint,text,timestamptz,timestamptz,integer,integer),public.save_branch(uuid,text,text,text,text,text,integer,boolean),public.save_payment(uuid,uuid,text,bigint,text,text,text,text,uuid,text,integer,timestamptz),public.delete_payment(uuid),public.delete_branch(uuid) to authenticated;
-- Supabase Realtime uses payment RLS. No direct client writes are granted.
alter publication supabase_realtime add table public.payments;
insert into public.branches(name,commission_bps) values('Main Branch',300);
commit;
