const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const fmtT=t=>new Date(t).toLocaleString('ar-EG',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'});
const COLORS={patient:'#1E7F74',caregiver:'#2B6CB0',admin:'#6B46C1'};
function speak(t){if(!Store.db.settings.voice||!window.speechSynthesis)return;try{const u=new SpeechSynthesisUtterance(t);u.lang='ar-EG';u.rate=.9;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}
function page(title,sub,body,role,tabs,cur){
  const nav=tabs?`<div class="nav">${tabs.map(t=>`<a href="#${t[0]}" class="${t[0]===cur?'on':''}"><span>${t[2]}</span>${t[1]}</a>`).join('')}</div>`:'';
  return `<div class="hd" style="background:${COLORS[role]||'#1E7F74'}"><div>${title}${sub?`<small>${sub}</small>`:''}</div></div>${body}${nav}`;
}
function fileToData(file,max=900){return new Promise((res,rej)=>{
  if(file.type.startsWith('video/')){if(file.size>2.5e6)return rej('الفيديو كبير، اختار فيديو أقل من 2.5 ميجا');const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(file);return}
  const img=new Image();img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.75))};img.onerror=()=>rej('الصورة مش مقروءة');img.src=URL.createObjectURL(file)})}
