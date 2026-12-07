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

