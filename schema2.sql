-- riaya-care schema (idempotent, re-runnable)
do $ext$
begin
  begin create extension if not exists pg_net with schema extensions;
  exception when others then begin create extension if not exists pg_net; exception when others then null; end;
  end;
  begin create extension if not exists pg_cron with schema extensions;
  exception when others then begin create extension if not exists pg_cron; exception when others then null; end;
  end;
end $ext$;

create table if not exists public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('patient','caregiver','admin')),
  name text not null, age int, phone text, email text,
  code text unique, blocked boolean not null default false,
  loc jsonb, created bigint not null default (extract(epoch from now())*1000)::bigint);
create table if not exists public.links(pid uuid references public.profiles(id) on delete cascade, cid uuid references public.profiles(id) on delete cascade, primary key(pid,cid));
create table if not exists public.meds(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, name text not null, dose text, times text[] not null);
create table if not exists public.logs(id uuid primary key default gen_random_uuid(), mid uuid not null references public.meds(id) on delete cascade, pid uuid not null references public.profiles(id) on delete cascade, time text not null, date text not null, status text not null, at bigint not null, unique(mid,time,date));
create table if not exists public.appts(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, title text not null, date text not null, time text);
create table if not exists public.scores(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, game text not null, score int not null, level int, t bigint not null);
create table if not exists public.media(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, kind text not null, src text not null, label text not null);
create table if not exists public.contacts(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, name text not null, phone text not null, fixed boolean not null default false);
create table if not exists public.alerts(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, kind text not null, text text not null, loc jsonb, t bigint not null, seen boolean not null default false, key text unique);
create table if not exists public.activity(id uuid primary key default gen_random_uuid(), t bigint not null, who text not null, what text not null);
create table if not exists public.tips(id uuid primary key default gen_random_uuid(), text text not null);
create table if not exists public.push_subs(endpoint text primary key, uid uuid not null references public.profiles(id) on delete cascade, sub jsonb not null);
create table if not exists public.notifications(id uuid primary key default gen_random_uuid(), uid uuid not null references public.profiles(id) on delete cascade, title text not null, body text not null, created timestamptz default now());

-- helpers (security definer so RLS policies never recurse into profiles)
create or replace function public.my_role() returns text language sql stable security definer set search_path=public as $f$ select role from public.profiles where id=auth.uid() $f$;
create or replace function public.my_blocked() returns boolean language sql stable security definer set search_path=public as $f$ select coalesce((select blocked from public.profiles where id=auth.uid()),false) $f$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $f$ select coalesce((select role='admin' from public.profiles where id=auth.uid()),false) $f$;
create or replace function public.can_see(p uuid) returns boolean language sql stable security definer set search_path=public as $f$
  select auth.uid()=p or public.is_admin() or exists(select 1 from public.links where pid=p and cid=auth.uid()) $f$;
create or replace function public.can_manage(p uuid) returns boolean language sql stable security definer set search_path=public as $f$
  select auth.uid()=p or exists(select 1 from public.links where pid=p and cid=auth.uid()) $f$;

-- signup trigger: role limited to patient/caregiver
create or replace function public.on_signup() returns trigger language plpgsql security definer set search_path=public as $f$
declare r text:=coalesce(new.raw_user_meta_data->>'role','patient'); c text;
begin
  if r not in ('patient','caregiver') then r:='patient'; end if;
  if r='patient' then c:=lpad((floor(random()*900000)+100000)::int::text,6,'0'); end if;
  insert into public.profiles(id,role,name,age,phone,email,code) values(new.id,r,coalesce(new.raw_user_meta_data->>'name','مستخدم'),nullif(new.raw_user_meta_data->>'age','')::int,new.raw_user_meta_data->>'phone',new.email,c)
    on conflict (id) do nothing;
  if r='patient' and not exists(select 1 from public.contacts where pid=new.id and fixed) then
    insert into public.contacts(pid,name,phone,fixed) values(new.id,'الإسعاف','123',true),(new.id,'الشرطة','122',true),(new.id,'المطافئ','180',true);
  end if;
  insert into public.activity(t,who,what) values((extract(epoch from now())*1000)::bigint,coalesce(new.raw_user_meta_data->>'name','مستخدم'),'سجّل حساب جديد');
  return new;
end $f$;
do $tg$ begin execute 'drop trigger if exists on_auth_user_created on auth.users'; exception when others then null; end $tg$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.on_signup();

