const PT=[['home','الرئيسية','🏠'],['meds','الأدوية','💊'],['games','ألعاب','🧠'],['chat','المساعد','💬'],['family','العائلة','🖼️'],['me','أنا','👤']];
const CT=[['cg','المتابعة','📋'],['cgmeds','الأدوية','💊'],['cglink','المرضى','👥'],['me','أنا','👤']];
const AT=[['ad','الإحصائيات','📊'],['adusers','المستخدمين','👥'],['adlog','النشاط','📜'],['adcontent','المحتوى','📝'],['me','أنا','👤']];
let selPid=null,chatLog=[];
const app=()=>$('#app');
function stateTag(s){return {taken:['#2F855A','✅ تم'],skipped:['#718096','تخطى'],missed:['#C53030','❌ فاتت'],pending:['#D69E2E','⏳ جاي']}[s]}
function schedHTML(pid,actions){
  const sc=Store.schedule(pid);if(!sc.length)return '<div class="cd s">مفيش أدوية متسجلة.</div>';
  return sc.map(x=>{const [c,t]=stateTag(x.state);
    return `<div class="cd"><div class="row"><div><b>${esc(x.med.name)}</b> <span class="s">${esc(x.med.dose||'')}</span><div class="s">الساعة ${x.time}</div></div><span class="tag" style="background:${c}">${t}</span></div>
    ${actions&&x.state!=='taken'?`<button class="ok" data-take="${x.med.id}|${x.time}">✅ أخدت الدواء</button>`:''}</div>`}).join('')}
function bindTake(me){document.querySelectorAll('[data-take]').forEach(b=>b.onclick=()=>{const[m,t]=b.dataset.take.split('|');Store.medLog(m,t,'taken',me.name);toast('تمام، اتسجل');route()})}
function adherence(pid){const s=Store.schedule(pid).filter(x=>x.state!=='pending');if(!s.length)return 0;return Math.round(100*s.filter(x=>x.state==='taken').length/s.length)}
function locLink(l){return `https://www.google.com/maps?q=${l.lat},${l.lon}`}
function getLoc(){return new Promise(res=>{if(!navigator.geolocation)return res(null);navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lon:p.coords.longitude}),()=>res(null),{timeout:8000})})}

