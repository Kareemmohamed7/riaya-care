p = '/downloads/care2/t2.js'
s = open(p).read()
old = """  await c.goto(BASE);
  for (let i = 0; i < 24; i++) { if ((await ev('typeof $')) === 'function') break; await sleep(500); }
  await sleep(500);"""
new = """  const ready = async () => { for (let i = 0; i < 12; i++) { if ((await ev('typeof $')) === 'function') return true; await sleep(500); } return false; };
  await c.goto(BASE);
  if (!await ready()) { await c.goto(BASE); if (!await ready()) { await c.goto(BASE); await ready(); } }
  await sleep(500);
  if ((await ev('typeof $')) !== 'function') { console.log('PAGE NOT READY', await ev('document.body.innerText.slice(0,200)'), errs.slice(0,4)); }"""
if old in s:
    s = s.replace(old, new)
    open(p, 'w').write(s)
    print('patched')
else:
    print('anchor missing')