create or replace function public.link_patient(c text) returns text language plpgsql security definer set search_path=public as $f$
declare p uuid; me public.profiles;
begin
  select * into me from public.profiles where id=auth.uid();
  if me.role<>'caregiver' then return 'مش مسموح'; end if;
  select id into p from public.profiles where role='patient' and code=trim(c);
  if p is null then return 'الكود غلط'; end if;
  if exists(select 1 from public.links where pid=p and cid=me.id) then return 'متربط بالفعل'; end if;
  insert into public.links values(p,me.id);
  insert into public.activity(t,who,what) values((extract(epoch from now())*1000)::bigint,me.name,'اتربط بمريض');
  return null;
end $f$;

create or replace function public.admin_delete_user(u uuid) returns void language plpgsql security definer set search_path=public,auth as $f$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if (select role from public.profiles where id=u)='admin' then raise exception 'cannot delete admin'; end if;
  delete from auth.users where id=u;
end $f$;

create or replace function public.log_activity(w text, a text) returns void language sql security definer set search_path=public as $f$
  insert into public.activity(t,who,what) values((extract(epoch from now())*1000)::bigint,left(w,80),left(a,200)) $f$;

-- RLS
alter table public.profiles enable row level security;
alter table public.links enable row level security;
alter table public.meds enable row level security;
alter table public.logs enable row level security;
alter table public.appts enable row level security;
alter table public.scores enable row level security;
alter table public.media enable row level security;
alter table public.contacts enable row level security;
alter table public.alerts enable row level security;
alter table public.activity enable row level security;
alter table public.tips enable row level security;
alter table public.push_subs enable row level security;
alter table public.notifications enable row level security;

drop policy if exists p_sel on public.profiles;
drop policy if exists p_upd_self on public.profiles;
drop policy if exists p_upd_admin on public.profiles;
create policy p_sel on public.profiles for select using (public.can_see(id) or exists(select 1 from public.links where cid=profiles.id and pid=auth.uid()));
create policy p_upd_self on public.profiles for update using (auth.uid()=id) with check (auth.uid()=id and role=public.my_role() and blocked=public.my_blocked());
create policy p_upd_admin on public.profiles for update using (public.is_admin());

drop policy if exists l_sel on public.links;
create policy l_sel on public.links for select using (auth.uid()=cid or auth.uid()=pid or public.is_admin());

do $pol$ declare t text; begin
 foreach t in array array['meds','appts','media','contacts'] loop
  execute format('drop policy if exists %1$s_sel on public.%1$s',t);
  execute format('drop policy if exists %1$s_ins on public.%1$s',t);
  execute format('drop policy if exists %1$s_upd on public.%1$s',t);
  execute format('drop policy if exists %1$s_del on public.%1$s',t);
  execute format('create policy %1$s_sel on public.%1$s for select using (public.can_see(pid))',t);
  execute format('create policy %1$s_ins on public.%1$s for insert with check (public.can_manage(pid))',t);
  execute format('create policy %1$s_upd on public.%1$s for update using (public.can_manage(pid))',t);
  execute format('create policy %1$s_del on public.%1$s for delete using (public.can_manage(pid))',t);
 end loop; end $pol$;
-- fixed contacts cannot be deleted
drop policy if exists contacts_del on public.contacts;
create policy contacts_del on public.contacts for delete using (public.can_manage(pid) and not fixed);

drop policy if exists logs_sel on public.logs;
drop policy if exists logs_ins on public.logs;
drop policy if exists logs_upd on public.logs;
drop policy if exists logs_del on public.logs;
create policy logs_sel on public.logs for select using (public.can_see(pid));
create policy logs_ins on public.logs for insert with check (auth.uid()=pid);
create policy logs_upd on public.logs for update using (auth.uid()=pid) with check (auth.uid()=pid);
create policy logs_del on public.logs for delete using (auth.uid()=pid);

drop policy if exists scores_sel on public.scores;
drop policy if exists scores_ins on public.scores;
create policy scores_sel on public.scores for select using (public.can_see(pid));
create policy scores_ins on public.scores for insert with check (auth.uid()=pid);

drop policy if exists alerts_sel on public.alerts;
drop policy if exists alerts_ins on public.alerts;
drop policy if exists alerts_upd on public.alerts;
create policy alerts_sel on public.alerts for select using (public.can_see(pid));
create policy alerts_ins on public.alerts for insert with check (auth.uid()=pid);
create policy alerts_upd on public.alerts for update using (exists(select 1 from public.links where pid=alerts.pid and cid=auth.uid()) or public.is_admin());

drop policy if exists act_sel on public.activity;
create policy act_sel on public.activity for select using (public.is_admin());

