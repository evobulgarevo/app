// Small playable games for the demo builds.
import { page, SANS } from "./templates.mjs";

const shell = (title, bg, accent, extraCss, hud, js, help) =>
  page(
    title,
    `body{font-family:${SANS};background:${bg};color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;user-select:none}
h1{font-size:30px;letter-spacing:-.02em;margin-bottom:4px;text-align:center}
.sub{opacity:.6;font-size:14px;margin-bottom:16px;text-align:center}
.hud{display:flex;gap:26px;font-size:14px;margin-bottom:12px;font-variant-numeric:tabular-nums}
.hud b{font-size:20px;color:${accent}}
canvas{border-radius:18px;box-shadow:0 30px 80px -20px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.08);max-width:100%;touch-action:none}
.btn{margin-top:14px;border:0;background:${accent};color:#111;font-weight:800;padding:12px 26px;border-radius:999px;font-size:15px}
.help{opacity:.5;font-size:13px;margin-top:12px}
${extraCss}`,
    `${hud}<p class="help">${help}</p>`,
    js,
  );

// --- Neon Serpent (snake) ----------------------------------------------------
export const neonSerpent = () =>
  shell(
    "Neon Serpent",
    "radial-gradient(circle at 50% 0,#1e1b4b,#05050a 70%)",
    "#22d3ee",
    "",
    `<h1>NEON SERPENT</h1><p class="sub">Eat the light. Don't bite your tail.</p><div class="hud"><span>Score <b id="s">0</b></span><span>Best <b id="b">42</b></span><span>Speed <b id="v">1</b></span></div><canvas id="c" width="440" height="440"></canvas><button class="btn" id="go">Play</button>`,
    `const c=document.getElementById("c"),x=c.getContext("2d"),N=22,S=20;let sn,d,nd,food,sc,best=42,t,sp;
function reset(){sn=[[10,11],[9,11],[8,11]];d=nd=[1,0];sc=0;sp=120;place();draw()}
function place(){do{food=[Math.random()*N|0,Math.random()*N|0]}while(sn.some(p=>p[0]==food[0]&&p[1]==food[1]))}
function draw(){x.fillStyle="#07071a";x.fillRect(0,0,440,440);x.strokeStyle="rgba(99,102,241,.12)";for(let i=0;i<=N;i++){x.beginPath();x.moveTo(i*S,0);x.lineTo(i*S,440);x.moveTo(0,i*S);x.lineTo(440,i*S);x.stroke()}
x.shadowBlur=18;x.shadowColor="#f472b6";x.fillStyle="#f472b6";x.beginPath();x.arc(food[0]*S+10,food[1]*S+10,7,0,7);x.fill();
x.shadowColor="#22d3ee";sn.forEach((p,i)=>{x.fillStyle=i?"rgba(34,211,238,"+(1-i/sn.length*.6)+")":"#a5f3fc";x.fillRect(p[0]*S+2,p[1]*S+2,S-4,S-4)});x.shadowBlur=0;
document.getElementById("s").textContent=sc;document.getElementById("b").textContent=best;document.getElementById("v").textContent=Math.round((130-sp)/10)+1}
function step(){d=nd;const h=[sn[0][0]+d[0],sn[0][1]+d[1]];if(h[0]<0||h[1]<0||h[0]>=N||h[1]>=N||sn.some(p=>p[0]==h[0]&&p[1]==h[1])){over();return}
sn.unshift(h);if(h[0]==food[0]&&h[1]==food[1]){sc++;best=Math.max(best,sc);place();sp=Math.max(55,sp-4)}else sn.pop();draw();t=setTimeout(step,sp)}
function over(){x.fillStyle="rgba(5,5,10,.75)";x.fillRect(0,0,440,440);x.fillStyle="#fff";x.font="bold 34px system-ui";x.textAlign="center";x.fillText("GAME OVER",220,205);x.font="16px system-ui";x.fillText("Score "+sc+" · press Play",220,236);document.getElementById("go").style.display=""}
document.getElementById("go").onclick=e=>{e.target.style.display="none";clearTimeout(t);reset();step()};
const K={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
addEventListener("keydown",e=>{const k=K[e.key];if(k&&(k[0]!==-d[0]||k[1]!==-d[1])){nd=k;e.preventDefault()}});
let ts;c.addEventListener("touchstart",e=>ts=e.touches[0]);c.addEventListener("touchend",e=>{const t2=e.changedTouches[0],dx=t2.clientX-ts.clientX,dy=t2.clientY-ts.clientY;const k=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)];if(k[0]!==-d[0]||k[1]!==-d[1])nd=k});
reset();`,
    "Arrow keys or WASD · swipe on a phone",
  );

