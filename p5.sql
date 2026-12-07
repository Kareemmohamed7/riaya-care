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
