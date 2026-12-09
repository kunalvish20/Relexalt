-- Run in Supabase SQL Editor after npm run setup:users.
-- Expected: the provisioned confirmed rows, one per role.
select p.username, p.role, p.display_name, p.active, coalesce(b.name, 'All branches') as branch,
       (u.email_confirmed_at is not null) as confirmed
from public.profiles p
join auth.users u on u.id = p.id
left join public.branches b on b.id = p.branch_id
where p.role in ('admin', 'principal', 'teacher', 'student')
order by case p.role when 'admin' then 1 when 'principal' then 2 when 'teacher' then 3 else 4 end;