// --- Paddle Panic (brick breaker) ----------------------------------------------
export const paddlePanic = () =>
  shell(
    "Paddle Panic",
    "linear-gradient(160deg,#431407,#0c0a09)",
    "#fb923c",
    "",
    `<h1>PADDLE PANIC</h1><p class="sub">Five rows. Three lives. Zero chill.</p><div class="hud"><span>Score <b id="s">0</b></span><span>Lives <b id="l">3</b></span><span>Level <b id="lv">1</b></span></div><canvas id="c" width="520" height="420"></canvas><button class="btn" id="go">Launch ball</button>`,
    `const c=document.getElementById("c"),x=c.getContext("2d"),W=520,H=420,C=["#ef4444","#f97316","#f59e0b","#84cc16","#22d3ee"];
let px=210,b,br,sc=0,lv=1,li=3,on=false;
function bricks(){br=[];for(let r=0;r<5;r++)for(let i=0;i<10;i++)br.push({x:12+i*50,y:46+r*22,a:1,c:C[r],p:(5-r)*10})}
function ball(){b={x:W/2,y:H-60,vx:3*(Math.random()>.5?1:-1),vy:-4-lv*.4}}
function draw(){x.fillStyle="#140c08";x.fillRect(0,0,W,H);br.forEach(k=>{if(!k.a)return;x.fillStyle=k.c;x.beginPath();x.roundRect(k.x,k.y,46,18,5);x.fill()});
x.fillStyle="#fed7aa";x.beginPath();x.roundRect(px,H-26,100,12,6);x.fill();x.shadowBlur=14;x.shadowColor="#fb923c";x.fillStyle="#fff";x.beginPath();x.arc(b.x,b.y,7,0,7);x.fill();x.shadowBlur=0;
document.getElementById("s").textContent=sc;document.getElementById("l").textContent=li;document.getElementById("lv").textContent=lv}
function tick(){if(!on)return;b.x+=b.vx;b.y+=b.vy;if(b.x<7||b.x>W-7)b.vx*=-1;if(b.y<7)b.vy*=-1;
if(b.y>H-33&&b.y<H-14&&b.x>px&&b.x<px+100&&b.vy>0){b.vy*=-1;b.vx=((b.x-px)/100-.5)*9}
for(const k of br)if(k.a&&b.x>k.x&&b.x<k.x+46&&b.y>k.y-6&&b.y<k.y+24){k.a=0;b.vy*=-1;sc+=k.p;break}
if(br.every(k=>!k.a)){lv++;bricks();ball()}
if(b.y>H){li--;if(li<=0){on=false;draw();x.fillStyle="rgba(0,0,0,.7)";x.fillRect(0,0,W,H);x.fillStyle="#fff";x.font="bold 32px system-ui";x.textAlign="center";x.fillText("GAME OVER · "+sc,W/2,H/2);document.getElementById("go").style.display="";return}ball()}
draw();requestAnimationFrame(tick)}
c.addEventListener("mousemove",e=>{const r=c.getBoundingClientRect();px=Math.max(0,Math.min(W-100,(e.clientX-r.left)*W/r.width-50))});
c.addEventListener("touchmove",e=>{const r=c.getBoundingClientRect();px=Math.max(0,Math.min(W-100,(e.touches[0].clientX-r.left)*W/r.width-50));e.preventDefault()});
addEventListener("keydown",e=>{if(e.key==="ArrowLeft")px=Math.max(0,px-30);if(e.key==="ArrowRight")px=Math.min(W-100,px+30)});
document.getElementById("go").onclick=e=>{e.target.style.display="none";if(li<=0){li=3;sc=0;lv=1;bricks()}on=true;ball();tick()};bricks();ball();draw();`,
    "Mouse, arrow keys or drag on a phone",
  );

