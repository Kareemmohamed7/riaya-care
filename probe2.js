const cdp = require('/tmp/cdp.js');
(async () => {
  const c = await cdp(); const { ev, sleep, errs } = c;
  const base = process.env.BASE || 'https://riaya-care-staging.surge.sh/index.html';
  await c.goto(base);
  for (let i = 0; i < 24; i++) { if (await ev('typeof $')) break; await sleep(500); }
  console.log('A', await ev('[typeof $, typeof window.$]'));
  await ev(`(()=>{if(document.getElementById('tl'))document.getElementById('tl').click();return 1})()`);
  await sleep(800);
  console.log('B', await ev('[typeof $, typeof window.$, !!document.getElementById("email"), !!document.getElementById("tl")]'));
  console.log('body', (await ev('document.body.innerText')).slice(0,120).replace(/\n/g,'|'));
  console.log('errs', errs.slice(0,4));
  await c.close();
})();