// ---------- Auth ----------
function authView(mode){
  const reg=mode==='reg';
  app().innerHTML=page('رعاية','مساعد كبار السن',`<div class="bd">
  <div class="g2"><button class="${reg?'gray':''}" id="tl">دخول</button><button class="${reg?'':'gray'}" id="tr">حساب جديد</button></div>
  ${reg?`<label>نوع الحساب</label><select id="role"><option value="patient">مريض (كبير سن)</option><option value="caregiver">مقدم رعاية</option></select>
  <label>الاسم</label><input id="name"><label>السن</label><input id="age" inputmode="numeric"><label>رقم الهاتف</label><input id="phone" inputmode="tel">`:''}
  <label>البريد الإلكتروني</label><input id="email" type="email" autocomplete="username">
  <label>كلمة المرور</label><input id="pass" type="password" autocomplete="${reg?'new-password':'current-password'}">
  <div id="err" class="s" style="color:#C53030;min-height:1.4em"></div>
  <button id="go">${reg?'إنشاء حساب':'دخول'}</button>
  ${reg?'<div class="cd s">بتسجيلك بتوافق إن بياناتك الصحية تتخزن لمتابعتك وإن مقدم الرعاية المربوط بيك يشوفها.</div>':''}
  ${(!reg&&typeof CFG!=='undefined'&&CFG.demo)?'<div class="cd"><b>دخول سريع للتجربة</b><div class="g2"><button class="sm blue" data-demo="patient">مريض</button><button class="sm blue" data-demo="caregiver">مقدم رعاية</button><button class="sm blue" data-demo="admin">مدير</button></div><div class="s">بيانات تجريبية فقط</div></div>':''}
</div>`,null);
  $('#tl').onclick=()=>authView('login');$('#tr').onclick=()=>authView('reg');
  document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>{const d=CFG.demo[b.dataset.demo];if(!d)return;$('#email').value=d[0];$('#pass').value=d[1];$('#go').click()});
  $('#go').onclick=async()=>{$('#go').disabled=true;$('#err').textContent='';const e=reg?await Store.register({role:$('#role').value,name:$('#name').value,age:$('#age').value,phone:$('#phone').value,email:$('#email').value,pass:$('#pass').value}):await Store.login($('#email').value,$('#pass').value);
    $('#go').disabled=false;if(e)$('#err').textContent=e;else{location.hash='';route()}};
}
// ---------- Patient ----------
function patientView(me,r){
  const T=PT;let html='',sub='';
  if(r==='home'){
    const next=Store.schedule(me.id).find(x=>x.state==='pending'),ap=Store.appts(me.id).find(a=>a.date>=Store.today());
    html=`<div class="bd"><div class="cd ${next?'warn':''}"><b>💊 الدواء القادم</b><div>${next?esc(next.med.name)+' - الساعة '+next.time:'مفيش أدوية جاية النهاردة'}</div></div>
    ${next?`<button class="ok" data-take="${next.med.id}|${next.time}">✅ أخدت الدواء</button>`:''}
    <div class="cd"><b>📅 موعد الدكتور</b><div>${ap?esc(ap.title)+' - '+ap.date+' '+ap.time:'مفيش مواعيد'}</div></div>
    <button class="sos" id="sos">SOS<br><span style="font-size:.5em">طوارئ</span></button>
    <div class="g2"><button class="tile" onclick="location.hash='games'"><span class="i">🧠</span>ألعاب</button><button class="tile" onclick="location.hash='chat'"><span class="i">💬</span>المساعد</button>
    <button class="tile" onclick="location.hash='family'"><span class="i">🖼️</span>العائلة</button><button class="tile" onclick="location.hash='me'"><span class="i">📞</span>أرقام الطوارئ</button></div></div>`;
    sub='أهلا '+esc(me.name);
  }else if(r==='meds'){
    const ap=Store.appts(me.id);
    html=`<div class="bd"><h3>أدوية النهاردة</h3>${schedHTML(me.id,true)}<button class="blue" id="addmed">+ إضافة دواء</button><div id="medform"></div>
    <h3>مواعيد الدكتور</h3>${ap.map(a=>`<div class="cd row"><div>${esc(a.title)}<div class="s">${a.date} ${a.time}</div></div><button class="sm red" data-da="${a.id}">حذف</button></div>`).join('')||'<div class="cd s">مفيش مواعيد</div>'}
    <button class="blue" id="addap">+ إضافة موعد دكتور</button><div id="apform"></div></div>`;
  }else if(r==='games'){
    const sc=Store.scores(me.id),best=g=>Math.max(0,...sc.filter(s=>s.game===g).map(s=>s.score));
    html=`<div class="bd"><div class="g2"><button id="g1">🔢 ترتيب الأرقام<br><span class="s" style="color:#fff">أفضل: ${best('num')}</span></button><button id="g2" class="blue">🔤 تذكر الكلمات<br><span class="s" style="color:#fff">أفضل: ${best('word')}</span></button></div><div id="gbox"></div>
    <div class="cd good"><b>📈 آخر نتايجك</b>${sc.slice(-5).reverse().map(s=>`<div class="s">${s.game==='num'?'أرقام':'كلمات'}: ${s.score} - ${fmtT(s.t)}</div>`).join('')||'<div class="s">لسه مالعبتش</div>'}</div></div>`;
  }else if(r==='chat'){
    html=`<div class="bd"><div id="chat" style="min-height:300px">${chatLog.map(m=>`<div class="msg ${m.r}">${esc(m.t)}</div>`).join('')||'<div class="msg a">أهلا! اسألني عن الأكل أو النوم أو الصحة، أو احكيلي لو حاسس بحاجة.</div>'}</div>
    <input id="ci" placeholder="اكتب سؤالك هنا"><div class="g2"><button id="cs">إرسال</button><button class="blue" id="cm">🎤 اتكلم</button></div>
    <div class="s">⚠️ معلومات عامة فقط، مش بديل عن الدكتور. في الطوارئ اتصل 123.</div></div>`;
  }else if(r==='family'){
    const ms=Store.media(me.id);
    html=`<div class="bd"><div class="cd s">ضيف صور وفيديوهات قصيرة (أقل من 2.5 ميجا) للعيلة عشان تفتكرهم.</div>
    <label>اسم الشخص أو المناسبة</label><input id="ml"><input id="mf" type="file" accept="image/*,video/*"><button id="madd">إضافة</button>
    ${ms.map(m=>`<div class="cd">${m.kind==='video'?`<video class="pic" controls src="${m.src}"></video>`:`<img class="pic" src="${m.src}">`}<div class="row"><b>${esc(m.label)}</b><span><button class="sm blue" data-say="${esc(m.label)}">🔊</button><button class="sm red" data-dm="${m.id}">حذف</button></span></div></div>`).join('')||'<div class="cd s">مفيش صور لسه</div>'}</div>`;
  }else{ return commonMe(me,T) }
  app().innerHTML=page({home:'الرئيسية',meds:'الأدوية والمواعيد',games:'ألعاب الذاكرة',chat:'المساعد الصحي',family:'العائلة والصور'}[r]||'',sub,html,'patient',T,r);
  bindPatient(me,r);
}
function bindPatient(me,r){
  bindTake(me);
  if($('#sos'))$('#sos').onclick=()=>sos(me);
  if(r==='meds'){
    $('#addmed').onclick=()=>{$('#medform').innerHTML=`<div class="cd"><label>اسم الدواء</label><input id="mn"><label>الجرعة</label><input id="md"><label>المواعيد (مثال: 08:00 , 20:00)</label><input id="mt" value="08:00"><button id="msv">حفظ</button></div>`;
      $('#msv').onclick=()=>{const t=$('#mt').value.split(/[,،\s]+/).filter(x=>/^\d{1,2}:\d{2}$/.test(x)).map(x=>x.padStart(5,'0'));if(!$('#mn').value.trim()||!t.length)return toast('اكتب الاسم والمواعيد بصيغة 08:00');Store.addMed(me.id,$('#mn').value.trim(),$('#md').value,t,me.name);route()}};
    $('#addap').onclick=()=>{$('#apform').innerHTML=`<div class="cd"><label>العنوان</label><input id="at"><label>التاريخ</label><input id="ad" type="date"><label>الساعة</label><input id="atm" type="time"><button id="asv">حفظ</button></div>`;
      $('#asv').onclick=()=>{if(!$('#at').value||!$('#ad').value)return toast('كمّل البيانات');Store.addAppt(me.id,$('#at').value,$('#ad').value,$('#atm').value||'09:00',me.name);route()}};
    document.querySelectorAll('[data-da]').forEach(b=>b.onclick=()=>{Store.delAppt(b.dataset.da);route()});
  }
  if(r==='games'){const done=g=>(s,l)=>{Store.addScore(me.id,g,s,l);Store.log(me.name,'لعب '+(g==='num'?'الأرقام':'الكلمات')+' نتيجة '+s)};
    $('#g1').onclick=()=>Games.numStart($('#gbox'),done('num'));$('#g2').onclick=()=>Games.wordStart($('#gbox'),done('word'))}
  if(r==='chat'){
    const send=async t=>{if(!t.trim())return;chatLog.push({r:'u',t});const a=await Bot.ask(t);chatLog.push({r:'a',t:a.text});
      if(a.emergency){Store.alert(me.id,'chat','كتب رسالة طارئة في الشات: '+t.slice(0,80));Store.log(me.name,'رسالة طارئة في الشات')}
      speak(a.text);route()};
    $('#cs').onclick=()=>send($('#ci').value);$('#ci').onkeydown=e=>{if(e.key==='Enter')send($('#ci').value)};
    $('#cm').onclick=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return toast('الجهاز ده مش بيدعم الصوت، اكتب');const s=new SR();s.lang='ar-EG';s.onresult=e=>send(e.results[0][0].transcript);s.start()}}
  if(r==='family'){
    $('#madd').onclick=async()=>{const f=$('#mf').files[0];if(!f||!$('#ml').value.trim())return toast('اختار ملف واكتب الاسم');
      try{Store.addMedia(me.id,f.type.startsWith('video/')?'video':'image',await fileToData(f),$('#ml').value.trim());route()}catch(e){toast(e)}};
    document.querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>{Store.delMedia(b.dataset.dm);route()});
    document.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>speak('ده '+b.dataset.say))}
}
async function sos(me){
  if(!confirm('تبعت تنبيه طوارئ لمقدم الرعاية؟'))return;
  const l=await getLoc();if(l)Store.setLoc(me.id,l.lat,l.lon);
  Store.alert(me.id,'sos','🚨 '+me.name+' ضغط زرار الطوارئ',l);Store.log(me.name,'SOS');
  toast('اتبعت التنبيه لمقدم الرعاية'+(l?' مع مكانك':'')+'. لو خطر اتصل 123');speak('تم إرسال تنبيه الطوارئ');route()}