// --- Gopher Rush (whack-a-mole) ------------------------------------------------
export const gopherRush = () =>
  page(
    "Gopher Rush",
    `body{font-family:${SANS};background:linear-gradient(#7dd3fc,#bae6fd 40%,#86efac 40%,#4ade80);min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:30px 16px;user-select:none;color:#14532d}
h1{font-size:40px;font-weight:900;letter-spacing:-.03em;color:#fff;text-shadow:0 3px 0 #15803d,0 6px 20px rgba(0,0,0,.2)}
.hud{display:flex;gap:14px;margin:14px 0 24px}.hud span{background:#fff;border-radius:999px;padding:8px 18px;font-weight:800;box-shadow:0 4px 0 #15803d}
.f{display:grid;grid-template-columns:repeat(3,130px);gap:22px}
.h{width:130px;height:130px;border-radius:50%;background:radial-gradient(ellipse at 50% 70%,#422006 0 45%,#713f12 46% 58%,transparent 60%);position:relative;overflow:hidden;cursor:pointer}
.g{position:absolute;left:25px;width:80px;height:90px;bottom:-95px;transition:bottom .12s;font-size:64px;text-align:center;line-height:90px}
.h.up .g{bottom:18px}.h.hit .g{filter:grayscale(1) brightness(1.4)}
.btn{margin-top:28px;border:0;background:#facc15;color:#422006;font-weight:900;font-size:18px;padding:14px 34px;border-radius:999px;box-shadow:0 5px 0 #a16207}
.msg{margin-top:14px;font-weight:800;font-size:18px;min-height:26px;color:#fff;text-shadow:0 2px 0 #15803d}`,
    `<h1>GOPHER RUSH</h1><div class="hud"><span>🥕 <b id="s">0</b></span><span>⏱ <b id="t">30</b>s</span><span>🏆 <b id="b">27</b></span></div><div class="f" id="f">${Array.from({ length: 9 }, (_, i) => `<div class="h" data-i="${i}"><div class="g">🐹</div></div>`).join("")}</div><button class="btn" id="go">Start the rush</button><div class="msg" id="m"></div>`,
    `const H=[...document.querySelectorAll(".h")];let sc=0,tl=30,run=0,best=27,timer,pop;const $=i=>document.getElementById(i);
function up(){H.forEach(h=>h.classList.remove("up","hit"));const n=1+(tl<15?1:0);for(let k=0;k<n;k++)H[Math.random()*9|0].classList.add("up");pop=setTimeout(up,Math.max(450,900-sc*15))}
H.forEach(h=>h.onclick=()=>{if(!run||!h.classList.contains("up"))return;h.classList.remove("up");h.classList.add("hit");sc++;$("s").textContent=sc});
$("go").onclick=()=>{sc=0;tl=30;run=1;$("s").textContent=0;$("m").textContent="";$("go").style.display="none";up();timer=setInterval(()=>{tl--;$("t").textContent=tl;if(tl<=0){clearInterval(timer);clearTimeout(pop);run=0;H.forEach(h=>h.classList.remove("up"));best=Math.max(best,sc);$("b").textContent=best;$("m").textContent=sc>=27?"New record! "+sc+" gophers bonked 🎉":"You bonked "+sc+". Again?";$("go").style.display="";$("go").textContent="Play again"}},1000)};`,
  );

