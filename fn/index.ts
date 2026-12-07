import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails("mailto:kareemkekso1@gmail.com", "BIp-jGZqCt3g3EW7tpbOjVhJ_qzbOGxohF0zPSZv_PRxrgp9cWbZfy65LvJ1rzGiPNwQlwy1JH_34_8S5m46yPM", "MGM5l4Sz7N3Odxt_5jXkkgXdUcq2n8B9Xqfcqbrh7Es");
Deno.serve(async (req) => {
  if (req.headers.get("x-push-secret") !== "2c15c14168ae89bd267406292cadcaa3") return new Response("no", { status: 401 });
  const { uid, title, body } = await req.json();
  const { data } = await sb.from("push_subs").select("endpoint,sub").eq("uid", uid);
  let sent = 0;
  for (const r of data ?? []) {
    try { await webpush.sendNotification(r.sub, JSON.stringify({ title, body }), { TTL: 3600 }); sent++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", r.endpoint); }
  }
  return new Response(JSON.stringify({ sent }), { headers: { "Content-Type": "application/json" } });
});
