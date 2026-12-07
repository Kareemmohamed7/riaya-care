const Games={
  words:['بيت','شمس','قمر','كتاب','شجرة','ماء','خبز','باب','نخلة','سمكة','قلم','ساعة','وردة','جبل','بحر','شباك','كوب','سيارة','طير','نجمة'],
  // لعبة الأرقام
  numStart(box,done){
    let level=1,seq=[];
    const next=()=>{seq=Array.from({length:level+2},()=>Math.floor(Math.random()*10));window.__seq=seq.join('');
      box.innerHTML=`<div class="cd"><div class="s">مستوى ${level} - احفظ الأرقام</div><div class="num" id="gs">${seq.join(' ')}</div></div>`;
      setTimeout(()=>{box.innerHTML=`<div class="cd"><div class="s">اكتب الأرقام بالترتيب</div><input id="gi" inputmode="numeric" autocomplete="off" style="font-size:1.6em;text-align:center"><button id="gok">تأكيد</button></div>`;
        document.getElementById('gi').focus();
        document.getElementById('gok').onclick=()=>{const v=document.getElementById('gi').value.replace(/\D/g,'');
          if(v===seq.join('')){level++;toast('صح! المستوى '+level);next()}
          else{box.innerHTML=`<div class="cd bad"><b>خلصت اللعبة</b><div>الصح كان: ${seq.join(' ')}</div><div>وصلت للمستوى ${level}</div></div><button id="gagain">العب تاني</button>`;
            done(level,level);document.getElementById('gagain').onclick=()=>Games.numStart(box,done)}}},1000+level*700)};
    next()},
  // لعبة الكلمات
  wordStart(box,done){
    const pool=[...this.words].sort(()=>Math.random()-.5),shown=pool.slice(0,5),decoys=pool.slice(5,10);
    window.__words=shown;
    box.innerHTML=`<div class="cd"><div class="s">احفظ الكلمات دي (6 ثواني)</div><div class="num" style="font-size:1.6em">${shown.join(' - ')}</div></div>`;
    setTimeout(()=>{const opts=[...shown,...decoys].sort(()=>Math.random()-.5),pick=new Set();
      box.innerHTML=`<div class="cd"><div class="s">اختار الكلمات اللي شفتها</div><div class="g2" id="wg"></div><button id="wok">تأكيد</button></div>`;
      const g=document.getElementById('wg');
      opts.forEach(w=>{const b=document.createElement('button');b.className='tile';b.textContent=w;b.dataset.w=w;
        b.onclick=()=>{pick.has(w)?pick.delete(w):pick.add(w);b.style.background=pick.has(w)?'#9AE6B4':'#E6F4F1'};g.appendChild(b)});
      document.getElementById('wok').onclick=()=>{let c=0,wr=0;pick.forEach(w=>shown.includes(w)?c++:wr++);const sc=Math.max(0,c-wr);
        box.innerHTML=`<div class="cd good"><b>نتيجتك ${sc} من 5</b><div class="s">صح: ${c} - غلط: ${wr}</div></div><button id="wagain">العب تاني</button>`;
        done(sc,1);document.getElementById('wagain').onclick=()=>Games.wordStart(box,done)}},6000)}
};
