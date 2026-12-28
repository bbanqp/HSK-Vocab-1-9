/* HSK study features: saved words, spaced-repetition flashcards, quizzes, tones, study plan, mock tests */
(()=>{
"use strict";
const $=id=>document.getElementById(id);
const A=()=>window.APP;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const DAY=864e5;
const today=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const LVN=l=>l==7?"7–9":String(l);
const shuffle=(a,r=Math.random)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=(a,r=Math.random)=>a[Math.floor(r()*a.length)];

/* ---------- storage ---------- */
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let SAVED=new Set(LS.get("hsk_saved",[])),SRS=LS.get("hsk_srs",{}),LOG=LS.get("hsk_log",{}),PLAN=LS.get("hsk_plan",null),MOCK=LS.get("hsk_mock",{});
const save=()=>{LS.set("hsk_saved",[...SAVED]);LS.set("hsk_srs",SRS);LS.set("hsk_log",LOG);LS.set("hsk_plan",PLAN);LS.set("hsk_mock",MOCK)};
let TOT=LS.get("hsk_tot",{});
const log=(k,n=1)=>{TOT[k]=(TOT[k]||0)+n;try{localStorage.setItem("hsk_tot",JSON.stringify(TOT))}catch(e){}const d=today();LOG[d]=LOG[d]||{};LOG[d][k]=(LOG[d][k]||0)+n;save()};
const logTone=(t,ok)=>{const d=today();LOG[d]=LOG[d]||{};const tt=LOG[d].tt=LOG[d].tt||{};tt[t]=tt[t]||[0,0];tt[t][1]++;if(ok)tt[t][0]++;save()};
window.isSaved=k=>SAVED.has(k);

/* ---------- words ---------- */
const W=()=>A()?A().DATA.words:[];
const K=w=>A().K(w);
const pool=lv=>W().filter(w=>lv==="saved"?SAVED.has(K(w)):lv==="all"?true:w.lv==lv);
const upto=lv=>W().filter(w=>w.lv<=lv);
const first=s=>String(s||"").split(/[;；,，]/)[0].trim();
const detAll=ws=>Promise.all([...new Map(ws.map(w=>[A().K(w),w])).values()].map(w=>A().loadDet(w).catch(()=>{})));

/* ---------- spaced repetition ---------- */
const INT=[0,10*60e3,DAY,3*DAY,7*DAY,16*DAY,35*DAY,80*DAY];
const known=k=>(SRS[k]?.b||0)>=3;
const nextB=(b,q)=>q===0?1:q===1?Math.max(2,Math.min(7,b||0)):q===2?Math.max(2,Math.min(7,(b||0)+1)):Math.max(3,Math.min(7,(b||0)+2));
const ivlMs=(b,q)=>q===0?INT[1]:INT[nextB(b,q)]*(q===1?.5:1);
/* src "flash" = studied in flashcards (counts toward today's new/review); other sources only schedule the word */
function grade(k,q,src="flash"){const isNew=!SRS[k];const s=SRS[k]||{b:0,r:0,w:0,n:Date.now()};const ms=ivlMs(s.b,q);
  s.b=nextB(s.b,q);if(q===0)s.w++;else s.r++;s.d=Date.now()+ms;s.l=Date.now();SRS[k]=s;if(src==="flash")log(isNew?"n":"r");else save()}
const fmtMs=ms=>ms<36e5?`${Math.round(ms/6e4)} นาที`:ms<DAY*1.5?`${Math.round(ms/36e5)||1} ชม.`:`${Math.round(ms/DAY)} วัน`;
const ivl=(k,q)=>fmtMs(ivlMs(SRS[k]?.b||0,q));
const dueList=()=>{const now=Date.now();return Object.entries(SRS).filter(([k,s])=>s.d<=now&&A().WMAP[k]).sort((a,b)=>a[1].d-b[1].d).map(([k])=>A().WMAP[k])};
const prio=(a,b)=>(b.f||0)-(a.f||0)||b.lv-a.lv||(b.n||0)-(a.n||0);
const KL=()=>PLAN?Math.max(0,Math.min(+PLAN.known||0,(+PLAN.lv||4)-1)):0;
const newList=(lv,limit)=>{const src=lv==="plan"?upto(PLAN?PLAN.lv:4).filter(w=>w.lv>KL()):pool(lv);return src.filter(w=>!SRS[K(w)]).sort(prio).slice(0,limit)};
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const addDays=(s,n)=>{const d=new Date(s+"T00:00:00");d.setDate(d.getDate()+n);return ymd(d)};

/* ---------- plan ---------- */
function planInfo(){if(!PLAN||!PLAN.date)return null;const ex=new Date(PLAN.date+"T00:00:00"),t0=new Date(today()+"T00:00:00");
  const days=Math.round((ex-t0)/DAY);const all=upto(PLAN.lv),ws=all.filter(w=>w.lv>KL());
  const kn=ws.filter(w=>known(K(w))).length,lr=ws.filter(w=>SRS[K(w)]&&!known(K(w))).length,nw=ws.length-kn-lr;
  const reserve=days>10?Math.min(7,Math.ceil(days*.15)):Math.min(2,Math.max(0,days-1));const learn=Math.max(1,days-reserve);
  const M=PLAN.hours*60,cap=Math.max(5,Math.floor(M*.5/1.8)),need=Math.ceil((nw+lr*.3)/learn);
  const perDay=Math.max(0,Math.min(need,cap));const reach=Math.min(nw,perDay*learn);
  const st=PLAN.start&&PLAN.start<=today()?PLAN.start:today();const span=Math.round((ex-new Date(st+"T00:00:00"))/DAY);
  const resS=span>10?Math.min(7,Math.ceil(span*.15)):Math.min(2,Math.max(0,span-1)),learnS=Math.max(1,span-resS);
  const mocks=[.35,.7].map(f=>Math.max(0,Math.round(learnS*f))).concat([Math.max(0,span-3)]).map(o=>addDays(st,o));
  return{days,span,total:ws.length,all:all.length,kl:KL(),kn,lr,nw,perDay,need,cap,reach,learn,reserve,resS,learnS,mocks,start:st,short:need>cap}}
function countdown(){const el=$("cd");const p=planInfo();if(!p){el.textContent="ตั้งวันสอบ";return}
  el.innerHTML=p.days>0?`HSK ${esc(LVN(PLAN.lv))} · อีก <b>${p.days}</b> วัน`:p.days===0?"<b>วันนี้วันสอบ</b> สู้ ๆ":"ตั้งวันสอบใหม่"}
$("cd").addEventListener("click",()=>{location.hash="#plan"});

/* ---------- router ---------- */
const PAGES=["vocab","practice","plan","me"];let SKIPHOME=false;
function route(){let p=(location.hash||"#vocab").slice(1);if(!PAGES.includes(p))p="vocab";
  for(const x of PAGES){$("pg-"+x).classList.toggle("on",x===p)}
  for(const a of document.querySelectorAll("#tabs a"))a.toggleAttribute("aria-current",a.dataset.p===p),a.dataset.p===p&&a.setAttribute("aria-current","page");
  if(p==="practice"){if(SKIPHOME)SKIPHOME=false;else practiceHome()}if(p==="plan")renderPlan();if(p==="me")renderMe();
  if(p!=="vocab")$("sheet")?.classList.remove("open");else todayPill();window.scrollTo(0,0)}
addEventListener("hashchange",route);

/* ---------- shared UI ---------- */
const lvOptions=(sel,withSaved,withPlan)=>`${withPlan?`<option value="plan"${sel==="plan"?" selected":""}>ตามแผนเรียน</option>`:""}${[1,2,3,4,5,6,7].map(l=>`<option value="${l}"${String(sel)===String(l)?" selected":""}>HSK ${LVN(l)}</option>`).join("")}${withSaved?`<option value="saved"${sel==="saved"?" selected":""}>คำที่บันทึกไว้ (${SAVED.size})</option>`:""}`;
const pyH=p=>A().pyHtml(p);
const sayBtn=(t,label="ฟัง")=>`<button class="pbtn ghost" data-say="${esc(t)}" aria-label="${label||"ฟังเสียง"}">🔊 ${label}</button>`;
document.addEventListener("click",e=>{const s=e.target.closest("[data-say]");if(s&&!s.closest("#sheet")){A().say(s.dataset.say)}
  const st=e.target.closest("[data-star]");if(st){const k=st.dataset.star;SAVED.has(k)?SAVED.delete(k):SAVED.add(k);save();st.classList.toggle("on",SAVED.has(k));st.setAttribute("aria-pressed",SAVED.has(k))}
  const o=e.target.closest("[data-open]");if(o){A().open(o.dataset.open)}});

/* ---------- practice hub ---------- */
const PR=()=>$("pg-practice");
function practiceHome(){if(!W().length){PR().innerHTML=`<div class="band wrap"><h1 class="ph">ฝึก</h1><div class="card center"><p>กำลังโหลดคำศัพท์…</p></div></div>`;return}const due=dueList().length;const lv=PLAN?.lv||4;
  const g=LOG[today()]||{},goalNew=PLAN?(planInfo()?.perDay||15):15,doneNew=g.n||0,doneRev=g.r||0,leftNew=Math.max(0,goalNew-doneNew);
  const tot=doneNew+doneRev+due+leftNew,pct=tot?Math.round((doneNew+doneRev)/tot*100):100,todo=due+leftNew;
  PR().innerHTML=`<div class="band wrap"><h1 class="ph">ฝึก</h1>
  <div class="card today"><div class="row" style="margin:0;justify-content:space-between"><b style="font-size:18px">วันนี้</b><span class="sub">${streakDays()?`🔥 เรียนต่อเนื่อง ${streakDays()} วัน`:"เริ่มวันแรกได้เลย"}</span></div>
   <div class="tnums"><div><b>${due}</b><span>ถึงรอบทบทวน</span></div><div><b>${leftNew}</b><span>คำใหม่ที่เหลือ</span></div><div><b>${doneNew+doneRev}</b><span>ทำแล้ววันนี้</span></div></div>
   <div class="tbar" aria-label="ความคืบหน้าวันนี้ ${pct}%"><b style="width:${pct}%"></b></div>
   <button class="pbtn" data-go="flash">${todo?`เริ่มเรียนวันนี้ · ${todo} ใบ`:"วันนี้ครบแล้ว ทบทวนเพิ่มได้"}</button></div>
  <div class="cards">
   <button class="card act" data-go="flash"><span class="ic">卡</span><b>แฟลชการ์ด</b><span>ทบทวนตามรอบ · ถึงเวลาทบทวน <b class="num">${due}</b> คำ</span></button>
   <button class="card act" data-go="quiz"><span class="ic">听</span><b>ทดสอบฟัง / ความหมาย</b><span>10 ข้อ ฟังแล้วเลือกคำ หรือเลือกความหมาย</span></button>
   <button class="card act" data-go="tone"><span class="ic">调</span><b>ฝึกวรรณยุกต์</b><span>ฟังเสียงแล้วเลือกเสียงที่ 1–4 ของแต่ละพยางค์</span></button>
   <button class="card act" data-go="write"><span class="ic">写</span><b>เขียนจากความจำ</b><span>ดูความหมาย แล้วเขียนตัวจีนเองทีละขีด</span></button>
   <button class="card act" data-go="mock"><span class="ic">考</span><b>ข้อสอบจำลอง</b><span>ฟัง · อ่าน · เขียน ระดับละ 3 ชุด</span></button>
  </div>
  <div class="card soft" style="margin-top:14px"><b>ตั้งค่าแบบฝึก</b><div class="row"><label>ระดับคำ <select id="prLv">${lvOptions(PLAN?"plan":lv,true,!!PLAN)}</select></label></div></div></div>`;
  PR().querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{unlockTTS();const v=$("prLv").value;FROMPLAN=false;({flash:flashStart,quiz:quizSetup,tone:toneStart,write:writeStart,mock:mockHome})[b.dataset.go](v)})}
const runShell=(title,body)=>{PR().innerHTML=`<div class="band wrap run"><div class="runbar"><button class="pbtn ghost" id="back">← กลับ</button><b>${esc(title)}</b><span id="prog"></span></div><div id="stage">${body||""}</div></div>`;$("back").onclick=()=>{stopTTS();if(MT&&MT.real&&!MT.done)realSave();if(FROMPLAN){FROMPLAN=false;location.hash="#plan";renderPlan()}else practiceHome()};window.scrollTo(0,0)};

/* ---------- flashcards ---------- */
let FQ=[],FI=0,FLV="plan",UNDO=null,FROMPLAN=false;
function unlockTTS(){try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch(e){}}
const stopTTS=()=>{try{window.stopAudio&&window.stopAudio()}catch(e){}};
document.addEventListener("pointerdown",unlockTTS,{once:true,capture:true});
const needData=()=>{if(W().length)return false;runShell("กำลังโหลด",`<div class="card center"><p>กำลังโหลดคำศัพท์… รอสักครู่แล้วกดอีกครั้ง</p></div>`);return true};
const backPlanBtn=()=>FROMPLAN?`<button class="pbtn ghost" id="toPlan">← กลับไปเส้นทางวันนี้</button>`:"";
const bindBack=()=>{const b=$("toPlan");if(b)b.onclick=()=>{FROMPLAN=false;location.hash="#plan";renderPlan()}};
function flashStart(lv,opt={}){if(needData())return;FLV=lv;unlockTTS();const due=dueList();
  const fromLv=lv==="plan"?due:due.filter(w=>lv==="saved"?SAVED.has(K(w)):lv===String(w.lv)||lv==="all");
  let nw=[];
  if(lv==="saved")nw=shuffle(pool("saved").filter(w=>!fromLv.includes(w))).slice(0,50);
  else{const nlim=opt.more||(PLAN?(planInfo()?.perDay||15):15);const need=opt.more?opt.more:Math.max(0,nlim-(LOG[today()]?.n||0));nw=shuffle(newList(lv,need*4)).slice(0,need)}
  if(opt.ahead)nw=shuffle(Object.entries(SRS).filter(([k,s])=>s.d>Date.now()&&A().WMAP[k]&&(lv==="plan"||lv==="all"||String(A().WMAP[k].lv)===lv)).sort((a,b)=>a[1].d-b[1].d).slice(0,20).map(([k])=>A().WMAP[k]));
  const extra=(opt.extra||[]).filter(Boolean);
  const rv=shuffle(fromLv.slice(0,80).filter(w=>!extra.includes(w)));FQ=[...extra];let i=0,j=0;while(i<rv.length||j<nw.length){if(i<rv.length)FQ.push(rv[i++]);if(i<rv.length)FQ.push(rv[i++]);if(j<nw.length)FQ.push(nw[j++])}
  FI=0;UNDO=null;runShell("แฟลชการ์ด");
  if(!FQ.length){$("stage").innerHTML=`<div class="card center"><p class="big2">🎉</p><p><b>ทบทวนครบตามรอบแล้ว</b> และคำใหม่ครบตามเป้าวันนี้</p><p class="sub">อยากเรียนต่อ เลือกได้เลย</p>
     <div class="row center"><button class="pbtn" id="more10">เรียนคำใหม่เพิ่ม 10 คำ</button><button class="pbtn ghost" id="ahead">ทบทวนล่วงหน้า</button>${backPlanBtn()}</div></div>`;
    $("more10").onclick=()=>flashStart(lv==="saved"?"plan":lv,{more:10});$("ahead").onclick=()=>flashStart(lv,{ahead:1});bindBack();return}
  flashShow();detAll(FQ).then(()=>{const ex=$("fex");if(ex&&!ex.dataset.done&&!$("ans").hidden)flashFillEx()})}
const GL=[["จำไม่ได้",0,"bad"],["พอจำได้",1,"ghost"],["จำได้",2,"ok"],["ง่าย",3,"ok"]];
function flashFillEx(){const w=FQ[FI];const ex=w&&w.ex?.find(e=>e[2])||w&&w.ex?.[0];const el=$("fex");if(!el||!ex)return;el.dataset.done=1;el.innerHTML=`<div class="ex"><div class="zh">${esc(ex[0])}</div><p class="p2">${esc(ex[1])}</p><p>${esc(ex[2]||"")}</p></div>`;const sb=$("fsay2");if(sb){sb.hidden=false;sb.dataset.say=ex[0]}}
let FKEY=null;
function flashShow(){if(FI>=FQ.length){$("stage").innerHTML=`<div class="card center"><p class="big2">✓</p><p>ครบ ${FQ.length} ใบแล้ว</p><div class="row center"><button class="pbtn" id="again">ทำต่อ (สลับคำใหม่)</button>${UNDO?`<button class="pbtn ghost" id="undo">↶ ย้อนใบล่าสุด</button>`:""}${backPlanBtn()}</div></div>`;$("again").onclick=()=>flashStart(FLV);$("undo")&&($("undo").onclick=flashUndo);bindBack();$("prog").textContent="";FKEY=null;return}
  const w=FQ[FI],k=K(w),isNew=!SRS[k];$("prog").textContent=`${FI+1} / ${FQ.length}`;
  $("stage").innerHTML=`<div class="flash card" id="fc" tabindex="0" aria-label="บัตรคำ แตะเพื่อดูคำตอบ"><div class="tagrow"><span class="tag">HSK ${esc(LVN(w.lv))}</span>${isNew?`<span class="tag new">คำใหม่</span>`:""}<button class="say fsay" data-say="${esc(w.h)}" aria-label="ฟังอีกครั้ง">🔊</button><button class="star${SAVED.has(k)?" on":""}" data-star="${esc(k)}" aria-label="บันทึก">★</button></div>
   <div class="fz zh">${esc(w.h)}</div>
   <div id="ans" hidden><div class="py big">${pyH(w.p)}</div><div class="th">${esc(w.th)}</div><div id="fex"></div>
   <div class="row center"><button class="pbtn ghost sm" id="fsay2" hidden data-say="">🔊 ฟังประโยค</button><button class="pbtn ghost sm" data-open="${esc(k)}">ดูรายละเอียด</button></div></div>
   <div class="swl l">จำไม่ได้</div><div class="swl r">จำได้</div></div>
   <p class="swhint" id="swh">แตะการ์ดเพื่อดูคำตอบ</p>
   <div class="gbar"><button class="pbtn wide" id="show">แสดงคำตอบ</button>
   <div class="grades" id="gr" hidden>${GL.map(([l,q,c])=>`<button class="pbtn ${c}" data-q="${q}">${l}<small>${ivl(k,q)}</small></button>`).join("")}</div></div>
   ${UNDO?`<button class="pbtn ghost sm undo" id="undo">↶ ย้อนใบที่แล้ว</button>`:""}`;
  A().say(w.h);
  const fc=$("fc");let open=false;
  const reveal=()=>{if(open)return;open=true;$("ans").hidden=false;$("show").hidden=true;$("gr").hidden=false;$("swh").textContent="ปัดซ้าย = จำไม่ได้ · ปัดขวา = จำได้ · หรือกดปุ่มด้านล่าง";flashFillEx()};
  const go=q=>{FKEY=null;const prev=SRS[k]?{...SRS[k]}:null;const lg=JSON.parse(JSON.stringify(LOG[today()]||{}));UNDO={k,prev,lg,FI,len:FQ.length};grade(k,q);if(q===0)FQ.push(w);FI++;flashShow()};
  $("show").onclick=reveal;$("gr").onclick=e=>{const b=e.target.closest("[data-q]");if(b)go(+b.dataset.q)};$("undo")&&($("undo").onclick=flashUndo);
  FKEY=e=>{if(e.target.closest("input,textarea,select"))return;if((e.key===" "||e.key==="Enter")&&e.target.closest("button"))return;if(e.key===" "||e.key==="Enter"){e.preventDefault();reveal()}else if(open&&/^[1-4]$/.test(e.key))go(+e.key-1);else if(open&&e.key==="ArrowLeft")go(0);else if(open&&e.key==="ArrowRight")go(2)};
  let sx=0,sy=0,dx=0,dy=0,drag=false,moved=false,horiz=false;
  fc.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;drag=true;moved=false;horiz=false;sx=e.clientX;sy=e.clientY;dx=dy=0;fc.style.transition="none"});
  fc.addEventListener("pointermove",e=>{if(!drag)return;dx=e.clientX-sx;dy=e.clientY-sy;if(Math.hypot(dx,dy)>8)moved=true;if(!horiz&&Math.abs(dx)>14&&Math.abs(dx)>Math.abs(dy)*1.3){horiz=true;try{fc.setPointerCapture(e.pointerId)}catch(_){}}
    if(!open||!horiz)return;fc.style.transform=`translateX(${dx}px) rotate(${dx/18}deg)`;fc.querySelector(".swl.l").style.opacity=Math.max(0,Math.min(1,-dx/100));fc.querySelector(".swl.r").style.opacity=Math.max(0,Math.min(1,dx/100))});
  const end=()=>{if(!drag)return;drag=false;fc.style.transition="transform .25s ease";
    if(!moved){reveal();return}
    if(!horiz){return}
    if(!open){fc.style.transform="";$("swh").textContent="แตะการ์ดเพื่อดูคำตอบก่อน แล้วค่อยปัด";return}
    const q=dx<-90?0:dx>90?2:null;
    if(q===null){fc.style.transform="";fc.querySelectorAll(".swl").forEach(x=>x.style.opacity=0);return}
    fc.style.transform=`translateX(${q===0?"-":""}120vw) rotate(${q===0?-20:20}deg)`;setTimeout(()=>go(q),180)};
  fc.addEventListener("pointerup",end);fc.addEventListener("pointercancel",()=>{drag=false;fc.style.transform="";fc.querySelectorAll(".swl").forEach(x=>x.style.opacity=0)})}
