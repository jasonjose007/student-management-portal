-- Apply separately after review. No grants to app users.
create schema if not exists reminder_private;
revoke all on schema reminder_private from public, anon, authenticated;
create table reminder_private.verified (
 student uuid primary key references public.students on delete cascade,
 address text not null, verified_at timestamptz not null default now()
);
create table reminder_private.attempts (
 enrollment uuid not null, actor uuid not null, attempted timestamptz not null default now()
);
create index on reminder_private.attempts(attempted);
create function public.reminder_target(actor_id uuid, enrollment_key uuid, expected_address text default null, expected_rate integer default null)
returns table(address text, rate integer)
language plpgsql security definer set search_path='' as $$
begin
 if expected_address is not null then
   perform pg_advisory_xact_lock(hashtext('campusflow.reminders'));
 end if;
 select u.email, round(100.0*count(*) filter(where a.status <> 'absent')/count(*))::integer
 into address, rate
 from public.enrollments e
 join public.courses c on c.id=e.course_id and c.faculty_id=actor_id
 join public.profiles f on f.id=actor_id and f.role='faculty'
 join public.profiles s on s.id=e.student_id and s.role='student'
 join auth.users u on u.id=s.id and u.email=s.email and u.email_confirmed_at is not null
 join reminder_private.verified v on v.student=s.id and v.address=u.email
 join public.attendance a on a.enrollment_id=e.id
 where e.id=enrollment_key group by u.email;
 if rate is null or rate>=75 then return; end if;
 if expected_address is not null then
   if address is distinct from expected_address or rate is distinct from expected_rate then return; end if;
   if exists(select 1 from reminder_private.attempts where enrollment=enrollment_key and attempted>now()-interval '24 hours')
   or (select count(*) from reminder_private.attempts where actor=actor_id and attempted>now()-interval '1 hour')>=10 then return; end if;
   insert into reminder_private.attempts(enrollment,actor) values(enrollment_key,actor_id);
 end if;
 return next;
end $$;
revoke all on function public.reminder_target(uuid,uuid,text,integer) from public, anon, authenticated;
grant execute on function public.reminder_target(uuid,uuid,text,integer) to service_role;
