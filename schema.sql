create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema extensions;

create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('patient','caregiver','admin')),
  name text not null, age int, phone text, email text,
  code text unique, blocked boolean not null default false,
  loc jsonb, created bigint not null default (extract(epoch from now())*1000)::bigint);
create table public.links(pid uuid references public.profiles(id) on delete cascade, cid uuid references public.profiles(id) on delete cascade, primary key(pid,cid));
create table public.meds(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, name text not null, dose text, times text[] not null);
create table public.logs(id uuid primary key default gen_random_uuid(), mid uuid not null references public.meds(id) on delete cascade, pid uuid not null references public.profiles(id) on delete cascade, time text not null, date text not null, status text not null, at bigint not null, unique(mid,time,date));
create table public.appts(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, title text not null, date text not null, time text);
create table public.scores(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, game text not null, score int not null, level int, t bigint not null);
create table public.media(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, kind text not null, src text not null, label text not null);
create table public.contacts(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, name text not null, phone text not null, fixed boolean not null default false);
create table public.alerts(id uuid primary key default gen_random_uuid(), pid uuid not null references public.profiles(id) on delete cascade, kind text not null, text text not null, loc jsonb, t bigint not null, seen boolean not null default false, key text unique);
create table public.activity(id uuid primary key default gen_random_uuid(), t bigint not null, who text not null, what text not null);
create table public.tips(id uuid primary key default gen_random_uuid(), text text not null);
create table public.push_subs(endpoint text primary key, uid uuid not null references public.profiles(id) on delete cascade, sub jsonb not null);
create table public.notifications(id uuid primary key default gen_random_uuid(), uid uuid not null references public.profiles(id) on delete cascade, title text not null, body text not null, created timestamptz default now());

-- helpers
create or replace function public.my_role() returns text language sql stable security definer set search_path=public as $$ select role from public.profiles where id=auth.uid() $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select coalesce((select role='admin' from public.profiles where id=auth.uid()),false) $$;
create or replace function public.can_see(p uuid) returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid()=p or public.is_admin() or exists(select 1 from public.links where pid=p and cid=auth.uid()) $$;
create or replace function public.can_manage(p uuid) returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid()=p or exists(select 1 from public.links where pid=p and cid=auth.uid()) $$;

-- signup trigger: role limited to patient/caregiver
create or replace function public.on_signup() returns trigger language plpgsql security definer set search_path=public as $$
declare r text:=coalesce(new.raw_user_meta_data->>'role','patient'); c text;
begin
  if r not in ('patient','caregiver') then r:='patient'; end if;
  if r='patient' then c:=lpad((floor(random()*900000)+100000)::int::text,6,'0'); end if;
  insert into public.profiles(id,role,name,age,phone,email,code) values(new.id,r,coalesce(new.raw_user_meta_data->>'name','مستخدم'),nullif(new.raw_user_meta_data->>'age','')::int,new.raw_user_meta_data->>'phone',new.email,c);
  if r='patient' then
    insert into public.contacts(pid,name,phone,fixed) values(new.id,'الإسعاف','123',true),(new.id,'الشرطة','122',true),(new.id,'المطافئ','180',true);
  end if;
  insert into public.activity(t,who,what) values((extract(epoch from now())*1000)::bigint,coalesce(new.raw_user_meta_data->>'name','مستخدم'),'سجّل حساب جديد');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.on_signup();

create or replace function public.link_patient(c text) returns text language plpgsql security definer set search_path=public as $$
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
end $$;

create or replace function public.admin_delete_user(u uuid) returns void language plpgsql security definer set search_path=public,auth as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if (select role from public.profiles where id=u)='admin' then raise exception 'cannot delete admin'; end if;
  delete from auth.users where id=u;
end $$;

create or replace function public.log_activity(w text, a text) returns void language sql security definer set search_path=public as $$
  insert into public.activity(t,who,what) values((extract(epoch from now())*1000)::bigint,left(w,80),left(a,200)) $$;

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

