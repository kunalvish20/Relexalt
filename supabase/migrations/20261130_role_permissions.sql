-- Run once in the EXISTING Supabase project after the original schema.sql.
-- Principal may edit/delete; Teacher may add recorded pay-ins and payouts in their branch.
begin;

create or replace function public.save_payment(p_id uuid,p_branch uuid,p_kind text,p_amount bigint,p_reference text,p_payer text,p_vpa text,p_remark text,p_student uuid,p_status text,p_commission integer,p_entry_at timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.profiles; b public.branches; oldrow public.payments; newrow public.payments; c integer; bal numeric; begin
 select * into p from public.profiles where id=auth.uid(); if p.id is null or p.role not in ('principal','teacher') then raise exception 'Access denied'; end if;
 if p.role='teacher' and (p_id is not null or p_branch is distinct from p.branch_id or p_status is distinct from 'recorded') then raise exception 'Teacher may only record new pay-ins and payouts for assigned branch'; end if;
 if length(coalesce(p_payer,''))>120 or length(coalesce(p_vpa,''))>120 or length(coalesce(p_remark,''))>1000 then raise exception 'Payment field too long'; end if;
 if p_kind is null or p_kind not in ('payin','payout') or p_status is null or p_status not in ('recorded','pending','void') or p_amount is null or p_amount not between 1 and 999999999999 or p_entry_at is null then raise exception 'Invalid payment data'; end if;
 -- Lock the branch before payment mutations so concurrent payouts cannot overspend.
 select * into b from public.branches where id=p_branch for update; if b.id is null or (not b.active and p_id is null) then raise exception 'Branch not available'; end if;
 if p_id is not null then select * into oldrow from public.payments where id=p_id for update; if oldrow.id is null or oldrow.branch_id<>p_branch or oldrow.kind<>p_kind then raise exception 'Cannot move or change payment type'; end if; end if;
 if p_student is not null and (p_kind<>'payin' or not exists(select 1 from public.profiles s where s.id=p_student and s.role='student' and s.branch_id=p_branch)) then raise exception 'Invalid student assignment'; end if;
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
 select * into p from public.profiles where id=auth.uid(); if p.id is null or p.role<>'principal' then raise exception 'Access denied'; end if;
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
 select * into p from public.profiles where id=auth.uid(); if p.id is null or p.role<>'principal' then raise exception 'Access denied'; end if;
 select * into oldrow from public.branches where id=p_id for update; if oldrow.id is null then raise exception 'Branch not found'; end if;
 if exists(select 1 from public.payments where branch_id=p_id) or exists(select 1 from public.profiles where branch_id=p_id) then raise exception 'Branch has payments or assigned users; deactivate it instead'; end if;
 delete from public.branches where id=p_id;
 insert into public.audit_logs(actor_id,action,entity,before_data,after_data) values(p.id,'branch.deleted',oldrow.name,to_jsonb(oldrow),null);
end $$;

revoke all on function public.delete_payment(uuid),public.delete_branch(uuid) from public,anon,authenticated;
grant execute on function public.delete_payment(uuid),public.delete_branch(uuid) to authenticated;
commit;
