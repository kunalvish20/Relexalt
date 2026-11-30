-- Run in Supabase SQL Editor after npm run setup:users.
-- Expected: exactly three confirmed rows, one per role.
select p.role, p.display_name, coalesce(b.name, 'All branches') as branch,
       (u.email_confirmed_at is not null) as confirmed
from public.profiles p
join auth.users u on u.id = p.id
left join public.branches b on b.id = p.branch_id
where p.role in ('principal', 'teacher', 'student')
order by case p.role when 'principal' then 1 when 'teacher' then 2 else 3 end;
