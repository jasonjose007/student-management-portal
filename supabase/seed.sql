-- Disposable demonstration project only
begin;
do $$
declare
names text[]:=array['Maya Rao','Arun Kumar','Neha Patel','David Chen','Aisha Khan','Liam Thomas','Diya Menon','Noah Williams','Amara Joseph','Ishaan Gupta','Sofia Diaz','Ananya Das','Ethan Park','Zara Ali'];
subjects text[]:=array['Data Structures','Operating Systems','Discrete Mathematics','Digital Electronics','Circuit Analysis','Signals and Systems'];
depts uuid[]; people uuid[]; u uuid; c uuid; e uuid; r text; mail text; d int;
begin
insert into departments(name,code,hod_name) values ('Computer Science','CS','Dr. Arun Kumar'),('Electronics','EC','Dr. David Chen');
select array_agg(id order by code) into depts from departments where code in ('CS','EC');
for i in 1..14 loop
u:=gen_random_uuid(); people[i]:=u;
r:=case when i=1 then 'admin' when i<=4 then 'faculty' else 'student' end;
mail:=r||case when i=1 then '' when i<=4 then (i-1)::text else (i-4)::text end||'@campus.example';
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new)
values('00000000-0000-0000-0000-000000000000',u,'authenticated','authenticated',mail,extensions.crypt('CampusDemo!846',extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
insert into auth.identities(id,user_id,provider_id,identity_data,provider,created_at,updated_at) values(gen_random_uuid(),u,u::text,jsonb_build_object('sub',u,'email',mail,'email_verified',true),'email',now(),now());
insert into profiles(id,role,full_name,email,phone) values(u,r,names[i],mail,'+91 90000000'||lpad(i::text,2,'0'));
if r='faculty' then insert into faculty(id,employee_id,department_id,designation) values(u,'EMP00'||i,depts[case when i=4 then 2 else 1 end],'Professor');
elsif r='student' then
insert into students(id,roll_number,department_id,batch_year,semester,date_of_birth,address,guardian_name,guardian_phone) values(u,'ST'||(1000+i),depts[case when i<10 then 1 else 2 end],2025,3,date '2006-05-01'+i,i||' Garden Road','Alex '||split_part(names[i],' ',2),'+91 9888777666');
insert into fees(student_id,title,amount,due_date,status,paid_at) values(u,'Semester tuition',32000,current_date+15,'pending',null),(u,'Library fee',850,current_date-10,'paid',now());
end if;
end loop;
for j in 1..6 loop
d:=case when j<=3 then 1 else 2 end;
insert into courses(code,title,credits,semester,department_id,faculty_id,schedule) values((case when d=1 then 'CS' else 'EC' end)||(300+j),subjects[j],3+j%2,3,depts[d],people[case when d=2 then 4 else 2+(j-1)%2 end],(array['Mon','Tue','Wed','Thu','Fri','Sat'])[j]||' 10:00–11:00 · Room '||(200+j)) returning id into c;
for i in (5*d)..(5*d+4) loop
insert into enrollments(student_id,course_id,academic_year) values(people[i],c,'2026-27') returning id into e;
insert into attendance(enrollment_id,date,status,marked_by) select e,current_date-k,case when (i*j+k)%(i-2)=0 then 'absent' when k%7=0 then 'late' else 'present' end,faculty_id from generate_series(1,18) k,courses where id=c;
insert into grades(enrollment_id,internal_marks,semester_marks,updated_by) select e,26+i%13,38+(j*i)%22,faculty_id from courses where id=c;
end loop;
end loop;
insert into announcements(title,body,target_role,created_by) values('Library hours extended','The library will remain open until 9 pm during exams.','all',people[1]),('Semester registration','Review your enrolled courses before Friday and report any changes to your department.','student',people[1]),('Faculty meeting','Please meet in the council room on Monday at 2 pm.','faculty',people[1]);
end$$;
commit;
