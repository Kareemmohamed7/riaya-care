#!/usr/bin/env python3
# Apply riaya-care schema + seed to Supabase Postgres directly (pooler).
import os, re, sys, json, secrets, string
import psycopg2

REF = "miaqhxmgclxiomurxomo"
HOST = "aws-0-eu-central-1.pooler.supabase.com"
USER = f"postgres.{REF}"
PWFILE = "/tmp/riaya_db.pw"
SCHEMA = "/downloads/care2/schema2.sql"

def split_sql(sql):
    out, buf, i, n = [], [], 0, len(sql)
    dollar = None
    in_s = False
    while i < n:
        c = sql[i]
        if dollar:
            if sql.startswith(dollar, i):
                buf.append(dollar); i += len(dollar); dollar = None; continue
            buf.append(c); i += 1; continue
        if in_s:
            buf.append(c)
            if c == "'":
                if i + 1 < n and sql[i+1] == "'":
                    buf.append("'"); i += 2; continue
                in_s = False
            i += 1; continue
        if c == "'":
            in_s = True; buf.append(c); i += 1; continue
        if c == '$':
            m = re.match(r'\$[A-Za-z_]*\$', sql[i:])
            if m:
                dollar = m.group(0); buf.append(dollar); i += len(dollar); continue
        if c == '-' and sql.startswith('--', i):
            j = sql.find('\n', i)
            if j == -1: j = n
            buf.append(sql[i:j]); i = j; continue
        if c == ';':
            stmt = ''.join(buf).strip()
            if stmt: out.append(stmt)
            buf = []; i += 1; continue
        buf.append(c); i += 1
    tail = ''.join(buf).strip()
    if tail: out.append(tail)
    return [s for s in out if re.sub(r'--[^\n]*', '', s).strip()]

def connect():
    pw = open(PWFILE).read().strip()
    return psycopg2.connect(host=HOST, port=5432, dbname="postgres", user=USER,
                            password=pw, sslmode="require", connect_timeout=20)

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "schema"
    conn = connect(); conn.autocommit = True
    cur = conn.cursor()
    if mode in ("schema", "all"):
        stmts = split_sql(open(SCHEMA, encoding="utf-8").read())
        print(f"schema: {len(stmts)} statements")
        errs = 0
        for idx, s in enumerate(stmts, 1):
            try:
                cur.execute(s)
            except Exception as e:
                errs += 1
                head = re.sub(r'\s+', ' ', s)[:110]
                print(f"  !! [{idx}] {type(e).__name__}: {str(e).splitlines()[0][:200]}")
                print(f"     stmt: {head}")
        print(f"schema done, errors={errs}")
    if mode in ("seed", "all"):
        seed(cur)
    if mode == "verify":
        verify(cur)
    conn.close()

def q(cur, sql, args=None):
    cur.execute(sql, args or ())
    return cur.fetchall()

