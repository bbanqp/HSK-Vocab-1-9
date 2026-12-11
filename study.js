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
const log=(k,n=1)=>{const d=today();LOG[d]=LOG[d]||{};LOG[d][k]=(LOG[d][k]||0)+n;save()};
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
function grade(k,q){const s=SRS[k]||{b:0,r:0,w:0,n:Date.now()};const isNew=!SRS[k];
  if(q===0){s.b=1;s.w++}else{s.b=Math.max(1,Math.min(7,(s.b||0)+(q===1?0:q===2?1:2)));s.r++}
  s.d=Date.now()+INT[s.b]*(q===1?.6:1);s.l=Date.now();SRS[k]=s;log(isNew?"n":"r");save()}
const ivl=(k,q)=>{const b=SRS[k]?.b||0;const nb=q===0?1:Math.max(1,Math.min(7,b+(q===1?0:q===2?1:2)));const ms=INT[nb]*(q===1?.6:1);return ms<36e5?`${Math.round(ms/6e4)} นาที`:ms<DAY*1.5?`${Math.round(ms/36e5)||1} ชม.`:`${Math.round(ms/DAY)} วัน`};
const dueList=()=>{const now=Date.now();return Object.entries(SRS).filter(([k,s])=>s.d<=now&&A().WMAP[k]).sort((a,b)=>a[1].d-b[1].d).map(([k])=>A().WMAP[k])};
const prio=(a,b)=>(b.f||0)-(a.f||0)||a.lv-b.lv||(b.n||0)-(a.n||0);
const newList=(lv,limit)=>{const src=lv==="plan"&&PLAN?upto(PLAN.lv):lv==="plan"?upto(4):pool(lv);return src.filter(w=>!SRS[K(w)]).sort(prio).slice(0,limit)};

/* ---------- plan ---------- */
function planInfo(){if(!PLAN||!PLAN.date)return null;const ex=new Date(PLAN.date+"T00:00:00"),t0=new Date(today()+"T00:00:00");
  const days=Math.round((ex-t0)/DAY);const ws=upto(PLAN.lv);const kn=ws.filter(w=>known(K(w))).length,lr=ws.filter(w=>SRS[K(w)]&&!known(K(w))).length,nw=ws.length-kn-lr;
  const reserve=days>10?Math.min(7,Math.ceil(days*.15)):Math.min(2,Math.max(0,days-1));const learn=Math.max(1,days-reserve);
  const M=PLAN.hours*60,cap=Math.max(5,Math.floor(M*.5/1.8)),need=Math.ceil((nw+lr*.3)/learn);
  const perDay=Math.min(need,cap);const recH=Math.ceil(need*1.8/.5/60*2)/2;
  const quiz=Math.max(1,Math.round(M*.2/8)),tones=Math.max(1,Math.round(M*.1/5));
  const mocks=[.35,.7].map(f=>Math.max(0,Math.round(learn*f))).concat([Math.max(0,days-3)]).map(o=>{const d=new Date(t0.getTime()+o*DAY);return d.toISOString().slice(0,10)});
  return{days,total:ws.length,kn,lr,nw,perDay,need,cap,recH,quiz,tones,learn,reserve,mocks,short:need>cap}}
function countdown(){const el=$("cd");const p=planInfo();if(!p){el.textContent="ตั้งวันสอบ";return}
  el.innerHTML=p.days>0?`HSK ${esc(LVN(PLAN.lv))} · อีก <b>${p.days}</b> วัน`:p.days===0?"<b>วันนี้วันสอบ</b> สู้ ๆ":"ตั้งวันสอบใหม่"}
$("cd").addEventListener("click",()=>{location.hash="#plan"});

/* ---------- router ---------- */
const PAGES=["vocab","practice","plan","me"];
function route(){let p=(location.hash||"#vocab").slice(1);if(!PAGES.includes(p))p="vocab";
  for(const x of PAGES){$("pg-"+x).classList.toggle("on",x===p)}
  for(const a of document.querySelectorAll("#tabs a"))a.toggleAttribute("aria-current",a.dataset.p===p),a.dataset.p===p&&a.setAttribute("aria-current","page");
  if(p==="practice")practiceHome();if(p==="plan")renderPlan();if(p==="me")renderMe();
  if(p!=="vocab")$("sheet")?.classList.remove("open");window.scrollTo(0,0)}
addEventListener("hashchange",route);

/* ---------- shared UI ---------- */
const lvOptions=(sel,withSaved,withPlan)=>`${withPlan?`<option value="plan"${sel==="plan"?" selected":""}>ตามแผนเรียน</option>`:""}${[1,2,3,4,5,6,7].map(l=>`<option value="${l}"${String(sel)===String(l)?" selected":""}>HSK ${LVN(l)}</option>`).join("")}${withSaved?`<option value="saved"${sel==="saved"?" selected":""}>คำที่บันทึกไว้ (${SAVED.size})</option>`:""}`;
const pyH=p=>A().pyHtml(p);
const sayBtn=(t,label="ฟัง")=>`<button class="pbtn ghost" data-say="${esc(t)}" aria-label="${label}">🔊 ${label}</button>`;
document.addEventListener("click",e=>{const s=e.target.closest("[data-say]");if(s&&!s.closest("#sheet")){A().say(s.dataset.say)}
  const st=e.target.closest("[data-star]");if(st){const k=st.dataset.star;SAVED.has(k)?SAVED.delete(k):SAVED.add(k);save();st.classList.toggle("on",SAVED.has(k));st.setAttribute("aria-pressed",SAVED.has(k))}
  const o=e.target.closest("[data-open]");if(o){A().open(o.dataset.open)}});

