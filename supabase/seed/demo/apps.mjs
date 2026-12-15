// Working web apps for the demo builds. In-memory state only: the build
// iframes have no same-origin access, so localStorage is not available.
import { page, SANS } from "./templates.mjs";

const base = (bg, fg, card, line, muted, accent) => `
:root{--bg:${bg};--fg:${fg};--card:${card};--line:${line};--muted:${muted};--accent:${accent}}
body{font-family:${SANS};background:var(--bg);color:var(--fg);min-height:100vh;-webkit-font-smoothing:antialiased}
.app{max-width:980px;margin:0 auto;padding:28px 22px 60px}
.top{display:flex;align-items:center;gap:12px;margin-bottom:26px}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;letter-spacing:-.02em}
.logo i{width:30px;height:30px;border-radius:9px;background:var(--accent);display:grid;place-items:center;color:#fff;font-style:normal;font-size:16px}
.top .sp{flex:1}
.av{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,var(--accent),#f59e0b);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:20px}
.muted{color:var(--muted)}
.btn{border:0;background:var(--accent);color:#fff;border-radius:11px;padding:11px 18px;font-weight:650;font-size:14px}
.btn.ghost{background:transparent;color:var(--fg);border:1px solid var(--line)}
input,select{border:1px solid var(--line);background:var(--bg);color:var(--fg);border-radius:10px;padding:11px 13px;font-size:14px;outline:none}
input:focus,select:focus{border-color:var(--accent)}
label{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;display:block;margin-bottom:6px}
h2{font-size:15px;margin-bottom:14px;letter-spacing:-.01em}
`;