// --- Card Flip Diner (memory) --------------------------------------------------
export const cardFlip = () =>
  page(
    "Card Flip Diner",
    `body{font-family:${SANS};background:#fef3c7;background-image:repeating-linear-gradient(45deg,#fde68a 0 14px,#fef3c7 14px 28px);min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:30px 16px;user-select:none}
.sign{background:#b91c1c;color:#fff;padding:14px 34px;border-radius:16px;border:4px solid #fff;box-shadow:0 0 0 4px #b91c1c,0 12px 30px rgba(0,0,0,.2);text-align:center;margin-bottom:22px}
.sign h1{font-size:34px;font-weight:900;letter-spacing:.02em;font-family:Georgia,serif;font-style:italic}.sign small{letter-spacing:.3em;font-size:11px;font-weight:700}
.hud{display:flex;gap:10px;margin-bottom:18px;font-weight:800;color:#7c2d12}.hud span{background:#fff;padding:7px 16px;border-radius:999px;border:2px solid #7c2d12}
.g{display:grid;grid-template-columns:repeat(4,92px);gap:12px;perspective:800px}
.c{height:112px;position:relative;transform-style:preserve-3d;transition:transform .35s;cursor:pointer}
.c.o,.c.m{transform:rotateY(180deg)}
.c div{position:absolute;inset:0;border-radius:14px;backface-visibility:hidden;display:grid;place-items:center;font-size:46px;border:3px solid #7c2d12}
.c .b{background:#fff;background-image:linear-gradient(45deg,#b91c1c 25%,transparent 25%,transparent 75%,#b91c1c 75%),linear-gradient(45deg,#b91c1c 25%,#fff 25%,#fff 75%,#b91c1c 75%);background-size:22px 22px;background-position:0 0,11px 11px}
.c .f{background:#fff;transform:rotateY(180deg)}.c.m .f{background:#dcfce7;border-color:#15803d}
.msg{margin-top:20px;font-weight:900;font-size:20px;color:#7c2d12;min-height:28px}
.btn{border:0;background:#b91c1c;color:#fff;font-weight:800;padding:12px 26px;border-radius:999px;margin-top:6px}`,
    `<div class="sign"><small>EST. 1957 · ROUTE 66</small><h1>Card Flip Diner</h1></div><div class="hud"><span>Moves <b id="mv">0</b></span><span>Pairs <b id="p">0</b>/8</span><span>⏱ <b id="t">0</b>s</span></div><div class="g" id="g"></div><div class="msg" id="msg"></div><button class="btn" id="r">Shuffle the deck</button>`,
    `const F=["🍔","🍟","🥤","🌭","🥧","🍦","🥞","☕"];let open=[],mv=0,pr=0,t=0,tm=null,lock=0;const $=i=>document.getElementById(i);
function deal(){const d=[...F,...F].sort(()=>Math.random()-.5);open=[];mv=pr=t=0;clearInterval(tm);tm=null;$("mv").textContent=0;$("p").textContent=0;$("t").textContent=0;$("msg").textContent="";
$("g").innerHTML=d.map(f=>'<div class="c" data-f="'+f+'"><div class="b"></div><div class="f">'+f+'</div></div>').join("");
document.querySelectorAll(".c").forEach(c=>c.onclick=()=>{if(lock||c.classList.contains("o")||c.classList.contains("m"))return;if(!tm)tm=setInterval(()=>$("t").textContent=++t,1000);c.classList.add("o");open.push(c);
if(open.length===2){mv++;$("mv").textContent=mv;const [a,b]=open;if(a.dataset.f===b.dataset.f){a.classList.add("m");b.classList.add("m");open=[];pr++;$("p").textContent=pr;if(pr===8){clearInterval(tm);$("msg").textContent="Order up! "+mv+" moves in "+t+"s 🍒"}}else{lock=1;setTimeout(()=>{a.classList.remove("o");b.classList.remove("o");open=[];lock=0},700)}}})}
$("r").onclick=deal;deal();`,
  );

