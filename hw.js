/* Handwriting search: draw a character, matched offline against stroke templates (hw.json) */
(()=>{"use strict";
const A="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_",AV={};[...A].forEach((c,i)=>AV[c]=i);
let T=null,TP=null;
const load=()=>TP||(TP=(window.getJ?window.getJ("hw.json"):fetch("hw.json").then(r=>{if(!r.ok)throw 0;return r.json()})).then(d=>{
  const cs=[...d.c];T=cs.map((c,i)=>({c,r:i,s:d.s[i].split(",").map(s=>{const p=[];for(let k=0;k<s.length;k+=2)p.push([AV[s[k]],AV[s[k+1]]]);return p})}));return T}).catch(e=>{TP=null;throw e}));
window.hwLoad=load;
function res(pts,n=5){if(pts.length===1)return Array(n).fill(pts[0]);const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  const t0=L[L.length-1]||1,o=[];let j=0;for(let i=0;i<n;i++){const t=t0*i/(n-1);while(j<pts.length-2&&L[j+1]<t)j++;const sg=(L[j+1]-L[j])||1,u=Math.min(1,Math.max(0,(t-L[j])/sg));o.push([pts[j][0]+(pts[j+1][0]-pts[j][0])*u,pts[j][1]+(pts[j+1][1]-pts[j][1])*u])}return o}
function norm(strokes){const all=strokes.flat();let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const[x,y]of all){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const sc=Math.max(x1-x0,y1-y0,1),ox=(sc-(x1-x0))/2,oy=(sc-(y1-y0))/2;
  return strokes.map(s=>res(s).map(([x,y])=>[(x-x0+ox)/sc*63,(y-y0+oy)/sc*63]))}
const sd=(a,b)=>{let f=0,r=0;for(let i=0;i<5;i++){f+=Math.hypot(a[i][0]-b[i][0],a[i][1]-b[i][1]);r+=Math.hypot(a[i][0]-b[4-i][0],a[i][1]-b[4-i][1])}return Math.min(f,r+25)/5};
function cost(U,S){const m=U.length,n=S.length,SK=26;let prev=new Float64Array(n+1),cur=new Float64Array(n+1);for(let j=0;j<=n;j++)prev[j]=j*SK;
  for(let i=1;i<=m;i++){cur[0]=i*SK;for(let j=1;j<=n;j++)cur[j]=Math.min(prev[j-1]+sd(U[i-1],S[j-1]),prev[j]+SK,cur[j-1]+SK);[prev,cur]=[cur,prev]}return prev[n]/Math.max(m,n)}
function recog(strokes,k=12){if(!T||!strokes.length)return[];const U=norm(strokes),m=U.length,win=m<=3?1:m<=8?2:3;const out=[];
  for(const t of T){const n=t.s.length;if(Math.abs(n-m)>win)continue;out.push([cost(U,t.s)+Math.abs(n-m)*2+t.r/T.length*2.5,t.c])}
  return out.sort((a,b)=>a[0]-b[0]).slice(0,k).map(x=>x[1])}
window.hwRecog=recog;

/* ---- UI ---- */
const q=document.getElementById("q"),wrap=q&&q.closest(".qwrap");if(!wrap)return;
const btn=document.createElement("button");btn.type="button";btn.className="hwbtn";btn.setAttribute("aria-label","ค้นหาด้วยการเขียนตัวจีน");btn.title="เขียนตัวจีนด้วยมือ";
btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20c3-1 5-3 6-5M15.5 4.5l4 4L10 18l-5 1 1-5z"/></svg><span>เขียน</span>';
wrap.after(btn);
const pad=document.createElement("div");pad.className="hwpad";pad.hidden=true;pad.innerHTML=`<div class="hwhead"><b>เขียนตัวจีน 1 ตัว</b><span>เขียนตามลำดับขีดจะแม่นที่สุด</span><button type="button" class="hwx" aria-label="ปิด">✕</button></div>
<div class="hwbody"><canvas class="hwcv" aria-label="พื้นที่เขียนตัวจีน"></canvas><div class="hwside"><div class="hwcand" aria-live="polite"><span class="hwtip">เริ่มเขียนในช่อง</span></div>
<div class="hwbtns"><button type="button" class="pbtn ghost" data-a="undo">↶ ลบขีดล่าสุด</button><button type="button" class="pbtn ghost" data-a="clear">ล้าง</button><button type="button" class="pbtn ghost" data-a="del">⌫ ลบตัวในช่องค้นหา</button></div></div></div>`;
wrap.parentElement.insertBefore(pad,btn.nextSibling);
const cv=pad.querySelector("canvas"),cx=cv.getContext("2d"),cand=pad.querySelector(".hwcand");
let strokes=[],cur=null,dpr=1,S=280;
function size(){S=Math.round(Math.min(300,Math.max(220,pad.clientWidth>620?300:pad.clientWidth-24)));dpr=window.devicePixelRatio||1;cv.style.width=cv.style.height=S+"px";cv.width=cv.height=S*dpr;draw()}
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function draw(){cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,S,S);cx.strokeStyle=css("--rule");cx.lineWidth=1;cx.setLineDash([5,5]);cx.beginPath();
  cx.moveTo(S/2,0);cx.lineTo(S/2,S);cx.moveTo(0,S/2);cx.lineTo(S,S/2);cx.moveTo(0,0);cx.lineTo(S,S);cx.moveTo(S,0);cx.lineTo(0,S);cx.stroke();cx.setLineDash([]);
  cx.strokeStyle=css("--ink");cx.lineWidth=Math.max(5,S/38);cx.lineCap=cx.lineJoin="round";
  for(const s of strokes.concat(cur?[cur]:[])){cx.beginPath();cx.moveTo(s[0][0],s[0][1]);if(s.length===1)cx.lineTo(s[0][0]+.1,s[0][1]);for(const p of s)cx.lineTo(p[0],p[1]);cx.stroke()}}
const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*S/r.width,(e.clientY-r.top)*S/r.height]};
cv.addEventListener("pointerdown",e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);cur=[pt(e)];draw()});
cv.addEventListener("pointermove",e=>{if(!cur)return;e.preventDefault();const p=pt(e),l=cur[cur.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])>1.5){cur.push(p);draw()}});
const end=()=>{if(!cur)return;strokes.push(cur);cur=null;draw();update()};cv.addEventListener("pointerup",end);cv.addEventListener("pointercancel",end);
cv.style.touchAction="none";
function update(){if(!strokes.length){cand.innerHTML='<span class="hwtip">เริ่มเขียนในช่อง</span>';return}
  if(!T){cand.innerHTML='<span class="hwtip">กำลังโหลดข้อมูลลายมือ…</span>';load().then(update,()=>{cand.innerHTML='<span class="hwtip">โหลดข้อมูลลายมือไม่ได้ ลองต่อเน็ตแล้วเปิดใหม่</span>'});return}
  const r=recog(strokes);cand.innerHTML=r.length?r.map(c=>`<button type="button" class="hwk zh" data-c="${c}">${c}</button>`).join(""):'<span class="hwtip">ยังหาไม่เจอ ลองเขียนต่อ</span>'}
cand.addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(!b)return;q.value+=b.dataset.c;q.dispatchEvent(new Event("input",{bubbles:true}));try{q.scrollIntoView({block:"start",behavior:"smooth"})}catch(_){}strokes=[];draw();update()});
pad.addEventListener("click",e=>{const a=e.target.closest("[data-a]")?.dataset.a;if(!a)return;if(a==="undo")strokes.pop();if(a==="clear")strokes=[];
  if(a==="del"){q.value=[...q.value].slice(0,-1).join("");q.dispatchEvent(new Event("input",{bubbles:true}))}draw();update()});
const open=v=>{pad.hidden=!v;btn.setAttribute("aria-expanded",v);btn.classList.toggle("on",v);if(v){size();load().catch(()=>{});update()}};
btn.addEventListener("click",()=>open(pad.hidden));pad.querySelector(".hwx").addEventListener("click",()=>open(false));
addEventListener("resize",()=>{if(!pad.hidden)size()});
})();