def seed(cur):
    accts = [
        ("admin", "admin@riaya.app", "إدارة رعاية", 34, "01000000000"),
        ("patient", "fatma@riaya.app", "الحاجة فاطمة", 78, "01000000001"),
        ("caregiver", "mohamed@riaya.app", "محمد (ابن فاطمة)", 45, "01000000002"),
    ]
    ids = {}
    for role, email, name, age, phone in accts:
        pwf = f"/tmp/riaya_{role}.pw"
        if not os.path.exists(pwf):
            alpha = string.ascii_letters + string.digits + "!@#%"
            open(pwf, "w").write("".join(secrets.choice(alpha) for _ in range(16)))
        pw = open(pwf).read().strip()
        row = q(cur, "select id from auth.users where email=%s", (email,))
        if row:
            uid = row[0][0]
            q(cur, "update auth.users set encrypted_password=crypt(%s,gen_salt('bf')), email_confirmed_at=now(), updated_at=now() where id=%s", (pw, uid))
        else:
            uid = q(cur, """insert into auth.users
              (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,
               raw_app_meta_data,raw_user_meta_data,confirmation_token,recovery_token,email_change_token_new,email_change)
              values ('00000000-0000-0000-0000-000000000000',gen_random_uuid(),'authenticated','authenticated',%s,
               crypt(%s,gen_salt('bf')),now(),now(),now(),
               '{"provider":"email","providers":["email"]}'::jsonb,
               jsonb_build_object('role',%s,'name',%s,'age',%s,'phone',%s),'','','','')
              returning id""", (email, pw, role, name, str(age), phone))[0][0]
            q(cur, """insert into auth.identities (id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at)
              values (gen_random_uuid(),%s,%s,'email',jsonb_build_object('sub',%s::text,'email',%s),now(),now(),now())""",
              (uid, str(uid), str(uid), email))
        ids[role] = str(uid)
        print(f"user {role}: {email} id={uid}")
    # admin role + clear patient code
    q(cur, "update public.profiles set role='admin', code=null, name=%s where id=%s", ("إدارة رعاية", ids["admin"]))
    q(cur, "update public.profiles set name=%s, age=%s, phone=%s where id=%s", ("الحاجة فاطمة", 78, "01000000001", ids["patient"]))
    q(cur, "update public.profiles set name=%s, age=%s, phone=%s where id=%s", ("محمد (ابن فاطمة)", 45, "01000000002", ids["caregiver"]))
    q(cur, "insert into public.links(pid,cid) values(%s,%s) on conflict do nothing", (ids["patient"], ids["caregiver"]))
    # meds
    if not q(cur, "select 1 from public.meds where pid=%s", (ids["patient"],)):
        meds = [
            ("أملوديبين 5 مجم", "قرص واحد", ["08:00", "20:00"]),
            ("ميتفورمين 500", "قرص بعد الأكل", ["08:00", "14:00", "20:00"]),
            ("فيتامين د", "قطرة", ["10:00"]),
        ]
        for name, dose, times in meds:
            q(cur, "insert into public.meds(pid,name,dose,times) values(%s,%s,%s,%s)", (ids["patient"], name, dose, times))
    # appointments
    if not q(cur, "select 1 from public.appts where pid=%s", (ids["patient"],)):
        rows = q(cur, "select (now() at time zone 'Africa/Cairo')::date + 1, (now() at time zone 'Africa/Cairo')::date + 4")
        d1, d4 = rows[0]
        q(cur, "insert into public.appts(pid,title,date,time) values(%s,%s,%s,%s)", (ids["patient"], "دكتور القلب - د. أحمد سمير", d1.isoformat(), "11:00"))
        q(cur, "insert into public.appts(pid,title,date,time) values(%s,%s,%s,%s)", (ids["patient"], "تحليل دم صايم", d4.isoformat(), "09:00"))
    # contacts (fixed ones come from the trigger)
    if not q(cur, "select 1 from public.contacts where pid=%s and not fixed", (ids["patient"],)):
        q(cur, "insert into public.contacts(pid,name,phone,fixed) values(%s,%s,%s,false)", (ids["patient"], "محمد (الابن)", "01000000002"))
        q(cur, "insert into public.contacts(pid,name,phone,fixed) values(%s,%s,%s,false)", (ids["patient"], "د. أحمد سمير", "01000000003"))
    # a taken log for today so the caregiver dashboard shows data
    row = q(cur, "select id, times[1] from public.meds where pid=%s order by name limit 1", (ids["patient"],))
    if row:
        mid, t0 = row[0]
        d = q(cur, "select to_char(now() at time zone 'Africa/Cairo','YYYY-MM-DD')")[0][0]
        q(cur, """insert into public.logs(mid,pid,time,date,status,at) values(%s,%s,%s,%s,'taken',%s)
                  on conflict (mid,time,date) do nothing""", (mid, ids["patient"], t0, d, int(__import__('time').time()*1000)))
    # a couple of game scores
    if not q(cur, "select 1 from public.scores where pid=%s", (ids["patient"],)):
        t = int(__import__('time').time()*1000)
        q(cur, "insert into public.scores(pid,game,score,level,t) values(%s,'num',8,2,%s)", (ids["patient"], t))
        q(cur, "insert into public.scores(pid,game,score,level,t) values(%s,'word',6,1,%s)", (ids["patient"], t-86400000))
    # one demo photo (inline svg placeholder)
    if not q(cur, "select 1 from public.media where pid=%s", (ids["patient"],)):
        svg = ("data:image/svg+xml;base64," + __import__('base64').b64encode(
            ('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#1E7F74"/>'
             '<text x="300" y="210" font-size="42" fill="#fff" text-anchor="middle" font-family="sans-serif">عيلة فاطمة</text></svg>').encode()).decode())
        q(cur, "insert into public.media(pid,kind,src,label) values(%s,'image',%s,%s)", (ids["patient"], svg, "صورة العيلة"))
    # activity
    q(cur, "insert into public.activity(t,who,what) values(%s,%s,%s)", (int(__import__('time').time()*1000), "النظام", "تم تجهيز بيانات تجريبية"))
    print("seed done")
    verify(cur)

def verify(cur):
    tabs = q(cur, "select tablename from pg_tables where schemaname='public' order by 1")
    print("tables:", ", ".join(t[0] for t in tabs))
    print("policies:", q(cur, "select count(*) from pg_policies where schemaname='public'")[0][0])
    print("profiles:", q(cur, "select role,count(*) from public.profiles group by 1"))
    print("meds/appts/contacts/logs/media/scores:", [q(cur, f"select count(*) from public.{t}")[0][0] for t in ("meds","appts","contacts","logs","media","scores")])
    print("extensions:", [r[0] for r in q(cur, "select extname from pg_extension where extname in ('pg_cron','pg_net')")])
    try:
        print("cron:", q(cur, "select jobname,schedule from cron.job"))
    except Exception as e:
        print("cron err:", str(e).splitlines()[0][:120])
    try:
        print("realtime tables:", [r[0] for r in q(cur, "select tablename from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' order by 1")])
    except Exception as e:
        print("pub err:", str(e).splitlines()[0][:120])
    print("triggers:", [r[0] for r in q(cur, "select tgname from pg_trigger where not tgisinternal order by 1")])

if __name__ == "__main__":
    main()
