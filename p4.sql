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
