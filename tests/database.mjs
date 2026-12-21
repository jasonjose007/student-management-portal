import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite({ extensions: { pgcrypto } });
try {
  await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;
create schema auth;create schema storage;create schema extensions;
grant usage on schema auth,storage to authenticated;
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
create table auth.users(instance_id uuid,id uuid primary key,aud text,role text,email text,encrypted_password text,email_confirmed_at timestamp,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamp,updated_at timestamp,confirmation_token text,recovery_token text,email_change text,email_change_token_new text);
create table auth.identities(id uuid,user_id uuid,provider_id text,identity_data jsonb,provider text,created_at timestamp,updated_at timestamp);
create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(name text,bucket_id text);`);
  for (const name of ["schema", "seed"])
    await db.exec(readFileSync("supabase/" + name + ".sql", "utf8"));
  const rows = async (sql) => (await db.query(sql)).rows;
  const users = await rows("select * from profiles");
  const login = async (email) =>
    db.exec(
      "set role authenticated; set test.uid='" +
        users.find((x) => x.email === email + "@campus.example").id +
        "'",
    );
  const outside = (
    await rows(
      "select e.id from enrollments e join courses c on e.course_id=c.id where c.code='EC304' limit 1",
    )
  )[0].id;
  assert.deepEqual(
    (
      await rows(
        "select points(n) as p from unnest(array[0,39,40,49,50,60,70,80,90,100]) n",
      )
    ).map((x) => x.p),
    [0, 0, 5, 5, 6, 7, 8, 9, 10, 10],
  );
  await login("student1");
  await assert.rejects(
    db.exec(
      "insert into fees(student_id,title,amount,due_date,status)values(auth.uid(),'Unauthorized',1,current_date,'pending')",
    ),
    /row-level security/,
  );

  assert.equal((await rows("select * from grades")).length, 3);
  assert.equal((await rows("select * from students")).length, 1);
  assert.equal(
    (await rows("update profiles set role='admin' returning id")).length,
    0,
  );
  await db.exec("select edit_contact('5551234','Home',null)");
  await login("faculty1");
  assert.equal((await rows("select * from students")).length, 5);
  assert.equal((await rows("select * from fees")).length, 0);
  assert.equal(
    (
      await rows(
        "update grades set internal_marks=40,updated_by=auth.uid() returning id",
      )
    ).length,
    10,
  );
  await assert.rejects(
    db.exec(
      "insert into attendance(enrollment_id,date,status,marked_by) values('" +
        outside +
        "',current_date,'present',auth.uid())",
    ),
    /row-level security/,
  );
  await db.exec(
    "insert into attendance(enrollment_id,date,status,marked_by) select id,current_date-1,'absent',auth.uid() from enrollments on conflict(enrollment_id,date) do update set status=excluded.status,marked_by=excluded.marked_by",
  );
  await db.exec(
    "insert into announcements(title,body,target_role,course_id,created_by) select 'Class update','Reading','student',id,auth.uid() from courses limit 1",
  );
  await login("student1");
  assert.equal(
    (await rows("select * from announcements where title='Class update'"))
      .length,
    1,
  );
  await login("student10");
  assert.equal(
    (await rows("select * from announcements where title='Class update'"))
      .length,
    0,
  );
  await login("admin");
  await db.exec(
    "select save_person(s.id,'students',to_jsonb(s)||to_jsonb(p)) from students s join profiles p on p.id=s.id",
  );
  await db.exec(
    "select save_person(f.id,'faculty',to_jsonb(f)||to_jsonb(p)) from faculty f join profiles p on p.id=f.id",
  );

  assert.equal((await rows("select * from attendance")).length, 540);
  assert.equal((await rows("select * from profiles")).length, 14);
  await db.exec("reset role");
  await db.exec(
    readFileSync("supabase/migrations/20261221000000_reminder.sql", "utf8"),
  );
  const [r] = await rows(
    "select e.id,e.student_id,c.faculty_id from enrollments e join courses c on c.id=e.course_id where faculty_id is not null limit 1",
  );
  const query = (actor = r.faculty_id, claim = false) =>
    rows(
      `select * from reminder_target('${actor}','${r.id}'${claim ? ",(select email from profiles where id='" + r.student_id + "'),0" : ""})`,
    );
  await db.exec(
    `update attendance set status='absent' where enrollment_id='${r.id}'`,
  );
  assert.deepEqual(await query(), []);
  await db.exec(
    `insert into reminder_private.verified(student,address) select id,email from profiles where id='${r.student_id}'`,
  );
  assert.equal((await query())[0].rate, 0);
  assert.deepEqual(await query(r.student_id), []);
  assert.deepEqual(
    await query(
      users.find((u) => u.role === "faculty" && u.id !== r.faculty_id).id,
    ),
    [],
  );
  await login("faculty1");
  await assert.rejects(query());
  await db.exec("reset role");
  assert.equal(
    (await rows("select * from reminder_private.attempts")).length,
    0,
  );
  assert.equal((await query(undefined, true)).length, 1);
  assert.deepEqual(await query(undefined, true), []);
  await db.exec(
    `update attendance set status='late' where enrollment_id='${r.id}'`,
  );
  assert.deepEqual(await query(), []);
  await db.exec(`delete from attendance where enrollment_id='${r.id}'`);
  assert.deepEqual(await query(), []);
  console.log("PostgreSQL schema, seed and RBAC passed");
} catch (e) {
  console.error(e.message, e.where, e.position);
  process.exitCode = 1;
} finally {
  await db.close();
}
