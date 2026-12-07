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

