p = '/downloads/care2/t2.js'
s = open(p).read()
old = """  await ev(`(async()=>{try{const r=await navigator.serviceWorker.getRegistrations();for(const x of r)await x.unregister();}catch(e){};localStorage.clear();return 1})()`);
"""
if old in s:
    s = s.replace(old, "")
    open(p, 'w').write(s)
    print('removed sw-clear step')
else:
    print('anchor missing')
