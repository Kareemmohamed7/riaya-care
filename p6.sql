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
