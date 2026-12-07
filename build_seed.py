#!/usr/bin/env python3
# Build seed.sql (demo accounts + data) and setval3.js, without printing passwords.
import json, os, secrets, string, base64

def pw_for(role):
    p = f"/tmp/riaya_{role}.pw"
    if not os.path.exists(p):
        alpha = string.ascii_letters + string.digits + "!@#%"
        open(p, "w").write("".join(secrets.choice(alpha) for _ in range(16)))
    return open(p).read().strip()

ACCTS = [
    ("admin", "admin@riaya.app", "إدارة رعاية", "34", "01000000000"),
    ("patient", "fatma@riaya.app", "الحاجة فاطمة", "78", "01000000001"),
    ("caregiver", "mohamed@riaya.app", "محمد (ابن فاطمة)", "45", "01000000002"),
]

svg = ("<svg xmlns='http://www.w3.org/2000/svg' width='600' height='400'><rect width='600' height='400' fill='%231E7F74'/>"
       "<text x='300' y='215' font-size='44' fill='%23fff' text-anchor='middle' font-family='sans-serif'>عيلة فاطمة</text></svg>")
media_src = "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()

parts = []
for role, email, name, age, phone in ACCTS:
    pw = pw_for(role)
    q = lambda s: s.replace("'", "''")
    var = {"admin": "v_aid", "patient": "v_pid", "caregiver": "v_cid"}[role]
    parts.append(f"""
  select id into {var} from auth.users where email='{email}';
  if {var} is null then
    {var} := gen_random_uuid();
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,
      raw_app_meta_data,raw_user_meta_data,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',{var},'authenticated','authenticated','{email}',
      crypt('{q(pw)}',gen_salt('bf')),now(),now(),now(),
      '{{"provider":"email","providers":["email"]}}'::jsonb,
      jsonb_build_object('role','{role}','name','{q(name)}','age','{age}','phone','{phone}'),'','','','');
    insert into auth.identities (id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),{var},{var}::text,'email',jsonb_build_object('sub',{var}::text,'email','{email}'),now(),now(),now());
  else
    update auth.users set encrypted_password=crypt('{q(pw)}',gen_salt('bf')), email_confirmed_at=now(), updated_at=now() where id={var};
  end if;
  insert into public.profiles(id,role,name,age,phone,email,code)
    values({var},'{role}','{q(name)}',{age},'{phone}','{email}',case when '{role}'='patient' then lpad((floor(random()*900000)+100000)::int::text,6,'0') else null end)
    on conflict (id) do update set role='{role}', name=excluded.name, age=excluded.age, phone=excluded.phone, email=excluded.email;""")

body = """-- riaya-care demo seed
do $seed$
declare v_uid uuid; v_aid uuid; v_pid uuid; v_cid uuid; v_mid uuid; v_t0 text; v_d text; v_dd date;
begin
""" + "".join(parts) + """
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
    insert into public.media(pid,kind,src,label) values (v_pid,'image',MEDIA_SRC,'صورة العيلة');
  end if;
  select m.id,m.times[1] into v_mid,v_t0 from public.meds m where m.pid=v_pid order by m.name limit 1;
  v_d := to_char(now() at time zone 'Africa/Cairo','YYYY-MM-DD');
  if v_mid is not null then
    insert into public.logs(mid,pid,time,date,status,at) values(v_mid,v_pid,v_t0,v_d,'taken',(extract(epoch from now())*1000)::bigint)
      on conflict (mid,time,date) do nothing;
  end if;
  insert into public.activity(t,who,what) values((extract(epoch from now())*1000)::bigint,'النظام','تم تجهيز بيانات تجريبية');
end $seed$;
""".replace("MEDIA_SRC", "'" + media_src.replace("'", "''") + "'")

open("/downloads/care2/seed.sql", "w", encoding="utf-8").write(body)
js = """(async()=>{
  const sql=%s;
  if(typeof monaco==='undefined')return {err:'no monaco'};
  const es=monaco.editor.getEditors?monaco.editor.getEditors():[];
  const m=(es.length?es[es.length-1].getModel():null)||monaco.editor.getModels().slice(-1)[0];
  if(!m)return {err:'no model'};
  m.setValue(sql);
  return {len:m.getValue().length};
})()""" % json.dumps(body)
open("/downloads/care2/setval3.js", "w", encoding="utf-8").write(js)
print("seed.sql", len(body), "setval3.js", len(js))
