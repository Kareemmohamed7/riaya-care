const cdp = require('/tmp/cdp.js');
(async () => {
  const c = await cdp(); const { ev, sleep, errs } = c;
  const base = process.env.BASE || 'https://riaya-care-staging.surge.sh/index.html';
  await c.goto(base); await sleep(4000);
  console.log('url', await ev('location.href'));
  console.log('body', JSON.stringify((await ev('document.body.innerText')).slice(0, 300)));
  console.log('scripts', await ev('[...document.scripts].map(function(s){return s.src})'));
  console.log('typeof$', await ev('typeof $'));
  console.log('hasStore', await ev('typeof Store'));
  console.log('hasCFG', await ev('typeof CFG'));
  console.log('errs', errs.slice(0, 6));
  await c.close();
})();