drop policy if exists tips_sel on public.tips;
drop policy if exists tips_ins on public.tips;
drop policy if exists tips_del on public.tips;
create policy tips_sel on public.tips for select using (auth.uid() is not null);
create policy tips_ins on public.tips for insert with check (public.is_admin());
create policy tips_del on public.tips for delete using (public.is_admin());

drop policy if exists push_all on public.push_subs;
create policy push_all on public.push_subs for all using (auth.uid()=uid) with check (auth.uid()=uid);

drop policy if exists notif_sel on public.notifications;
create policy notif_sel on public.notifications for select using (auth.uid()=uid);

insert into public.tips(text) select v.x from (values ('اشرب مياه كفاية خلال اليوم.'),('امشي 15 دقيقة يوميا لو الدكتور سمح.'),('نام بدري وفي مواعيد ثابتة.'),('كلّم حد من العيلة النهاردة.')) v(x)
  where not exists (select 1 from public.tips);

-- notifications -> push via edge function
create or replace function public.push_notify() returns trigger language plpgsql security definer set search_path=public,extensions,net as $f$
begin
  begin
    perform net.http_post(url:='https://miaqhxmgclxiomurxomo.supabase.co/functions/v1/push',
      headers:=jsonb_build_object('Content-Type','application/json','x-push-secret','2c15c14168ae89bd267406292cadcaa3'),
      body:=jsonb_build_object('uid',new.uid,'title',new.title,'body',new.body));
  exception when others then null;
  end;
  return new;
end $f$;
drop trigger if exists notif_push on public.notifications;
create trigger notif_push after insert on public.notifications for each row execute function public.push_notify();

-- alert -> notify linked caregivers
create or replace function public.alert_notify() returns trigger language plpgsql security definer set search_path=public as $f$
begin
  if new.kind='reminder' then return new; end if;
  insert into public.notifications(uid,title,body) select cid,case when new.kind='sos' then '🚨 طوارئ' else '⚠️ تنبيه' end,new.text from public.links where pid=new.pid;
  return new;
end $f$;
drop trigger if exists alert_to_notif on public.alerts;
create trigger alert_to_notif after insert on public.alerts for each row execute function public.alert_notify();

-- cron: reminders (patients) + missed doses (caregivers). Egypt time.
create or replace function public.run_reminders() returns void language plpgsql security definer set search_path=public as $f$
declare cairo timestamp:=now() at time zone 'Africa/Cairo'; d text:=to_char(now() at time zone 'Africa/Cairo','YYYY-MM-DD'); cur int:=extract(hour from now() at time zone 'Africa/Cairo')*60+extract(minute from now() at time zone 'Africa/Cairo'); r record; mins int;
begin
  for r in select m.id mid,m.pid,m.name,unnest(m.times) tm, p.name pname from public.meds m join public.profiles p on p.id=m.pid loop
    mins:=split_part(r.tm,':',1)::int*60+split_part(r.tm,':',2)::int;
    if exists(select 1 from public.logs where mid=r.mid and time=r.tm and date=d) then continue; end if;
    if cur>=mins and cur<mins+3 and not exists(select 1 from public.alerts where key='r'||r.mid||r.tm||d) then
      insert into public.notifications(uid,title,body) values(r.pid,'💊 وقت الدواء',r.name);
      insert into public.alerts(pid,kind,text,t,seen,key,loc) values(r.pid,'reminder','تذكير: '||r.name,(extract(epoch from now())*1000)::bigint,true,'r'||r.mid||r.tm||d,null);
    end if;
    if cur>=mins+60 and cur<mins+1440 and not exists(select 1 from public.alerts where key='m'||r.mid||r.tm||d) then
      insert into public.alerts(pid,kind,text,t,key) values(r.pid,'missed','⚠️ '||r.pname||' لم يأخذ '||r.name||' ('||r.tm||')',(extract(epoch from now())*1000)::bigint,'m'||r.mid||r.tm||d);
    end if;
  end loop;
end $f$;

do $cron$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    begin perform cron.unschedule('care-reminders'); exception when others then null; end;
    perform cron.schedule('care-reminders','* * * * *','select public.run_reminders()');
  end if;
end $cron$;

do $pub$ declare t text; begin
  foreach t in array array['alerts','logs','meds','appts','links','media','scores','contacts','profiles'] loop
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      begin
        execute format('alter publication supabase_realtime add table public.%I',t);
      exception when others then null;
      end;
    end if;
  end loop;
end $pub$;
