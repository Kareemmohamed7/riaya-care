// طبقة البيانات: Supabase (قاعدة بيانات + تسجيل دخول + تحديث فوري).
// الواجهة بتقرأ من نسخة محلية (cache) وبتكتب للسيرفر في الخلفية.
const sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true}});
const rid=()=>crypto.randomUUID();
const NOW=()=>Date.now();
const TABLES=['profiles','links','meds','logs','appts','scores','media','contacts','alerts','activity','tips'];
const Store={
  db:{users:[],meds:[],logs:[],appts:[],scores:[],media:[],contacts:[],alerts:[],activity:[],tips:[],session:null,settings:JSON.parse(localStorage.getItem('care_settings')||'{"fs":18,"voice":true}')},
  uid:null,online:true,
  saveSettings(){localStorage.setItem('care_settings',JSON.stringify(this.db.settings))},
  save(){this.saveSettings()},
  async init(){
    const {data}=await sb.auth.getSession();
    if(data.session){this.uid=data.session.user.id;await this.refresh();
      if(!this.me()||this.me().blocked){await this.logout();return}
      this.subscribe()}
  },
  async refresh(){
    if(!this.uid)return;
    const res=await Promise.all(TABLES.map(t=>sb.from(t).select('*')));
    const g=i=>res[i].data||[];
    const links=g(1);
    this.db.users=g(0).map(p=>({...p,age:p.age,pass:null,
      patients:links.filter(l=>l.cid===p.id).map(l=>l.pid),caregivers:links.filter(l=>l.pid===p.id).map(l=>l.cid)}));
    this.db.meds=g(2).map(m=>({...m,times:m.times||[]}));this.db.logs=g(3);this.db.appts=g(4);
    this.db.scores=g(5);this.db.media=g(6);this.db.contacts=g(7);
    this.db.alerts=g(8).sort((a,b)=>b.t-a.t);this.db.activity=g(9).sort((a,b)=>b.t-a.t).slice(0,200);
    this.tipRows=g(10);this.db.tips=this.tipRows.map(t=>t.text);
    this.db.session=this.uid;
    if(res.some(r=>r.error))console.warn(res.map(r=>r.error&&r.error.message).filter(Boolean));
  },
  subscribe(){
    if(this.ch)return;let tm;
    const h=()=>{clearTimeout(tm);tm=setTimeout(async()=>{await this.refresh();if(window.softRoute)softRoute()},700)};
    this.ch=sb.channel('care-'+this.uid);
    for(const t of ['alerts','logs','meds','appts','links','media','scores','contacts','profiles'])
      this.ch.on('postgres_changes',{event:'*',schema:'public',table:t},h);
    this.ch.subscribe();
  },
  bg(p){Promise.resolve(p).then(r=>{if(r&&r.error){console.warn(r.error.message);toast('مشكلة في الحفظ: '+r.error.message.slice(0,60))}}).catch(e=>toast('مفيش اتصال بالإنترنت'))},
  me(){return this.db.users.find(u=>u.id===this.uid)||null},
  user(id){return this.db.users.find(u=>u.id===id)},
  log(who,what){sb.rpc('log_activity',{w:who,a:what}).then(()=>{},()=>{})},
  async register(d){
    d.email=d.email.trim().toLowerCase();
    if(!d.name.trim()||!d.email||!d.phone.trim()||!d.pass)return 'كمّل كل البيانات';
    if(!/^\S+@\S+\.\S+$/.test(d.email))return 'الإيميل مش صحيح';
    if(d.pass.length<6)return 'كلمة المرور لازم 6 حروف على الأقل';
    if(!(+d.age>0&&+d.age<120))return 'السن مش صحيح';
    const {data,error}=await sb.auth.signUp({email:d.email,password:d.pass,options:{data:{role:d.role,name:d.name.trim(),age:String(+d.age),phone:d.phone.trim()}}});
    if(error)return /registered|already/i.test(error.message)?'الإيميل ده مسجل قبل كده':'مشكلة في التسجيل: '+error.message;
    if(!data.session)return 'اتبعتلك رسالة تأكيد على الإيميل. أكّد وبعدين سجّل دخول.';
    this.uid=data.user.id;await this.refresh();this.subscribe();return null},
  async login(email,pass){
    const {data,error}=await sb.auth.signInWithPassword({email:email.trim().toLowerCase(),password:pass});
    if(error)return 'الإيميل أو كلمة المرور غلط';
    this.uid=data.user.id;await this.refresh();
    if(!this.me()||this.me().blocked){await this.logout();return 'الحساب موقوف'}
    this.subscribe();return null},
  async logout(){try{await sb.auth.signOut()}catch(e){}
    if(this.ch){sb.removeChannel(this.ch);this.ch=null}
    this.uid=null;this.db.session=null;Object.assign(this.db,{users:[],meds:[],logs:[],appts:[],scores:[],media:[],contacts:[],alerts:[],activity:[]})},
  async link(cg,code){const {data,error}=await sb.rpc('link_patient',{c:code});if(error)return 'مشكلة: '+error.message;if(data)return data;await this.refresh();return null},
  patientsOf(cg){return cg.patients.map(id=>this.user(id)).filter(Boolean)},
  meds(pid){return this.db.meds.filter(m=>m.pid===pid)},
  addMed(pid,name,dose,times,by){const m={id:rid(),pid,name,dose,times};this.db.meds.push(m);this.bg(sb.from('meds').insert(m));this.log(by,'أضاف دواء '+name)},
  delMed(id){this.db.meds=this.db.meds.filter(m=>m.id!==id);this.bg(sb.from('meds').delete().eq('id',id))},
  today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},
  medLog(mid,time,status,by){const d=this.today(),med=this.db.meds.find(m=>m.id===mid);if(!med)return;
    this.db.logs=this.db.logs.filter(l=>!(l.mid===mid&&l.time===time&&l.date===d));
    const l={id:rid(),mid,pid:med.pid,time,date:d,status,at:NOW()};this.db.logs.push(l);
    this.bg(sb.from('logs').upsert(l,{onConflict:'mid,time,date'}));this.log(by,(status==='taken'?'أخد':'تخطى')+' دواء')},
  logOf(mid,time){return this.db.logs.find(l=>l.mid===mid&&l.time===time&&l.date===this.today())},
  schedule(pid){const now=new Date(),cur=now.getHours()*60+now.getMinutes(),out=[];
    for(const m of this.meds(pid))for(const t of m.times){const[h,mi]=t.split(':').map(Number);const l=this.logOf(m.id,t);
      let st=l?l.status:(h*60+mi+60<cur?'missed':'pending');out.push({med:m,time:t,state:st,mins:h*60+mi})}
    return out.sort((a,b)=>a.mins-b.mins)},
  appts(pid){return this.db.appts.filter(a=>a.pid===pid).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))},
  addAppt(pid,title,date,time,by){const a={id:rid(),pid,title,date,time};this.db.appts.push(a);this.bg(sb.from('appts').insert(a));this.log(by,'أضاف موعد '+title)},
  delAppt(id){this.db.appts=this.db.appts.filter(a=>a.id!==id);this.bg(sb.from('appts').delete().eq('id',id))},
  addScore(pid,game,score,level){const s={id:rid(),pid,game,score,level,t:NOW()};this.db.scores.push(s);this.bg(sb.from('scores').insert(s))},
  scores(pid){return this.db.scores.filter(s=>s.pid===pid)},
  media(pid){return this.db.media.filter(m=>m.pid===pid)},
  addMedia(pid,kind,src,label){const m={id:rid(),pid,kind,src,label};this.db.media.push(m);this.bg(sb.from('media').insert(m))},
  delMedia(id){this.db.media=this.db.media.filter(m=>m.id!==id);this.bg(sb.from('media').delete().eq('id',id))},
  contacts(pid){return this.db.contacts.filter(c=>c.pid===pid)},
  addContact(pid,name,phone){const c={id:rid(),pid,name,phone,fixed:false};this.db.contacts.push(c);this.bg(sb.from('contacts').insert(c))},
  delContact(id){this.db.contacts=this.db.contacts.filter(c=>c.id!==id||c.fixed);this.bg(sb.from('contacts').delete().eq('id',id))},
  alert(pid,kind,text,loc){const a={id:rid(),pid,kind,text,loc:loc||null,t:NOW(),seen:false};this.db.alerts.unshift(a);this.bg(sb.from('alerts').insert(a))},
  alertsFor(cg){const ids=cg.patients;return this.db.alerts.filter(a=>ids.includes(a.pid)&&a.kind!=='reminder')},
  seen(id){const a=this.db.alerts.find(x=>x.id===id);if(a)a.seen=true;this.bg(sb.from('alerts').update({seen:true}).eq('id',id))},
  setLoc(pid,lat,lon){const u=this.user(pid);u.loc={lat,lon,t:NOW()};this.bg(sb.from('profiles').update({loc:u.loc}).eq('id',pid))},
  setBlocked(id,b){const u=this.user(id);u.blocked=b;this.bg(sb.from('profiles').update({blocked:b}).eq('id',id))},
  async adminDelete(id){const {error}=await sb.rpc('admin_delete_user',{u:id});if(error)toast(error.message);await this.refresh()},
  async adminAddUser(d){
    const tmp=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:false,autoRefreshToken:false}});
    if(!d.name.trim()||!d.email.trim()||d.pass.length<6)return 'كمّل البيانات (الباسورد 6 حروف+)';
    const {error}=await tmp.auth.signUp({email:d.email.trim().toLowerCase(),password:d.pass,options:{data:{role:d.role,name:d.name.trim(),age:String(+d.age||0),phone:d.phone}}});
    if(error)return error.message;await this.refresh();return null},
  addTip(t){this.bg(sb.from('tips').insert({text:t}).then(r=>{this.refresh().then(()=>softRoute());return r}))},
  delTip(i){const r=this.tipRows[i];if(r)this.bg(sb.from('tips').delete().eq('id',r.id).then(x=>{this.refresh().then(()=>softRoute());return x}))},
  exportData(){const d={...this.db};return JSON.stringify(d)},
  async enablePush(){
    try{
      if(!('serviceWorker' in navigator)||!('PushManager' in window))return 'الجهاز ده مش بيدعم الإشعارات. على آيفون ضيف التطبيق للشاشة الرئيسية الأول.';
      const perm=await Notification.requestPermission();if(perm!=='granted')return 'لازم تسمح بالإشعارات من إعدادات المتصفح';
      const reg=await navigator.serviceWorker.ready;
      const b=CFG.vapid.replace(/-/g,'+').replace(/_/g,'/'),raw=atob(b+'='.repeat((4-b.length%4)%4)),key=Uint8Array.from(raw,c=>c.charCodeAt(0));
      let sub=await reg.pushManager.getSubscription();
      if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      const {error}=await sb.from('push_subs').upsert({endpoint:sub.endpoint,uid:this.uid,sub:sub.toJSON()},{onConflict:'endpoint'});
      return error?error.message:null;
    }catch(e){return 'مشكلة: '+(e.message||e)}
  }
};
function toast(t){const e=document.getElementById('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>e.style.display='none',2800)}
