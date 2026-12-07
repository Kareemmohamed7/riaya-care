(async()=>{
  const sql="grant usage on schema public to anon, authenticated;\ngrant all on all tables in schema public to anon, authenticated;\ngrant all on all sequences in schema public to anon, authenticated;\nalter default privileges in schema public grant all on tables to anon, authenticated;\nalter default privileges in schema public grant all on sequences to anon, authenticated;\ngrant execute on all functions in schema public to anon, authenticated;\n";
  if(typeof monaco==='undefined')return {err:'no monaco'};
  const es=monaco.editor.getEditors?monaco.editor.getEditors():[];
  const m=(es.length?es[es.length-1].getModel():null)||monaco.editor.getModels().slice(-1)[0];
  if(!m)return {err:'no model'};
  m.setValue(sql);
  return {len:m.getValue().length};
})()