document.addEventListener("keydown",e=>{if(FKEY&&$("fc"))FKEY(e)});
function flashUndo(){if(!UNDO)return;const u=UNDO;if(u.prev)SRS[u.k]=u.prev;else delete SRS[u.k];LOG[today()]=u.lg;FQ.length=u.len;FI=u.FI;UNDO=null;save();flashShow()}

/* ---------- quiz ---------- */
function quizSetup(lv){runShell("ทดสอบฟัง / ความหมาย",`<div class="card"><p>เลือกแบบทดสอบ (10 ข้อ)</p><div class="opts col">
 <button class="pbtn" data-m="listen">🔊 ฟังเสียง แล้วเลือกคำที่ได้ยิน</button><button class="pbtn" data-m="meaning">字 ดูคำ แล้วเลือกความหมาย</button>
 <button class="pbtn" data-m="reverse">ก ดูความหมาย แล้วเลือกคำจีน</button><button class="pbtn" data-m="mix">✦ ผสมทุกแบบ</button></div>
 <p class="sub">ข้อที่ตอบผิดจะถูกเพิ่มเข้าแฟลชการ์ดให้ทบทวนอัตโนมัติ</p></div>`);
 $("stage").querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>quizRun(lv,b.dataset.m))}
const toneless=p=>String(p||"").normalize("NFD").replace(/[\u0300-\u036f\s]/g,"").toLowerCase();
function distract(w,src,n,r=Math.random,key="th",listen=false){const p=(w.pos||[])[0];let c=src.filter(x=>x!==w&&x.h!==w.h&&first(x[key])!==first(w[key]));if(listen){const tp=toneless(w.p);c=c.filter(x=>toneless(x.p)!==tp);const sl=c.filter(x=>x.h.length===w.h.length);if(sl.length>=n*3)c=sl}const same=c.filter(x=>(x.pos||[])[0]===p);if(same.length>=n*3)c=same;return shuffle(c,r).slice(0,n)}
function buildQ(w,src,m,r=Math.random){const type=m==="mix"?pick(["listen","meaning","reverse"],r):m;const ds=distract(w,src,3,r,"th",type==="listen");
  const opts=shuffle([w,...ds],r);return{type,w,opts,ans:opts.indexOf(w)}}
let QZ=null;
function quizRun(lv,m){if(needData())return;let src=lv==="plan"?(PLAN?upto(PLAN.lv):upto(4)):pool(lv);if(src.length<8)src=upto(4);
  const weighted=shuffle(src.slice().sort(prio).slice(0,Math.max(40,Math.ceil(src.length*.6))));
  const qs=weighted.slice(0,10).map(w=>buildQ(w,src,m));QZ={qs,i:0,ok:0,wrong:[],lv,m};quizShow()}
function qHtml(q,i,n){const w=q.w;const prompt=q.type==="listen"?`<div class="qp"><button class="pbtn big" data-say="${esc(w.h)}">🔊 ฟังอีกครั้ง</button></div>`:q.type==="meaning"?`<div class="qp"><div class="fz zh sm">${esc(w.h)}</div></div>`:`<div class="qp"><div class="th big">${esc(first(w.th))}</div></div>`;
  const opt=o=>q.type==="meaning"?esc(first(o.th)):`<span class="zh">${esc(o.h)}</span>`;
  return`<div class="card quiz"><p class="qn">ข้อ ${i+1} / ${n} · ${q.type==="listen"?"ฟังแล้วเลือกคำที่ได้ยิน":q.type==="meaning"?"คำนี้แปลว่าอะไร":"ข้อใดตรงกับความหมายนี้"}</p>${prompt}
   <div class="opts">${q.opts.map((o,j)=>`<button class="opt" data-j="${j}">${opt(o)}</button>`).join("")}</div><div id="fb"></div></div>`}
function answerFb(q,j){const ok=j===q.ans,w=q.w;
  document.querySelectorAll(".opt").forEach((b,i)=>{b.disabled=true;if(i===q.ans)b.classList.add("right");else if(i===j)b.classList.add("wrong")});
  $("fb").innerHTML=`<div class="fbx ${ok?"ok":"bad"}"><b>${ok?"ถูกต้อง":"ยังไม่ถูก"}</b> <span class="zh">${esc(w.h)}</span> ${pyH(w.p)} — ${esc(first(w.th))} ${sayBtn(w.h,"")}<button class="pbtn ghost sm" data-open="${esc(K(w))}">รายละเอียด</button></div><button class="pbtn wide" id="next">ต่อไป</button>`;
  return ok}