// --- Even Steven: bill splitter -------------------------------------------
export const evenSteven = () =>
  page(
    "Even Steven — split the bill",
    base("#f6f4ef", "#1c1917", "#fff", "#e7e2d8", "#78716c", "#0f766e") +
      `
.grid{display:grid;grid-template-columns:1.2fr 1fr;gap:18px}
.field{margin-bottom:16px}
.money{position:relative}.money:before{content:"$";position:absolute;left:13px;top:11px;color:var(--muted)}.money input{padding-left:26px;width:100%;font-size:22px;font-weight:700}
.tips{display:flex;gap:8px}.tips button{flex:1;border:1px solid var(--line);background:#fff;border-radius:10px;padding:10px;font-weight:700}
.tips button.on{background:var(--accent);color:#fff;border-color:var(--accent)}
.people{display:flex;align-items:center;gap:14px}.people button{width:42px;height:42px;border-radius:50%;border:1px solid var(--line);background:#fff;font-size:20px}
.people b{font-size:26px;min-width:40px;text-align:center}
.total{background:#134e4a;color:#fff;border-radius:22px;padding:26px}
.total small{opacity:.7;font-size:13px}.total .pp{font-size:56px;font-weight:800;letter-spacing:-.04em;line-height:1.1}
.line{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.12);font-size:15px}
.who{margin-top:18px}.who div{display:flex;align-items:center;gap:10px;padding:8px 0}
.who span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:rgba(255,255,255,.15)}
.who em{margin-left:auto;font-style:normal;font-weight:700}
.tog{display:flex;align-items:center;gap:10px;font-size:14px;margin-top:6px}
.tog input{width:18px;height:18px;accent-color:var(--accent)}
.share{width:100%;margin-top:18px;background:#fff;color:#134e4a}
.hist .row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px}
@media(max-width:760px){.grid{grid-template-columns:1fr}}`,
    `<div class="app"><div class="top"><div class="logo"><i>÷</i>Even Steven</div><span class="sp"></span><span class="muted" style="font-size:14px">Tonight · Franklin Barbecue</span><div class="av">JC</div></div>
<div class="grid"><div class="card">
<div class="field"><label>Bill total</label><div class="money"><input id="bill" type="number" value="186.40" step="0.01"></div></div>
<div class="field"><label>Tip</label><div class="tips">${[15, 18, 20, 22, 25].map((t) => `<button data-t="${t}" class="${t === 20 ? "on" : ""}">${t}%</button>`).join("")}</div></div>
<div class="field"><label>Split between</label><div class="people"><button id="minus">−</button><b id="n">4</b><button id="plus">+</button><span class="muted" style="font-size:14px">people</span></div></div>
<div class="field"><label>Tax</label><div class="money"><input id="tax" type="number" value="15.38" step="0.01" style="font-size:16px"></div></div>
<label class="tog"><input type="checkbox" id="round" checked> Round each share up to the next dollar</label>
</div>
<div class="total"><small>Each person pays</small><div class="pp" id="pp">$0</div>
<div class="line"><span>Subtotal</span><span id="sub"></span></div><div class="line"><span>Tax</span><span id="tx"></span></div><div class="line"><span>Tip</span><span id="tip"></span></div><div class="line" style="border:0;font-weight:700"><span>Grand total</span><span id="gt"></span></div>
<div class="who" id="who"></div><button class="btn share" id="share">Send Venmo requests</button></div></div>
<div class="card hist" style="margin-top:18px"><h2>Recent splits</h2><div class="row"><span>Taco Tuesday · Veracruz</span><span class="muted">4 people · $23.50 each</span></div><div class="row"><span>Lake house groceries</span><span class="muted">6 people · $41.17 each</span></div><div class="row"><span>Uber to the airport</span><span class="muted">3 people · $19.33 each</span></div></div></div>`,
    `const names=["Jasmine","Ryan","Kayla","Derek","Megan","Tyler","Lauren","Marcus","Ashley","Kevin"];let tip=20,n=4;const $=id=>document.getElementById(id),f=v=>"$"+v.toFixed(2);
function calc(){const b=+$("bill").value||0,t=+$("tax").value||0,tp=b*tip/100,g=b+t+tp;let each=g/n;if($("round").checked)each=Math.ceil(each);$("pp").textContent=f(each);$("sub").textContent=f(b);$("tx").textContent=f(t);$("tip").textContent=f(tp);$("gt").textContent=f(g);$("n").textContent=n;
$("who").innerHTML=names.slice(0,n).map((x,i)=>'<div><span>'+x[0]+'</span>'+x+(i?'':' (you)')+'<em>'+f(each)+'</em></div>').join("")}
document.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>{tip=+b.dataset.t;document.querySelectorAll("[data-t]").forEach(x=>x.classList.toggle("on",x===b));calc()});
$("minus").onclick=()=>{n=Math.max(1,n-1);calc()};$("plus").onclick=()=>{n=Math.min(10,n+1);calc()};["bill","tax","round"].forEach(i=>$(i).oninput=calc);
$("share").onclick=e=>{e.target.textContent="✓ Requests sent to "+(n-1)+" friends";setTimeout(()=>e.target.textContent="Send Venmo requests",2200)};calc();`,
  );

