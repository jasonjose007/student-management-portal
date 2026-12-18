begin;
create extension if not exists pgcrypto with schema extensions;
create table profiles(id uuid primary key references auth.users on delete cascade, role text not null check(role in ('admin','student','faculty')), full_name text not null,email text unique not null,phone text,avatar_url text);
create table departments(id uuid primary key default gen_random_uuid(),name text not null,code text unique not null,hod_name text not null);
create table students(id uuid primary key references profiles on delete cascade,roll_number text unique not null, department_id uuid not null references departments on delete restrict,batch_year int not null check(batch_year between 1900 and 2200),semester int not null check(semester between 1 and 8),date_of_birth date not null,address text,guardian_name text,guardian_phone text);
create table faculty(id uuid primary key references profiles on delete cascade,employee_id text unique not null,department_id uuid not null references departments on delete restrict,designation text not null);
create table courses(id uuid primary key default gen_random_uuid(),code text unique not null,title text not null,credits int not null check(credits between 1 and 30),semester int not null check(semester between 1 and 8),department_id uuid not null references departments on delete restrict,faculty_id uuid references faculty on delete set null,schedule text not null);
create table enrollments(id uuid primary key default gen_random_uuid(),student_id uuid not null references students on delete cascade,course_id uuid not null references courses on delete cascade,academic_year text not null,unique(student_id,course_id,academic_year));
create table attendance(id uuid primary key default gen_random_uuid(),enrollment_id uuid not null references enrollments on delete cascade,date date not null,status text not null check(status in ('present','absent','late')),marked_by uuid references profiles on delete set null,unique(enrollment_id,date));
create function points(int) returns int language sql immutable as $$select case when $1<40 then 0 else least(10,$1/10+1) end$$;
create table grades(id uuid primary key default gen_random_uuid(),enrollment_id uuid unique not null references enrollments on delete cascade,internal_marks int not null check(internal_marks between 0 and 40),semester_marks int not null check(semester_marks between 0 and 60),total_marks int generated always as (internal_marks+semester_marks) stored,grade_point int generated always as (points(internal_marks+semester_marks)) stored,grade_letter text generated always as (case points(internal_marks+semester_marks) when 10 then 'O' when 9 then 'A+' when 8 then 'A' when 7 then 'B+' when 6 then 'B' when 5 then 'C' else 'F' end) stored,updated_by uuid references profiles on delete set null);
create table announcements(id uuid primary key default gen_random_uuid(),title text not null,body text not null,target_role text not null check(target_role in ('all','student','faculty')),department_id uuid references departments on delete cascade,course_id uuid references courses on delete cascade,created_by uuid references profiles on delete cascade);
create table fees(id uuid primary key default gen_random_uuid(),student_id uuid not null references students on delete cascade,title text not null,amount numeric(12,2) not null check(amount>0),due_date date not null,status text not null check(status in ('paid','pending','overdue')),paid_at timestamptz,check((status='paid')=(paid_at is not null)));
create function touch() returns trigger language plpgsql as $$begin new.updated_at=now(); return new; end$$;
create function portal_role() returns text language sql stable security definer set search_path='' as $$select role from public.profiles where id=auth.uid()$$;
create function teaches(s uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select from public.enrollments e join public.courses c on c.id=e.course_id where c.faculty_id=auth.uid() and e.student_id=s)$$;
do $$
declare t text;
begin
foreach t in array array['profiles','departments','students','faculty','courses','enrollments','attendance','grades','announcements','fees'] loop
execute format('alter table %I add created_at timestamptz not null default now(),add updated_at timestamptz not null default now(),enable row level security',t);
execute format('create trigger stamp before update on %I for each row execute function touch()',t);
execute format('revoke all on %I from anon,authenticated',t);
execute format('grant select,insert,update,delete on %I to authenticated,service_role',t);
execute format('create policy management on %I for all to authenticated using (portal_role()=''admin'') with check (portal_role()=''admin'')',t);
end loop;
for t in select table_name||'('||column_name||')' from information_schema.columns where table_schema='public' and table_name in ('students','faculty','courses','enrollments','attendance','grades','announcements','fees') and column_name in ('department_id','faculty_id','student_id','course_id','marked_by','updated_by','created_by') loop
execute 'create index on '||t;
end loop;
end$$;
create policy profile_read on profiles for select to authenticated using(id=auth.uid() or teaches(id));
create policy dept_read on departments for select to authenticated using(portal_role() is not null);
create policy student_read on students for select to authenticated using(id=auth.uid() or teaches(id));
create policy faculty_read on faculty for select to authenticated using(id=auth.uid());
create function enrolled(c uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select from public.enrollments where course_id=c and student_id=auth.uid())$$;
create policy course_read on courses for select to authenticated using(faculty_id=auth.uid() or enrolled(id));
create policy enrollment_read on enrollments for select to authenticated using(student_id=auth.uid() or exists(select from courses where id=course_id and faculty_id=auth.uid()));
create policy attendance_read on attendance for select to authenticated using(exists(select from enrollments where id=enrollment_id));
create policy grade_read on grades for select to authenticated using(exists(select from enrollments where id=enrollment_id));
create function can_mark(e uuid) returns boolean language sql stable as $$select exists(select from enrollments x join courses c on c.id=x.course_id where x.id=e and c.faculty_id=auth.uid())$$;
create policy mark_insert on attendance for insert to authenticated with check(can_mark(enrollment_id) and marked_by=auth.uid());
create policy mark_update on attendance for update to authenticated using(can_mark(enrollment_id)) with check(can_mark(enrollment_id) and marked_by=auth.uid());
create policy grade_insert on grades for insert to authenticated with check(can_mark(enrollment_id) and updated_by=auth.uid());
create policy grade_update on grades for update to authenticated using(can_mark(enrollment_id)) with check(can_mark(enrollment_id) and updated_by=auth.uid());
create policy fee_read on fees for select to authenticated using(student_id=auth.uid());
create policy notices on announcements for select to authenticated using(portal_role() is not null and target_role in ('all',portal_role()) and (course_id is null or enrolled(course_id)) and (department_id is null or department_id in (select department_id from students where id=auth.uid() union select department_id from faculty where id=auth.uid())));
create policy publish on announcements for all to authenticated using(created_by=auth.uid() and exists(select from courses where id=course_id and faculty_id=auth.uid())) with check(created_by=auth.uid() and target_role='student' and department_id is null and exists(select from courses where id=course_id and faculty_id=auth.uid()));
create function edit_contact(p text,a text,v text) returns void language plpgsql security definer set search_path='' as $$
begin
if length(p)>24 or length(a)>500 or (v is not null and split_part(v,'/',1)<>auth.uid()::text) then raise exception 'Invalid contact'; end if;
update public.profiles set phone=p,avatar_url=v where id=auth.uid() and role='student';
update public.students set address=a where id=auth.uid();
end$$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('avatars','avatars',false,2097152,array['image/jpeg','image/png','image/webp']),
('documents','documents',false,10485760,array['application/pdf']) on conflict do nothing;
create policy personal_files on storage.objects for all to authenticated using(bucket_id in ('avatars','documents') and split_part(name,'/',1)=auth.uid()::text and portal_role()='student') with check(bucket_id in ('avatars','documents') and split_part(name,'/',1)=auth.uid()::text and portal_role()='student');
create policy admin_files on storage.objects for select to authenticated using(bucket_id in ('avatars','documents') and portal_role()='admin');
create function save_person(uid uuid,kind text,data jsonb) returns void language plpgsql set search_path=public as $$
begin
if portal_role()<>'admin' or portal_role() is null or kind not in ('students','faculty') then raise exception 'Forbidden'; end if;
insert into profiles(id,role,full_name,email,phone) values(uid,case when kind='students' then 'student' else 'faculty' end,data->>'full_name',data->>'email',data->>'phone')
on conflict(id) do update set full_name=excluded.full_name,phone=excluded.phone where profiles.role=excluded.role and profiles.email=excluded.email;
if not found then raise exception 'Account mismatch'; end if;
if kind='students' then
insert into students(id,roll_number,department_id,batch_year,semester,date_of_birth,address,guardian_name,guardian_phone)
values(uid,data->>'roll_number',(data->>'department_id')::uuid,(data->>'batch_year')::int,(data->>'semester')::int,(data->>'date_of_birth')::date,data->>'address',data->>'guardian_name',data->>'guardian_phone')
on conflict(id) do update set roll_number=excluded.roll_number,department_id=excluded.department_id,batch_year=excluded.batch_year,semester=excluded.semester,date_of_birth=excluded.date_of_birth,address=excluded.address,guardian_name=excluded.guardian_name,guardian_phone=excluded.guardian_phone;
else
insert into faculty(id,employee_id,department_id,designation) values(uid,data->>'employee_id',(data->>'department_id')::uuid,data->>'designation') on conflict(id) do update set employee_id=excluded.employee_id,department_id=excluded.department_id,designation=excluded.designation;
end if;
end$$;
revoke execute on function edit_contact(text,text,text), save_person(uuid,text,jsonb), teaches(uuid), enrolled(uuid), portal_role(), can_mark(uuid) from public,anon;
grant execute on function edit_contact(text,text,text), save_person(uuid,text,jsonb), teaches(uuid), enrolled(uuid), portal_role(), can_mark(uuid) to authenticated;
commit;