function quizShow(){const z=QZ;if(z.i>=z.qs.length){log("qc",0);$("prog").textContent="";
   $("stage").innerHTML=`<div class="card center"><p class="big2">${z.ok}/${z.qs.length}</p><p>${z.ok>=8?"เยี่ยมมาก":z.ok>=6?"ดีแล้ว ฝึกต่ออีกนิด":"ทบทวนคำเหล่านี้ในแฟลชการ์ดนะ"}</p>
   ${z.wrong.length?`<div class="wl">${z.wrong.map(w=>`<button class="chipw" data-open="${esc(K(w))}"><span class="zh">${esc(w.h)}</span> ${esc(first(w.th))}</button>`).join("")}</div>`:""}
   <div class="row center"><button class="pbtn" id="again">ทำอีกรอบ</button><button class="pbtn ghost" id="toF">ทบทวนคำที่ผิดด้วยแฟลชการ์ด</button>${backPlanBtn()}</div></div>`;
   $("again").onclick=()=>quizRun(z.lv,z.m);$("toF").onclick=()=>flashStart(z.lv,{extra:z.wrong});bindBack();return}
  const q=z.qs[z.i];$("prog").textContent=`${z.i+1} / ${z.qs.length} · ถูก ${z.ok}`;$("stage").innerHTML=qHtml(q,z.i,z.qs.length);
  if(q.type==="listen")setTimeout(()=>A().say(q.w.h),250);
  $("stage").querySelector(".opts").onclick=e=>{const b=e.target.closest(".opt");if(!b||b.disabled)return;const ok=answerFb(q,+b.dataset.j);log("q");if(ok){z.ok++;log("qc")}else{z.wrong.push(q.w);grade(K(q.w),0,"quiz")}
   $("next").onclick=()=>{z.i++;quizShow()}}}

/* ---------- tones ---------- */
const TM={"ā":1,"ē":1,"ī":1,"ō":1,"ū":1,"ǖ":1,"á":2,"é":2,"í":2,"ó":2,"ú":2,"ǘ":2,"ǎ":3,"ě":3,"ǐ":3,"ǒ":3,"ǔ":3,"ǚ":3,"à":4,"è":4,"ì":4,"ò":4,"ù":4,"ǜ":4};
const sylTone=s=>{for(const c of s)if(TM[c])return TM[c];return 0};
let TZ=null;
function toneStart(lv){if(needData())return;const lim=lv==="plan"?(PLAN?.lv||4):/^\d$/.test(lv)?+lv:4;
  const src=W().filter(w=>w.lv<=Math.max(lim,2)&&w.h.length<=2&&!/[一不]/.test(w.h)).filter(w=>{const sy=w.p.split(/\s+/);if(sy.length!==w.h.length)return false;const t=sy.map(sylTone);return!(t.length===2&&t[0]===3&&t[1]===3)});
  TZ={qs:shuffle(src).slice(0,10),i:0,ok:0,lv,show:false,miss:[]};runShell("ฝึกวรรณยุกต์");toneShow()}
const TBN=["","ˉ 1","ˊ 2","ˇ 3","ˋ 4"];
function toneShow(){const z=TZ;if(z.i>=z.qs.length){$("prog").textContent="";$("stage").innerHTML=`<div class="card center"><p class="big2">${z.ok}/${z.qs.length}</p><p>คำที่ตอบวรรณยุกต์ถูกทุกพยางค์</p>${z.miss.length?`<p class="sub">คำที่ยังพลาด แตะเพื่อดูรายละเอียด</p><div class="wl">${z.miss.map(w=>`<button class="chipw" data-open="${esc(K(w))}"><span class="zh">${esc(w.h)}</span> ${pyH(w.p)}</button>`).join("")}</div>`:""}<button class="pbtn" id="again">ฝึกอีกรอบ</button>${backPlanBtn()}</div>`;bindBack();$("again").onclick=()=>toneStart(z.lv);return}
  const w=z.qs[z.i],sy=w.p.split(/\s+/),tn=sy.map(sylTone),sel=sy.map(()=>null);$("prog").textContent=`${z.i+1} / ${z.qs.length} · ถูก ${z.ok}`;
  $("stage").innerHTML=`<div class="card quiz"><p class="qn">ฟังแล้วเลือกเสียงวรรณยุกต์ของแต่ละพยางค์</p><div class="qp"><button class="pbtn big" data-say="${esc(w.h)}">🔊 ฟังอีกครั้ง</button>
   <label class="tg"><input type="checkbox" id="tgz"${z.show?" checked":""}> แสดงตัวจีน</label><div class="fz zh sm" id="tz"${z.show?"":" hidden"}>${esc(w.h)}</div></div>
   ${sy.map((s,i)=>`<div class="tsyl"><span class="tlab">พยางค์ ${i+1}</span><div class="tbtns" data-i="${i}">${[1,2,3,4,0].map(t=>`<button class="tbtn" data-t="${t}">${t?TBN[t]:"เบา"}</button>`).join("")}</div></div>`).join("")}
   <button class="pbtn wide" id="chk" disabled>ตรวจคำตอบ</button><div id="fb"></div></div>`;
  setTimeout(()=>A().say(w.h),250);$("tgz").onchange=e=>{z.show=e.target.checked;$("tz").hidden=!z.show};
  $("stage").querySelectorAll(".tbtns").forEach(g=>g.onclick=e=>{const b=e.target.closest(".tbtn");if(!b||$("chk").hidden)return;g.querySelectorAll(".tbtn").forEach(x=>x.classList.toggle("on",x===b));sel[+g.dataset.i]=+b.dataset.t;$("chk").disabled=sel.some(x=>x===null)});
  $("chk").onclick=()=>{let all=true;sel.forEach((t,i)=>{const ok=t===tn[i];all=all&&ok;logTone(tn[i],ok);const g=$("stage").querySelector(`.tbtns[data-i="${i}"]`);g.querySelectorAll(".tbtn").forEach(b=>{b.disabled=true;if(+b.dataset.t===tn[i])b.classList.add("right");else if(+b.dataset.t===t)b.classList.add("wrong")})});
   log("t");if(all){z.ok++;log("tc")}else z.miss.push(w);$("chk").hidden=true;$("tz").hidden=false;
   $("fb").innerHTML=`<div class="fbx ${all?"ok":"bad"}"><b>${all?"ถูกต้อง":"ยังไม่ถูก"}</b> <span class="zh">${esc(w.h)}</span> ${pyH(w.p)} — ${esc(first(w.th))} ${sayBtn(w.h,"")}</div><button class="pbtn wide" id="next">ต่อไป</button>`;
   $("next").onclick=()=>{z.i++;toneShow()}}}

/* ---------- write from memory ---------- */
let WZ=null;
function writeStart(lv){if(needData())return;if(!window.HanziWriter){runShell("เขียนจากความจำ",`<div class="card center"><p>ตัววาดลำดับขีดยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง</p></div>`);return}
  const top=lv==="plan"?(PLAN?.lv||4):/^\d$/.test(lv)?+lv:4;
  let src=(lv==="saved"?pool("saved"):W().filter(w=>w.lv<=top)).filter(w=>w.h.length<=2&&/^[一-鿿]+$/.test(w.h));
  const studied=shuffle(src.filter(w=>SRS[K(w)])),fresh=src.filter(w=>!SRS[K(w)]).sort(prio).slice(0,120);
  const qs=[...studied.slice(0,5),...shuffle(fresh)].slice(0,8);
  WZ={qs:shuffle(qs),i:0,ok:0,lv,miss:[]};runShell("เขียนจากความจำ");writeShow()}
function writeShow(){const z=WZ;stopTTS();
  if(z.i>=z.qs.length){$("prog").textContent="";$("stage").innerHTML=`<div class="card center"><p class="big2">${z.ok}/${z.qs.length}</p><p>คำที่เขียนได้เองโดยไม่ต้องดูเฉลย</p>${z.miss.length?`<p class="sub">คำที่ควรเขียนซ้ำ (เพิ่มเข้าแฟลชการ์ดแล้ว)</p><div class="wl">${z.miss.map(w=>`<button class="chipw" data-open="${esc(K(w))}"><span class="zh">${esc(w.h)}</span> ${esc(first(w.th))}</button>`).join("")}</div>`:""}<div class="row center"><button class="pbtn" id="again">เขียนอีกชุด</button>${backPlanBtn()}</div></div>`;$("again").onclick=()=>writeStart(z.lv);bindBack();return}
  const w=z.qs[z.i],chars=[...w.h];let ci=0,mist=0,shown=false;$("prog").textContent=`${z.i+1} / ${z.qs.length} · ได้ ${z.ok}`;
  $("stage").innerHTML=`<div class="card quiz"><p class="qn">เขียนคำนี้จากความจำ (ตามลำดับขีด)</p><div class="qp"><div class="th big">${esc(first(w.th))}</div><div class="py big">${pyH(w.p)}</div><button class="pbtn ghost sm" data-say="${esc(w.h)}">🔊 ฟัง</button></div>
   <div class="wrow">${chars.map((c,i)=>`<div class="wbox${i===0?" on":""}" id="wb${i}"></div>`).join("")}</div>
   <p class="sub center" id="wmsg">เขียนตัวที่ 1 จาก ${chars.length} · พลาดเกิน 3 ครั้งจะมีขีดใบ้</p>
   <div class="row center"><button class="pbtn ghost" id="wshow">ดูเฉลย</button><button class="pbtn ghost" id="wskip">ข้าม</button></div><div id="fb"></div></div>`;
  setTimeout(()=>A().say(w.h),250);
  const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const finish=()=>{const ok=!shown&&mist<=chars.length*2;if(ok){z.ok++;log("wr")}else{z.miss.push(w);grade(K(w),0,"quiz")}log("wq");
    $("wshow").hidden=$("wskip").hidden=true;$("fb").innerHTML=`<div class="fbx ${ok?"ok":"bad"}"><b>${ok?"เขียนได้ถูกต้อง":shown?"ดูเฉลยแล้ว ลองจำรูปตัวอักษรไว้":"เขียนได้ แต่ยังพลาดหลายขีด"}</b> <span class="zh">${esc(w.h)}</span> ${pyH(w.p)} — ${esc(first(w.th))}</div><button class="pbtn wide" id="next">ต่อไป</button>`;$("next").onclick=()=>{z.i++;writeShow()}};
  const make=i=>{const el=$("wb"+i);if(!el)return;el.innerHTML="";const sz=Math.min(220,Math.floor((PR().clientWidth-80)/chars.length));
    const wr=HanziWriter.create(el,chars[i],{width:sz,height:sz,padding:10,showCharacter:false,showOutline:false,showHintAfterMisses:3,highlightOnComplete:true,strokeColor:css("--ink"),drawingColor:css("--hi"),highlightColor:css("--t3"),outlineColor:css("--rule"),drawingWidth:Math.max(14,sz/14),charDataLoader:(ch,ok,err)=>A().STROKES[ch]?ok(A().STROKES[ch]):err()});
    wr.quiz({onMistake:()=>{mist++},onComplete:r=>{el.classList.remove("on");wr.showCharacter();ci++;if(ci<chars.length){$("wb"+ci).classList.add("on");$("wmsg").textContent=`เขียนตัวที่ ${ci+1} จาก ${chars.length}`;make(ci)}else finish()}});
    el._w=wr};
  A().loadStrokes(w.h).then(()=>make(0)).catch(()=>{$("wmsg").textContent="โหลดลำดับขีดไม่ได้ กดข้ามได้"});
  $("wshow").onclick=()=>{shown=true;for(let i=0;i<chars.length;i++){const el=$("wb"+i);if(el&&el._w){try{el._w.cancelQuiz();el._w.showCharacter()}catch(e){}}else if(el){el.innerHTML=`<span class="zh" style="font-size:80px">${esc(chars[i])}</span>`}}finish()};
  $("wskip").onclick=()=>{shown=true;z.miss.push(w);grade(K(w),0,"quiz");z.i++;writeShow()}}