// --- Streaks: habit tracker ------------------------------------------------
export const streaks = () =>
  page(
    "Streaks — habit tracker",
    base("#0c0d12", "#f4f4f5", "#15171f", "#23262f", "#8b8d98", "#f97316") +
      `
.hello{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:22px}
.hello h1{font-size:30px;letter-spacing:-.03em}
.sum{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:18px}
.sum div{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.sum b{font-size:28px;display:block;letter-spacing:-.03em}.sum small{color:var(--muted);font-size:13px}
.days{display:grid;grid-template-columns:1fr repeat(7,40px) 70px;gap:8px;align-items:center;font-size:12px;color:var(--muted);padding:0 20px 8px}
.days span{text-align:center}
.habit{display:grid;grid-template-columns:1fr repeat(7,40px) 70px;gap:8px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 20px;margin-bottom:10px}
.habit .nm{display:flex;align-items:center;gap:12px;font-weight:650}
.habit .nm i{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;font-style:normal;font-size:18px;background:#1f222c}
.habit .nm small{display:block;color:var(--muted);font-weight:500;font-size:12px}
.d{width:40px;height:40px;border-radius:12px;border:1px solid var(--line);background:transparent;color:transparent;font-weight:800;transition:all .15s}
.d.on{background:var(--c);border-color:var(--c);color:#111}
.d:hover{border-color:var(--c)}
.st{text-align:right;font-weight:800;font-size:16px}.st small{display:block;font-weight:500;color:var(--muted);font-size:11px}
form{display:flex;gap:10px;margin-top:16px}form input{flex:1}
.fire{animation:pop .4s}@keyframes pop{50%{transform:scale(1.25)}}
@media(max-width:760px){.days{display:none}.habit{grid-template-columns:1fr repeat(7,30px);}.d{width:30px;height:30px}.st{grid-column:1/-1;text-align:left}.sum{grid-template-columns:1fr}}`,
    `<div class="app"><div class="top"><div class="logo"><i>🔥</i>Streaks</div><span class="sp"></span><button class="btn ghost" style="padding:8px 14px">This week</button><div class="av">KT</div></div>
<div class="hello"><div><p class="muted" style="font-size:14px">Tuesday, December 15</p><h1>Morning, Kayla. Keep it going.</h1></div></div>
<div class="sum"><div><b id="today">0/0</b><small>done today</small></div><div><b id="best">0</b><small>longest streak (days)</small></div><div><b id="rate">0%</b><small>completion this week</small></div></div>
<div class="days"><span></span>${["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"].map((d) => `<span>${d}</span>`).join("")}<span style="text-align:right">Streak</span></div>
<div id="list"></div>
<form id="add"><input id="nh" placeholder="Add a habit… e.g. Read 20 pages" required><button class="btn">Add habit</button></form></div>`,
    `const C=["#f97316","#22c55e","#38bdf8","#a78bfa","#f472b6","#facc15"];
let H=[{n:"Run 3 miles",s:"Mon · Wed · Fri",i:"🏃",d:[1,0,1,1,0,1,0],k:23},{n:"Drink 8 glasses of water",s:"Every day",i:"💧",d:[1,1,1,1,1,1,0],k:41},{n:"Read 20 pages",s:"Every day",i:"📚",d:[1,1,0,1,1,1,1],k:12},{n:"No phone after 10pm",s:"Every day",i:"🌙",d:[0,1,1,0,1,1,0],k:6},{n:"Meditate 10 min",s:"Weekdays",i:"🧘",d:[1,1,1,0,0,1,1],k:9}];
const L=document.getElementById("list");
function draw(){L.innerHTML=H.map((h,i)=>'<div class="habit" style="--c:'+C[i%6]+'"><div class="nm"><i>'+h.i+'</i><div>'+h.n+'<small>'+h.s+'</small></div></div>'+h.d.map((v,j)=>'<button class="d '+(v?'on':'')+'" data-h="'+i+'" data-d="'+j+'">✓</button>').join("")+'<div class="st">🔥 '+h.k+'<small>days</small></div></div>').join("");
const t=H.filter(h=>h.d[6]).length;document.getElementById("today").textContent=t+"/"+H.length;document.getElementById("best").textContent=Math.max(...H.map(h=>h.k));
const all=H.reduce((s,h)=>s+h.d.reduce((a,b)=>a+b,0),0);document.getElementById("rate").textContent=Math.round(all/(H.length*7)*100)+"%";
L.querySelectorAll(".d").forEach(b=>b.onclick=()=>{const h=H[b.dataset.h],j=+b.dataset.d;h.d[j]=h.d[j]?0:1;if(j===6)h.k+=h.d[j]?1:-1;draw();if(h.d[j])L.querySelectorAll('[data-h="'+b.dataset.h+'"]')[j].classList.add("fire")})}
document.getElementById("add").onsubmit=e=>{e.preventDefault();const v=document.getElementById("nh");H.push({n:v.value,s:"Every day",i:"✨",d:[0,0,0,0,0,0,0],k:0});v.value="";draw()};draw();`,
  );

