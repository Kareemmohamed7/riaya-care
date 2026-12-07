const cdp = require('/tmp/cdp.js');
const fs = require('fs');
const BASE = 'http://localhost:8080/index.html';
const out = [];
const ok = (n, v, extra) => { out.push((v ? 'PASS ' : 'FAIL ') + n + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); };

(async () => {
  const c = await cdp(); const { ev, sleep, errs } = c;
  await c.goto(BASE);
  const ready = async () => { for (let i = 0; i < 12; i++) { if ((await ev('typeof $')) === 'function') return true; await sleep(500); } return false; };
  await c.goto(BASE);
  if (!await ready()) { await c.goto(BASE); if (!await ready()) { await c.goto(BASE); await ready(); } }
  await sleep(500);
  if ((await ev('typeof $')) !== 'function') { console.log('PAGE NOT READY', await ev('document.body.innerText.slice(0,200)'), errs.slice(0,4)); }

  const login = async (email, pwf) => {
    const pw = fs.readFileSync(pwf, 'utf8').trim();
    await ev(`(()=>{if(document.getElementById('tl'))document.getElementById('tl').click();return 1})()`);
    await sleep(400);
    for (let i = 0; i < 20; i++) { if ((await ev(`!!document.getElementById('email')`)) === true) break; await sleep(400); }
    await ev(`(()=>{$('#email').value=${JSON.stringify(email)};$('#pass').value=${JSON.stringify(pw)};$('#go').click();return 1})()`);
    for (let i = 0; i < 12; i++) { await sleep(700); if (await ev('Store.uid?true:false')) break; }
    return await ev('({uid:Store.uid,err:document.getElementById("err")?document.getElementById("err").textContent:"",me:Store.me()?Store.me().name:null})');
  };
  const logout = async () => { await ev(`(async()=>{await Store.logout();location.hash='';location.reload();return 1})()`); await sleep(2000); };

  // ---------- patient ----------
  const p = await login('fatma@riaya.app', '/tmp/riaya_patient.pw');
  ok('patient login', !!p.uid, p);
  const ptxt = await ev('document.body.innerText');
  ok('patient home shows next med', ptxt.includes('الدواء القادم'));
  ok('patient name shown', ptxt.includes('فاطمة'));
  const sch = await ev('Store.schedule(Store.uid).length');
  ok('schedule rows from DB', sch >= 4, sch);
  ok('contacts loaded (3 fixed)', (await ev('Store.contacts(Store.uid).filter(c=>c.fixed).length')) >= 3);
  await c.shot('/tmp/v_home.png');

  // take a dose through the UI
  const takeBefore = await ev('Store.db.logs.length');
  await ev(`(()=>{const b=document.querySelector('[data-take]');if(b)b.click();return 1})()`);
  await sleep(1800);
  const takeAfter = await ev('Store.db.logs.length');
  ok('dose taken recorded', takeAfter > takeBefore, { takeBefore, takeAfter });
  ok('dose log persisted to db', (await ev(`Store.db.logs.some(l=>l.status==='taken')`)) === true);
  await c.shot('/tmp/v_taken.png');

  // add a med
  await ev(`location.hash='meds'`); await sleep(600);
  await ev(`(()=>{document.getElementById('addmed').click();return 1})()`); await sleep(300);
  await ev(`(()=>{mn.value='باراسيتامول';md.value='قرص';mt.value='21:30';msv.click();return 1})()`);
  await sleep(1800);
  ok('med added + synced', (await ev('Store.db.meds.some(m=>m.name==="باراسيتامول")')));
  // add appt
  await ev(`(()=>{document.getElementById('addap').click();return 1})()`); await sleep(300);
  await ev(`(()=>{at.value='دكتور عيون';ad.value='2027-02-10';asv.click();return 1})()`);
  await sleep(1500);
  ok('appt added + synced', (await ev('Store.db.appts.some(a=>a.title==="دكتور عيون")')));
  await c.shot('/tmp/v_meds.png');

  // chat bot
  await ev(`location.hash='chat'`); await sleep(600);
  await ev(`(()=>{ci.value='عايز اكل ايه';cs.click();return 1})()`); await sleep(1200);
  ok('bot food answer', (await ev('document.body.innerText')).includes('زبادي') || (await ev('document.body.innerText')).includes('اكل'));
  await ev(`(()=>{ci.value='عندي ألم في الصدر';cs.click();return 1})()`); await sleep(1500);
  ok('bot emergency answer', (await ev('document.body.innerText')).includes('123'));
  ok('emergency alert in db', (await ev(`Store.db.alerts.some(a=>a.kind==='sos'||a.kind==='emergency'||a.text.includes('صدر'))`)));
  await c.shot('/tmp/v_chat.png');

  // games
  await ev(`location.hash='games'`); await sleep(600);
  await ev(`(()=>{g1.click();return 1})()`); await sleep(300);
  const seq = await ev('window.__seq');
  await sleep(2300);
  await ev(`(()=>{gi.value='${seq}';gok.click();return 1})()`); await sleep(1200);
  ok('game score saved to db', (await ev('Store.db.scores.filter(s=>s.pid===Store.uid).length')) >= 1);
  await c.shot('/tmp/v_games.png');

  // SOS with location
  await ev(`(()=>{window.confirm=()=>true;navigator.geolocation.getCurrentPosition=(s)=>s({coords:{latitude:30.05,longitude:31.23}});return 1})()`);
  await ev(`location.hash='home'`); await sleep(700);
  await ev(`(()=>{document.getElementById('sos').click();return 1})()`); await sleep(2000);
  ok('sos alert with location in db', (await ev(`Store.db.alerts.some(a=>a.kind==='sos'&&a.loc&&a.loc.lat===30.05)`)));

  // reload persistence
  await c.goto(BASE); await sleep(2500);
  ok('session survives reload', (await ev('Store.uid?true:false')) === true);
  ok('med survives reload (server data)', (await ev('Store.db.meds.some(m=>m.name==="باراسيتامول")')));
  await logout();

  // ---------- caregiver ----------
  const cg = await login('mohamed@riaya.app', '/tmp/riaya_caregiver.pw');
  ok('caregiver login', !!cg.uid, cg);
  await sleep(1500);
  ok('caregiver linked to patient', (await ev('Store.me().patients.length')) === 1, await ev('Store.me().patients'));
  const cgtxt = await ev('document.body.innerText');
  ok('caregiver dashboard shows patient', cgtxt.includes('فاطمة'));
  ok('caregiver sees alerts', (await ev('Store.alertsFor(Store.me()).length')) >= 1, await ev('Store.alertsFor(Store.me()).length'));
  ok('caregiver sees meds', (await ev('Store.meds(Store.me().patients[0]).length')) >= 3);
  ok('caregiver sees location link', cgtxt.includes('maps') || cgtxt.includes('الموقع'));
  await c.shot('/tmp/v_cg.png');
  await ev(`location.hash='cgmeds'`); await sleep(700); await c.shot('/tmp/v_cgmeds.png');
  await logout();

  // ---------- admin ----------
  const ad = await login('admin@riaya.app', '/tmp/riaya_admin.pw');
  ok('admin login', !!ad.uid, ad);
  await sleep(1800);
  ok('admin sees all users', (await ev('Store.db.users.length')) >= 3, await ev('Store.db.users.length'));
  ok('admin role', (await ev('Store.me().role')) === 'admin');
  const adtxt = await ev('document.body.innerText');
  ok('admin stats page', adtxt.includes('إحصائيات') || adtxt.includes('مستخدم'));
  await c.shot('/tmp/v_admin.png');
  await ev(`location.hash='adusers'`); await sleep(800); await c.shot('/tmp/v_adusers.png');
  await ev(`location.hash='adlog'`); await sleep(800); await c.shot('/tmp/v_adlog.png');

  ok('no js errors', errs.length === 0, errs.slice(0, 4));
  console.log(out.join('\n'));
  console.log('\nFAILED:', out.filter(x => x.startsWith('FAIL')).length, '/', out.length);
  await c.close();
})().catch(e => { console.log(out.join('\n')); console.error('HARNESS ERROR', e); process.exit(1); });
