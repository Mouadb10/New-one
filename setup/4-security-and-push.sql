-- Security hardening + notifications for all three apps (حب, ميقات, دين). Safe to run more than once.
-- Supabase → SQL Editor → New query → paste everything → Run.

-- 1) Tighten privileges. RLS already limits rows; this removes table rights nobody needs
--    (TRUNCATE ignores RLS) and stops signed-out visitors from calling the database functions.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
revoke all on public.couples, public.members, public.items, public.push_subs, public.push_log,
              public.planner_records, public.kunnash_records from anon;
revoke all on public.push_log from authenticated;          -- only the server uses it
revoke insert, delete on public.couples, public.members from authenticated;  -- created only through create_couple / join_couple
revoke execute on all functions in schema public from public, anon;
grant execute on function public.my_couple(), public.create_couple(text, text), public.join_couple(text, text, text),
                          public.save_items(jsonb) to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

-- 2) Longer invite codes for new couples (HNA-1234 had only 10 000 possibilities; now 16 million).
create or replace function public.create_couple(p_name text, p_gender text) returns text
language plpgsql security definer set search_path = public as $$
declare c uuid; k text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then
    select code into k from couples where id = my_couple(); return k;
  end if;
  loop
    k := 'HNA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from couples where code = k);
  end loop;
  insert into couples(code) values (k) returning id into c;
  insert into members(user_id, couple_id, name, gender) values (auth.uid(), c, left(p_name, 60), coalesce(p_gender, 'm'));
  return k;
end $$;
revoke execute on function public.create_couple(text, text) from public, anon;
grant execute on function public.create_couple(text, text) to authenticated;

-- 3) Push subscriptions now say which app they belong to (each app has its own on the phone).
alter table public.push_subs add column if not exists app text not null default 'hob';
alter table public.push_subs add column if not exists seen_at timestamptz not null default now();
create index if not exists push_subs_user_app on public.push_subs(user_id, app);
grant select, insert, update, delete on public.push_subs to authenticated;

-- 4) Planned notifications (ميقات prayers/tasks, دين due dates). Each phone uploads the next days;
--    the cron function sends them on time even when the app is closed.
create table if not exists public.push_queue (
  user_id  uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  app      text        not null check (app in ('miqat', 'dayn', 'hob')),
  key      text        not null,
  at       timestamptz not null,
  title    text        not null,
  body     text        not null default '',
  open     text,
  sent_at  timestamptz,
  primary key (user_id, app, key, at)
);
create index if not exists push_queue_due on public.push_queue(at) where sent_at is null;
alter table public.push_queue enable row level security;
revoke all on public.push_queue from anon, authenticated;
grant select on public.push_queue to authenticated;
drop policy if exists "queue own read" on public.push_queue;
create policy "queue own read" on public.push_queue for select using (user_id = auth.uid());

-- replace my upcoming notifications for one app (rows: [{key, at (ms), title, body, open}])
create or replace function public.push_plan(p_app text, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_app not in ('miqat', 'dayn', 'hob') then raise exception 'bad app'; end if;
  delete from push_queue where user_id = auth.uid() and app = p_app and sent_at is null;
  insert into push_queue(user_id, app, key, at, title, body, open)
  select auth.uid(), p_app, left(r->>'key', 120), to_timestamp((r->>'at')::bigint / 1000.0),
         left(coalesce(r->>'title', ''), 120), left(coalesce(r->>'body', ''), 240), left(r->>'open', 200)
  from (select value r from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) limit 400) x
  where (r->>'at')::bigint / 1000.0 > extract(epoch from now()) - 60
    and (r->>'at')::bigint / 1000.0 < extract(epoch from now()) + 15 * 86400
  on conflict do nothing;
  get diagnostics n = row_count;
  delete from push_queue where user_id = auth.uid() and sent_at < now() - interval '3 days';
  return n;
end $$;
revoke execute on function public.push_plan(text, jsonb) from public, anon;
grant execute on function public.push_plan(text, jsonb) to authenticated;

grant all on public.push_queue to service_role;

-- 5) Run the cron every minute instead of every 5, so prayer and task alerts arrive on time.
select cron.alter_job(jobid, schedule := '* * * * *') from cron.job where jobname = 'hna-cron';