// --- Meteor Drift (dodger) ------------------------------------------------------
export const meteorDrift = () =>
  shell(
    "Meteor Drift",
    "radial-gradient(ellipse at 50% 120%,#312e81,#020617 65%)",
    "#a78bfa",
    "",
    `<h1>METEOR DRIFT</h1><p class="sub">Thread the belt. Grab the stars. Survive.</p><div class="hud"><span>Distance <b id="s">0</b> km</span><span>Stars <b id="st">0</b></span><span>Best <b id="b">1,840</b></span></div><canvas id="c" width="420" height="520"></canvas><button class="btn" id="go">Ignite</button>`,
    `const c=document.getElementById("c"),x=c.getContext("2d"),W=420,H=520;let sx,ms,stars,bg,d,st,on=0,best=1840,keys={};
bg=Array.from({length:70},()=>[Math.random()*W,Math.random()*H,Math.random()*1.6+.3]);
function reset(){sx=W/2;ms=[];stars=[];d=0;st=0}
function frame(){x.fillStyle="#030616";x.fillRect(0,0,W,H);bg.forEach(s=>{s[1]+=s[2]*1.5;if(s[1]>H)s[1]=0;x.fillStyle="rgba(255,255,255,"+s[2]/2+")";x.fillRect(s[0],s[1],s[2],s[2])});
if(on){if(keys.ArrowLeft||keys.a)sx-=6;if(keys.ArrowRight||keys.d)sx+=6;sx=Math.max(16,Math.min(W-16,sx));d+=1}
if(Math.random()<(on?.035+d/20000:.02))ms.push({x:Math.random()*W,y:-30,r:12+Math.random()*20,v:2.5+Math.random()*2+d/700,a:Math.random()*6});if(Math.random()<.012)stars.push({x:Math.random()*W,y:-10})
ms.forEach(m=>{m.y+=m.v;m.a+=.03;x.save();x.translate(m.x,m.y);x.rotate(m.a);x.fillStyle="#78716c";x.beginPath();for(let i=0;i<8;i++){const r=m.r*(i%2?.8:1);x.lineTo(Math.cos(i*.785)*r,Math.sin(i*.785)*r)}x.fill();x.fillStyle="#57534e";x.beginPath();x.arc(m.r*.2,-m.r*.2,m.r*.25,0,7);x.fill();x.restore()});
stars.forEach(s=>{s.y+=3;x.fillStyle="#fde047";x.font="20px system-ui";x.fillText("★",s.x-8,s.y)});
x.save();x.translate(sx,H-60);x.fillStyle="#a78bfa";x.beginPath();x.moveTo(0,-22);x.lineTo(14,14);x.lineTo(0,7);x.lineTo(-14,14);x.fill();if(on){x.fillStyle="#f97316";x.beginPath();x.moveTo(-6,12);x.lineTo(0,22+Math.random()*10);x.lineTo(6,12);x.fill()}x.restore();
if(on){stars=stars.filter(s=>{if(Math.hypot(s.x-sx,s.y-(H-60))<24){st++;d+=50;return false}return s.y<H});ms=ms.filter(m=>m.y<H+40);
if(ms.some(m=>Math.hypot(m.x-sx,m.y-(H-60))<m.r+8)){on=0;best=Math.max(best,d);document.getElementById("b").textContent=best.toLocaleString();document.getElementById("go").style.display="";document.getElementById("go").textContent="Fly again"}
document.getElementById("s").textContent=d.toLocaleString();document.getElementById("st").textContent=st}
requestAnimationFrame(frame)}
addEventListener("keydown",e=>{keys[e.key]=1;if(e.key.startsWith("Arrow"))e.preventDefault()});addEventListener("keyup",e=>keys[e.key]=0);
c.addEventListener("mousemove",e=>{if(!on)return;const r=c.getBoundingClientRect();sx=(e.clientX-r.left)*W/r.width});c.addEventListener("touchmove",e=>{const r=c.getBoundingClientRect();sx=(e.touches[0].clientX-r.left)*W/r.width;e.preventDefault()});
document.getElementById("go").onclick=e=>{e.target.style.display="none";reset();on=1};reset();for(let i=0;i<7;i++)ms.push({x:30+Math.random()*(W-60),y:20+Math.random()*(H-200),r:12+Math.random()*20,v:2.5+Math.random()*2,a:Math.random()*6});frame();`,
    "Arrow keys, A/D, mouse or drag",
  );