create policy p_sel on public.profiles for select using (public.can_see(id) or exists(select 1 from public.links where cid=profiles.id and pid=auth.uid()));
create policy p_upd_self on public.profiles for update using (auth.uid()=id) with check (auth.uid()=id and role=(select role from public.profiles where id=auth.uid()) and blocked=(select blocked from public.profiles where id=auth.uid()));
create policy p_upd_admin on public.profiles for update using (public.is_admin());
create policy l_sel on public.links for select using (auth.uid()=cid or auth.uid()=pid or public.is_admin());

do $$ declare t text; begin
 foreach t in array array['meds','appts','media','contacts'] loop
  execute format('create policy %1$s_sel on public.%1$s for select using (public.can_see(pid))',t);
  execute format('create policy %1$s_ins on public.%1$s for insert with check (public.can_manage(pid))',t);
  execute format('create policy %1$s_upd on public.%1$s for update using (public.can_manage(pid))',t);
  execute format('create policy %1$s_del on public.%1$s for delete using (public.can_manage(pid))',t);
 end loop; end $$;
-- fixed contacts cannot be deleted
drop policy contacts_del on public.contacts;
create policy contacts_del on public.contacts for delete using (public.can_manage(pid) and not fixed);

create policy logs_sel on public.logs for select using (public.can_see(pid));
create policy logs_ins on public.logs for insert with check (auth.uid()=pid);
create policy logs_del on public.logs for delete using (auth.uid()=pid);
create policy scores_sel on public.scores for select using (public.can_see(pid));
create policy scores_ins on public.scores for insert with check (auth.uid()=pid);
create policy alerts_sel on public.alerts for select using (public.can_see(pid));
create policy alerts_ins on public.alerts for insert with check (auth.uid()=pid);
create policy alerts_upd on public.alerts for update using (exists(select 1 from public.links where pid=alerts.pid and cid=auth.uid()) or public.is_admin());
create policy act_sel on public.activity for select using (public.is_admin());
create policy tips_sel on public.tips for select using (auth.uid() is not null);
create policy tips_ins on public.tips for insert with check (public.is_admin());
create policy tips_del on public.tips for delete using (public.is_admin());
create policy push_all on public.push_subs for all using (auth.uid()=uid) with check (auth.uid()=uid);

insert into public.tips(text) values ('اشرب مياه كفاية خلال اليوم.'),('امشي 15 دقيقة يوميا لو الدكتور سمح.'),('نام بدري وفي مواعيد ثابتة.'),('كلّم حد من العيلة النهاردة.');

-- notifications -> push via edge function
create or replace function public.push_notify() returns trigger language plpgsql security definer set search_path=public,extensions as $$
begin
  perform net.http_post(url:='https://miaqhxmgclxiomurxomo.supabase.co/functions/v1/push', headers:=jsonb_build_object('Content-Type','application/json','x-push-secret','2c15c14168ae89bd267406292cadcaa3'),
    body:=jsonb_build_object('uid',new.uid,'title',new.title,'body',new.body));
  return new;
end $$;
create trigger notif_push after insert on public.notifications for each row execute function public.push_notify();

-- alert -> notify linked caregivers
create or replace function public.alert_notify() returns trigger language plpgsql security definer set search_path=public as $$
declare pn text;
begin
  if new.kind='reminder' then return new; end if;
  select name into pn from public.profiles where id=new.pid;
  insert into public.notifications(uid,title,body) select cid,case when new.kind='sos' then '🚨 طوارئ' else '⚠️ تنبيه' end,new.text from public.links where pid=new.pid;
  return new;
end $$;
create trigger alert_to_notif after insert on public.alerts for each row execute function public.alert_notify();

-- cron: reminders (patients) + missed doses (caregivers). Egypt time.
create or replace function public.run_reminders() returns void language plpgsql security definer set search_path=public as $$
declare cairo timestamp:=now() at time zone 'Africa/Cairo'; d text:=to_char(cairo,'YYYY-MM-DD'); cur int:=extract(hour from cairo)*60+extract(minute from cairo); r record; mins int;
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
end $$;
select cron.schedule('care-reminders','* * * * *','select public.run_reminders()');

alter publication supabase_realtime add table public.alerts, public.logs, public.meds, public.appts, public.links, public.media, public.scores, public.contacts, public.profiles;