// --- Pocketbook: envelope budget -------------------------------------------
export const pocketbook = () =>
  page(
    "Pocketbook — envelope budgeting",
    base("#f4f6fb", "#0f172a", "#fff", "#e2e8f0", "#64748b", "#4f46e5") +
      `
.layout{display:grid;grid-template-columns:1fr 330px;gap:18px}
.hero{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;border-radius:22px;padding:26px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:flex-end}
.hero small{opacity:.75}.hero b{font-size:44px;letter-spacing:-.04em;display:block}
.hero .bar{width:220px;height:10px;border-radius:99px;background:rgba(255,255,255,.25);overflow:hidden;margin-top:8px}.hero .bar i{display:block;height:100%;background:#fff;border-radius:99px}
.env{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
.e{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;cursor:pointer;transition:border-color .15s}
.e:hover{border-color:var(--accent)}
.e .h{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
.e .h b{display:flex;align-items:center;gap:8px}.e .h i{font-style:normal;font-size:18px}
.e .left{font-size:22px;font-weight:800;letter-spacing:-.02em}
.e .p{height:8px;border-radius:99px;background:#eef2f7;overflow:hidden;margin:8px 0 6px}.e .p span{display:block;height:100%;border-radius:99px}
.e small{color:var(--muted);font-size:12.5px}
.warn{color:#dc2626!important;font-weight:700}
.tx{font-size:14px}.tx div{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)}
.tx small{display:block;color:var(--muted);font-size:12px}
form{display:grid;gap:10px;margin-bottom:18px}
@media(max-width:820px){.layout{grid-template-columns:1fr}.env{grid-template-columns:1fr}}`,
    `<div class="app"><div class="top"><div class="logo"><i>$</i>Pocketbook</div><span class="sp"></span><select><option>December 2026</option><option>November 2026</option></select><div class="av">RP</div></div>
<div class="layout"><div><div class="hero"><div><small>Left to spend in December</small><b id="left">$0</b><small id="of"></small></div><div style="text-align:right"><small id="pct"></small><div class="bar"><i id="bar"></i></div></div></div><div class="env" id="env"></div></div>
<div><div class="card"><h2>Log an expense</h2><form id="f"><select id="cat"></select><input id="what" placeholder="What was it?" required><input id="amt" type="number" step="0.01" placeholder="Amount" required><button class="btn">Add expense</button></form><h2>Recent</h2><div class="tx" id="tx"></div></div></div></div></div>`,
    `const E=[["Groceries","🛒",600,412.18,"#22c55e"],["Rent","🏠",1650,1650,"#64748b"],["Dining out","🍔",250,231.4,"#f97316"],["Gas","⛽",180,96.55,"#0ea5e9"],["Fun money","🎟️",150,62,"#a855f7"],["Gifts","🎁",300,284.99,"#ec4899"],["Utilities","💡",220,148.3,"#eab308"],["Savings","🐖",500,500,"#4f46e5"]];
let T=[["Kroger","Groceries",86.42,"Today"],["Chipotle","Dining out",14.85,"Today"],["Shell","Gas",48.1,"Yesterday"],["Target — gift wrap","Gifts",23.67,"Dec 13"],["AMC tickets","Fun money",31,"Dec 12"]];
const $=i=>document.getElementById(i),m=v=>"$"+v.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
$("cat").innerHTML=E.map((e,i)=>'<option value="'+i+'">'+e[1]+' '+e[0]+'</option>').join("");
function draw(){const b=E.reduce((s,e)=>s+e[2],0),sp=E.reduce((s,e)=>s+e[3],0);$("left").textContent=m(b-sp);$("of").textContent="of "+m(b)+" budgeted";$("pct").textContent=Math.round(sp/b*100)+"% spent · 16 days left";$("bar").style.width=Math.min(100,sp/b*100)+"%";
$("env").innerHTML=E.map(e=>{const l=e[2]-e[3],p=Math.min(100,e[3]/e[2]*100);return '<div class="e"><div class="h"><b><i>'+e[1]+'</i>'+e[0]+'</b><small>'+m(e[2])+'</small></div><div class="left">'+m(Math.max(0,l))+'</div><div class="p"><span style="width:'+p+'%;background:'+(p>=95&&e[0]!=="Rent"&&e[0]!=="Savings"?"#dc2626":e[4])+'"></span></div><small class="'+(l<0?"warn":"")+'">'+(l<0?"Over by "+m(-l):Math.round(p)+"% used")+'</small></div>'}).join("");
$("tx").innerHTML=T.slice(0,7).map(t=>'<div><span>'+t[0]+'<small>'+t[1]+' · '+t[3]+'</small></span><b>−'+m(t[2])+'</b></div>').join("")}
$("f").onsubmit=e=>{e.preventDefault();const i=+$("cat").value,a=+$("amt").value;E[i][3]+=a;T.unshift([$("what").value,E[i][0],a,"Just now"]);e.target.reset();draw()};draw();`,
  );

