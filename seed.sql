-- riaya-care demo seed
do $seed$
declare v_uid uuid; v_aid uuid; v_pid uuid; v_cid uuid; v_mid uuid; v_t0 text; v_d text; v_dd date;
begin

  select id into v_aid from auth.users where email='admin@riaya.app';
  if v_aid is null then
    v_aid := gen_random_uuid();
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,
      raw_app_meta_data,raw_user_meta_data,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',v_aid,'authenticated','authenticated','admin@riaya.app',
      crypt('oaIWlFgF#BywxtyW',gen_salt('bf')),now(),now(),now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('role','admin','name','إدارة رعاية','age','34','phone','01000000000'),'','','','');
    insert into auth.identities (id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),v_aid,v_aid::text,'email',jsonb_build_object('sub',v_aid::text,'email','admin@riaya.app'),now(),now(),now());
  else
    update auth.users set encrypted_password=crypt('oaIWlFgF#BywxtyW',gen_salt('bf')), email_confirmed_at=now(), updated_at=now() where id=v_aid;
  end if;
  insert into public.profiles(id,role,name,age,phone,email,code)
    values(v_aid,'admin','إدارة رعاية',34,'01000000000','admin@riaya.app',case when 'admin'='patient' then lpad((floor(random()*900000)+100000)::int::text,6,'0') else null end)
    on conflict (id) do update set role='admin', name=excluded.name, age=excluded.age, phone=excluded.phone, email=excluded.email;
  select id into v_pid from auth.users where email='fatma@riaya.app';
  if v_pid is null then
    v_pid := gen_random_uuid();
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,
      raw_app_meta_data,raw_user_meta_data,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',v_pid,'authenticated','authenticated','fatma@riaya.app',
      crypt('rm4GXa68qtNAwvRr',gen_salt('bf')),now(),now(),now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('role','patient','name','الحاجة فاطمة','age','78','phone','01000000001'),'','','','');
    insert into auth.identities (id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),v_pid,v_pid::text,'email',jsonb_build_object('sub',v_pid::text,'email','fatma@riaya.app'),now(),now(),now());
  else
    update auth.users set encrypted_password=crypt('rm4GXa68qtNAwvRr',gen_salt('bf')), email_confirmed_at=now(), updated_at=now() where id=v_pid;
  end if;
  insert into public.profiles(id,role,name,age,phone,email,code)
    values(v_pid,'patient','الحاجة فاطمة',78,'01000000001','fatma@riaya.app',case when 'patient'='patient' then lpad((floor(random()*900000)+100000)::int::text,6,'0') else null end)
    on conflict (id) do update set role='patient', name=excluded.name, age=excluded.age, phone=excluded.phone, email=excluded.email;
  select id into v_cid from auth.users where email='mohamed@riaya.app';
  if v_cid is null then
    v_cid := gen_random_uuid();
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,
      raw_app_meta_data,raw_user_meta_data,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',v_cid,'authenticated','authenticated','mohamed@riaya.app',
      crypt('EjWPnxTK8qWOl54o',gen_salt('bf')),now(),now(),now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('role','caregiver','name','محمد (ابن فاطمة)','age','45','phone','01000000002'),'','','','');
    insert into auth.identities (id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),v_cid,v_cid::text,'email',jsonb_build_object('sub',v_cid::text,'email','mohamed@riaya.app'),now(),now(),now());
  else
    update auth.users set encrypted_password=crypt('EjWPnxTK8qWOl54o',gen_salt('bf')), email_confirmed_at=now(), updated_at=now() where id=v_cid;
  end if;
  insert into public.profiles(id,role,name,age,phone,email,code)
    values(v_cid,'caregiver','محمد (ابن فاطمة)',45,'01000000002','mohamed@riaya.app',case when 'caregiver'='patient' then lpad((floor(random()*900000)+100000)::int::text,6,'0') else null end)
    on conflict (id) do update set role='caregiver', name=excluded.name, age=excluded.age, phone=excluded.phone, email=excluded.email;
  update public.profiles set code=null where id=v_aid;
  insert into public.links(pid,cid) values(v_pid,v_cid) on conflict do nothing;
  if not exists(select 1 from public.meds m where m.pid=v_pid) then
    insert into public.meds(pid,name,dose,times) values
      (v_pid,'أملوديبين 5 مجم','قرص واحد',array['08:00','20:00']),
      (v_pid,'ميتفورمين 500','قرص بعد الأكل',array['08:00','14:00','20:00']),
      (v_pid,'فيتامين د','قطرة',array['10:00']);
  end if;
  v_dd := (now() at time zone 'Africa/Cairo')::date;
  if not exists(select 1 from public.appts a where a.pid=v_pid) then
    insert into public.appts(pid,title,date,time) values
      (v_pid,'دكتور القلب - د. أحمد سمير',(v_dd+1)::text,'11:00'),
      (v_pid,'تحليل دم صايم',(v_dd+4)::text,'09:00');
  end if;
  if not exists(select 1 from public.contacts c where c.pid=v_pid and not c.fixed) then
    insert into public.contacts(pid,name,phone,fixed) values
      (v_pid,'محمد (الابن)','01000000002',false),(v_pid,'د. أحمد سمير','01000000003',false);
  end if;
  if not exists(select 1 from public.contacts c where c.pid=v_pid and c.fixed) then
    insert into public.contacts(pid,name,phone,fixed) values
      (v_pid,'الإسعاف','123',true),(v_pid,'الشرطة','122',true),(v_pid,'المطافئ','180',true);
  end if;
  if not exists(select 1 from public.scores s where s.pid=v_pid) then
    insert into public.scores(pid,game,score,level,t) values
      (v_pid,'num',8,2,(extract(epoch from now())*1000)::bigint),
      (v_pid,'word',6,1,(extract(epoch from now())*1000)::bigint-86400000);
  end if;
  if not exists(select 1 from public.media md where md.pid=v_pid) then
    insert into public.media(pid,kind,src,label) values (v_pid,'image','data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPSc2MDAnIGhlaWdodD0nNDAwJz48cmVjdCB3aWR0aD0nNjAwJyBoZWlnaHQ9JzQwMCcgZmlsbD0nJTIzMUU3Rjc0Jy8+PHRleHQgeD0nMzAwJyB5PScyMTUnIGZvbnQtc2l6ZT0nNDQnIGZpbGw9JyUyM2ZmZicgdGV4dC1hbmNob3I9J21pZGRsZScgZm9udC1mYW1pbHk9J3NhbnMtc2VyaWYnPti52YrZhNipINmB2KfYt9mF2Kk8L3RleHQ+PC9zdmc+','صورة العيلة');
  end if;
  select m.id,m.times[1] into v_mid,v_t0 from public.meds m where m.pid=v_pid order by m.name limit 1;
  v_d := to_char(now() at time zone 'Africa/Cairo','YYYY-MM-DD');
  if v_mid is not null then
    insert into public.logs(mid,pid,time,date,status,at) values(v_mid,v_pid,v_t0,v_d,'taken',(extract(epoch from now())*1000)::bigint)
      on conflict (mid,time,date) do nothing;
  end if;
  insert into public.activity(t,who,what) values((extract(epoch from now())*1000)::bigint,'النظام','تم تجهيز بيانات تجريبية');
end $seed$;