/* ---------- practice hub ---------- */
const PR=()=>$("pg-practice");
function practiceHome(){const due=dueList().length;const lv=PLAN?.lv||4;
  PR().innerHTML=`<div class="band wrap"><h1 class="ph">ฝึก</h1><p class="sub">เลือกแบบฝึก ทุกครั้งที่ตอบ แอปจะจำว่าคำไหนจำได้หรือยัง แล้วเอาคำที่ลืมกลับมาให้ทบทวน</p>
  <div class="cards">
   <button class="card act" data-go="flash"><span class="ic">卡</span><b>แฟลชการ์ด</b><span>ทบทวนตามรอบ · ถึงเวลาทบทวน <b class="num">${due}</b> คำ</span></button>
   <button class="card act" data-go="quiz"><span class="ic">听</span><b>ทดสอบฟัง / ความหมาย</b><span>10 ข้อ ฟังแล้วเลือกคำ หรือเลือกความหมาย</span></button>
   <button class="card act" data-go="tone"><span class="ic">调</span><b>ฝึกวรรณยุกต์</b><span>ฟังเสียงแล้วเลือกเสียงที่ 1–4 ของแต่ละพยางค์</span></button>
   <button class="card act" data-go="mock"><span class="ic">考</span><b>ข้อสอบจำลอง</b><span>ฟัง · อ่าน · เขียน ระดับละ 3 ชุด</span></button>
  </div>
  <div class="card soft" style="margin-top:14px"><b>ตั้งค่าแบบฝึก</b><div class="row"><label>ระดับคำ <select id="prLv">${lvOptions(PLAN?"plan":lv,true,!!PLAN)}</select></label></div></div></div>`;
  PR().querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{const v=$("prLv").value;({flash:flashStart,quiz:quizSetup,tone:toneStart,mock:mockHome})[b.dataset.go](v)})}
const runShell=(title,body)=>{PR().innerHTML=`<div class="band wrap run"><div class="runbar"><button class="pbtn ghost" id="back">← กลับ</button><b>${esc(title)}</b><span id="prog"></span></div><div id="stage">${body||""}</div></div>`;$("back").onclick=()=>practiceHome();window.scrollTo(0,0)};

/* ---------- flashcards ---------- */
let FQ=[],FI=0;
async function flashStart(lv){const due=dueList();const nlim=PLAN?(planInfo()?.perDay||15):15;const doneNew=LOG[today()]?.n||0;
  const nw=newList(lv,Math.max(0,nlim-doneNew));const fromLv=lv==="plan"?due:due.filter(w=>lv==="saved"?SAVED.has(K(w)):lv===String(w.lv)||lv==="all");
  FQ=[...fromLv.slice(0,80),...nw];FI=0;runShell("แฟลชการ์ด");
  if(!FQ.length){$("stage").innerHTML=`<div class="card center"><p class="big2">🎉</p><p>วันนี้ไม่มีคำให้ทบทวนแล้ว</p><p class="sub">คำใหม่ครบตามแผนของวันนี้แล้ว เลือกระดับอื่นหรือไปทำแบบทดสอบต่อได้</p></div>`;return}
  await detAll(FQ);flashShow()}
function flashShow(){if(FI>=FQ.length){$("stage").innerHTML=`<div class="card center"><p class="big2">✓</p><p>ครบ ${FQ.length} คำแล้ว</p><button class="pbtn" id="again">ทำต่อ</button></div>`;$("again").onclick=()=>flashStart($("prLv")?.value||"plan");$("prog").textContent="";return}
  const w=FQ[FI],k=K(w),isNew=!SRS[k];$("prog").textContent=`${FI+1} / ${FQ.length}`;const ex=w.ex?.[0];
  $("stage").innerHTML=`<div class="flash card" id="fc"><div class="tagrow"><span class="tag">HSK ${esc(LVN(w.lv))}</span>${isNew?`<span class="tag new">คำใหม่</span>`:""}<button class="star${SAVED.has(k)?" on":""}" data-star="${esc(k)}" aria-label="บันทึก">★</button></div>
   <div class="fz zh">${esc(w.h)}</div><div id="ans" hidden><div class="py big">${pyH(w.p)}</div><div class="th">${esc(w.th)}</div>
   ${ex?`<div class="ex"><div class="zh">${esc(ex[0])}</div><p class="p2">${esc(ex[1])}</p><p>${esc(ex[2]||"")}</p></div>`:""}
   <div class="row center">${sayBtn(w.h,"ฟังคำ")}${ex?sayBtn(ex[0],"ฟังประโยค"):""}<button class="pbtn ghost" data-open="${esc(k)}">ดูรายละเอียด</button></div></div>
   <button class="pbtn wide" id="show">แสดงคำตอบ</button>
   <div class="grades" id="gr" hidden>${[["ลืม",0,"bad"],["ยาก",1,""],["จำได้",2,"ok"],["ง่าย",3,"ok"]].map(([l,q,c])=>`<button class="pbtn ${c}" data-q="${q}">${l}<small>${ivl(k,q)}</small></button>`).join("")}</div></div>`;
  $("show").onclick=()=>{$("ans").hidden=false;$("show").hidden=true;$("gr").hidden=false;A().say(w.h)};
  $("gr").onclick=e=>{const b=e.target.closest("[data-q]");if(!b)return;grade(k,+b.dataset.q);if(+b.dataset.q===0)FQ.push(w);FI++;flashShow()}}

/* ---------- quiz ---------- */
function quizSetup(lv){runShell("ทดสอบฟัง / ความหมาย",`<div class="card"><p>เลือกแบบทดสอบ (10 ข้อ)</p><div class="opts col">
 <button class="pbtn" data-m="listen">🔊 ฟังเสียง แล้วเลือกคำที่ได้ยิน</button><button class="pbtn" data-m="meaning">字 ดูคำ แล้วเลือกความหมาย</button>
 <button class="pbtn" data-m="reverse">ก ดูความหมาย แล้วเลือกคำจีน</button><button class="pbtn" data-m="mix">✦ ผสมทุกแบบ</button></div>
 <p class="sub">ข้อที่ตอบผิดจะถูกเพิ่มเข้าแฟลชการ์ดให้ทบทวนอัตโนมัติ</p></div>`);
 $("stage").querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>quizRun(lv,b.dataset.m))}
function distract(w,src,n,r=Math.random,key="th"){const p=(w.pos||[])[0];let c=src.filter(x=>x!==w&&x.h!==w.h&&first(x[key])!==first(w[key]));const same=c.filter(x=>(x.pos||[])[0]===p);if(same.length>=n*3)c=same;return shuffle(c,r).slice(0,n)}
function buildQ(w,src,m,r=Math.random){const type=m==="mix"?pick(["listen","meaning","reverse"],r):m;const ds=distract(w,src,3,r);
  const opts=shuffle([w,...ds],r);return{type,w,opts,ans:opts.indexOf(w)}}