// --- Focus: pomodoro --------------------------------------------------------
export const focus = () =>
  page(
    "Deep Work — focus timer",
    base("#101418", "#e8eef2", "#171d23", "#25303a", "#8796a3", "#34d399") +
      `
.wrap2{display:grid;grid-template-columns:1fr 340px;gap:18px}
.timer{display:flex;flex-direction:column;align-items:center;padding:36px 20px}
.modes{display:flex;gap:6px;background:#0d1115;padding:5px;border-radius:12px;margin-bottom:26px}
.modes button{border:0;background:transparent;color:var(--muted);padding:9px 16px;border-radius:9px;font-weight:650}
.modes button.on{background:var(--card);color:var(--fg);box-shadow:0 2px 8px rgba(0,0,0,.3)}
svg{transform:rotate(-90deg)}
.ringw{position:relative;width:300px;height:300px}
.ringw .t{position:absolute;inset:0;display:grid;place-items:center;text-align:center}
.ringw b{font-size:68px;font-weight:300;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.ringw small{display:block;color:var(--muted);font-size:14px}
.ctl{display:flex;gap:10px;margin-top:26px}.ctl .btn{min-width:130px;color:#062016}
.task{display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid var(--line);font-size:14px}
.task input{width:18px;height:18px;accent-color:var(--accent)}
.task.done span{text-decoration:line-through;color:var(--muted)}
.task em{margin-left:auto;font-style:normal;color:var(--muted);font-size:12px}
.dots{display:flex;gap:6px;margin-top:8px}.dots i{width:12px;height:12px;border-radius:50%;background:var(--line)}.dots i.on{background:var(--accent)}
.stat{display:flex;justify-content:space-between;padding:8px 0;font-size:14px}
@media(max-width:820px){.wrap2{grid-template-columns:1fr}}`,
    `<div class="app"><div class="top"><div class="logo"><i style="color:#062016">◷</i>Deep Work</div><span class="sp"></span><span class="muted" style="font-size:14px">🎧 Lo-fi focus · on</span><div class="av">JM</div></div>
<div class="wrap2"><div class="card timer"><div class="modes"><button class="on" data-m="25">Focus</button><button data-m="5">Short break</button><button data-m="15">Long break</button></div>
<div class="ringw"><svg width="300" height="300"><circle cx="150" cy="150" r="136" fill="none" stroke="#25303a" stroke-width="10"/><circle id="arc" cx="150" cy="150" r="136" fill="none" stroke="#34d399" stroke-width="10" stroke-linecap="round" stroke-dasharray="854.5" stroke-dashoffset="0"/></svg><div class="t"><div><b id="clock">25:00</b><small id="lbl">Working on: Q1 roadmap draft</small></div></div></div>
<div class="ctl"><button class="btn" id="go">Start</button><button class="btn ghost" id="reset">Reset</button></div></div>
<div><div class="card" style="margin-bottom:18px"><h2>Today's sessions</h2><div class="dots" id="dots"></div><div class="stat" style="margin-top:12px"><span class="muted">Focused today</span><b id="mins">1h 40m</b></div><div class="stat"><span class="muted">This week</span><b>11h 15m</b></div><div class="stat"><span class="muted">Daily goal</span><b>8 sessions</b></div></div>
<div class="card"><h2>Tasks</h2><div id="tasks"></div></div></div></div></div>`,
    `let total=25*60,left=total,run=null,done=4;const $=i=>document.getElementById(i);
const tasks=[["Q1 roadmap draft",3,0],["Reply to design review",1,1],["Interview prep — Sarah",2,0],["Expense report",1,1],["Read: Shape Up ch. 4",1,0]];
function fmt(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function draw(){$("clock").textContent=fmt(left);$("arc").style.strokeDashoffset=854.5*(1-left/total);$("dots").innerHTML=Array.from({length:8},(_,i)=>'<i class="'+(i<done?"on":"")+'"></i>').join("");const m=done*25;$("mins").textContent=Math.floor(m/60)+"h "+(m%60)+"m";
$("tasks").innerHTML=tasks.map((t,i)=>'<label class="task '+(t[2]?"done":"")+'"><input type="checkbox" data-i="'+i+'" '+(t[2]?"checked":"")+'><span>'+t[0]+'</span><em>'+"🍅".repeat(t[1])+'</em></label>').join("");
document.querySelectorAll("[data-i]").forEach(c=>c.onchange=()=>{tasks[c.dataset.i][2]=c.checked?1:0;draw()})}
$("go").onclick=()=>{if(run){clearInterval(run);run=null;$("go").textContent="Resume";return}$("go").textContent="Pause";run=setInterval(()=>{left--;if(left<=0){clearInterval(run);run=null;done=Math.min(8,done+1);left=total;$("go").textContent="Start"}draw()},1000)};
$("reset").onclick=()=>{clearInterval(run);run=null;left=total;$("go").textContent="Start";draw()};
document.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-m]").forEach(x=>x.classList.toggle("on",x===b));clearInterval(run);run=null;total=left=b.dataset.m*60;$("go").textContent="Start";$("lbl").textContent=b.dataset.m==25?"Working on: Q1 roadmap draft":"Stand up, stretch, hydrate";draw()});draw();`,
  );

