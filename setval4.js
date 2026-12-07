(async()=>{
  const src="import webpush from \"npm:web-push@3.6.7\";\nimport { createClient } from \"npm:@supabase/supabase-js@2\";\nconst sb = createClient(Deno.env.get(\"SUPABASE_URL\")!, Deno.env.get(\"SUPABASE_SERVICE_ROLE_KEY\")!);\nwebpush.setVapidDetails(\"mailto:kareemkekso1@gmail.com\", \"BIp-jGZqCt3g3EW7tpbOjVhJ_qzbOGxohF0zPSZv_PRxrgp9cWbZfy65LvJ1rzGiPNwQlwy1JH_34_8S5m46yPM\", \"MGM5l4Sz7N3Odxt_5jXkkgXdUcq2n8B9Xqfcqbrh7Es\");\nDeno.serve(async (req) => {\n  if (req.headers.get(\"x-push-secret\") !== \"2c15c14168ae89bd267406292cadcaa3\") return new Response(\"no\", { status: 401 });\n  const { uid, title, body } = await req.json();\n  const { data } = await sb.from(\"push_subs\").select(\"endpoint,sub\").eq(\"uid\", uid);\n  let sent = 0;\n  for (const r of data ?? []) {\n    try { await webpush.sendNotification(r.sub, JSON.stringify({ title, body }), { TTL: 3600 }); sent++; }\n    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from(\"push_subs\").delete().eq(\"endpoint\", r.endpoint); }\n  }\n  return new Response(JSON.stringify({ sent }), { headers: { \"Content-Type\": \"application/json\" } });\n});\n";
  if(typeof monaco==='undefined')return {err:'no monaco'};
  const es=monaco.editor.getEditors?monaco.editor.getEditors():[];
  const m=(es.length?es[es.length-1].getModel():null)||monaco.editor.getModels().slice(-1)[0];
  if(!m)return {err:'no model'};
  m.setValue(src);
  return {len:m.getValue().length, models:monaco.editor.getModels().length};
})()