/* ---------- mock tests ---------- */
let VSET=null;
const seg=s=>{if(!VSET)VSET=new Set(W().map(w=>w.h));const out=[];let i=0;while(i<s.length){let L=Math.min(4,s.length-i);while(L>1&&!VSET.has(s.slice(i,i+L)))L--;out.push(s.slice(i,i+L));i+=L}return out};
function chunks(s){const body=s.replace(/[。？！.!?]$/,"");if(/[，、；：“”"]/.test(body))return null;const t=seg(body);if(t.length<3||t.length>7)return null;if(t.some(x=>x.length===1&&!VSET.has(x)&&!/[的了吗呢吧着过地得个也都很就在是不没和有我你他她它们这那]/.test(x)))return null;if(new Set(t).size!==t.length)return null;return{t,end:s.slice(body.length)}}
async function mockBuild(lv,n){if(lv===7&&!W().some(w=>w.lv===7))await new Promise(r=>{addEventListener("hsk:data",r,{once:true});A().loadMore();setTimeout(r,20000)});const r=rng(lv*1000+n*37+11);const lvPool=W().filter(w=>w.lv===lv);const src=lv<=1?W().filter(w=>w.lv<=1):W().filter(w=>w.lv===lv||w.lv===lv-1);
  await detAll(lvPool);if(lv>1)await detAll(W().filter(w=>w.lv===lv-1));
  const ord=shuffle(lvPool.slice().sort(prio).slice(0,Math.max(60,Math.round(lvPool.length*.7))),r);
  const withEx=ord.filter(w=>w.ex?.some(e=>e[0].includes(w.h)&&e[0].length<=30&&e[2]));const exOf=w=>w.ex.find(e=>e[0].includes(w.h)&&e[0].length<=30&&e[2]);
  const used=new Set,take=(arr,k)=>{const o=[];for(const w of arr){if(o.length>=k)break;if(!used.has(K(w))){used.add(K(w));o.push(w)}}return o};
  const L=[];take(ord,5).forEach(w=>L.push({k:"lw",w,...buildQ(w,src,"listen",r)}));
  const ls=take(withEx,5);ls.forEach(w=>{const e=exOf(w);const others=shuffle(withEx.filter(x=>x!==w),r).slice(0,3).map(x=>exOf(x)[2]);const opts=shuffle([e[2],...others],r);L.push({k:"ls",w,say:e[0],opts,ans:opts.indexOf(e[2])})});
  while(L.length<10){const w=take(ord,1)[0];if(!w)break;L.push({k:"lw",w,...buildQ(w,src,"listen",r)})}
  const R=[];take(withEx,6).forEach(w=>{const e=exOf(w);const ds=distract(w,src.filter(x=>!e[0].includes(x.h)),3,r,"h");const opts=shuffle([w,...ds],r);R.push({k:"fill",w,s:e[0].replace(w.h,"（　　）"),tr:e[2],opts,ans:opts.indexOf(w)})});
  while(R.length<10){const w=take(ord,1)[0];if(!w)break;R.push({k:"mean",w,...buildQ(w,src,"meaning",r)})}
  const Wt=[];for(const w of withEx){if(Wt.length>=5)break;if(used.has(K(w)))continue;const e=exOf(w);const c=chunks(e[0]);if(!c)continue;used.add(K(w));Wt.push({k:"order",w,s:e[0],tr:e[2],c:c.t,end:c.end,sh:shuffle(c.t.map((x,i)=>i),r)})}
  for(const w of ord){if(Wt.length>=5)break;if(used.has(K(w)))continue;used.add(K(w));Wt.push({k:"rev",w,...buildQ(w,src,"reverse",r)})}
  return{lv,n,secs:[["听力 ฟัง",L],["阅读 อ่าน",R],["书写 เขียน",Wt]]}}
const REAL={4:1};let RM=null;
const loadReal=()=>RM||(RM=(window.getJ?getJ("mock4.json"):fetch("mock4.json").then(r=>r.json())).catch(e=>{RM=null;throw e}));
function mockHome(){runShell("ข้อสอบจำลอง HSK 3.0",`<div class="card"><b>HSK 4 · ข้อสอบจำลองรูปแบบจริง 13 ชุด</b><p class="sub">รูปแบบเดียวกับข้อสอบ HSK 3.0 ระดับ 4 ได้แก่ 听力 32 ข้อ (ราว 20 นาที), 阅读 32 ข้อ (30 นาที) และ 写作 6 ข้อ (25 นาที) เต็ม 300 ผ่าน 180 ระหว่างสอบไม่บอกเฉลย ดูเฉลยและบทพูดได้หลังส่ง</p><p class="sub">ชุด 4–13 อิงเนื้อหา 4上 บท 1–10 + 4下 บท 11–20 (จับคู่บท) · หลังสอบมีสรุปคำ/ไวยากรณ์ที่ควรทบทวน</p>
  <div class="msetgrid">${Array.from({length:13},(_,i)=>i+1).map(n=>{const r=MOCK[`4-${n}`],pr=LS.get(PKn(4,n),null),cont=!!pr;return`<div class="mset"><button class="pbtn ${r?(r.s>=180?"ok":"bad"):""}" data-real="${n}">ชุด ${n}<small>${cont?"ทำค้างไว้":r?`ล่าสุด ${r.s}/300`:"ยังไม่ได้ทำ"}</small></button>${r&&r.ans?`<button class="pbtn ghost sm" data-rev="${n}">ดูเฉลยล่าสุด</button>`:""}</div>`}).join("")}</div></div>
  <div class="card soft"><b>แบบฝึกรวมระดับอื่น</b><p class="sub">ระดับ 1–3, 5, 6, 7–9 ยังเป็นแบบฝึกที่สร้างจากคลังคำ ยังไม่ใช่รูปแบบข้อสอบจริง (กำลังทยอยทำเพิ่ม)</p>
  <div class="mgrid">${[1,2,3,5,6,7].map(l=>`<div><b>HSK ${LVN(l)}</b><div class="row">${[1,2,3].map(n=>{const r=MOCK[`${l}-${n}`];return`<button class="pbtn ${r?(r.s>=180?"ok":"bad"):"ghost"}" data-l="${l}" data-n="${n}">ชุด ${n}${r?`<small>${r.s}/300</small>`:""}</button>`}).join("")}</div></div>`).join("")}</div></div>`);
  $("stage").querySelectorAll("[data-l]").forEach(b=>b.onclick=async()=>{$("stage").innerHTML=`<div class="card center"><p>กำลังเตรียมแบบฝึก…</p></div>`;const T=await mockBuild(+b.dataset.l,+b.dataset.n);mockRun(T)});
  $("stage").querySelectorAll("[data-rev]").forEach(b=>b.onclick=()=>realReview(4,+b.dataset.rev));$("stage").querySelectorAll("[data-real]").forEach(b=>b.onclick=async()=>{$("stage").innerHTML=`<div class="card center"><p>กำลังเตรียมข้อสอบ…</p></div>`;try{const d=await loadReal();realStart(4,+b.dataset.real,d["4"][+b.dataset.real-1])}catch(e){$("stage").innerHTML=`<div class="card center"><p>โหลดข้อสอบไม่ได้ ลองต่อเน็ตแล้วเปิดใหม่</p></div>`}})}

/* ---- real-format exam ---- */
const ABCD="ABCDEF";
function speakLines(lines,onStart){try{window.playSeq(lines.map(([who,t],i)=>({t,who,gap:t.startsWith("问")?900:700})),onStart)}catch(e){}}
function realBuild(S){const secs=[
   {k:"L",name:"听力 ฟัง",min:20,pages:[...S.L1.map(x=>({t:"L",x,qs:[x]})),...S.L2.map(x=>({t:"L",x,qs:x.qs||[x]}))]},
   {k:"R",name:"阅读 อ่าน",min:30,pages:[...S.R1a.i.map(x=>({t:"R1",bank:S.R1a.o,x,qs:[x]})),...S.R1b.i.map(x=>({t:"R1",bank:S.R1b.o,x,qs:[x]})),...S.R2.map(x=>({t:"R2",x,qs:x.qs})),...S.R3.map(x=>({t:"R3",x,qs:x.a.map((a,i)=>({a,i}))}))]},
   {k:"W",name:"写作 เขียน",min:25,pages:[...S.W1.map(x=>({t:"W1",x,qs:[x]})),{t:"W2",x:S.W2,qs:[S.W2]}]}];
  let no=0;for(const sc of secs)for(const p of sc.pages)for(const q of p.qs)q.no=++no;secs.meta=S&&S.meta||null;secs.review=S&&S.review||null;return secs}
/* ---------- post-exam review (what to review after a mock test) ---------- */
let RVADD=[];
const rvWordOf=t=>{try{return W().find(w=>w.h===t||w.id===t||K(w)===t)||A().WMAP?.[t]||null}catch(e){return null}};
const rvShort=(s,n)=>{s=String(s??"");return s.length>n?s.slice(0,n-1)+"…":s};
function collectReview(secs,ans,wself,rub){
  const wrong=[],counts=new Map();
  const add=t=>{if(typeof t!=="string")return;t=t.trim();if(t)counts.set(t,(counts.get(t)||0)+1)};
  const tagsOf=(q,p)=>{let a=q&&q.rv;if(!Array.isArray(a)&&p&&p.t==="R3"&&p.x&&Array.isArray(p.x.rv)){const c=p.x.rv[q&&q.i];a=Array.isArray(c)?c:[c]}if(!Array.isArray(a)&&p&&p.x&&Array.isArray(p.x.rv))a=p.x.rv;if(!Array.isArray(a))a=[];return a.filter(x=>typeof x==="string"&&x.trim())};
  for(const sc of secs.slice(0,2)){
    for(const p of sc.pages){
      for(const q of p.qs||[]){
        const u=ans.get(q.no);
        if(u===q.a)continue;
        const tags=tagsOf(q,p);tags.forEach(add);
        let correct="";
        if(sc.k==="L"||p.t==="R2")correct=(q.o||[])[q.a]??"";
        else if(p.t==="R1")correct=(p.bank||[])[q.a]??"";
        else if(p.t==="R3")correct=(p.x&&p.x.o||[])[q.a]??"";
        const text=(p.t==="R1"?p.x&&p.x.t:q.q)||"";
        wrong.push({no:q.no,sec:sc.k,t:p.t,text,correct,tags});
      }
    }
  }
  const wsec=secs[2]||{pages:[]};let wi=0;
  for(const p of wsec.pages){
    if(p.t==="W1"){
      if(Array.isArray(wself)){
        const q=p.qs[0];
        if(wself[wi]===false){
          const tags=(Array.isArray(p.x&&p.x.rv)&&p.x.rv.length?p.x.rv:[p.x&&p.x.w]).filter(x=>typeof x==="string"&&x.trim());tags.forEach(add);
          wrong.push({no:q.no,sec:"W",t:"W1",text:p.x&&p.x.w||"",correct:p.x&&p.x.ex||"",tags});
        }
      }
      wi++;
    }else if(p.t==="W2"){
      if(Array.isArray(rub)&&rub.length&&!rub.every(Boolean)){
        const q=p.qs[0];const tags=(Array.isArray(p.x&&p.x.rv)?p.x.rv:["写短文"]).filter(x=>typeof x==="string"&&x.trim());tags.forEach(add);
        wrong.push({no:q.no,sec:"W",t:"W2",text:p.x&&p.x.t||"",correct:p.x&&p.x.ex||"",tags});
      }
    }
  }
  return {wrong,tags:[...counts].map(([t,n])=>({t,n})).sort((a,b)=>b.n-a.n||a.t.localeCompare(b.t))};
}
function reviewHtml(secs,ans,wself,rub,scores){
  RVADD=[];
  const {wrong,tags}=collectReview(secs,ans,wself,rub);
  const meta=secs.meta||null,rev=secs.review||null;
  const rw=new Set(rev&&rev.words||[]),rg=new Set(rev&&rev.grammar||[]);
  let vocab=[],grammar=[];
  const classify=arr=>{for(const {t,n} of arr){const w=rvWordOf(t);if(w||rw.has(t))vocab.push({t,n,w});else grammar.push({t,n})}};
  if(tags.length)classify(tags);
  else {const fb=[...(rev&&rev.words||[]).map(t=>({t,n:0})),...(rev&&rev.grammar||[]).map(t=>({t,n:0}))];if(fb.length)classify(fb);else{const w1=(secs[2]&&secs[2].pages||[]).filter(p=>p.t==="W1").map(p=>p.x&&p.x.w).filter(Boolean);vocab=w1.map(t=>({t,n:0,w:rvWordOf(t)}))}}
  let h=`<div class="card rvplan"><b>สิ่งที่ต้องทบทวนหลังสอบ</b>`;
  if(meta&&meta.lesson)h+=`<p class="sub">บทที่ ${meta.lessonA?`${esc(meta.lessonA)} + ${esc(meta.lesson)}`:esc(meta.lesson)} · ${esc(meta.title||"")}${meta.titleTh?` — ${esc(meta.titleTh)}`:""}</p>`;
  if(Array.isArray(scores)){
    const names=["听力 ฟัง","阅读 อ่าน","写作 เขียน"];
    const weak=names.filter((_,i)=>(scores[i]??100)<60);
    if(weak.length)h+=`<p class="sub"><b>พาร์ทที่ควรทบทวนเพิ่ม:</b> ${weak.map(esc).join(" · ")}</p>`;
    else h+=`<p class="sub">คะแนนทุกพาร์ทผ่านเกณฑ์ 60% — ทบทวนเฉพาะข้อที่ผิดเพิ่มเติม</p>`;
  }
  if(!wrong.length)h+=`<p class="sub">เยี่ยมมาก! ไม่มีข้อที่ตอบผิดในการตรวจอัตโนมัติ — ทบทวนเพิ่มเติมด้านล่างได้เลย</p>`;
  const isFallback=!tags.length;
  if(vocab.length||grammar.length){
    h+=`<p class="sub" style="margin-top:10px"><b>${isFallback?"คำ/ไวยากรณ์สำคัญของบท (ทบทวนเพิ่มเติม)":"คำ/ไวยากรณ์ที่ควรทบทวน (จากข้อที่ผิด)"}</b></p><div class="rvchips">`;
    h+=vocab.map(({t,n,w})=>`<span class="rvtag">${esc(t)}${w&&w.p?` <small>${esc(w.p)}</small>`:""}${w&&w.th?` · ${esc(rvShort(first(w.th),42))}`:""}${n?` <b>×${n}</b>`:""}</span>`).join("");
    h+=grammar.map(({t,n})=>`<span class="rvtag grammar">${esc(t)}${n?` <b>×${n}</b>`:""}</span>`).join("");
    h+=`</div>`;
  }
  if(wrong.length){
    const groups=[["L","听力 ฟัง"],["R","阅读 อ่าน"],["W","写作 เขียน"]];
    h+=`<details class="rvwrong" open><summary>ข้อที่ต้องทบทวน / ตอบผิด (${wrong.length} ข้อ)</summary>`;
    for(const [k,label] of groups){
      const items=wrong.filter(x=>x.sec===k);if(!items.length)continue;
      h+=`<div class="ritem"><b>${label} · ${items.length} ข้อ</b><ul>`;
      for(const w of items){
        let ansTxt;
        if(w.t==="W1")ansTxt=`คำ: <span class="zh">${esc(w.text)}</span> · ตัวอย่าง: <span class="zh">${esc(rvShort(w.correct,70))}</span>`;
        else if(w.t==="W2")ansTxt=`เขียนเรียงความไม่น้อยกว่า 80 ตัวอักษร — ดูตัวอย่างในส่วนเฉลย`;
        else ansTxt=`เฉลย: <span class="zh">${esc(w.correct)}</span>`;
        const qtxt=(w.t==="R1"||w.t==="R2"||w.t==="W2")&&w.text?` · ${esc(rvShort(w.text,55))}`:"";
        h+=`<li><span class="num">ข้อ ${w.no}</span>${qtxt} · ${ansTxt}${w.tags.length?` <span class="tag">${esc(w.tags.slice(0,3).join(" · "))}</span>`:""}</li>`;
      }
      h+=`</ul></div>`;
    }
    h+=`</details>`;
  }
  const addable=vocab.filter(x=>x.w);RVADD=addable.map(x=>x.t);
  if(RVADD.length)h+=`<div class="row" style="margin-top:10px"><button class="pbtn sm" id="rvAdd">＋ เพิ่มคำที่ต้องทบทวนลงแฟลชการ์ด (${RVADD.length} คำ)</button></div><p class="rvnote">เพิ่มแล้วคำจะอยู่ในคิวทบทวนของแท็บฝึก (ครบกำหนดใน 10 นาที)</p>`;
  h+=`</div>`;
  return h;
}
function bindReview(){const b=$("rvAdd");if(!b)return;b.onclick=()=>{let n=0;for(const t of RVADD){const w=rvWordOf(t);if(w){grade(K(w),0,"mock");n++}}if(n){save();b.disabled=true;b.textContent=`บันทึก ${n} คำลงแฟลชการ์ดแล้ว ✓ (ดูในแท็บฝึก)`}}}
const PK="hsk_mprog";const PKn=(lv,n)=>`${PK}_${lv}-${n}`;
function realSave(){const z=MT;if(!z||!z.real||z.done)return;LS.set(PKn(z.lv,z.n),{lv:z.lv,n:z.n,s:z.s,p:z.p,ans:[...z.ans],plays:[...z.plays],t0:z.t0,el:Date.now()-z.st})}
function realStart(lv,n,S){const secs=realBuild(S);const pr=LS.get(PKn(lv,n),null);
  const fresh=()=>{try{localStorage.removeItem(PKn(lv,n))}catch(e){}MT={real:1,lv,n,secs,s:0,p:0,ans:new Map,plays:new Map,t0:Date.now(),st:Date.now()};realIntro()};
  if(pr&&pr.lv===lv&&pr.n===n){const cnt=pr.ans.length;
    $("stage").innerHTML=`<div class="card center"><p><b>มีข้อสอบชุดนี้ที่ทำค้างไว้</b></p><p class="sub">ตอบไปแล้ว ${cnt} ข้อ · ค้างอยู่ที่พาร์ท ${pr.s+1}/3</p><div class="row center"><button class="pbtn" id="resume">ทำต่อจากเดิม</button><button class="pbtn ghost" id="restart">เริ่มใหม่</button></div></div>`;
    $("resume").onclick=()=>{MT={real:1,lv,n,secs,s:pr.s,p:pr.p,ans:new Map(pr.ans),plays:new Map(pr.plays),t0:pr.t0,st:Date.now()-Math.min(pr.el||0,secs[pr.s].min*6e4)};realShow()};$("restart").onclick=fresh;return}
  fresh()}
function realIntro(){const z=MT,sc=z.secs[z.s];stopTTS();z.timeUp=false;const nq=sc.pages.reduce((a,p)=>a+p.qs.length,0);
  $("prog").textContent=`HSK ${z.lv} ชุด ${z.n}`;
  $("stage").innerHTML=`<div class="card center"><p class="sub">พาร์ทที่ ${z.s+1}/3</p><p class="big2">${esc(sc.name)}</p><p>${nq} ข้อ · ราว ${sc.min} นาที</p>
   <p class="sub">${sc.k==="L"?"กดฟังได้ 2 ครั้งต่อข้อ (สอบจริงเปิดให้ฟังครั้งเดียว) ฟังแล้วเลือกคำตอบ":sc.k==="R"?"เลือกคำตอบได้เลย ย้อนกลับไปแก้ในพาร์ทนี้ได้":"พิมพ์ประโยคภาษาจีน ใช้คีย์บอร์ดจีน (พินอิน หรือเขียนด้วยมือ) ของ iPhone ได้"}</p>
   <button class="pbtn" id="go">เริ่ม</button></div>`;$("go").onclick=()=>{z.st=Date.now();z.p=0;realShow()}}
const tleft=()=>{const sc=MT.secs[MT.s],l=sc.min*60-Math.round((Date.now()-MT.st)/1000);return l};
function timeUp(){const z=MT;if(!z||!z.real||z.done||z.timeUp)return;z.timeUp=true;clearInterval(TMR);stopTTS();if(z.s<2){z.s++;z.i=0;z.p=0;realIntro();window.scrollTo(0,0)}else{realGrade(true)}}
let TMR=0;function tick(){clearInterval(TMR);TMR=setInterval(()=>{if(!MT||!MT.real||!$("tm")){clearInterval(TMR);return}const l=tleft();$("tm").textContent=l>0?`${Math.floor(l/60)}:${String(l%60).padStart(2,"0")}`:"หมดเวลา";$("tm").classList.toggle("late",l<=60);if(l<=0){clearInterval(TMR);timeUp()}},1000)}
function realShow(){const z=MT,sc=z.secs[z.s],pg=sc.pages[z.p];stopTTS();realSave();
  const first=pg.qs[0].no,last=pg.qs[pg.qs.length-1].no;$("prog").innerHTML=`${esc(sc.name)} · ข้อ ${first}${last>first?"–"+last:""} <b id="tm" class="tm"></b>`;tick();
  const optList=(q,key)=>`<div class="opts col">${q.o.map((o,j)=>`<button class="opt left${z.ans.get(key)===j?" sel":""}" data-k="${key}" data-j="${j}"><b class="ab">${ABCD[j]}</b> ${esc(o)}</button>`).join("")}</div>`;
  let h="";
  if(pg.t==="L"){const key="p"+pg.qs[0].no,pl=z.plays.get(key)||0;
    h=`<div class="card quiz"><div class="qp"><button class="pbtn big" id="play"${pl>=2?" disabled":""}>🔊 ${pl?"ฟังอีกครั้ง":"เริ่มฟัง"}</button><span class="sub">ฟังได้อีก ${2-pl} ครั้ง</span></div>${pg.qs.map(q=>`<p class="qn">${q.no}.</p>${optList(q,q.no)}`).join("")}</div>`}
  else if(pg.t==="R1")h=`<div class="card quiz"><p class="qn">选词填空 เลือกคำเติมในช่องว่าง (มีตัวหลอก 1 คำ)</p><div class="bank">${pg.bank.map((w,j)=>`<span><b>${ABCD[j]}</b> ${esc(w)}</span>`).join("")}</div><p class="rtxt zh">${pg.qs[0].no}. ${esc(pg.x.t).replace(/\n/g,"<br>")}</p><div class="opts six">${pg.bank.map((w,j)=>`<button class="opt${z.ans.get(pg.qs[0].no)===j?" sel":""}" data-k="${pg.qs[0].no}" data-j="${j}"><b class="ab">${ABCD[j]}</b> <span class="zh">${esc(w)}</span></button>`).join("")}</div></div>`;
  else if(pg.t==="R2")h=`<div class="card quiz"><p class="qn">${first}${last>first?"～"+last:""}. 请选出正确答案</p><p class="rtxt zh">${esc(pg.x.p)}</p>${pg.qs.map(q=>`<p class="qq zh">${q.no}. ${esc(q.q)}</p>${optList(q,q.no)}`).join("")}</div>`;
  else if(pg.t==="R3"){let p=esc(pg.x.p);pg.qs.forEach((q,i)=>{const v=z.ans.get(q.no);p=p.replace(`（${i+1}）`,`<span class="blank">（${q.no}）<select data-k="${q.no}" aria-label="ช่องที่ ${q.no}"><option value="">เลือก</option>${pg.x.o.map((o,j)=>`<option value="${j}"${v===j?" selected":""}>${ABCD[j]}</option>`).join("")}</select></span>`)});
    h=`<div class="card quiz"><p class="qn">选句填空 เลือกประโยคเติมในช่องว่าง</p><p class="rtxt zh r3">${p}</p><div class="bank col">${pg.x.o.map((o,j)=>`<span><b>${ABCD[j]}</b> <span class="zh">${esc(o)}</span></span>`).join("")}</div></div>`}
  else if(pg.t==="W1")h=`<div class="card quiz"><p class="qn">${first}. 看图，用词造句 ดูภาพแล้วแต่งประโยคด้วยคำที่กำหนด</p><div class="pic"><span class="sub">ภาพ (คำบรรยายแทนรูป)</span><p>${esc(String(pg.x.th).replace(/^ภาพ:\s*/,""))}</p></div><p class="wword zh">${esc(pg.x.w)}</p><textarea class="wta zh" data-k="${first}" rows="2" placeholder="พิมพ์ประโยคภาษาจีนที่ใช้คำว่า ${esc(pg.x.w)}">${esc(z.ans.get(first)||"")}</textarea></div>`;
  else if(pg.t==="W2")h=`<div class="card quiz"><p class="qn">${first}. 写短文</p><p class="rtxt zh">${esc(pg.x.t)}</p><p class="sub">${esc(pg.x.th)}</p><textarea class="wta zh big" data-k="${first}" rows="8" placeholder="เขียนอย่างน้อย 80 ตัวอักษร">${esc(z.ans.get(first)||"")}</textarea><p class="sub" id="cc"></p></div>`;
  const lastPage=z.p===sc.pages.length-1;
  $("stage").innerHTML=h+`<div class="row navr"><button class="pbtn ghost" id="prev"${z.p?"":" disabled"}>← ก่อนหน้า</button><span class="sub">ข้อ ${last-sc.pages[0].qs[0].no+1}/${sc.pages.reduce((a,p)=>a+p.qs.length,0)}</span><button class="pbtn" id="nextp">${lastPage?(z.s<2?"จบพาร์ทนี้":"ส่งข้อสอบ"):"ถัดไป →"}</button></div>`;
  const st=$("stage");
  st.querySelectorAll(".opt[data-k]").forEach(b=>b.onclick=()=>{z.ans.set(+b.dataset.k,+b.dataset.j);realSave();st.querySelectorAll(`.opt[data-k="${b.dataset.k}"]`).forEach(x=>x.classList.toggle("sel",x===b))});
  st.querySelectorAll("select[data-k]").forEach(s=>s.onchange=()=>{s.value===""?z.ans.delete(+s.dataset.k):z.ans.set(+s.dataset.k,+s.value);realSave()});
  const cc=()=>{const t=st.querySelector(".wta.big");if(t)$("cc").textContent=`${hanCount(t.value)} ตัวอักษร (ต้องการอย่างน้อย 80)`};
  st.querySelectorAll(".wta").forEach(t=>t.oninput=()=>{z.ans.set(+t.dataset.k,t.value);cc();clearTimeout(t._sv);t._sv=setTimeout(realSave,600)});cc();
  if(pg.t==="L"){const key="p"+first,btn=$("play"),lines=[...(pg.x.d||pg.x.p),...pg.qs.map(q=>["","问："+q.q])];
    const go=()=>{if(!btn.isConnected)return;const pl=z.plays.get(key)||0;if(pl>=2)return;let counted=false;const mark=()=>{if(counted||!btn.isConnected)return;counted=true;const n=(z.plays.get(key)||0)+1;z.plays.set(key,n);realSave();btn.textContent="🔊 ฟังอีกครั้ง";btn.disabled=n>=2;if(btn.nextElementSibling)btn.nextElementSibling.textContent=`ฟังได้อีก ${2-n} ครั้ง`};
      btn.disabled=true;speakLines(lines,mark);setTimeout(()=>{if(!counted&&btn.isConnected){btn.disabled=false;btn.textContent=pl?"🔊 ฟังอีกครั้ง":"🔊 เริ่มฟัง"}},4000)};
    btn.onclick=go;if(!z.plays.get(key))setTimeout(go,350)}
  $("prev").onclick=()=>{z.p--;realShow();window.scrollTo(0,0)};
  $("nextp").onclick=()=>{if(!lastPage){z.p++;realShow();window.scrollTo(0,0);return}
    const un=sc.pages.flatMap(p=>p.qs).filter(q=>!z.ans.has(q.no)||z.ans.get(q.no)==="").length;
    if(un&&$("nextp").dataset.c!=="1"){$("nextp").dataset.c="1";$("nextp").textContent=`ยังไม่ได้ตอบ ${un} ข้อ · แตะอีกครั้งเพื่อไปต่อ`;return}
    stopTTS();if(z.s<2){z.s++;realIntro()}else realGrade()}}
const hanCount=t=>(String(t||"").match(/[一-鿿]/g)||[]).length;
const wAuto=(t,w)=>{t=String(t||"").trim();return t.includes(w)&&hanCount(t)>=Math.max(5,w.length+3)&&/[。！？!?]$/.test(t)};
function realGrade(force){const z=MT;const res=[0,0];const tot=[0,0];
  z.secs.slice(0,2).forEach((sc,i)=>{for(const p of sc.pages)for(const q of p.qs){tot[i]++;if(z.ans.get(q.no)===q.a)res[i]++}});
  z.sc=[Math.round(res[0]/tot[0]*100),Math.round(res[1]/tot[1]*100)];z.raw=[res,tot];
  const W=z.secs[2].pages;z.wself=W.slice(0,5).map(p=>wAuto(z.ans.get(p.qs[0].no),p.x.w));
  const okLen=hanCount(z.ans.get(W[5].qs[0].no))>=80;z.rub=[okLen,okLen,okLen,okLen];
  if(force){z.auto=true;realEnd()}else realWriting()}
function realWriting(){const z=MT,W=z.secs[2].pages;$("prog").textContent="ตรวจพาร์ทเขียน";clearInterval(TMR);
  $("stage").innerHTML=`<div class="card"><b>ตรวจพาร์ทเขียนด้วยตัวเอง</b><p class="sub">พาร์ทเขียนตรวจอัตโนมัติได้ไม่แม่น แอปตรวจเบื้องต้นให้แล้ว (มีคำที่กำหนด, ยาวพอ, มีเครื่องหมายจบประโยค) เทียบกับตัวอย่างคำตอบ แล้วแก้ผลตรวจได้</p></div>
   ${W.slice(0,5).map((p,i)=>`<div class="card"><p class="qn">${p.qs[0].no}. คำ: <b class="zh">${esc(p.x.w)}</b></p><p class="zh ansl">คำตอบของคุณ: ${esc(z.ans.get(p.qs[0].no)||"—")}</p><p class="zh ansl ok2">ตัวอย่าง: ${esc(p.x.ex)}</p>
    <div class="seg" data-w="${i}"><button aria-pressed="${z.wself[i]}" data-v="1">ถูก</button><button aria-pressed="${!z.wself[i]}" data-v="0">ยังไม่ถูก</button></div></div>`).join("")}
   <div class="card"><p class="qn">70. เรียงความ · ${hanCount(z.ans.get(W[5].qs[0].no))} ตัวอักษร</p><p class="zh ansl">${esc(z.ans.get(W[5].qs[0].no)||"—")}</p><details><summary>ดูเรียงความตัวอย่าง</summary><p class="zh ansl ok2">${esc(W[5].x.ex)}</p></details>
    ${["ยาวอย่างน้อย 80 ตัวอักษร","ตรงหัวข้อ","ไวยากรณ์ส่วนใหญ่ถูก","ใช้คำเชื่อม/คำศัพท์หลากหลาย (因为…所以, 虽然…但是 ฯลฯ)"].map((r,i)=>`<label class="rub"><input type="checkbox" data-r="${i}"${z.rub[i]?" checked":""}> ${r}</label>`).join("")}</div>
   <button class="pbtn wide" id="fin">ดูคะแนน</button>`;
  $("stage").querySelectorAll("[data-w]").forEach(g=>g.onclick=e=>{const b=e.target.closest("button");if(!b)return;z.wself[+g.dataset.w]=b.dataset.v==="1";g.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b))});
  $("stage").querySelectorAll("[data-r]").forEach(c=>c.onchange=()=>z.rub[+c.dataset.r]=c.checked);
  $("fin").onclick=realEnd;window.scrollTo(0,0)}
function revHtml(secs,ans){const raw=[[0,0],[0,0]];secs.slice(0,2).forEach((sc,i)=>{for(const p of sc.pages)for(const q of p.qs){raw[i][1]++;if(ans.get(q.no)===q.a)raw[i][0]++}});
  return secs.slice(0,2).map((sc,i)=>`<details class="card rev"><summary><b>${esc(sc.name)}</b> · ถูก ${raw[i][0]}/${raw[i][1]} ข้อ</summary>${sc.pages.map(p=>{
    const lines=p.t==="L"?(p.x.d||p.x.p):null;
    const head=lines?`<div class="scr zh"><button class="say" data-say="${esc(lines.map(l=>l[1]).join("。"))}" aria-label="ฟังบทพูดนี้อีกครั้ง" style="float:right">🔊</button>${lines.map(([w,t])=>`<p>${w?`<b>${w}：</b>`:""}${esc(t)}</p>`).join("")}</div>`:p.t==="R1"?`<p class="zh">${esc(p.x.t).replace(/\n/g,"<br>")}</p>`:`<p class="zh sm2">${esc(p.x.p)}</p>`;
    const opts=p.t==="R1"?p.bank:p.t==="R3"?p.x.o:null;
    return`<div class="ritem">${head}${p.qs.map(q=>{const u=ans.get(q.no),ok=u===q.a,o=opts||q.o;return`<p class="${ok?"rok":"rbad"}">${ok?"✓":"✗"} ${q.no}. ${q.q?`<span class="zh">${esc(q.q)}</span> `:""}เฉลย <b class="zh">${ABCD[q.a]} ${esc(o[q.a])}</b>${ok?"":` · คุณตอบ ${u==null?"—":ABCD[u]}`}</p>`}).join("")}</div>`}).join("")}</details>`).join("")}
async function realReview(lv,n){const r=MOCK[`${lv}-${n}`];if(!r||!r.ans)return;$("stage").innerHTML=`<div class="card center"><p>กำลังเปิดเฉลย…</p></div>`;
  try{const d=await loadReal();const secs=realBuild(d[String(lv)][n-1]);const rvHtml=reviewHtml(secs,new Map(r.ans),r.wself,r.rub,r.sec||null);
    $("stage").innerHTML=`<div class="card center"><p class="sub">HSK ${lv} ชุด ${n} · ทำเมื่อ ${esc(r.d)}</p><p class="big2">${r.s}<small>/300</small></p></div><h2 class="h2">เฉลยและบทพูด</h2>${rvHtml}${revHtml(secs,new Map(r.ans))}<div class="row center"><button class="pbtn" id="mh">กลับไปหน้าข้อสอบ</button></div>`;$("mh").onclick=mockHome;bindReview();window.scrollTo(0,0)}
  catch(e){$("stage").innerHTML=`<div class="card center"><p>เปิดเฉลยไม่ได้</p></div>`}}
function realEnd(){clearInterval(TMR);const z=MT;const ws=Math.round(z.wself.filter(Boolean).length*12+z.rub.filter(Boolean).length*10);const sc=[...z.sc,ws],tot=sc.reduce((a,b)=>a+b,0);
  MOCK[`${z.lv}-${z.n}`]={s:tot,sec:sc,d:today(),t:Date.now(),m:Math.round((Date.now()-z.t0)/6e4),real:1,ans:[...z.ans].filter(([k,v])=>typeof v==="number"),raw:z.raw,wself:z.wself,rub:z.rub};z.done=1;try{localStorage.removeItem(PKn(z.lv,z.n))}catch(e){}log("m");save();$("prog").textContent="";
  const rev=revHtml(z.secs,z.ans);const rvHtml=reviewHtml(z.secs,z.ans,z.wself,z.rub,sc);
  $("stage").innerHTML=`<div class="card center"><p class="sub">HSK 4 ข้อสอบจำลองชุด ${z.n}</p><p class="big2">${tot}<small>/300</small></p><p>${tot>=180?"ผ่านเกณฑ์ (180)":"ยังไม่ถึงเกณฑ์ผ่าน 180"} ${tot>=250?"· ถึงเป้า 250+ แล้ว":`· ห่างเป้า 250 อีก ${Math.max(0,250-tot)} คะแนน`}</p>
   <div class="secs">${z.secs.map((s,i)=>`<div><span>${esc(s.name)}</span><div class="bar"><b style="width:${sc[i]}%;background:var(${sc[i]>=60?"--t3":"--hi"})"></b></div><b>${sc[i]}</b></div>`).join("")}</div><p class="sub">ใช้เวลา ${MOCK[`${z.lv}-${z.n}`].m} นาที</p></div>
   <h2 class="h2">เฉลยและบทพูด</h2>${rvHtml}${rev}<div class="row center"><button class="pbtn" id="mh">กลับไปหน้าข้อสอบ</button>${backPlanBtn()}</div>`;$("mh").onclick=mockHome;bindReview();bindBack();window.scrollTo(0,0)}
let MT=null;
function mockRun(T){MT={T,s:0,i:0,res:T.secs.map(()=>[]),t0:Date.now()};mockShow()}
function mockShow(){const z=MT,sec=z.T.secs[z.s];if(!sec){return mockEnd()}const q=sec[1][z.i];if(!q){z.s++;z.i=0;if(z.T.secs[z.s])$("stage").innerHTML=`<div class="card center"><p>จบพาร์ท ${esc(sec[0])}</p><button class="pbtn" id="nx">เริ่มพาร์ท ${esc(z.T.secs[z.s][0])}</button></div>`,$("nx").onclick=mockShow;else mockEnd();return}
  $("prog").textContent=`HSK ${LVN(z.T.lv)} ชุด ${z.T.n} · ${sec[0]} ${z.i+1}/${sec[1].length}`;let html="";
  if(q.k==="lw"||q.k==="mean"||q.k==="rev")html=qHtml(q,z.i,sec[1].length);
  else if(q.k==="ls")html=`<div class="card quiz"><p class="qn">ฟังประโยค แล้วเลือกความหมายที่ถูกต้อง</p><div class="qp"><button class="pbtn big" data-say="${esc(q.say)}">🔊 ฟังอีกครั้ง</button></div><div class="opts col">${q.opts.map((o,j)=>`<button class="opt left" data-j="${j}">${esc(o)}</button>`).join("")}</div><div id="fb"></div></div>`;
  else if(q.k==="fill")html=`<div class="card quiz"><p class="qn">เลือกคำที่เติมในช่องว่างได้ถูกต้อง</p><div class="qp"><div class="zh sent">${esc(q.s)}</div></div><div class="opts">${q.opts.map((o,j)=>`<button class="opt" data-j="${j}"><span class="zh">${esc(o.h)}</span></button>`).join("")}</div><div id="fb"></div></div>`;
  else if(q.k==="order")html=`<div class="card quiz"><p class="qn">แตะคำเรียงให้เป็นประโยคที่ถูกต้อง</p><div class="built zh" id="built"></div><div class="opts chunks">${q.sh.map(i=>`<button class="opt chip2" data-c="${i}"><span class="zh">${esc(q.c[i])}</span></button>`).join("")}</div><div class="row"><button class="pbtn ghost" id="undo">ลบคำล่าสุด</button><button class="pbtn" id="chk" disabled>ตรวจคำตอบ</button></div><div id="fb"></div></div>`;
  $("stage").innerHTML=html;if(q.k==="lw")setTimeout(()=>A().say(q.w.h),250);if(q.k==="ls")setTimeout(()=>A().say(q.say),250);
  const done=(ok,extra)=>{z.res[z.s].push(ok?1:0);if(!ok)grade(K(q.w),0,"quiz");log("q");if(ok)log("qc");
    if(extra)$("fb").innerHTML=extra;$("fb").insertAdjacentHTML("beforeend",`<button class="pbtn wide" id="next">ต่อไป</button>`);$("next").onclick=()=>{z.i++;mockShow()}};
  if(q.k==="order"){const seq=[];const bt=$("built");const upd=()=>{bt.textContent=seq.map(i=>q.c[i]).join("")+(seq.length===q.c.length?q.end:"");$("chk").disabled=seq.length!==q.c.length;$("stage").querySelectorAll("[data-c]").forEach(b=>b.disabled=seq.includes(+b.dataset.c))};
    $("stage").querySelector(".chunks").onclick=e=>{const b=e.target.closest("[data-c]");if(!b||b.disabled)return;seq.push(+b.dataset.c);upd()};$("undo").onclick=()=>{seq.pop();upd()};
    $("chk").onclick=()=>{const ok=seq.map(i=>q.c[i]).join("")+q.end===q.s;$("chk").hidden=true;$("undo").hidden=true;$("stage").querySelectorAll("[data-c]").forEach(b=>b.disabled=true);
      done(ok,`<div class="fbx ${ok?"ok":"bad"}"><b>${ok?"ถูกต้อง":"คำตอบที่ถูก"}</b> <span class="zh">${esc(q.s)}</span> ${sayBtn(q.s,"")}<br>${esc(q.tr)}</div>`)};return}
  $("stage").querySelector(".opts").onclick=e=>{const b=e.target.closest(".opt");if(!b||b.disabled)return;const j=+b.dataset.j;
    if(q.k==="ls"||q.k==="fill"){const ok=j===q.ans;document.querySelectorAll(".opt").forEach((x,i)=>{x.disabled=true;if(i===q.ans)x.classList.add("right");else if(i===j)x.classList.add("wrong")});
      done(ok,`<div class="fbx ${ok?"ok":"bad"}"><b>${ok?"ถูกต้อง":"ยังไม่ถูก"}</b> ${q.k==="fill"?`<span class="zh">${esc(q.s.replace("（　　）",q.w.h))}</span><br>${esc(q.tr)}`:`<span class="zh">${esc(q.say)}</span>`} ${sayBtn(q.k==="fill"?q.s.replace("（　　）",q.w.h):q.say,"")}</div>`)}
    else{const ok=answerFb(q,j);$("next").remove();done(ok)}}}
function mockEnd(){const z=MT;const sc=z.res.map((r,i)=>Math.round(100*r.reduce((a,b)=>a+b,0)/Math.max(1,z.T.secs[i][1].length)));const tot=sc.reduce((a,b)=>a+b,0);
  MOCK[`${z.T.lv}-${z.T.n}`]={s:tot,sec:sc,d:today(),t:Date.now(),m:Math.round((Date.now()-z.t0)/6e4)};log("m");save();$("prog").textContent="";
  $("stage").innerHTML=`<div class="card center"><p class="sub">HSK ${LVN(z.T.lv)} ชุด ${z.T.n}</p><p class="big2">${tot}<small>/300</small></p><p>${tot>=180?"ผ่านเกณฑ์ (180)":"ยังไม่ถึงเกณฑ์ผ่าน 180 คะแนน"}</p>
   <div class="secs">${z.T.secs.map((s,i)=>`<div><span>${esc(s[0])}</span><div class="bar"><b style="width:${sc[i]}%;background:var(${sc[i]>=60?"--t3":"--hi"})"></b></div><b>${sc[i]}</b></div>`).join("")}</div>
   <p class="sub">ใช้เวลา ${MOCK[`${z.T.lv}-${z.T.n}`].m} นาที · ข้อที่ผิดถูกเพิ่มเข้าแฟลชการ์ดแล้ว</p><div class="row center"><button class="pbtn" id="mh">กลับไปหน้าข้อสอบ</button></div></div>`;$("mh").onclick=mockHome}

/* ---------- plan page ---------- */
let PEDIT=false,PSEL=null;
function planForm(f){const lv=+f.lv||4;return`<div class="card"><div class="form">
    <label>ระดับที่จะสอบ<select id="pLv">${[1,2,3,4,5,6,7].map(l=>`<option value="${l}"${lv==l?" selected":""}>HSK ${LVN(l)}</option>`).join("")}</select></label>
    <label>วันสอบ<input type="date" id="pDate" value="${esc(f.date||"")}" min="${today()}"></label>
    <label>เวลาเรียนต่อวัน<select id="pH">${[.5,1,1.5,2,3,4,5,6,8].map(h=>`<option value="${h}"${f.hours==h?" selected":""}>${h} ชั่วโมง</option>`).join("")}</select></label>
    <label>คำที่รู้แล้ว<select id="pK">${[0,1,2,3,4,5].filter(k=>k<lv).map(k=>`<option value="${k}"${Math.min(+f.known||0,lv-1)===k?" selected":""}>${k?`รู้แล้วถึง HSK ${k} (ข้าม)`:"เริ่มจากศูนย์"}</option>`).join("")}</select></label>
   </div><button class="pbtn" id="pSave">${PLAN?"บันทึกแผน":"สร้างเส้นทางเรียน"}</button></div>`}
function dayKind(p,dt){if(dt>=PLAN.date)return"exam";const mi=p.mocks.indexOf(dt);if(mi>=0)return"mock"+(mi+1);return dt>addDays(p.start,p.learnS-1)?"rev":"learn"}
const snap=()=>({tot:{...TOT},t:Date.now(),due:dueList().length});
function lessonSteps(p,L,kind){const B=PLAN.base[L]||snap(),d={};for(const k of["n","r","q","t","wq"])d[k]=(TOT[k]||0)-((B.tot||{})[k]||0);
  const due=dueList().length,st=[];if(kind==="exam")return st;
  st.push({k:"rev",ic:"复",t:"ทบทวนคำที่ถึงรอบ",info:due?`เหลือ ${due} คำ`:(d.r?`ทบทวนแล้ว ${d.r} คำ`:"ไม่มีคำถึงรอบตอนนี้"),done:due===0||d.r>=B.due,go:()=>flashStart("plan")});
  if(kind!=="rev"&&p.perDay>0)st.push({k:"new",ic:"词",t:`เรียนคำใหม่ ${p.perDay} คำ`,info:`${Math.min(d.n,p.perDay)}/${p.perDay}`,done:d.n>=p.perDay,go:()=>flashStart("plan",{more:Math.max(1,p.perDay-d.n)})});
  st.push({k:"listen",ic:"听",t:"ฝึกฟัง 10 ข้อ",info:`${Math.min(d.q,10)}/10`,done:d.q>=10,go:()=>quizRun("plan","listen")});
  st.push({k:"tone",ic:"调",t:"ฝึกวรรณยุกต์ 10 ข้อ",info:`${Math.min(d.t,10)}/10`,done:d.t>=10,go:()=>toneStart("plan")});
  st.push({k:"write",ic:"写",t:"เขียนจากความจำ 8 คำ",info:`${Math.min(d.wq,8)}/8`,done:d.wq>=8,go:()=>writeStart("plan")});
  if(kind.startsWith("mock")){const n=+kind.slice(4),r=MOCK[`${PLAN.lv}-${n}`],ok=!!(r&&(r.t||0)>=B.t);st.push({k:"mock",ic:"考",t:`ข้อสอบจำลอง ชุด ${n}`,info:ok?`${r.s}/300`:"ราว 75 นาที",done:ok,go:()=>mockHome()})}
  return st}
function renderPlan(){const el=$("pg-plan");if(!W().length){el.innerHTML=`<div class="band wrap"><h1 class="ph">แผนเรียน</h1><div class="card center"><p>กำลังโหลดคำศัพท์…</p></div></div>`;return}
  const p=planInfo();const f=PLAN||{lv:4,date:"",hours:1,known:0};
  if(!p||PEDIT||p.days<0){el.innerHTML=`<div class="band wrap"><h1 class="ph">แผนเรียน</h1><p class="sub">${p&&p.days<0?"วันสอบผ่านไปแล้ว ตั้งวันสอบใหม่ได้เลย":"บอกระดับ วันสอบ และเวลาที่เรียนได้ แอปจะสร้างเส้นทางเป็นด่าน ๆ เล่นด่านไหนเมื่อไหร่ก็ได้ ผ่านแล้วเล่นซ้ำได้"}</p>${planForm(f)}${PLAN&&p&&p.days>=0?`<button class="pbtn ghost" id="pCancel">ยกเลิก</button>`:""}</div>`;
    $("pLv").onchange=()=>{const lv=+$("pLv").value,k=+$("pK").value;$("pK").innerHTML=[0,1,2,3,4,5].filter(x=>x<lv).map(x=>`<option value="${x}"${Math.min(k,lv-1)===x?" selected":""}>${x?`รู้แล้วถึง HSK ${x} (ข้าม)`:"เริ่มจากศูนย์"}</option>`).join("")};
    $("pSave").onclick=()=>{const date=$("pDate").value;if(!date){$("pDate").focus();return}const old=PLAN,lv=+$("pLv").value;const same=old&&old.date===date&&old.lv===lv;PLAN={lv,date,hours:+$("pH").value,known:Math.min(+$("pK").value,lv-1),start:same&&old.start?old.start:today(),done:same&&old.done?old.done:{},base:same&&old.base?old.base:{}};PEDIT=false;PSEL=null;save();countdown();renderPlan()};
    $("pCancel")&&($("pCancel").onclick=()=>{PEDIT=false;renderPlan()});return}
  PLAN.done=PLAN.done||{};PLAN.base=PLAN.base||{};
  const N=Math.max(1,p.span+1),dates=[...Array(N)].map((_,i)=>addDays(p.start,i));
  let cur=0;while(cur<N-1&&PLAN.done[cur])cur++;
  const sel=PSEL!=null&&PSEL<=cur?PSEL:cur;if(!PLAN.base[sel]){PLAN.base[sel]=snap();save()}
  const kindS=dayKind(p,dates[sel]),steps=lessonSteps(p,sel,kindS),allDone=steps.length>0&&steps.every(x=>x.done);
  let cele=false;if(allDone&&!PLAN.done[sel]){PLAN.done[sel]=1;LOG[today()]=LOG[today()]||{};LOG[today()].pd=1;save();cele=true;PSEL=sel;if(sel===cur&&cur<N-1){cur++}}
  const nextI=steps.findIndex(x=>!x.done),pct=x=>p.total?Math.round(x/p.total*100):0;
  const sched=Math.max(0,Math.min(N-1,Math.round((new Date(today()+"T00:00:00")-new Date(p.start+"T00:00:00"))/DAY)));
  const pace=cur>sched?`นำหน้าแผน ${cur-sched} ด่าน 👍`:cur<sched?`ตามแผนควรถึงด่าน ${sched+1} · ตอนนี้ด่าน ${cur+1} (ค่อย ๆ ตามได้ ไม่มีด่านไหนถูกข้าม)`:"ตรงตามแผน";
  const LESSON=`<div class="card lesson" id="lesson">${kindS==="exam"?`<b>ด่านสุดท้าย · วันสอบ 🏁</b><p>ทบทวนเบา ๆ พักผ่อนให้พอ แล้วไปสอบอย่างมั่นใจ</p>`:`<div class="row" style="margin:0;justify-content:space-between"><b>ด่าน ${sel+1}${kindS.startsWith("mock")?" · ข้อสอบจำลอง":kindS==="rev"?" · ทบทวน":""}${PLAN.done[sel]&&!cele?" · ผ่านแล้ว":""}</b><span class="sub">${steps.filter(x=>x.done).length}/${steps.length} ขั้น</span></div>
    ${cele||allDone?`<div class="cele">🎉 ผ่านด่าน ${sel+1} แล้ว!${sel<cur?` ไปต่อด่าน ${cur+1} ได้เลย`:""}</div>`:""}
    <ol class="steps">${steps.map((x,i)=>`<li class="${x.done?"done":i===nextI?"next":""}"><span class="sic">${x.done?"✓":x.ic}</span><span class="stx"><b>${esc(x.t)}</b><small>${esc(x.info)}</small></span>${x.done?"":`<button class="pbtn ${i===nextI?"":"ghost"} sm" data-step="${i}">${i===nextI?"เริ่ม":"ทำ"}</button>`}</li>`).join("")}</ol>
    <div class="row">${PLAN.done[sel]?`<button class="pbtn ghost sm" id="replay">↻ เล่นด่านนี้ซ้ำ</button>`:""}${allDone&&sel<cur?`<button class="pbtn sm" id="gonext">ไปด่าน ${cur+1} →</button>`:""}</div>`}</div>`;
  const OFF=[0,46,72,46,0,-46,-72,-46];const icon={learn:"词",rev:"复",exam:"🏁"};
  let html="",wk=-1;
  dates.forEach((dt,i)=>{const k=dayKind(p,dt),w=Math.floor(i/7);
    if(w!==wk){wk=w;const rv=dates.slice(i,i+7).every(x=>dayKind(p,x)!=="learn");html+=`<div class="unit${rv?" u2":""}"><b>${rv?"ช่วงทบทวน":"หน่วย "+(w+1)}</b><span>${rv?"ทบทวน · ข้อสอบจำลอง · พักให้พอ":w===0?"คำออกสอบบ่อย + ทบทวน":"คำใหม่ + ฟัง + เขียน"}</span></div>`}
    const stt=PLAN.done[i]?"done":i===cur?"cur":i<cur?"done":"lock";const ic=k.startsWith("mock")?"考":icon[k];
    const lab=i===sel?`ด่าน ${i+1} ▾`:k==="exam"?"วันสอบ":`ด่าน ${i+1}`;
    html+=`<div class="pnode ${stt}${i===sel?" sel":""} k-${k.replace(/\d/,"")}" style="--x:${OFF[i%8]}px">${i===cur&&!PLAN.done[i]?`<span class="pstart">เริ่ม</span>`:""}<button class="pdot" data-ln="${i}" aria-label="ด่าน ${i+1} แนะนำวันที่ ${esc(thDate(dt))}">${PLAN.done[i]?"✓":ic}</button><span class="plab">${esc(lab)}<small>${esc(thDate(dt))}</small></span></div>${i===sel?LESSON:""}`});
  el.innerHTML=`<div class="band wrap pwrap"><div class="row" style="margin:0;justify-content:space-between"><h1 class="ph">เส้นทางเรียน</h1><button class="pbtn ghost sm" id="pEdit">แก้แผน</button></div>
   <div class="card psum"><div><b>HSK ${esc(LVN(PLAN.lv))}</b> · สอบ ${esc(thDate(PLAN.date))} · อีก <b class="num">${p.days}</b> วัน${streakDays()?` · 🔥 ${streakDays()} วัน`:""}</div>
    <div class="stack3"><b style="width:${pct(p.kn)}%;background:var(--t3)"></b><b style="width:${pct(p.lr)}%;background:var(--t2)"></b></div>
    <p class="sub">${p.kl?`ข้าม HSK 1–${p.kl} ที่รู้แล้ว · `:""}ต้องรู้ ${p.total} คำ: จำได้ ${p.kn} · กำลังจำ ${p.lr} · ยังไม่เริ่ม ${p.nw}</p>
    <p class="sub">ผ่านแล้ว ${Object.keys(PLAN.done).length}/${N} ด่าน · ${pace}</p></div>
   <div class="path">${html}</div><p class="msg center sub" id="pmsg"></p></div>`;
  $("pEdit").onclick=()=>{PEDIT=true;renderPlan()};
  el.querySelectorAll("[data-ln]").forEach(b=>b.onclick=()=>{const i=+b.dataset.ln;if(i>cur){$("pmsg").textContent=`ผ่านด่าน ${cur+1} ก่อน แล้วด่านถัดไปจะเปิดเอง`;return}PSEL=i;renderPlan();setTimeout(()=>$("lesson")&&$("lesson").scrollIntoView({behavior:"smooth",block:"center"}),30)});
  el.querySelectorAll("[data-step]").forEach(b=>b.onclick=()=>{FROMPLAN=true;const st=steps[+b.dataset.step];SKIPHOME=true;location.hash="#practice";st.go()});
  $("replay")&&($("replay").onclick=()=>{PLAN.base[sel]=snap();save();renderPlan()});
  $("gonext")&&($("gonext").onclick=()=>{PSEL=cur;renderPlan();setTimeout(()=>$("lesson")&&$("lesson").scrollIntoView({behavior:"smooth",block:"center"}),30)})}
const thDate=s=>{const d=new Date(s+"T00:00:00");return d.toLocaleDateString("th-TH",{day:"numeric",month:"short"})};

function streakDays(){let n=0;for(let i=0;i<400;i++){const d=new Date(Date.now()-i*DAY);const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;const g=LOG[k];if(g&&(g.n||g.r||g.q||g.t))n++;else if(i>0)break}return n}
/* ---------- me page ---------- */
function renderMe(){const el=$("pg-me");const ws=W();const lvStats=[1,2,3,4,5,6,7].map(l=>{const a=ws.filter(w=>w.lv===l);return[l,a.length,a.filter(w=>known(K(w))).length]});
  const days=Object.keys(LOG).sort();let streak=0;for(let i=0;;i++){const d=new Date(Date.now()-i*DAY);const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;if(LOG[k]&&(LOG[k].n||LOG[k].r||LOG[k].q||LOG[k].t))streak++;else if(i>0)break}
  const last7=[...Array(7)].map((_,i)=>{const d=new Date(Date.now()-(6-i)*DAY);const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;const g=LOG[k]||{};return[d.toLocaleDateString("th-TH",{weekday:"short"}),(g.n||0)+(g.r||0)+(g.q||0)+(g.t||0)]});const mx=Math.max(5,...last7.map(x=>x[1]));
  const tt={};for(const d of days){for(const[t,v]of Object.entries(LOG[d].tt||{})){tt[t]=tt[t]||[0,0];tt[t][0]+=v[0];tt[t][1]+=v[1]}}
  const q=days.reduce((a,d)=>[a[0]+(LOG[d].qc||0),a[1]+(LOG[d].q||0)],[0,0]);
  const sv=[...SAVED].map(k=>A().WMAP[k]).filter(Boolean);
  el.innerHTML=`<div class="band wrap"><h1 class="ph">ของฉัน</h1>
   <div class="cards three"><div class="card"><p class="sub">เรียนต่อเนื่อง</p><p class="big2">${streak}<small> วัน</small></p></div>
    <div class="card"><p class="sub">จำได้แล้ว</p><p class="big2">${Object.keys(SRS).filter(known).length}<small> คำ</small></p></div>
    <div class="card"><p class="sub">ความแม่นในการตอบ (แบบทดสอบ + ข้อสอบจำลอง)</p><p class="big2">${q[1]?Math.round(q[0]/q[1]*100):0}<small>%</small></p><p class="sub">${q[1]} ข้อ</p></div></div>
   <div class="cards two">
    <div class="card"><b>กิจกรรม 7 วันล่าสุด</b><div class="week">${last7.map(([l,v])=>`<div><i class="${v?"":"z"}" style="height:${v?Math.max(4,Math.round(v/mx*100)):0}%"></i><span>${esc(l)}</span><small>${v}</small></div>`).join("")}</div></div>
    <div class="card"><b>ความแม่นแต่ละวรรณยุกต์</b>${[1,2,3,4,0].map(t=>{const v=tt[t]||[0,0];const p=v[1]?Math.round(v[0]/v[1]*100):0;return`<div class="trw"><span style="color:var(--t${t})">${t?"เสียง "+t:"เบา"}</span><div class="bar"><b style="width:${p}%;background:var(--t${t})"></b></div><span>${v[1]?p+"%":"—"}</span></div>`}).join("")}</div></div>
   <div class="card"><b>คำที่จำได้แต่ละระดับ</b>${lvStats.map(([l,a,k])=>`<div class="trw"><span>HSK ${LVN(l)}</span><div class="bar"><b style="width:${a?Math.round(k/a*100):0}%;background:var(--t3)"></b></div><span>${k}/${a}</span></div>`).join("")}</div>
   <h2 class="h2">คำที่บันทึกไว้ (${sv.length})</h2>${sv.length?`<div class="wl">${sv.map(w=>`<button class="chipw" data-open="${esc(K(w))}"><span class="zh">${esc(w.h)}</span> ${esc(first(w.th))}</button>`).join("")}</div><button class="pbtn" id="svF">ทบทวนคำที่บันทึกด้วยแฟลชการ์ด</button>`:`<div class="card soft"><p>ยังไม่มีคำที่บันทึกไว้ แตะ ★ ในหน้ารายละเอียดคำเพื่อบันทึก</p></div>`}
   <h2 class="h2">ตั้งค่า</h2><div class="card"><div class="row"><span>ธีม</span><div class="seg" id="thm">${[["auto","อัตโนมัติ"],["light","สว่าง"],["dark","มืด"]].map(([v,l])=>`<button data-v="${v}" aria-pressed="${(document.documentElement.dataset.theme||"auto")===v}">${l}</button>`).join("")}</div></div>
    <div class="row"><span>เสียงอ่าน</span><div class="seg" id="sndm">${[["net","ออนไลน์ (ชัดกว่า)"],["tts","เสียงในเครื่อง"]].map(([v,l])=>`<button data-v="${v}" aria-pressed="${(localStorage.getItem("hsk_snd")||"net")===v}">${l}</button>`).join("")}</div></div>
    <div class="row"><span>ความเร็ว</span><div class="seg" id="sndr">${[["0.8","ช้า"],["1","ปกติ (แบบสอบ)"]].map(([v,l])=>`<button data-v="${v}" aria-pressed="${(localStorage.getItem("hsk_rate")||"1")===v}">${l}</button>`).join("")}</div><button class="pbtn ghost sm" id="sndt">🔊 ลองฟัง</button></div>
    <p class="sub">คำศัพท์และแฟลชการ์ดใช้เสียงผู้หญิง · บทสนทนา 听力 สลับเสียงชาย/หญิง · <span id="vinfo"></span></p>
    <p class="sub">ถ้าไม่พบเสียงชาย: ตั้งค่า iPhone → การช่วยการเข้าถึง → เนื้อหาที่พูด → เสียง → จีน (จีนแผ่นดินใหญ่) → ดาวน์โหลด "Li-Mu" แล้วเปิดแอปใหม่</p>
    <div class="row"><button class="pbtn ghost" id="exp">สำรองความคืบหน้า (คัดลอก)</button><button class="pbtn ghost" id="imp">นำเข้าความคืบหน้า</button><button class="pbtn bad" id="rst">ล้างความคืบหน้าทั้งหมด</button></div><p class="sub" id="meMsg"></p></div></div>`;
  $("svF")&&($("svF").onclick=()=>{location.hash="#practice";setTimeout(()=>flashStart("saved"),30)});
  const segSet=(id,key)=>{$(id).onclick=e=>{const b=e.target.closest("button");if(!b)return;try{localStorage.setItem(key,b.dataset.v)}catch(_){}$(id).querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b))}};segSet("sndm","hsk_snd");segSet("sndr","hsk_rate");
  const vi=()=>{const v=window.voiceInfo?voiceInfo():{};$("vinfo")&&($("vinfo").textContent=`เสียงชายในเครื่อง: ${v.male||"ไม่พบ"}${v.src?` · ล่าสุดเล่นจาก: ${v.src}`:""}`)};vi();
  $("sndt").onclick=()=>{speakLines([["女","你好，欢迎参加汉语水平考试。"],["男","请认真听录音。"]]);setTimeout(vi,2500);setTimeout(vi,6000)};
  $("thm").onclick=e=>{const b=e.target.closest("button");if(!b)return;const v=b.dataset.v;if(v==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=v;LS.set("hsk_theme",v);renderMe()};
  $("exp").onclick=()=>{const MP={};try{for(const k of Object.keys(localStorage))if(k.startsWith("hsk_mprog"))MP[k]=JSON.parse(localStorage.getItem(k))}catch(e){}const s=JSON.stringify({v:2,SAVED:[...SAVED],SRS,LOG,PLAN,MOCK,TOT,MPROG:MP});navigator.clipboard?.writeText(s).then(()=>$("meMsg").textContent="คัดลอกแล้ว เก็บไว้ในโน้ตได้",()=>$("meMsg").textContent="คัดลอกไม่ได้")};
  $("imp").onclick=()=>{const s=prompt("วางข้อมูลความคืบหน้าที่คัดลอกไว้");if(!s)return;try{const o=JSON.parse(s);SAVED=new Set(o.SAVED||[]);SRS=o.SRS||{};LOG=o.LOG||{};PLAN=o.PLAN||null;MOCK=o.MOCK||{};TOT=o.TOT||{};try{for(const k of Object.keys(localStorage))if(k.startsWith("hsk_mprog"))localStorage.removeItem(k);for(const [k,v] of Object.entries(o.MPROG||{}))localStorage.setItem(k,JSON.stringify(v));localStorage.setItem("hsk_tot",JSON.stringify(TOT))}catch(e){}save();countdown();renderMe();$("meMsg").textContent="นำเข้าแล้ว"}catch(e){$("meMsg").textContent="ข้อมูลไม่ถูกต้อง"}};
  $("rst").onclick=()=>{if($("rst").dataset.c!=="1"){$("rst").dataset.c="1";$("rst").textContent="แตะอีกครั้งเพื่อยืนยันการล้าง";return}SAVED=new Set;SRS={};LOG={};MOCK={};PLAN=null;TOT={};try{for(const k of Object.keys(localStorage))if(k.startsWith("hsk_mprog"))localStorage.removeItem(k);localStorage.removeItem("hsk_tot")}catch(e){}save();countdown();renderMe()}}