// --- Cartwise: grocery list --------------------------------------------------
export const cartwise = () =>
  page(
    "Cartwise — the grocery list that sorts itself",
    base("#fbfaf7", "#1f2a1f", "#fff", "#e9e6dc", "#6b7266", "#16a34a") +
      `
.add{display:flex;gap:10px;margin-bottom:20px}.add input{flex:1;font-size:16px;padding:14px 16px;border-radius:14px}
.add .btn{border-radius:14px;padding:0 22px}
.chips{display:flex;gap:8px;margin-bottom:22px;flex-wrap:wrap}.chips button{border:1px dashed var(--line);background:transparent;border-radius:999px;padding:6px 12px;font-size:13px;color:var(--muted)}
.chips button:hover{border-color:var(--accent);color:var(--accent)}
.cols{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.sec h3{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin-bottom:8px;display:flex;justify-content:space-between}
.it{display:flex;align-items:center;gap:10px;padding:11px 12px;background:#fff;border:1px solid var(--line);border-radius:12px;margin-bottom:6px;cursor:pointer;transition:opacity .2s}
.it i{width:20px;height:20px;border-radius:6px;border:2px solid var(--line);flex:none;display:grid;place-items:center;font-style:normal;font-size:12px;color:#fff}
.it.done{opacity:.45}.it.done i{background:var(--accent);border-color:var(--accent)}.it.done span{text-decoration:line-through}
.it small{margin-left:auto;color:var(--muted);font-size:12px}
.prog{display:flex;align-items:center;gap:14px;margin-bottom:22px;font-size:14px}
.prog .b{flex:1;height:8px;background:#ecebe4;border-radius:99px;overflow:hidden}.prog .b i{display:block;height:100%;background:var(--accent);border-radius:99px;transition:width .3s}`,
    `<div class="app" style="max-width:860px"><div class="top"><div class="logo"><i>✓</i>Cartwise</div><span class="sp"></span><span class="muted" style="font-size:14px">Shared with Mike & the kids</span><div class="av">LB</div></div>
<h1 style="font-size:30px;letter-spacing:-.03em;margin-bottom:4px">Sunday shop · Trader Joe's</h1><p class="muted" style="margin-bottom:18px">Type anything — it lands in the right aisle.</p>
<form class="add" id="f"><input id="q" placeholder="Add an item… try “avocados” or “paper towels”" autocomplete="off"><button class="btn">Add</button></form>
<div class="chips">${["Bananas", "Greek yogurt", "Sourdough", "Chicken thighs", "Coffee beans", "Dish soap"].map((c) => `<button data-c="${c}">+ ${c}</button>`).join("")}</div>
<div class="prog"><span id="cnt"></span><div class="b"><i id="pb"></i></div><span id="est" class="muted"></span></div>
<div class="cols" id="cols"></div></div>`,
    `const A={"🥬 Produce":["apple","banana","avocado","lettuce","spinach","tomato","onion","garlic","lemon","berries","potato","carrot","pepper","cilantro","lime"],"🥛 Dairy & eggs":["milk","egg","cheese","yogurt","butter","cream"],"🥩 Meat & fish":["chicken","beef","salmon","turkey","bacon","pork","shrimp"],"🍞 Bakery":["bread","sourdough","bagel","tortilla","bun","muffin"],"🥫 Pantry":["rice","pasta","beans","oil","coffee","cereal","flour","sugar","sauce","peanut","oats","salsa"],"🧻 Household":["paper","soap","detergent","towel","trash","foil","sponge"]};
let L=[["Avocados","🥬 Produce",0,"x4"],["Baby spinach","🥬 Produce",1,""],["Cilantro","🥬 Produce",0,""],["Whole milk","🥛 Dairy & eggs",0,"1 gal"],["Eggs","🥛 Dairy & eggs",1,"dozen"],["Salmon fillets","🥩 Meat & fish",0,"2 lb"],["Tortillas","🍞 Bakery",0,""],["Black beans","🥫 Pantry",1,"x2"],["Salsa verde","🥫 Pantry",0,""],["Trash bags","🧻 Household",0,""]];
const $=i=>document.getElementById(i);function cat(n){n=n.toLowerCase();for(const k in A)if(A[k].some(w=>n.includes(w)))return k;return "🛒 Everything else"}
function draw(){const g={};L.forEach((x,i)=>{(g[x[1]]=g[x[1]]||[]).push([x,i])});$("cols").innerHTML=Object.keys(g).map(k=>'<div class="sec"><h3>'+k+'<span>'+g[k].filter(e=>!e[0][2]).length+'</span></h3>'+g[k].map(([x,i])=>'<div class="it '+(x[2]?"done":"")+'" data-i="'+i+'"><i>✓</i><span>'+x[0]+'</span><small>'+x[3]+'</small></div>').join("")+'</div>').join("");
const d=L.filter(x=>x[2]).length;$("cnt").textContent=d+" of "+L.length+" in the cart";$("pb").style.width=(d/L.length*100)+"%";$("est").textContent="≈ $"+(L.length*4.35).toFixed(2);
document.querySelectorAll(".it").forEach(e=>e.onclick=()=>{L[e.dataset.i][2]^=1;draw()})}
function add(v){v=v.trim();if(!v)return;L.push([v[0].toUpperCase()+v.slice(1),cat(v),0,""]);draw()}
$("f").onsubmit=e=>{e.preventDefault();add($("q").value);$("q").value=""};document.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{add(b.dataset.c);b.remove()});draw();`,
  );