// ---------- Common (me) ----------
function commonMe(me,T){
  const role=me.role,s=Store.db.settings;
  let extra='';
  if(role==='patient'){
    const cs=Store.contacts(me.id);
    extra=`<h3>📞 أرقام الطوارئ</h3>${cs.map(c=>`<div class="cd row"><div><b>${esc(c.name)}</b><div class="s">${esc(c.phone)}</div></div><span><a class="bt sm" style="display:inline-block;background:#C53030" href="tel:${esc(c.phone)}">اتصل</a>${c.fixed?'':`<button class="sm gray" data-dc="${c.id}">حذف</button>`}</span></div>`).join('')}
    <div class="cd"><label>إضافة رقم</label><input id="cn" placeholder="الاسم"><input id="cp" inputmode="tel" placeholder="الرقم"><button id="cadd" class="blue">إضافة</button></div>
    <div class="cd good"><b>كود الربط مع مقدم الرعاية</b><div class="num">${me.code}</div><div class="s">اديه لمقدم الرعاية عشان يتابعك.</div></div>
    <button id="locb" class="blue">📍 تحديث مكاني</button>${me.loc?`<div class="s">آخر مكان: ${fmtT(me.loc.t)}</div>`:''}`}
  const html=`<div class="bd"><div class="cd"><b>${esc(me.name)}</b><div class="s">${esc(me.email)} - ${esc(me.phone)}</div></div>${extra}
  <h3>⚙️ الإعدادات</h3><div class="cd"><label>حجم الخط</label><div class="g2"><button class="gray" id="fm">أصغر -</button><button class="gray" id="fp">أكبر +</button></div>
  <label><input type="checkbox" id="vc" style="width:auto" ${s.voice?'checked':''}> قراءة التنبيهات بصوت عالي</label></div>
  <button class="blue" id="pushb">🔔 تفعيل الإشعارات على الجهاز ده</button><button class="gray" id="exp">نسخة احتياطية (تحميل)</button><button class="red" id="out">تسجيل خروج</button>
  <div class="s">بياناتك محفوظة على السيرفر ومحمية بحسابك.</div></div>`;
  app().innerHTML=page('أنا','',html,role,T,'me');
  $('#fm').onclick=()=>fs(-2);$('#fp').onclick=()=>fs(2);$('#vc').onchange=e=>{s.voice=e.target.checked;Store.save()};
  $('#pushb').onclick=async()=>{const e=await Store.enablePush();toast(e||'تم تفعيل الإشعارات')};
  $('#out').onclick=async()=>{await Store.logout();location.hash='';route()};
  $('#exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Store.exportData()],{type:'application/json'}));a.download='care-backup.json';a.click()};
  if(role==='patient'){
    if($('#cadd'))$('#cadd').onclick=()=>{if(!$('#cn').value.trim()||!$('#cp').value.trim())return toast('اكتب الاسم والرقم');Store.addContact(me.id,$('#cn').value.trim(),$('#cp').value.trim());route()};
    document.querySelectorAll('[data-dc]').forEach(b=>b.onclick=()=>{Store.delContact(b.dataset.dc);route()});
    $('#locb').onclick=async()=>{const l=await getLoc();if(l){Store.setLoc(me.id,l.lat,l.lon);toast('اتحدّث مكانك');route()}else toast('مقدرتش أحدد المكان، فعّل الموقع')}}
}
function fs(d){const s=Store.db.settings;s.fs=Math.min(30,Math.max(14,s.fs+d));Store.save();document.documentElement.style.setProperty('--fs',s.fs+'px');toast('حجم الخط '+s.fs)}

// ---------- Caregiver ----------
function caregiverView(me,r){
  if(r==='me')return commonMe(me,CT);
  const ps=Store.patientsOf(me);if(!selPid||!ps.find(p=>p.id===selPid))selPid=ps[0]?.id||null;
  const p=Store.user(selPid);
  const sel=ps.length>1?`<select id="sp">${ps.map(x=>`<option value="${x.id}" ${x.id===selPid?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`:'';
  let html='';
  if(r==='cglink'){
    html=`<div class="bd"><div class="cd"><label>كود المريض (6 أرقام)</label><input id="lc" inputmode="numeric"><button id="lb">ربط</button></div>
    ${ps.map(x=>`<div class="cd"><b>${esc(x.name)}</b><div class="s">${esc(x.phone)} - السن ${x.age}</div><a class="bt sm" style="background:#C53030" href="tel:${esc(x.phone)}">اتصل</a></div>`).join('')||'<div class="cd s">مفيش مرضى مربوطين.</div>'}</div>`;
  }else if(!p){html=`<div class="bd"><div class="cd">اربط مريض الأول من تبويب "المرضى".</div></div>`}
  else if(r==='cgmeds'){
    html=`<div class="bd">${sel}<h3>أدوية ${esc(p.name)}</h3>${Store.meds(p.id).map(m=>`<div class="cd row"><div><b>${esc(m.name)}</b> <span class="s">${esc(m.dose||'')}</span><div class="s">${m.times.join(' - ')}</div></div><button class="sm red" data-dd="${m.id}">حذف</button></div>`).join('')||'<div class="cd s">مفيش</div>'}
    <div class="cd"><label>إضافة دواء</label><input id="mn" placeholder="الاسم"><input id="md" placeholder="الجرعة"><input id="mt" value="08:00" placeholder="08:00 , 20:00"><button id="msv">حفظ</button></div>
    <h3>المواعيد</h3>${Store.appts(p.id).map(a=>`<div class="cd row"><div>${esc(a.title)}<div class="s">${a.date} ${a.time}</div></div><button class="sm red" data-da="${a.id}">حذف</button></div>`).join('')||'<div class="cd s">مفيش</div>'}
    <div class="cd"><label>إضافة موعد</label><input id="at" placeholder="العنوان"><input id="ad" type="date"><input id="atm" type="time"><button id="asv">حفظ</button></div></div>`;
  }else{
    const al=Store.alertsFor(me),sc=Store.scores(p.id);
    html=`${al.some(a=>!a.seen)?`<div class="alertbar">🚨 عندك ${al.filter(a=>!a.seen).length} تنبيه جديد</div>`:''}<div class="bd">${sel}
    <div class="cd"><b>المريض: ${esc(p.name)}</b><div class="s">${esc(p.phone)}</div><a class="bt sm" style="background:#C53030" href="tel:${esc(p.phone)}">📞 اتصل</a></div>
    ${al.filter(a=>a.pid===p.id).slice(0,5).map(a=>`<div class="cd ${a.seen?'':'bad'}"><b>${esc(a.text)}</b><div class="s">${fmtT(a.t)}</div>${a.loc?`<a href="${locLink(a.loc)}" target="_blank">📍 فتح المكان على الخريطة</a>`:''}${a.seen?'':`<button class="sm gray" data-seen="${a.id}">تم</button>`}</div>`).join('')}
    <div class="cd good"><b>💊 الالتزام بالأدوية اليوم: ${adherence(p.id)}%</b><div class="bar"><i style="width:${adherence(p.id)}%"></i></div></div>
    ${schedHTML(p.id,false)}
    <div class="cd"><b>🧠 نتايج الألعاب</b>${sc.slice(-5).reverse().map(s=>`<div class="s">${s.game==='num'?'أرقام':'كلمات'}: ${s.score} - ${fmtT(s.t)}</div>`).join('')||'<div class="s">لسه مفيش</div>'}</div>
    <div class="cd"><b>📍 المكان</b>${p.loc?`<div class="s">آخر تحديث ${fmtT(p.loc.t)}</div><a href="${locLink(p.loc)}" target="_blank">فتح على الخريطة</a>`:'<div class="s">المريض لسه مشارك مكانه</div>'}</div></div>`;
  }
  app().innerHTML=page({cg:'لوحة المتابعة',cgmeds:'الأدوية والمواعيد',cglink:'المرضى'}[r],'مقدم رعاية: '+esc(me.name),html,'caregiver',CT,r);
  if($('#sp'))$('#sp').onchange=e=>{selPid=e.target.value;route()};
  document.querySelectorAll('[data-seen]').forEach(b=>b.onclick=()=>{Store.seen(b.dataset.seen);route()});
  if($('#lb'))$('#lb').onclick=async()=>{const e=await Store.link(me,$('#lc').value);if(e)toast(e);else{toast('اتربط');selPid=null;route()}};
  if(r==='cgmeds'&&p){
    $('#msv').onclick=()=>{const t=$('#mt').value.split(/[,،\s]+/).filter(x=>/^\d{1,2}:\d{2}$/.test(x)).map(x=>x.padStart(5,'0'));if(!$('#mn').value.trim()||!t.length)return toast('اكتب الاسم والمواعيد');Store.addMed(p.id,$('#mn').value.trim(),$('#md').value,t,me.name);route()};
    $('#asv').onclick=()=>{if(!$('#at').value||!$('#ad').value)return toast('كمّل البيانات');Store.addAppt(p.id,$('#at').value,$('#ad').value,$('#atm').value||'09:00',me.name);route()};
    document.querySelectorAll('[data-dd]').forEach(b=>b.onclick=()=>{Store.delMed(b.dataset.dd);route()});
    document.querySelectorAll('[data-da]').forEach(b=>b.onclick=()=>{Store.delAppt(b.dataset.da);route()})}
}

// ---------- Admin ----------
function adminView(me,r){
  if(r==='me')return commonMe(me,AT);
  const U=Store.db.users;let html='';
  if(r==='ad'){const c=k=>U.filter(u=>u.role===k).length;
    html=`<div class="bd"><div class="g2"><div class="tile"><span class="i">👴</span>${c('patient')}<br>مرضى</div><div class="tile"><span class="i">🧑‍⚕️</span>${c('caregiver')}<br>مقدمي رعاية</div>
    <div class="tile"><span class="i">💊</span>${Store.db.meds.length}<br>أدوية</div><div class="tile"><span class="i">🧠</span>${Store.db.scores.length}<br>مرات لعب</div>
    <div class="tile"><span class="i">🚨</span>${Store.db.alerts.length}<br>تنبيهات</div><div class="tile"><span class="i">🖼️</span>${Store.db.media.length}<br>ميديا</div></div></div>`}
  else if(r==='adusers'){
    html=`<div class="bd">${U.map(u=>`<div class="cd row"><div><b>${esc(u.name)}</b> <span class="tag" style="background:${COLORS[u.role]}">${{patient:'مريض',caregiver:'مقدم رعاية',admin:'مدير'}[u.role]}</span><div class="s">${esc(u.email)} ${u.blocked?'(موقوف)':''}</div></div>
    ${u.role==='admin'?'':`<span><button class="sm gray" data-bl="${u.id}">${u.blocked?'تفعيل':'إيقاف'}</button><button class="sm red" data-du="${u.id}">حذف</button></span>`}</div>`).join('')}
    <div class="cd"><label>إضافة مستخدم</label><select id="nr"><option value="patient">مريض</option><option value="caregiver">مقدم رعاية</option></select><input id="nn" placeholder="الاسم"><input id="na" placeholder="السن" inputmode="numeric"><input id="np" placeholder="الهاتف"><input id="ne" placeholder="الإيميل"><input id="nw" placeholder="كلمة المرور" type="password"><div id="er" class="s" style="color:#C53030"></div><button id="nb">إضافة</button></div></div>`}
  else if(r==='adlog'){html=`<div class="bd">${Store.db.activity.map(a=>`<div class="cd s"><b>${esc(a.who)}</b>: ${esc(a.what)}<br>${fmtT(a.t)}</div>`).join('')||'<div class="cd s">مفيش نشاط</div>'}</div>`}
  else{html=`<div class="bd"><h3>نصائح صحية بتظهر للمرضى</h3>${Store.db.tips.map((t,i)=>`<div class="cd row"><div>${esc(t)}</div><button class="sm red" data-dt="${i}">حذف</button></div>`).join('')}<div class="cd"><input id="tn" placeholder="نصيحة جديدة"><button id="tb">إضافة</button></div></div>`}
  app().innerHTML=page({ad:'لوحة الإدارة',adusers:'المستخدمين',adlog:'سجل النشاط',adcontent:'المحتوى'}[r],'',html,'admin',AT,r);
  document.querySelectorAll('[data-bl]').forEach(b=>b.onclick=()=>{const u=Store.user(b.dataset.bl);Store.setBlocked(u.id,!u.blocked);Store.log(me.name,(!u.blocked?'أوقف ':'فعّل ')+u.name);route()});
  document.querySelectorAll('[data-du]').forEach(b=>b.onclick=async()=>{const id=b.dataset.du,u=Store.user(id);if(!confirm('حذف '+u.name+' وكل بياناته؟'))return;await Store.adminDelete(id);Store.log(me.name,'حذف '+u.name);route()});
  if($('#nb'))$('#nb').onclick=async()=>{const e=await Store.adminAddUser({role:$('#nr').value,name:$('#nn').value,age:$('#na').value,phone:$('#np').value,email:$('#ne').value,pass:$('#nw').value});if(e)$('#er').textContent=e;else{toast('اتضاف');route()}};
  if($('#tb'))$('#tb').onclick=()=>{if($('#tn').value.trim())Store.addTip($('#tn').value.trim())};
  document.querySelectorAll('[data-dt]').forEach(b=>b.onclick=()=>Store.delTip(+b.dataset.dt));
}

// ---------- Router + reminders ----------
function route(){
  const me=Store.me();document.documentElement.style.setProperty('--fs',Store.db.settings.fs+'px');
  if(!me)return authView('login');
  const h=location.hash.slice(1);
  if(me.role==='patient')return patientView(me,PT.find(t=>t[0]===h)?h:'home');
  if(me.role==='caregiver')return caregiverView(me,CT.find(t=>t[0]===h)?h:'cg');
  return adminView(me,AT.find(t=>t[0]===h)?h:'ad');
}
const fired=new Set();
function tick(){
  const me=Store.me();if(!me)return;
  const now=new Date(),cur=now.getHours()*60+now.getMinutes();
  if(me.role==='patient')for(const x of Store.schedule(me.id)){
    const k=x.med.id+x.time+Store.today();
    if(x.state==='pending'&&cur>=x.mins&&cur<x.mins+30&&!fired.has(k)){fired.add(k);const t='وقت دواء '+x.med.name;toast('💊 '+t);speak(t);
      try{if('Notification'in window&&Notification.permission==='granted')new Notification('رعاية',{body:t})}catch(e){}}}
}
window.addEventListener('hashchange',route);
function softRoute(){const a=document.activeElement;if(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)&&a.value)return;if($('#gbox')&&$('#gbox').innerHTML.trim())return;
  const me=Store.me();if(me&&me.role==='caregiver'){const n=Store.alertsFor(me).filter(x=>!x.seen&&Date.now()-x.t<20000);if(n[0]){toast(n[0].text);speak(n[0].text)}}
  if(me&&me.role==='patient'){const n=Store.db.alerts.find(x=>x.kind==='reminder'&&Date.now()-x.t<20000&&x.pid===me.id);if(n)speak(n.text)}
  route()}
window.softRoute=softRoute;
Store.init().then(()=>{route();setInterval(tick,20000);setInterval(()=>{if(Store.uid)Store.refresh().then(softRoute)},120000);tick();
  if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
});