/* ---------- today pill on vocab page ---------- */
function todayPill(){let el=$("tpill");const band=document.querySelector("#pg-vocab .band");if(!band||!W().length)return;
  if(!el){el=document.createElement("button");el.id="tpill";el.className="tpill";band.insertBefore(el,band.firstChild);el.onclick=()=>{location.hash=PLAN?"#plan":"#practice"}}
  const g=LOG[today()]||{},due=dueList().length,p=planInfo(),goal=p?p.perDay:15,left=Math.max(0,goal-(g.n||0)),todo=due+left;
  el.innerHTML=g.pd?`✓ วันนี้ผ่านด่านแล้ว <span>เล่นด่านต่อไป →</span>`:todo?`วันนี้: ทบทวน ${due} · คำใหม่ ${left} <span>${PLAN?"ไปด่านวันนี้":"เริ่มเรียน"} →</span>`:`วันนี้ครบตามเป้าแล้ว <span>เรียนเพิ่ม →</span>`}
/* ---------- init ---------- */
const th=LS.get("hsk_theme","auto");if(th!=="auto")document.documentElement.dataset.theme=th;
countdown();route();
addEventListener("hsk:data",()=>{VSET=null;countdown();todayPill();const p=(location.hash||"#vocab").slice(1);if(p==="plan")renderPlan();if(p==="me")renderMe();if(p==="practice"&&!$("stage"))practiceHome()});
})();