// --- Repcount: workout logger -----------------------------------------------
export const repcount = () =>
  page(
    "Repcount — lifting log",
    base("#0a0a0b", "#fafafa", "#141416", "#262629", "#8e8e93", "#e11d48") +
      `
.g{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.ex{margin-bottom:16px}
.ex .h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
.ex .h b{font-size:17px}.ex .h small{color:var(--muted)}
table{width:100%;border-collapse:collapse;font-size:14px}
th{text-align:left;color:var(--muted);font-weight:600;font-size:12px;padding:6px 4px}
td{padding:8px 4px;border-top:1px solid var(--line)}
td.pr{color:#facc15;font-weight:700}
.addset{display:flex;gap:8px;margin-top:10px}.addset input{width:90px}
.vol{display:flex;align-items:flex-end;gap:10px;height:160px;padding-top:10px}
.vol div{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px;color:var(--muted)}
.vol span{width:100%;border-radius:8px 8px 3px 3px;background:linear-gradient(#e11d48,#9f1239)}
.k{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}
.k div{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}.k b{font-size:24px;display:block}.k small{color:var(--muted);font-size:12px}
@media(max-width:820px){.g,.k{grid-template-columns:1fr}}`,
    `<div class="app"><div class="top"><div class="logo"><i>⚡</i>Repcount</div><span class="sp"></span><span class="muted" style="font-size:14px">Push day · Week 6 of 12</span><div class="av">DW</div></div>
<div class="k"><div><b id="vt">0</b><small>lbs moved today</small></div><div><b>3</b><small>PRs this month</small></div><div><b>14</b><small>day streak</small></div></div>
<div class="g"><div id="ex"></div><div><div class="card" style="margin-bottom:16px"><h2>Weekly volume (lbs)</h2><div class="vol" id="vol"></div></div><div class="card"><h2>Coach note</h2><p class="muted" style="font-size:14px;line-height:1.6">Bench is moving well — you hit 205×5 clean. Next week try 210 for 3×5. Keep incline at 155 until all sets feel smooth.</p></div></div></div></div>`,
    `const X=[["Bench press","3×5 · rest 3 min",[[205,5],[205,5],[205,5]],205],["Incline dumbbell press","3×10 · rest 2 min",[[60,10],[60,10],[60,9]],65],["Overhead press","3×8",[[115,8],[115,7]],120],["Cable fly","3×12",[[40,12],[40,12],[40,12]],45]];
const W=[[" W1",18200],["W2",19650],["W3",20100],["W4",17800],["W5",21400],["W6",0]];const $=i=>document.getElementById(i);
function draw(){let vt=0;$("ex").innerHTML=X.map((e,i)=>{const v=e[2].reduce((s,x)=>s+x[0]*x[1],0);vt+=v;return '<div class="card ex"><div class="h"><div><b>'+e[0]+'</b><br><small>'+e[1]+'</small></div><small>Best '+e[3]+' lb</small></div><table><tr><th>Set</th><th>Weight</th><th>Reps</th><th>Volume</th></tr>'+e[2].map((s,j)=>'<tr><td>'+(j+1)+'</td><td class="'+(s[0]>e[3]?"pr":"")+'">'+s[0]+' lb'+(s[0]>e[3]?" 🏆":"")+'</td><td>'+s[1]+'</td><td>'+(s[0]*s[1]).toLocaleString()+'</td></tr>').join("")+'</table><form class="addset" data-i="'+i+'"><input type="number" placeholder="lb" value="'+e[2][e[2].length-1][0]+'"><input type="number" placeholder="reps" value="'+e[2][e[2].length-1][1]+'"><button class="btn">+ Set</button></form></div>'}).join("");
$("vt").textContent=vt.toLocaleString();W[5][1]=vt*3.1|0;const mx=Math.max(...W.map(w=>w[1]));$("vol").innerHTML=W.map(w=>'<div><span style="height:'+(w[1]/mx*120)+'px;'+(w[0]==="W6"?"":"opacity:.45")+'"></span>'+w[0]+'</div>').join("");
document.querySelectorAll(".addset").forEach(f=>f.onsubmit=ev=>{ev.preventDefault();const [a,b]=f.querySelectorAll("input");X[f.dataset.i][2].push([+a.value,+b.value]);draw()})}draw();`,
  );