let QZ=null;
function quizRun(lv,m){let src=lv==="plan"?(PLAN?upto(PLAN.lv):upto(4)):pool(lv);if(src.length<8)src=upto(4);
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
   <div class="row center"><button class="pbtn" id="again">ทำอีกรอบ</button><button class="pbtn ghost" id="toF">ไปแฟลชการ์ด</button></div></div>`;
   $("again").onclick=()=>quizRun(z.lv,z.m);$("toF").onclick=()=>flashStart(z.lv);return}
  const q=z.qs[z.i];$("prog").textContent=`${z.i+1} / ${z.qs.length} · ถูก ${z.ok}`;$("stage").innerHTML=qHtml(q,z.i,z.qs.length);
  if(q.type==="listen")setTimeout(()=>A().say(q.w.h),250);
  $("stage").querySelector(".opts").onclick=e=>{const b=e.target.closest(".opt");if(!b||b.disabled)return;const ok=answerFb(q,+b.dataset.j);log("q");if(ok){z.ok++;log("qc")}else{z.wrong.push(q.w);grade(K(q.w),0)}
   $("next").onclick=()=>{z.i++;quizShow()}}}

/* ---------- tones ---------- */
const TM={"ā":1,"ē":1,"ī":1,"ō":1,"ū":1,"ǖ":1,"á":2,"é":2,"í":2,"ó":2,"ú":2,"ǘ":2,"ǎ":3,"ě":3,"ǐ":3,"ǒ":3,"ǔ":3,"ǚ":3,"à":4,"è":4,"ì":4,"ò":4,"ù":4,"ǜ":4};
const sylTone=s=>{for(const c of s)if(TM[c])return TM[c];return 0};
let TZ=null;
function toneStart(lv){const lim=lv==="plan"?(PLAN?.lv||4):/^\d$/.test(lv)?+lv:4;
  const src=W().filter(w=>w.lv<=Math.max(lim,2)&&w.h.length<=2&&!/[一不]/.test(w.h)).filter(w=>{const sy=w.p.split(/\s+/);if(sy.length!==w.h.length)return false;const t=sy.map(sylTone);return!(t.length===2&&t[0]===3&&t[1]===3)});
  TZ={qs:shuffle(src).slice(0,10),i:0,ok:0,lv,show:true};runShell("ฝึกวรรณยุกต์");toneShow()}
const TBN=["","ˉ 1","ˊ 2","ˇ 3","ˋ 4"];
function toneShow(){const z=TZ;if(z.i>=z.qs.length){$("prog").textContent="";$("stage").innerHTML=`<div class="card center"><p class="big2">${z.ok}/${z.qs.length}</p><p>คำที่ตอบวรรณยุกต์ถูกทุกพยางค์</p><button class="pbtn" id="again">ฝึกอีกรอบ</button></div>`;$("again").onclick=()=>toneStart(z.lv);return}
  const w=z.qs[z.i],sy=w.p.split(/\s+/),tn=sy.map(sylTone),sel=sy.map(()=>null);$("prog").textContent=`${z.i+1} / ${z.qs.length} · ถูก ${z.ok}`;
  $("stage").innerHTML=`<div class="card quiz"><p class="qn">ฟังแล้วเลือกเสียงวรรณยุกต์ของแต่ละพยางค์</p><div class="qp"><button class="pbtn big" data-say="${esc(w.h)}">🔊 ฟังอีกครั้ง</button>
   <label class="tg"><input type="checkbox" id="tgz"${z.show?" checked":""}> แสดงตัวจีน</label><div class="fz zh sm" id="tz"${z.show?"":" hidden"}>${esc(w.h)}</div></div>
   ${sy.map((s,i)=>`<div class="tsyl"><span class="tlab">พยางค์ ${i+1}</span><div class="tbtns" data-i="${i}">${[1,2,3,4,0].map(t=>`<button class="tbtn" data-t="${t}">${t?TBN[t]:"เบา"}</button>`).join("")}</div></div>`).join("")}
   <button class="pbtn wide" id="chk" disabled>ตรวจคำตอบ</button><div id="fb"></div></div>`;
  setTimeout(()=>A().say(w.h),250);$("tgz").onchange=e=>{z.show=e.target.checked;$("tz").hidden=!z.show};
  $("stage").querySelectorAll(".tbtns").forEach(g=>g.onclick=e=>{const b=e.target.closest(".tbtn");if(!b||$("chk").hidden)return;g.querySelectorAll(".tbtn").forEach(x=>x.classList.toggle("on",x===b));sel[+g.dataset.i]=+b.dataset.t;$("chk").disabled=sel.some(x=>x===null)});
  $("chk").onclick=()=>{let all=true;sel.forEach((t,i)=>{const ok=t===tn[i];all=all&&ok;logTone(tn[i],ok);const g=$("stage").querySelector(`.tbtns[data-i="${i}"]`);g.querySelectorAll(".tbtn").forEach(b=>{b.disabled=true;if(+b.dataset.t===tn[i])b.classList.add("right");else if(+b.dataset.t===t)b.classList.add("wrong")})});
   log("t");if(all){z.ok++;log("tc")}$("chk").hidden=true;$("tz").hidden=false;
   $("fb").innerHTML=`<div class="fbx ${all?"ok":"bad"}"><b>${all?"ถูกต้อง":"ยังไม่ถูก"}</b> <span class="zh">${esc(w.h)}</span> ${pyH(w.p)} — ${esc(first(w.th))} ${sayBtn(w.h,"")}</div><button class="pbtn wide" id="next">ต่อไป</button>`;
   $("next").onclick=()=>{z.i++;toneShow()}}}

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
function mockHome(){runShell("ข้อสอบจำลอง HSK 3.0",`<div class="card"><b>HSK 4 · ข้อสอบจำลองรูปแบบจริง 3 ชุด</b><p class="sub">รูปแบบเดียวกับข้อสอบ HSK 3.0 ระดับ 4 ได้แก่ 听力 32 ข้อ (ราว 20 นาที), 阅读 32 ข้อ (30 นาที) และ 写作 6 ข้อ (25 นาที) เต็ม 300 ผ่าน 180 ระหว่างสอบไม่บอกเฉลย ดูเฉลยและบทพูดได้หลังส่ง</p>
  <div class="row">${[1,2,3].map(n=>{const r=MOCK[`4-${n}`];return`<button class="pbtn ${r?(r.s>=180?"ok":"bad"):""}" data-real="${n}">ชุด ${n}${r?`<small>${r.s}/300</small>`:"<small>ยังไม่ได้ทำ</small>"}</button>`}).join("")}</div></div>
  <div class="card soft"><b>แบบฝึกรวมระดับอื่น</b><p class="sub">ระดับ 1–3, 5, 6, 7–9 ยังเป็นแบบฝึกที่สร้างจากคลังคำ ยังไม่ใช่รูปแบบข้อสอบจริง (กำลังทยอยทำเพิ่ม)</p>
  <div class="mgrid">${[1,2,3,5,6,7].map(l=>`<div><b>HSK ${LVN(l)}</b><div class="row">${[1,2,3].map(n=>{const r=MOCK[`${l}-${n}`];return`<button class="pbtn ${r?(r.s>=180?"ok":"bad"):"ghost"}" data-l="${l}" data-n="${n}">ชุด ${n}${r?`<small>${r.s}/300</small>`:""}</button>`}).join("")}</div></div>`).join("")}</div></div>`);
  $("stage").querySelectorAll("[data-l]").forEach(b=>b.onclick=async()=>{$("stage").innerHTML=`<div class="card center"><p>กำลังเตรียมแบบฝึก…</p></div>`;const T=await mockBuild(+b.dataset.l,+b.dataset.n);mockRun(T)});
  $("stage").querySelectorAll("[data-real]").forEach(b=>b.onclick=async()=>{$("stage").innerHTML=`<div class="card center"><p>กำลังเตรียมข้อสอบ…</p></div>`;try{const d=await loadReal();realStart(4,+b.dataset.real,d["4"][+b.dataset.real-1])}catch(e){$("stage").innerHTML=`<div class="card center"><p>โหลดข้อสอบไม่ได้ ลองต่อเน็ตแล้วเปิดใหม่</p></div>`}})}

/* ---- real-format exam ---- */
const ABCD="ABCDEF";
function speakLines(lines){try{speechSynthesis.cancel();const vs=speechSynthesis.getVoices().filter(v=>/^zh[-_]CN/i.test(v.lang));
  for(const[who,t]of lines){const u=new SpeechSynthesisUtterance(t);u.lang="zh-CN";u.rate=.92;if(vs.length){u.voice=vs[who==="男"&&vs.length>1?1:0]}u.pitch=who==="男"?.78:who==="女"?1.2:1;speechSynthesis.speak(u)}}catch(e){}}
function realStart(lv,n,S){const secs=[
   {k:"L",name:"听力 ฟัง",min:20,pages:[...S.L1.map(x=>({t:"L",x,qs:[x]})),...S.L2.map(x=>({t:"L",x,qs:x.qs||[x]}))]},
   {k:"R",name:"阅读 อ่าน",min:30,pages:[...S.R1a.i.map(x=>({t:"R1",bank:S.R1a.o,x,qs:[x]})),...S.R1b.i.map(x=>({t:"R1",bank:S.R1b.o,x,qs:[x]})),...S.R2.map(x=>({t:"R2",x,qs:x.qs})),...S.R3.map(x=>({t:"R3",x,qs:x.a.map((a,i)=>({a,i}))}))]},
   {k:"W",name:"写作 เขียน",min:25,pages:[...S.W1.map(x=>({t:"W1",x,qs:[x]})),{t:"W2",x:S.W2,qs:[S.W2]}]}];
  let no=0;for(const sc of secs)for(const p of sc.pages)for(const q of p.qs)q.no=++no;
  MT={real:1,lv,n,secs,s:0,p:0,ans:new Map,plays:new Map,t0:Date.now(),st:Date.now()};realIntro()}
function realIntro(){const z=MT,sc=z.secs[z.s];speechSynthesis.cancel();const nq=sc.pages.reduce((a,p)=>a+p.qs.length,0);
  $("prog").textContent=`HSK ${z.lv} ชุด ${z.n}`;
  $("stage").innerHTML=`<div class="card center"><p class="sub">พาร์ทที่ ${z.s+1}/3</p><p class="big2">${esc(sc.name)}</p><p>${nq} ข้อ · ราว ${sc.min} นาที</p>
   <p class="sub">${sc.k==="L"?"กดฟังได้ 2 ครั้งต่อข้อ (สอบจริงเปิดให้ฟังครั้งเดียว) ฟังแล้วเลือกคำตอบ":sc.k==="R"?"เลือกคำตอบได้เลย ย้อนกลับไปแก้ในพาร์ทนี้ได้":"พิมพ์ประโยคภาษาจีน ใช้คีย์บอร์ดจีน (พินอิน หรือเขียนด้วยมือ) ของ iPhone ได้"}</p>
   <button class="pbtn" id="go">เริ่ม</button></div>`;$("go").onclick=()=>{z.st=Date.now();z.p=0;realShow()}}
const tleft=()=>{const sc=MT.secs[MT.s],l=sc.min*60-Math.round((Date.now()-MT.st)/1000);return l};
let TMR=0;function tick(){clearInterval(TMR);TMR=setInterval(()=>{if(!MT||!MT.real||!$("tm")){clearInterval(TMR);return}const l=tleft();$("tm").textContent=l>0?`${Math.floor(l/60)}:${String(l%60).padStart(2,"0")}`:"หมดเวลา";$("tm").classList.toggle("late",l<=60)},1000)}
function realShow(){const z=MT,sc=z.secs[z.s],pg=sc.pages[z.p];speechSynthesis.cancel();
  const first=pg.qs[0].no,last=pg.qs[pg.qs.length-1].no;$("prog").innerHTML=`${esc(sc.name)} · ข้อ ${first}${last>first?"–"+last:""} <b id="tm" class="tm"></b>`;tick();
  const optList=(q,key)=>`<div class="opts col">${q.o.map((o,j)=>`<button class="opt left${z.ans.get(key)===j?" sel":""}" data-k="${key}" data-j="${j}"><b class="ab">${ABCD[j]}</b> ${esc(o)}</button>`).join("")}</div>`;
  let h="";
  if(pg.t==="L"){const key="p"+pg.qs[0].no,pl=z.plays.get(key)||0;
    h=`<div class="card quiz"><div class="qp"><button class="pbtn big" id="play"${pl>=2?" disabled":""}>🔊 ${pl?"ฟังอีกครั้ง":"เริ่มฟัง"}</button><span class="sub">ฟังได้อีก ${2-pl} ครั้ง</span></div>${pg.qs.map(q=>`<p class="qn">${q.no}.</p>${optList(q,q.no)}`).join("")}</div>`}
  else if(pg.t==="R1")h=`<div class="card quiz"><p class="qn">选词填空 เลือกคำเติมในช่องว่าง (มีตัวหลอก 1 คำ)</p><div class="bank">${pg.bank.map((w,j)=>`<span><b>${ABCD[j]}</b> ${esc(w)}</span>`).join("")}</div><p class="rtxt zh">${pg.qs[0].no}. ${esc(pg.x.t).replace(/\n/g,"<br>")}</p><div class="opts six">${pg.bank.map((w,j)=>`<button class="opt${z.ans.get(pg.qs[0].no)===j?" sel":""}" data-k="${pg.qs[0].no}" data-j="${j}"><b class="ab">${ABCD[j]}</b> <span class="zh">${esc(w)}</span></button>`).join("")}</div></div>`;
  else if(pg.t==="R2")h=`<div class="card quiz"><p class="qn">${first}${last>first?"～"+last:""}. 请选出正确答案</p><p class="rtxt zh">${esc(pg.x.p)}</p>${pg.qs.map(q=>`<p class="qq zh">${q.no}. ${esc(q.q)}</p>${optList(q,q.no)}`).join("")}</div>`;
  else if(pg.t==="R3"){let p=esc(pg.x.p);pg.qs.forEach((q,i)=>{const v=z.ans.get(q.no);p=p.replace(`（${i+1}）`,`<span class="blank">（${q.no}）<select data-k="${q.no}" aria-label="ช่องที่ ${q.no}"><option value="">เลือก</option>${pg.x.o.map((o,j)=>`<option value="${j}"${v===j?" selected":""}>${ABCD[j]}</option>`).join("")}</select></span>`)});
    h=`<div class="card quiz"><p class="qn">选句填空 เลือกประโยคเติมในช่องว่าง</p><p class="rtxt zh r3">${p}</p><div class="bank col">${pg.x.o.map((o,j)=>`<span><b>${ABCD[j]}</b> <span class="zh">${esc(o)}</span></span>`).join("")}</div></div>`}
  else if(pg.t==="W1")h=`<div class="card quiz"><p class="qn">${first}. 看图，用词造句 ดูภาพแล้วแต่งประโยคด้วยคำที่กำหนด</p><div class="pic"><span class="sub">ภาพ</span><p class="zh">${esc(pg.x.pic)}</p><p class="sub">${esc(pg.x.th)}</p></div><p class="wword zh">${esc(pg.x.w)}</p><textarea class="wta zh" data-k="${first}" rows="2" placeholder="พิมพ์ประโยคภาษาจีนที่ใช้คำว่า ${esc(pg.x.w)}">${esc(z.ans.get(first)||"")}</textarea></div>`;
  else if(pg.t==="W2")h=`<div class="card quiz"><p class="qn">${first}. 写短文</p><p class="rtxt zh">${esc(pg.x.t)}</p><p class="sub">${esc(pg.x.th)}</p><textarea class="wta zh big" data-k="${first}" rows="8" placeholder="เขียนอย่างน้อย 80 ตัวอักษร">${esc(z.ans.get(first)||"")}</textarea><p class="sub" id="cc"></p></div>`;
  const lastPage=z.p===sc.pages.length-1;
  $("stage").innerHTML=h+`<div class="row navr"><button class="pbtn ghost" id="prev"${z.p?"":" disabled"}>← ก่อนหน้า</button><span class="sub">${z.p+1}/${sc.pages.length}</span><button class="pbtn" id="nextp">${lastPage?(z.s<2?"จบพาร์ทนี้":"ส่งข้อสอบ"):"ถัดไป →"}</button></div>`;
  const st=$("stage");
  st.querySelectorAll(".opt[data-k]").forEach(b=>b.onclick=()=>{z.ans.set(+b.dataset.k,+b.dataset.j);st.querySelectorAll(`.opt[data-k="${b.dataset.k}"]`).forEach(x=>x.classList.toggle("sel",x===b))});
  st.querySelectorAll("select[data-k]").forEach(s=>s.onchange=()=>{s.value===""?z.ans.delete(+s.dataset.k):z.ans.set(+s.dataset.k,+s.value)});
  const cc=()=>{const t=st.querySelector(".wta.big");if(t)$("cc").textContent=`${hanCount(t.value)} ตัวอักษร (ต้องการอย่างน้อย 80)`};
  st.querySelectorAll(".wta").forEach(t=>t.oninput=()=>{z.ans.set(+t.dataset.k,t.value);cc()});cc();
  if(pg.t==="L"){const key="p"+first,btn=$("play");const go=()=>{if(!btn.isConnected)return;const pl=(z.plays.get(key)||0)+1;if(pl>2)return;z.plays.set(key,pl);
      speakLines([...(pg.x.d||pg.x.p),...pg.qs.map(q=>["","问："+q.q])]);btn.textContent="🔊 ฟังอีกครั้ง";btn.disabled=pl>=2;btn.nextElementSibling.textContent=`ฟังได้อีก ${2-pl} ครั้ง`};
    btn.onclick=go;if(!z.plays.get(key))setTimeout(go,350)}
  $("prev").onclick=()=>{z.p--;realShow();window.scrollTo(0,0)};
  $("nextp").onclick=()=>{if(!lastPage){z.p++;realShow();window.scrollTo(0,0);return}
    const un=sc.pages.flatMap(p=>p.qs).filter(q=>!z.ans.has(q.no)||z.ans.get(q.no)==="").length;
    if(un&&$("nextp").dataset.c!=="1"){$("nextp").dataset.c="1";$("nextp").textContent=`ยังไม่ได้ตอบ ${un} ข้อ · แตะอีกครั้งเพื่อไปต่อ`;return}
    speechSynthesis.cancel();if(z.s<2){z.s++;realIntro()}else realGrade()}}
const hanCount=t=>(String(t||"").match(/[一-鿿]/g)||[]).length;
const wAuto=(t,w)=>{t=String(t||"").trim();return t.includes(w)&&hanCount(t)>=Math.max(5,w.length+3)&&/[。！？!?]$/.test(t)};
function realGrade(){const z=MT;const res=[0,0];const tot=[0,0];
  z.secs.slice(0,2).forEach((sc,i)=>{for(const p of sc.pages)for(const q of p.qs){tot[i]++;if(z.ans.get(q.no)===q.a)res[i]++}});
  z.sc=[Math.round(res[0]/tot[0]*100),Math.round(res[1]/tot[1]*100)];z.raw=[res,tot];
  const W=z.secs[2].pages;z.wself=W.slice(0,5).map(p=>wAuto(z.ans.get(p.qs[0].no),p.x.w));z.rub=[false,false,false,false];
  z.rub[0]=hanCount(z.ans.get(W[5].qs[0].no))>=80;realWriting()}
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
function realEnd(){const z=MT;const ws=Math.round(z.wself.filter(Boolean).length*12+z.rub.filter(Boolean).length*10);const sc=[...z.sc,ws],tot=sc.reduce((a,b)=>a+b,0);
  MOCK[`${z.lv}-${z.n}`]={s:tot,sec:sc,d:today(),m:Math.round((Date.now()-z.t0)/6e4),real:1};log("m");save();$("prog").textContent="";
  const rev=z.secs.slice(0,2).map((sc,i)=>`<details class="card rev"><summary><b>${esc(sc.name)}</b> ถูก ${z.raw[0][i]}/${z.raw[1][i]} ข้อ</summary>${sc.pages.map(p=>{
    const head=p.t==="L"?`<div class="scr zh">${(p.x.d||p.x.p).map(([w,t])=>`<p>${w?`<b>${w}：</b>`:""}${esc(t)}</p>`).join("")}</div>`:p.t==="R1"?`<p class="zh">${esc(p.x.t).replace(/\n/g,"<br>")}</p>`:p.t==="R2"?`<p class="zh sm2">${esc(p.x.p)}</p>`:`<p class="zh sm2">${esc(p.x.p)}</p>`;
    const opts=p.t==="R1"?p.bank:p.t==="R3"?p.x.o:null;
    return`<div class="ritem">${head}${p.qs.map(q=>{const u=z.ans.get(q.no),ok=u===q.a,o=opts||q.o;return`<p class="${ok?"rok":"rbad"}">${ok?"✓":"✗"} ${q.no}. ${q.q?`<span class="zh">${esc(q.q)}</span> `:""}เฉลย <b class="zh">${ABCD[q.a]} ${esc(o[q.a])}</b>${ok?"":` · คุณตอบ ${u==null?"—":ABCD[u]}`}</p>`}).join("")}</div>`}).join("")}</details>`).join("");
  $("stage").innerHTML=`<div class="card center"><p class="sub">HSK 4 ข้อสอบจำลองชุด ${z.n}</p><p class="big2">${tot}<small>/300</small></p><p>${tot>=180?"ผ่านเกณฑ์ (180)":"ยังไม่ถึงเกณฑ์ผ่าน 180"} ${tot>=250?"· ถึงเป้า 250+ แล้ว":`· ห่างเป้า 250 อีก ${Math.max(0,250-tot)} คะแนน`}</p>
   <div class="secs">${z.secs.map((s,i)=>`<div><span>${esc(s.name)}</span><div class="bar"><b style="width:${sc[i]}%;background:var(${sc[i]>=60?"--t3":"--hi"})"></b></div><b>${sc[i]}</b></div>`).join("")}</div><p class="sub">ใช้เวลา ${MOCK[`${z.lv}-${z.n}`].m} นาที</p></div>
   <h2 class="h2">เฉลยและบทพูด</h2>${rev}<div class="row center"><button class="pbtn" id="mh">กลับไปหน้าข้อสอบ</button></div>`;$("mh").onclick=mockHome;window.scrollTo(0,0)}
let MT=null;
function mockRun(T){MT={T,s:0,i:0,res:T.secs.map(()=>[]),t0:Date.now()};mockShow()}
function mockShow(){const z=MT,sec=z.T.secs[z.s];if(!sec){return mockEnd()}const q=sec[1][z.i];if(!q){z.s++;z.i=0;if(z.T.secs[z.s])$("stage").innerHTML=`<div class="card center"><p>จบพาร์ท ${esc(sec[0])}</p><button class="pbtn" id="nx">เริ่มพาร์ท ${esc(z.T.secs[z.s][0])}</button></div>`,$("nx").onclick=mockShow;else mockEnd();return}
  $("prog").textContent=`HSK ${LVN(z.T.lv)} ชุด ${z.T.n} · ${sec[0]} ${z.i+1}/${sec[1].length}`;let html="";
  if(q.k==="lw"||q.k==="mean"||q.k==="rev")html=qHtml(q,z.i,sec[1].length);
  else if(q.k==="ls")html=`<div class="card quiz"><p class="qn">ฟังประโยค แล้วเลือกความหมายที่ถูกต้อง</p><div class="qp"><button class="pbtn big" data-say="${esc(q.say)}">🔊 ฟังอีกครั้ง</button></div><div class="opts col">${q.opts.map((o,j)=>`<button class="opt left" data-j="${j}">${esc(o)}</button>`).join("")}</div><div id="fb"></div></div>`;
  else if(q.k==="fill")html=`<div class="card quiz"><p class="qn">เลือกคำที่เติมในช่องว่างได้ถูกต้อง</p><div class="qp"><div class="zh sent">${esc(q.s)}</div></div><div class="opts">${q.opts.map((o,j)=>`<button class="opt" data-j="${j}"><span class="zh">${esc(o.h)}</span></button>`).join("")}</div><div id="fb"></div></div>`;
  else if(q.k==="order")html=`<div class="card quiz"><p class="qn">แตะคำเรียงให้เป็นประโยคที่ถูกต้อง</p><div class="built zh" id="built"></div><div class="opts chunks">${q.sh.map(i=>`<button class="opt chip2" data-c="${i}"><span class="zh">${esc(q.c[i])}</span></button>`).join("")}</div><div class="row"><button class="pbtn ghost" id="undo">ลบคำล่าสุด</button><button class="pbtn" id="chk" disabled>ตรวจคำตอบ</button></div><div id="fb"></div></div>`;
  $("stage").innerHTML=html;if(q.k==="lw")setTimeout(()=>A().say(q.w.h),250);if(q.k==="ls")setTimeout(()=>A().say(q.say),250);
  const done=(ok,extra)=>{z.res[z.s].push(ok?1:0);if(!ok)grade(K(q.w),0);log("q");if(ok)log("qc");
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
  MOCK[`${z.T.lv}-${z.T.n}`]={s:tot,sec:sc,d:today(),m:Math.round((Date.now()-z.t0)/6e4)};log("m");save();$("prog").textContent="";
  $("stage").innerHTML=`<div class="card center"><p class="sub">HSK ${LVN(z.T.lv)} ชุด ${z.T.n}</p><p class="big2">${tot}<small>/300</small></p><p>${tot>=180?"ผ่านเกณฑ์ (180)":"ยังไม่ถึงเกณฑ์ผ่าน 180 คะแนน"}</p>
   <div class="secs">${z.T.secs.map((s,i)=>`<div><span>${esc(s[0])}</span><div class="bar"><b style="width:${sc[i]}%;background:var(${sc[i]>=60?"--t3":"--hi"})"></b></div><b>${sc[i]}</b></div>`).join("")}</div>
   <p class="sub">ใช้เวลา ${MOCK[`${z.T.lv}-${z.T.n}`].m} นาที · ข้อที่ผิดถูกเพิ่มเข้าแฟลชการ์ดแล้ว</p><div class="row center"><button class="pbtn" id="mh">กลับไปหน้าข้อสอบ</button></div></div>`;$("mh").onclick=mockHome}

/* ---------- plan page ---------- */
function renderPlan(){const el=$("pg-plan"),p=planInfo(),d=LOG[today()]||{},due=dueList().length;
  const f=PLAN||{lv:4,date:"",hours:1};
  el.innerHTML=`<div class="band wrap"><h1 class="ph">แผนเรียน</h1><p class="sub">ใส่ระดับที่จะสอบ วันสอบ และเวลาที่เรียนได้ต่อวัน แอปจะคำนวณว่าแต่ละวันต้องเรียนคำใหม่กี่คำ ฝึกฟังและวรรณยุกต์เท่าไหร่ และควรทำข้อสอบจำลองวันไหน</p>
   <div class="card"><div class="form">
    <label>ระดับที่จะสอบ<select id="pLv">${[1,2,3,4,5,6,7].map(l=>`<option value="${l}"${f.lv==l?" selected":""}>HSK ${LVN(l)}</option>`).join("")}</select></label>
    <label>วันสอบ<input type="date" id="pDate" value="${esc(f.date)}" min="${today()}"></label>
    <label>เวลาเรียนต่อวัน<select id="pH">${[.5,1,1.5,2,3,4,5].map(h=>`<option value="${h}"${f.hours==h?" selected":""}>${h} ชั่วโมง</option>`).join("")}</select></label>
   </div><button class="pbtn" id="pSave">${PLAN?"อัปเดตแผน":"สร้างแผน"}</button></div>
   ${p?planBody(p,d,due):`<div class="card soft"><p>ยังไม่มีแผน เลือกวันสอบแล้วกด "สร้างแผน"</p></div>`}</div>`;
  $("pSave").onclick=()=>{const date=$("pDate").value;if(!date){$("pDate").focus();return}PLAN={lv:+$("pLv").value,date,hours:+$("pH").value};save();countdown();renderPlan()};
  el.querySelectorAll("[data-do]").forEach(b=>b.onclick=()=>{location.hash="#practice";setTimeout(()=>{const v="plan";({flash:()=>flashStart(v),quiz:()=>quizSetup(v),tone:()=>toneStart(v),mock:()=>mockHome()})[b.dataset.do]()},30)})}
function planBody(p,d,due){if(p.days<0)return`<div class="card soft"><p>วันสอบผ่านไปแล้ว ตั้งวันสอบใหม่ได้เลย</p></div>`;
  const pct=x=>Math.round(x/p.total*100);const nextMock=p.mocks.map((m,i)=>({m,i})).find(x=>!MOCK[`${PLAN.lv}-${x.i+1}`]);
  const mockToday=nextMock&&nextMock.m<=today();
  const tasks=[["flash","ทบทวนคำที่ถึงรอบ",d.r||0,due+(d.r||0)],["flash","คำใหม่ (เรียงคำที่ออกสอบบ่อยก่อน)",d.n||0,p.perDay],["quiz","ทดสอบฟัง / ความหมาย (ข้อ)",d.q||0,p.quiz*10],["tone","ฝึกวรรณยุกต์ (ข้อ)",d.t||0,p.tones*10]];
  if(mockToday)tasks.push(["mock",`ข้อสอบจำลอง HSK ${LVN(PLAN.lv)} ชุดที่ ${nextMock.i+1}`,0,1]);
  return`<div class="cards two">
   <div class="card"><p class="sub">เหลือเวลา</p><p class="big2">${p.days}<small> วัน</small></p><p class="sub">เรียนคำใหม่ ${p.learn} วัน · ทบทวนและทำข้อสอบจำลอง ${p.reserve} วันสุดท้าย</p></div>
   <div class="card"><p class="sub">คำศัพท์ที่ต้องรู้ HSK 1–${esc(LVN(PLAN.lv))} · ${p.total} คำ</p><div class="stack3"><b style="width:${pct(p.kn)}%;background:var(--t3)"></b><b style="width:${pct(p.lr)}%;background:var(--t2)"></b></div>
    <p class="sub"><span style="color:var(--t3)">●</span> จำได้แล้ว ${p.kn} · <span style="color:var(--t2)">●</span> กำลังจำ ${p.lr} · ยังไม่เริ่ม ${p.nw}</p></div></div>
   ${p.short?`<div class="card warn"><b>เวลาไม่พอเรียนครบทุกคำ</b><p>ต้องเรียนวันละ ${p.need} คำ แต่ ${PLAN.hours} ชั่วโมงทำได้ราว ${p.cap} คำ แอปจะให้เรียนคำที่ออกสอบบ่อยก่อน ถ้าอยากเรียนให้ครบ แนะนำเพิ่มเป็นวันละ ${p.recH} ชั่วโมง</p></div>`:""}
   <h2 class="h2">วันนี้ต้องทำ</h2><div class="todo">${tasks.map(([k,l,a,b])=>{const ok=a>=b;return`<button class="card trow${ok?" done":""}" data-do="${k}"><span class="ck">${ok?"✓":""}</span><span class="tl">${esc(l)}</span><span class="tn">${Math.min(a,b)}/${b}</span></button>`}).join("")}</div>
   <h2 class="h2">ข้อสอบจำลองตามแผน</h2><div class="card"><div class="mrow">${p.mocks.map((m,i)=>{const r=MOCK[`${PLAN.lv}-${i+1}`];return`<div><b>ชุดที่ ${i+1}</b><span class="sub">${esc(thDate(m))}</span><span>${r?`${r.s}/300`:m<=today()?"ถึงกำหนดแล้ว":"—"}</span></div>`}).join("")}</div></div>
   <p class="sub">เวลาต่อวันแบ่งประมาณ: คำศัพท์ 50% · ฟัง 20% · วรรณยุกต์ 10% · อ่าน/เขียนในข้อสอบจำลอง 20%</p>`}
const thDate=s=>{const d=new Date(s+"T00:00:00");return d.toLocaleDateString("th-TH",{day:"numeric",month:"short"})};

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
    <div class="card"><p class="sub">ความแม่นในแบบทดสอบ</p><p class="big2">${q[1]?Math.round(q[0]/q[1]*100):0}<small>%</small></p><p class="sub">${q[1]} ข้อ</p></div></div>
   <div class="cards two">
    <div class="card"><b>กิจกรรม 7 วันล่าสุด</b><div class="week">${last7.map(([l,v])=>`<div><i style="height:${Math.round(v/mx*100)}%"></i><span>${esc(l)}</span><small>${v}</small></div>`).join("")}</div></div>
    <div class="card"><b>ความแม่นแต่ละวรรณยุกต์</b>${[1,2,3,4,0].map(t=>{const v=tt[t]||[0,0];const p=v[1]?Math.round(v[0]/v[1]*100):0;return`<div class="trw"><span style="color:var(--t${t})">${t?"เสียง "+t:"เบา"}</span><div class="bar"><b style="width:${p}%;background:var(--t${t})"></b></div><span>${v[1]?p+"%":"—"}</span></div>`}).join("")}</div></div>
   <div class="card"><b>คำที่จำได้แต่ละระดับ</b>${lvStats.map(([l,a,k])=>`<div class="trw"><span>HSK ${LVN(l)}</span><div class="bar"><b style="width:${a?Math.round(k/a*100):0}%;background:var(--t3)"></b></div><span>${k}/${a}</span></div>`).join("")}</div>
   <h2 class="h2">คำที่บันทึกไว้ (${sv.length})</h2>${sv.length?`<div class="wl">${sv.map(w=>`<button class="chipw" data-open="${esc(K(w))}"><span class="zh">${esc(w.h)}</span> ${esc(first(w.th))}</button>`).join("")}</div><button class="pbtn" id="svF">ทบทวนคำที่บันทึกด้วยแฟลชการ์ด</button>`:`<div class="card soft"><p>ยังไม่มีคำที่บันทึกไว้ แตะ ★ ในหน้ารายละเอียดคำเพื่อบันทึก</p></div>`}
   <h2 class="h2">ตั้งค่า</h2><div class="card"><div class="row"><span>ธีม</span><div class="seg" id="thm">${[["auto","อัตโนมัติ"],["light","สว่าง"],["dark","มืด"]].map(([v,l])=>`<button data-v="${v}" aria-pressed="${(document.documentElement.dataset.theme||"auto")===v}">${l}</button>`).join("")}</div></div>
    <div class="row"><button class="pbtn ghost" id="exp">สำรองความคืบหน้า (คัดลอก)</button><button class="pbtn ghost" id="imp">นำเข้าความคืบหน้า</button><button class="pbtn bad" id="rst">ล้างความคืบหน้าทั้งหมด</button></div><p class="sub" id="meMsg"></p></div></div>`;
  $("svF")&&($("svF").onclick=()=>{location.hash="#practice";setTimeout(()=>flashStart("saved"),30)});
  $("thm").onclick=e=>{const b=e.target.closest("button");if(!b)return;const v=b.dataset.v;if(v==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=v;LS.set("hsk_theme",v);renderMe()};
  $("exp").onclick=()=>{const s=JSON.stringify({SAVED:[...SAVED],SRS,LOG,PLAN,MOCK});navigator.clipboard?.writeText(s).then(()=>$("meMsg").textContent="คัดลอกแล้ว เก็บไว้ในโน้ตได้",()=>$("meMsg").textContent="คัดลอกไม่ได้")};
  $("imp").onclick=()=>{const s=prompt("วางข้อมูลความคืบหน้าที่คัดลอกไว้");if(!s)return;try{const o=JSON.parse(s);SAVED=new Set(o.SAVED||[]);SRS=o.SRS||{};LOG=o.LOG||{};PLAN=o.PLAN||null;MOCK=o.MOCK||{};save();countdown();renderMe();$("meMsg").textContent="นำเข้าแล้ว"}catch(e){$("meMsg").textContent="ข้อมูลไม่ถูกต้อง"}};
  $("rst").onclick=()=>{if($("rst").dataset.c!=="1"){$("rst").dataset.c="1";$("rst").textContent="แตะอีกครั้งเพื่อยืนยันการล้าง";return}SAVED=new Set;SRS={};LOG={};MOCK={};save();renderMe()}}

/* ---------- init ---------- */
const th=LS.get("hsk_theme","auto");if(th!=="auto")document.documentElement.dataset.theme=th;
countdown();route();
addEventListener("hsk:data",()=>{VSET=null;countdown();const p=(location.hash||"#vocab").slice(1);if(p==="plan")renderPlan();if(p==="me")renderMe();if(p==="practice"&&!$("stage"))practiceHome()});
})();
