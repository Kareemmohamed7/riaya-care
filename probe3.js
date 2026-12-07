const cdp = require('/tmp/cdp.js');
(async () => {
  const c = await cdp(); const { ev, sleep, errs } = c;
  const base = process.env.BASE || 'https://riaya-care-staging.surge.sh/index.html';
  await c.goto(base);
  console.log('1 url', await ev('location.href'), 'typeof$', await ev('typeof $'));
  await ev(`(async()=>{try{const r=await navigator.serviceWorker.getRegistrations();for(const x of r)await x.unregister();}catch(e){};localStorage.clear();return 1})()`);
  console.log('2 after sw/clear, typeof$', await ev('typeof $'));
  await c.goto(base);
  for (let i = 0; i < 10; i++) {
    const t = await ev('typeof $');
    console.log('  loop', i, t, (await ev('location.href')));
    if (t === 'function') break;
    await sleep(700);
  }
  console.log('3 body', (await ev('document.body.innerText')).slice(0,150).replace(/\n/g,'|'));
  console.log('errs', errs.slice(0,5));
  await c.close();
})();
