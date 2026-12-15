// HTML templates for the demo builds. Each returns one self-contained page
// (no external requests), as the hackathon iframes run with allow-scripts only.

export const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const SANS =
  "'Inter','Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif";
const SERIF =
  "'Iowan Old Style','Palatino Linotype',Georgia,'Times New Roman',serif";

const page = (title, css, body, js = "") =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth}img{max-width:100%}button{font:inherit;cursor:pointer}input,select{font:inherit}${css}</style></head><body>${body}${js ? `<script>${js}</script>` : ""}</body></html>`;

// ---------------------------------------------------------------------------
// Landing page for a product or SaaS
// ---------------------------------------------------------------------------
export function landing(d) {
  const p = d.palette;
  const dark = p.dark;
  const font = d.serif ? SERIF : SANS;
  const visual =
    d.visual === "phone"
      ? `<div class="phone"><div class="notch"></div><div class="ph-head"><b>${esc(d.name)}</b><span>${esc(d.phoneSub || "Today")}</span></div>${(
          d.visualItems || []
        )
          .map(
            (v, i) =>
              `<div class="ph-row"><span class="dot" style="background:${i % 2 ? p.accent2 : p.accent}"></span><div><b>${esc(v[0])}</b><small>${esc(v[1])}</small></div><em>${esc(v[2] || "")}</em></div>`,
          )
          .join("")}<div class="ph-cta">${esc(d.phoneCta || d.cta)}</div></div>`
      : d.visual === "product"
        ? `<div class="prod"><div class="orb"></div><div class="obj"><div class="obj-cap"></div><div class="obj-body"><span>${esc(d.productLabel || d.name)}</span></div></div>${(
            d.visualItems || []
          )
            .map(
              (v, i) =>
                `<div class="chip c${i}"><b>${esc(v[0])}</b><small>${esc(v[1])}</small></div>`,
            )
            .join("")}</div>`
        : `<div class="dash"><div class="dash-top"><i></i><i></i><i></i><span>${esc(d.dashTitle || d.name)}</span></div><div class="dash-body"><div class="dash-side">${(d.dashNav || ["Overview", "Clients", "Invoices", "Reports", "Settings"]).map((n, i) => `<span class="${i ? "" : "on"}">${esc(n)}</span>`).join("")}</div><div class="dash-main"><div class="kpis">${(
            d.visualItems || []
          )
            .slice(0, 3)
            .map(
              (v) =>
                `<div><small>${esc(v[0])}</small><b>${esc(v[1])}</b><em>${esc(v[2] || "")}</em></div>`,
            )
            .join(
              "",
            )}</div><div class="chart">${[38, 52, 44, 61, 58, 72, 66, 84, 79, 92, 88, 97].map((h) => `<span style="height:${h}%"></span>`).join("")}</div><div class="rows">${(
            d.dashRows || []
          )
            .map(
              (r) =>
                `<div><span>${esc(r[0])}</span><span>${esc(r[1])}</span><b class="${r[3] || ""}">${esc(r[2])}</b></div>`,
            )
            .join("")}</div></div></div></div>`;

  const css = `
:root{--bg:${p.bg};--fg:${p.fg};--muted:${p.muted};--accent:${p.accent};--accent2:${p.accent2};--soft:${p.soft};--line:${p.line}}
body{font-family:${font};background:var(--bg);color:var(--fg);line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
.wrap{max-width:1120px;margin:0 auto;padding:0 28px}
nav{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 86%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;align-items:center;gap:28px;height:64px}
.logo{font-weight:800;font-size:19px;letter-spacing:-.02em;display:flex;align-items:center;gap:9px}
.logo i{width:24px;height:24px;border-radius:${d.round ? "50%" : "7px"};background:linear-gradient(135deg,var(--accent),var(--accent2));display:inline-block}
nav .links{display:flex;gap:24px;font-size:14px;color:var(--muted);margin-left:auto}
nav .links a:hover{color:var(--fg)}
.btn{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:${d.pill ? "999px" : "10px"};padding:13px 22px;font-weight:650;font-size:15px;background:var(--accent);color:${p.onAccent || "#fff"};transition:transform .15s,box-shadow .15s}
.btn:hover{transform:translateY(-1px);box-shadow:0 8px 24px color-mix(in srgb,var(--accent) 35%,transparent)}
.btn.ghost{background:transparent;color:var(--fg);border:1px solid var(--line)}
.btn.sm{padding:9px 16px;font-size:14px}
.hero{padding:84px 0 64px}
.hero .wrap{display:grid;grid-template-columns:1.05fr .95fr;gap:56px;align-items:center}
.eyebrow{display:inline-flex;gap:8px;align-items:center;font-size:13px;font-weight:600;color:var(--accent);background:var(--soft);padding:6px 12px;border-radius:999px;margin-bottom:22px}
.eyebrow b{background:var(--accent);color:${p.onAccent || "#fff"};border-radius:999px;padding:1px 8px;font-size:11px}
h1{font-size:clamp(38px,5vw,60px);line-height:1.04;letter-spacing:-.035em;font-weight:${d.serif ? 600 : 800};margin-bottom:20px}
h1 em{font-style:${d.serif ? "italic" : "normal"};color:var(--accent)}
.lead{font-size:19px;color:var(--muted);max-width:520px;margin-bottom:30px}
.ctas{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:26px}
.proof{display:flex;align-items:center;gap:12px;font-size:14px;color:var(--muted)}
.faces{display:flex}.faces span{width:30px;height:30px;border-radius:50%;border:2px solid var(--bg);margin-left:-8px;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff}
.faces span:first-child{margin-left:0}
.stars{color:#f5b301;letter-spacing:1px}
/* visuals */
.phone{width:290px;margin:0 auto;background:${dark ? "#0d0f14" : "#fff"};border-radius:40px;padding:16px 16px 22px;box-shadow:0 40px 80px -20px rgba(0,0,0,${dark ? ".7" : ".25"}),0 0 0 9px ${dark ? "#1d2029" : "#14161c"};position:relative}
.notch{width:96px;height:22px;background:${dark ? "#1d2029" : "#14161c"};border-radius:0 0 14px 14px;margin:-16px auto 14px}
.ph-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px;color:${dark ? "#fff" : "#111"}}
.ph-head span{font-size:12px;color:#8a8f9c}
.ph-row{display:flex;gap:12px;align-items:center;padding:12px;border-radius:14px;background:${dark ? "#171a22" : "#f5f6f8"};margin-bottom:8px;color:${dark ? "#fff" : "#111"}}
.ph-row .dot{width:34px;height:34px;border-radius:11px;flex:none;opacity:.9}
.ph-row div{flex:1;min-width:0}.ph-row b{display:block;font-size:13px}.ph-row small{font-size:11.5px;color:#8a8f9c}
.ph-row em{font-style:normal;font-size:12px;font-weight:700;color:var(--accent)}
.ph-cta{margin-top:12px;text-align:center;background:var(--accent);color:${p.onAccent || "#fff"};border-radius:14px;padding:12px;font-weight:700;font-size:14px}
.prod{position:relative;height:440px}
.orb{position:absolute;inset:40px;border-radius:50%;background:radial-gradient(circle at 35% 30%,var(--soft),transparent 70%),conic-gradient(from 200deg,var(--accent),var(--accent2),var(--accent));opacity:.35;filter:blur(2px)}
.obj{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-8deg);width:120px}
.obj-cap{height:42px;width:70px;margin:0 auto;border-radius:12px 12px 4px 4px;background:${p.fg}}
.obj-body{height:280px;border-radius:34px;background:linear-gradient(160deg,#ffffff,var(--soft) 40%,var(--accent) 140%);box-shadow:inset -14px 0 30px rgba(0,0,0,.12),0 30px 60px -20px rgba(0,0,0,.35);display:grid;place-items:center}
.obj-body span{writing-mode:vertical-rl;transform:rotate(180deg);font-weight:800;letter-spacing:.2em;text-transform:uppercase;font-size:13px;color:${p.fg};opacity:.7}
.chip{position:absolute;background:${dark ? "#161922" : "#fff"};border:1px solid var(--line);border-radius:14px;padding:10px 14px;box-shadow:0 14px 30px -12px rgba(0,0,0,.2);font-size:13px}
.chip b{display:block;font-size:15px}.chip small{color:var(--muted)}
.chip.c0{left:0;top:60px}.chip.c1{right:0;top:150px}.chip.c2{left:20px;bottom:50px}
.dash{background:${dark ? "#10131a" : "#fff"};border:1px solid var(--line);border-radius:16px;box-shadow:0 40px 80px -30px rgba(0,0,0,${dark ? ".8" : ".28"});overflow:hidden;font-size:12px}
.dash-top{display:flex;align-items:center;gap:6px;padding:10px 14px;border-bottom:1px solid var(--line)}
.dash-top i{width:9px;height:9px;border-radius:50%;background:var(--line)}
.dash-top span{margin-left:10px;color:var(--muted);font-weight:600}
.dash-body{display:grid;grid-template-columns:110px 1fr}
.dash-side{padding:12px 8px;border-right:1px solid var(--line);display:flex;flex-direction:column;gap:2px}
.dash-side span{padding:7px 10px;border-radius:7px;color:var(--muted)}
.dash-side .on{background:var(--soft);color:var(--accent);font-weight:700}
.dash-main{padding:14px}
.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
.kpis div{border:1px solid var(--line);border-radius:10px;padding:9px 10px}
.kpis small{display:block;color:var(--muted);font-size:10.5px}.kpis b{font-size:17px;letter-spacing:-.02em}
.kpis em{display:block;font-style:normal;font-size:10.5px;color:#16a34a;font-weight:700}
.chart{height:96px;display:flex;align-items:flex-end;gap:5px;padding:8px 4px;border-bottom:1px solid var(--line);margin-bottom:8px}
.chart span{flex:1;border-radius:4px 4px 0 0;background:linear-gradient(var(--accent),var(--accent2));opacity:.85}
.rows div{display:grid;grid-template-columns:1.3fr 1fr auto;gap:8px;padding:7px 2px;border-bottom:1px solid var(--line)}
.rows span:nth-child(2){color:var(--muted)}
.rows b.ok{color:#16a34a}.rows b.due{color:#d97706}.rows b.late{color:#dc2626}
/* sections */
.logos{padding:26px 0 54px}
.logos p{text-align:center;font-size:12px;text-transform:uppercase;letter-spacing:.16em;color:var(--muted);margin-bottom:18px}
.logos .row{display:flex;justify-content:center;gap:48px;flex-wrap:wrap;opacity:.6;font-weight:800;font-size:19px;letter-spacing:-.02em}
.logos .row span:nth-child(2n){font-family:${SERIF};font-style:italic;font-weight:600}
section{padding:84px 0}
.head{max-width:640px;margin:0 auto 52px;text-align:center}
.head small{font-size:13px;font-weight:700;color:var(--accent);text-transform:uppercase;letter-spacing:.12em}
h2{font-size:clamp(30px,3.6vw,42px);letter-spacing:-.03em;line-height:1.1;margin:10px 0 14px;font-weight:${d.serif ? 600 : 800}}
.head p{color:var(--muted);font-size:17px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.card{border:1px solid var(--line);border-radius:18px;padding:28px;background:${dark ? "rgba(255,255,255,.02)" : "#fff"}}
.ico{width:44px;height:44px;border-radius:12px;background:var(--soft);color:var(--accent);display:grid;place-items:center;font-size:21px;margin-bottom:18px}
.card h3{font-size:18px;margin-bottom:8px;letter-spacing:-.01em}
.card p{color:var(--muted);font-size:15px}
.band{background:${p.band || p.fg};color:${p.bandFg || p.bg};border-radius:28px;padding:56px;display:grid;grid-template-columns:repeat(3,1fr);gap:20px;text-align:center}
.band b{display:block;font-size:46px;letter-spacing:-.04em;line-height:1}
.band span{opacity:.7;font-size:15px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;counter-reset:s}
.steps div{counter-increment:s;padding-top:20px;border-top:2px solid var(--line)}
.steps div:before{content:"0" counter(s);font-weight:800;color:var(--accent);font-size:14px}
.steps h3{margin:8px 0 6px}.steps p{color:var(--muted);font-size:15px}
.quote{font-size:16px}
.quote p{margin-bottom:20px}
.who{display:flex;gap:12px;align-items:center;font-size:14px}
.who span{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:700}
.who small{display:block;color:var(--muted)}
.price{display:flex;flex-direction:column}
.price.hot{border:2px solid var(--accent);position:relative;box-shadow:0 30px 60px -30px color-mix(in srgb,var(--accent) 60%,transparent)}
.price.hot:before{content:"Most popular";position:absolute;top:-12px;left:28px;background:var(--accent);color:${p.onAccent || "#fff"};font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px}
.price .amt{font-size:44px;font-weight:800;letter-spacing:-.04em;margin:8px 0 2px}
.price .amt small{font-size:15px;color:var(--muted);font-weight:500;letter-spacing:0}
.price ul{list-style:none;margin:20px 0 26px;flex:1}
.price li{padding:7px 0;font-size:15px;display:flex;gap:10px}
.price li:before{content:"✓";color:var(--accent);font-weight:800}
.price .btn{justify-content:center}
.faq{max-width:760px;margin:0 auto}
details{border-bottom:1px solid var(--line);padding:20px 0}
summary{font-weight:650;font-size:17px;cursor:pointer;list-style:none;display:flex;justify-content:space-between}
summary:after{content:"+";color:var(--accent);font-size:22px;line-height:1}
details[open] summary:after{content:"–"}
details p{color:var(--muted);margin-top:10px}
.final{text-align:center;padding:96px 28px;border-radius:32px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:${p.onAccent || "#fff"}}
.final h2{color:inherit}.final p{opacity:.85;margin-bottom:28px;font-size:18px}
.final .btn{background:${p.onAccent || "#fff"};color:var(--accent)}
.final form{display:flex;gap:10px;justify-content:center;max-width:460px;margin:0 auto}
.final input{flex:1;border:0;border-radius:10px;padding:13px 16px;font-size:15px}
.ok-msg{margin-top:14px;font-weight:600;min-height:22px}
footer{padding:56px 0 40px;color:var(--muted);font-size:14px}
footer .wrap{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:28px}
footer b{color:var(--fg);display:block;margin-bottom:10px}
footer a{display:block;padding:3px 0}
.legal{border-top:1px solid var(--line);margin-top:40px;padding-top:22px;display:flex;justify-content:space-between}
@media(max-width:860px){.hero .wrap,.grid3,.band,.steps,footer .wrap{grid-template-columns:1fr}nav .links{display:none}.band{padding:36px}.final form{flex-direction:column}}
`;
  const colors = [
    "#f97316",
    "#0ea5e9",
    "#8b5cf6",
    "#10b981",
    "#ef4444",
    "#eab308",
  ];
  const body = `
<nav><div class="wrap"><a class="logo" href="#"><i></i>${esc(d.name)}</a><div class="links"><a href="#features">Features</a><a href="#how">How it works</a>${d.pricing ? '<a href="#pricing">Pricing</a>' : ""}<a href="#faq">FAQ</a></div><a class="btn sm" href="#start">${esc(d.navCta || d.cta)}</a></div></nav>
<header class="hero"><div class="wrap"><div>
<span class="eyebrow"><b>New</b>${esc(d.eyebrow)}</span>
<h1>${d.headline}</h1>
<p class="lead">${esc(d.sub)}</p>
<div class="ctas"><a class="btn" href="#start">${esc(d.cta)} →</a><a class="btn ghost" href="#how">${esc(d.cta2 || "See how it works")}</a></div>
<div class="proof"><div class="faces">${d.quotes.map((q, i) => `<span style="background:${colors[i]}">${esc(q[1][0])}</span>`).join("")}<span style="background:${colors[4]}">+</span></div><div><span class="stars">★★★★★</span> ${esc(d.proof)}</div></div>
</div>${visual}</div></header>
<div class="logos"><div class="wrap"><p>${esc(d.logosTitle || "As featured in")}</p><div class="row">${(d.logos || ["The Daily Build", "Product Weekly", "Launchpad", "Makers Mag", "Founder Notes"]).map((l) => `<span>${esc(l)}</span>`).join("")}</div></div></div>
<section id="features"><div class="wrap"><div class="head"><small>${esc(d.featKicker || "Why it works")}</small><h2>${esc(d.featTitle)}</h2><p>${esc(d.featSub)}</p></div>
<div class="grid3">${d.features.map((f) => `<div class="card"><div class="ico">${f[0]}</div><h3>${esc(f[1])}</h3><p>${esc(f[2])}</p></div>`).join("")}</div></div></section>
<section style="padding-top:0"><div class="wrap"><div class="band">${d.stats.map((s) => `<div><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join("")}</div></div></section>
<section id="how" style="padding-top:20px"><div class="wrap"><div class="head"><small>How it works</small><h2>${esc(d.howTitle || "Up and running in minutes")}</h2></div>
<div class="steps">${d.steps.map((s) => `<div><h3>${esc(s[0])}</h3><p>${esc(s[1])}</p></div>`).join("")}</div></div></section>
<section><div class="wrap"><div class="head"><small>Loved by ${esc(d.lovedBy || "thousands")}</small><h2>${esc(d.quoteTitle || "Don't take our word for it")}</h2></div>
<div class="grid3">${d.quotes
    .map(
      (q, i) =>
        `<div class="card quote"><div class="stars" style="margin-bottom:12px">★★★★★</div><p>“${esc(q[0])}”</p><div class="who"><span style="background:${colors[i]}">${esc(
          q[1]
            .split(" ")
            .map((w) => w[0])
            .join(""),
        )}</span><div><b>${esc(q[1])}</b><small>${esc(q[2])}</small></div></div></div>`,
    )
    .join("")}</div></div></section>
${
  d.pricing
    ? `<section id="pricing"><div class="wrap"><div class="head"><small>Pricing</small><h2>${esc(d.priceTitle || "Simple, honest pricing")}</h2><p>${esc(d.priceSub || "Start free. Upgrade when you're ready. Cancel anytime.")}</p></div>
<div class="grid3">${d.pricing.map((t, i) => `<div class="card price ${i === 1 ? "hot" : ""}"><h3>${esc(t[0])}</h3><div class="amt">${esc(t[1])}<small>${esc(t[2] || "")}</small></div><p style="color:var(--muted)">${esc(t[3])}</p><ul>${t[4].map((x) => `<li>${esc(x)}</li>`).join("")}</ul><a class="btn ${i === 1 ? "" : "ghost"}" href="#start">${esc(t[5] || "Get started")}</a></div>`).join("")}</div></div></section>`
    : ""
}
<section id="faq"><div class="wrap"><div class="head"><small>FAQ</small><h2>Questions, answered</h2></div><div class="faq">${d.faq.map((f, i) => `<details ${i ? "" : "open"}><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join("")}</div></div></section>
<section id="start" style="padding-top:20px"><div class="wrap"><div class="final"><h2>${esc(d.finalTitle)}</h2><p>${esc(d.finalSub)}</p><form onsubmit="event.preventDefault();this.nextElementSibling.textContent='Thanks! Check your inbox — you\\'re on the list.';this.reset()"><input type="email" required placeholder="you@email.com"><button class="btn" type="submit">${esc(d.cta)}</button></form><div class="ok-msg"></div></div></div></section>
<footer><div class="wrap"><div><a class="logo" href="#"><i></i>${esc(d.name)}</a><p style="margin-top:12px;max-width:280px">${esc(d.footerLine || d.sub)}</p></div><div><b>Product</b><a href="#features">Features</a>${d.pricing ? '<a href="#pricing">Pricing</a>' : ""}<a href="#how">How it works</a></div><div><b>Company</b><a href="#">About</a><a href="#">Careers</a><a href="#">Press</a></div><div><b>Support</b><a href="#faq">FAQ</a><a href="#">Contact</a><a href="#">Privacy</a></div></div><div class="wrap"><div class="legal" style="grid-column:1/-1"><span>© 2026 ${esc(d.name)}, Inc. ${esc(d.city || "")}</span><span>Made with care in the USA</span></div></div></footer>`;
  return page(`${d.name} — ${d.eyebrow}`, css, body);
}

// ---------------------------------------------------------------------------
// Website for a local business
// ---------------------------------------------------------------------------
export function website(d) {
  const p = d.palette;
  const font = d.serif ? SERIF : SANS;
  const css = `
:root{--bg:${p.bg};--fg:${p.fg};--muted:${p.muted};--accent:${p.accent};--soft:${p.soft};--line:${p.line}}
body{font-family:${SANS};background:var(--bg);color:var(--fg);line-height:1.6}
h1,h2,h3,.logo{font-family:${font}}
a{color:inherit;text-decoration:none}
.wrap{max-width:1100px;margin:0 auto;padding:0 28px}
.bar{background:var(--fg);color:var(--bg);font-size:13px;text-align:center;padding:8px}
nav .wrap{display:flex;align-items:center;height:76px;gap:30px}
.logo{font-size:26px;font-weight:700;letter-spacing:-.01em}
.logo small{display:block;font-family:${SANS};font-size:10px;letter-spacing:.3em;text-transform:uppercase;color:var(--muted);font-weight:600}
nav .links{margin-left:auto;display:flex;gap:26px;font-size:15px}
.btn{display:inline-block;background:var(--accent);color:#fff;border:0;padding:13px 24px;border-radius:${d.square ? "2px" : "999px"};font-weight:650;letter-spacing:.01em}
.btn.line{background:transparent;border:1.5px solid currentColor;color:inherit}
.hero{position:relative;min-height:560px;display:flex;align-items:flex-end;color:#fff;overflow:hidden;margin:0 20px;border-radius:${d.square ? "4px" : "28px"}}
.hero:before{content:"";position:absolute;inset:0;background:${d.heroBg}}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 30%,rgba(0,0,0,.62))}
.shape{position:absolute;border-radius:50%;filter:blur(1px)}
.hero .in{position:relative;z-index:2;padding:56px;max-width:760px}
.hero small{letter-spacing:.24em;text-transform:uppercase;font-size:12px;font-weight:700;opacity:.9}
.hero h1{font-size:clamp(44px,6vw,78px);line-height:1;margin:14px 0 18px;font-weight:700;letter-spacing:-.02em}
.hero p{font-size:19px;opacity:.9;margin-bottom:28px;max-width:560px}
.hero .ctas{display:flex;gap:12px;flex-wrap:wrap}
.info{display:grid;grid-template-columns:repeat(3,1fr);margin:-1px 20px 0;border-bottom:1px solid var(--line)}
.info div{padding:26px 34px;border-right:1px solid var(--line)}
.info div:last-child{border:0}
.info small{display:block;text-transform:uppercase;letter-spacing:.18em;font-size:11px;color:var(--muted);font-weight:700;margin-bottom:4px}
section{padding:90px 0}
.intro{display:grid;grid-template-columns:1fr 1fr;gap:60px;align-items:center}
.intro h2,.sec-h h2{font-size:clamp(32px,4vw,48px);line-height:1.08;letter-spacing:-.015em;margin-bottom:18px}
.intro p{color:var(--muted);font-size:17px;margin-bottom:14px}
.collage{display:grid;grid-template-columns:1fr 1fr;gap:14px;height:420px}
.collage div{border-radius:${d.square ? "2px" : "20px"};position:relative;overflow:hidden}
.collage div:first-child{grid-row:span 2}
.collage span{position:absolute;left:14px;bottom:12px;color:#fff;font-size:13px;font-weight:600;text-shadow:0 1px 8px rgba(0,0,0,.4)}
.sec-h{text-align:center;margin-bottom:48px}
.sec-h small,.intro small{color:var(--accent);font-weight:700;letter-spacing:.2em;text-transform:uppercase;font-size:12px}
.tabs{display:flex;justify-content:center;gap:8px;margin-bottom:36px;flex-wrap:wrap}
.tabs button{border:1px solid var(--line);background:transparent;color:var(--fg);padding:9px 18px;border-radius:999px;font-weight:600}
.tabs button.on{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.menu{display:grid;grid-template-columns:1fr 1fr;gap:6px 56px;max-width:920px;margin:0 auto}
.item{padding:16px 0;border-bottom:1px dashed var(--line)}
.item .t{display:flex;gap:12px;align-items:baseline}
.item h3{font-size:19px;font-weight:700}
.item .dots{flex:1;border-bottom:1px dotted var(--muted);opacity:.4;transform:translateY(-4px)}
.item b{color:var(--accent);font-size:17px}
.item p{color:var(--muted);font-size:14.5px}
.tag{font-size:10.5px;font-weight:800;background:var(--soft);color:var(--accent);padding:2px 7px;border-radius:999px;margin-left:6px;vertical-align:middle;font-family:${SANS}}
.reviews{background:var(--soft)}
.revs{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.rev{background:var(--bg);padding:28px;border-radius:${d.square ? "2px" : "18px"}}
.rev .s{color:#f5a300;margin-bottom:10px;letter-spacing:2px}
.rev p{font-size:16px;margin-bottom:16px}
.rev b{font-size:14px}.rev small{color:var(--muted);display:block;font-size:13px}
.score{text-align:center;margin-bottom:40px;font-size:15px;color:var(--muted)}
.score b{font-size:42px;color:var(--fg);display:block;font-family:${font}}
.visit{display:grid;grid-template-columns:1fr 1fr;gap:40px}
.map{border-radius:${d.square ? "2px" : "22px"};min-height:360px;position:relative;overflow:hidden;background:${p.map || "#e8e4da"}}
.map i{position:absolute;background:rgba(255,255,255,.75)}
.pin{position:absolute;left:52%;top:46%;width:34px;height:34px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--accent);box-shadow:0 8px 20px rgba(0,0,0,.3)}
.pin:after{content:"";position:absolute;inset:10px;border-radius:50%;background:#fff}
.hours div{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)}
.hours .today{font-weight:700;color:var(--accent)}
form.book{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:26px}
form.book input,form.book select{border:1px solid var(--line);background:var(--bg);color:var(--fg);border-radius:10px;padding:12px 14px}
form.book .btn{grid-column:1/-1}
.ok{grid-column:1/-1;color:var(--accent);font-weight:600;min-height:20px}
footer{background:var(--fg);color:var(--bg);padding:60px 0 30px;margin-top:40px}
footer .wrap{display:grid;grid-template-columns:2fr 1fr 1fr;gap:30px;font-size:14px}
footer p,footer a{opacity:.7;display:block;padding:2px 0}
.copy{opacity:.5;font-size:13px;margin-top:40px;grid-column:1/-1}
@media(max-width:860px){.intro,.visit,.menu,.revs,.info,footer .wrap{grid-template-columns:1fr}nav .links{display:none}.hero .in{padding:30px}.info div{border-right:0;border-bottom:1px solid var(--line)}}
`;
  const cats = d.menu.map((m) => m[0]);
  const body = `
<div class="bar">${esc(d.barText)}</div>
<nav><div class="wrap"><a class="logo" href="#">${esc(d.name)}<small>${esc(d.since)}</small></a><div class="links"><a href="#about">About</a><a href="#menu">${esc(d.menuTitle)}</a><a href="#reviews">Reviews</a><a href="#visit">Visit</a></div><a class="btn" href="#visit">${esc(d.cta)}</a></div></nav>
<header class="hero">${(d.shapes || []).map((s) => `<i class="shape" style="${s}"></i>`).join("")}<div class="in"><small>${esc(d.kicker)}</small><h1>${d.headline}</h1><p>${esc(d.sub)}</p><div class="ctas"><a class="btn" href="#visit">${esc(d.cta)}</a><a class="btn line" href="#menu">See the ${esc(d.menuTitle.toLowerCase())}</a></div></div></header>
<div class="info">${d.info.map((x) => `<div><small>${esc(x[0])}</small>${esc(x[1])}</div>`).join("")}</div>
<section id="about"><div class="wrap intro"><div><small>Our story</small><h2>${esc(d.aboutTitle)}</h2>${d.about.map((x) => `<p>${esc(x)}</p>`).join("")}<p style="color:var(--fg);font-weight:600">— ${esc(d.owner)}</p></div><div class="collage">${d.collage.map((c) => `<div style="background:${c[0]}"><span>${esc(c[1])}</span></div>`).join("")}</div></div></section>
<section id="menu" style="padding-top:20px"><div class="wrap"><div class="sec-h"><small>${esc(d.menuKicker || "Made fresh daily")}</small><h2>${esc(d.menuTitle)}</h2></div>
<div class="tabs">${cats.map((c, i) => `<button class="${i ? "" : "on"}" data-t="${i}">${esc(c)}</button>`).join("")}</div>
${d.menu.map((m, i) => `<div class="menu" data-p="${i}" ${i ? 'style="display:none"' : ""}>${m[1].map((it) => `<div class="item"><div class="t"><h3>${esc(it[0])}${it[3] ? `<span class="tag">${esc(it[3])}</span>` : ""}</h3><span class="dots"></span><b>${esc(it[2])}</b></div><p>${esc(it[1])}</p></div>`).join("")}</div>`).join("")}
</div></section>
<section id="reviews" class="reviews"><div class="wrap"><div class="sec-h"><small>Reviews</small><h2>What the neighbors say</h2></div><div class="score"><b>${esc(d.rating)} ★</b>from ${esc(d.reviewCount)} reviews</div><div class="revs">${d.reviews.map((r) => `<div class="rev"><div class="s">★★★★★</div><p>“${esc(r[0])}”</p><b>${esc(r[1])}</b><small>${esc(r[2])}</small></div>`).join("")}</div></div></section>
<section id="visit"><div class="wrap visit"><div class="map">${[
    ["0", "38%", "100%", "14px"],
    ["58%", "0", "12px", "100%"],
    ["0", "70%", "100%", "9px"],
    ["22%", "0", "9px", "100%"],
  ]
    .map(
      (m) =>
        `<i style="left:${m[0]};top:${m[1]};width:${m[2]};height:${m[3]}"></i>`,
    )
    .join("")}<span class="pin"></span></div>
<div><div class="sec-h" style="text-align:left;margin-bottom:20px"><small>Visit us</small><h2>${esc(d.address[0])}</h2><p style="color:var(--muted)">${esc(d.address[1])} · ${esc(d.phone)}</p></div><div class="hours">${d.hours.map((h, i) => `<div class="${i === 1 ? "today" : ""}"><span>${esc(h[0])}${i === 1 ? " · today" : ""}</span><span>${esc(h[1])}</span></div>`).join("")}</div>
<form class="book" onsubmit="event.preventDefault();this.querySelector('.ok').textContent='You\\'re booked! We sent a confirmation text.';"><input required placeholder="Your name"><input required placeholder="Phone"><select>${d.formOptions.map((o) => `<option>${esc(o)}</option>`).join("")}</select><input type="date" required><button class="btn" type="submit">${esc(d.cta)}</button><div class="ok"></div></form></div></div></section>
<footer><div class="wrap"><div><div class="logo">${esc(d.name)}</div><p style="margin-top:10px;max-width:300px">${esc(d.footer)}</p></div><div><b>Visit</b><p>${esc(d.address[0])}</p><p>${esc(d.address[1])}</p><p>${esc(d.phone)}</p></div><div><b>Follow</b><a href="#">Instagram</a><a href="#">Facebook</a><a href="#">Newsletter</a></div><div class="copy">© 2026 ${esc(d.name)}. All rights reserved.</div></div></footer>`;
  const js = `document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));document.querySelectorAll('[data-p]').forEach(p=>p.style.display=p.dataset.p===b.dataset.t?'':'none')})`;
  return page(`${d.name} — ${d.kicker}`, css, body, js);
}

// ---------------------------------------------------------------------------
// Phone mockups: three screens side by side
// ---------------------------------------------------------------------------
export function mockup(d) {
  const p = d.palette;
  const css = `
:root{--bg:${p.bg};--fg:${p.fg};--muted:${p.muted};--accent:${p.accent};--accent2:${p.accent2};--card:${p.card};--line:${p.line};--page:${p.page}}
body{font-family:${SANS};background:var(--page);color:${p.pageFg};min-height:100vh;padding:56px 24px 70px}
.top{text-align:center;max-width:680px;margin:0 auto 48px}
.top small{font-weight:700;letter-spacing:.18em;text-transform:uppercase;font-size:12px;color:var(--accent)}
.top h1{font-size:clamp(32px,4.4vw,50px);letter-spacing:-.035em;line-height:1.05;margin:10px 0 12px}
.top p{opacity:.65;font-size:17px}
.row{display:flex;justify-content:center;gap:34px;flex-wrap:wrap;align-items:flex-start}
.ph{width:300px;height:620px;border-radius:46px;background:var(--bg);color:var(--fg);box-shadow:0 0 0 10px #0b0c10,0 50px 90px -30px rgba(0,0,0,.55);overflow:hidden;position:relative;display:flex;flex-direction:column;transition:transform .3s}
.ph:nth-child(2){transform:translateY(36px)}
.ph:hover{transform:translateY(-6px)}
.ph:nth-child(2):hover{transform:translateY(28px)}
.sb{display:flex;justify-content:space-between;padding:14px 26px 6px;font-size:12px;font-weight:700}
.sb i{width:90px;height:24px;background:#0b0c10;border-radius:999px;margin-top:-4px}
.scr{flex:1;padding:10px 18px 0;overflow:hidden}
.tabbar{display:flex;justify-content:space-around;padding:12px 10px 22px;border-top:1px solid var(--line);font-size:10.5px;color:var(--muted)}
.tabbar span{display:flex;flex-direction:column;align-items:center;gap:3px}
.tabbar span:before{content:"";width:20px;height:20px;border-radius:6px;background:currentColor;opacity:.35}
.tabbar .on{color:var(--accent)}.tabbar .on:before{opacity:1}
.h{font-size:22px;font-weight:800;letter-spacing:-.02em;margin:6px 0 2px}
.sub{color:var(--muted);font-size:12.5px;margin-bottom:14px}
.card{background:var(--card);border-radius:18px;padding:14px;margin-bottom:10px}
.hero-card{background:linear-gradient(140deg,var(--accent),var(--accent2));color:#fff;border-radius:22px;padding:18px;margin-bottom:12px}
.hero-card small{opacity:.8;font-size:12px}.hero-card b{display:block;font-size:30px;letter-spacing:-.03em;margin:2px 0 8px}
.pillrow{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}
.pill{font-size:11.5px;padding:6px 11px;border-radius:999px;background:var(--card);font-weight:600}
.pill.on{background:var(--fg);color:var(--bg)}
.li{display:flex;align-items:center;gap:11px;padding:10px 0;border-bottom:1px solid var(--line)}
.li .av{width:38px;height:38px;border-radius:12px;flex:none}
.li div{flex:1;min-width:0}.li b{font-size:13.5px;display:block}.li small{font-size:11.5px;color:var(--muted)}
.li em{font-style:normal;font-weight:700;font-size:13px}
.bars{display:flex;align-items:flex-end;gap:7px;height:90px;margin:10px 0}
.bars span{flex:1;border-radius:6px;background:var(--accent);opacity:.25}
.bars span.on{opacity:1}
.img{height:170px;border-radius:20px;margin-bottom:12px;position:relative}
.img .badge{position:absolute;left:12px;top:12px;background:#fff;color:#111;font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px}
.big{font-size:24px;font-weight:800;letter-spacing:-.02em}
.btnf{display:block;text-align:center;background:var(--accent);color:#fff;font-weight:700;padding:14px;border-radius:16px;margin-top:12px;font-size:14px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}
.grid2 .card{margin:0}.grid2 small{color:var(--muted);font-size:11px;display:block}.grid2 b{font-size:18px}
.ring{width:130px;height:130px;border-radius:50%;margin:8px auto 14px;background:conic-gradient(var(--accent) 0 72%,var(--line) 72% 100%);display:grid;place-items:center}
.ring div{width:104px;height:104px;border-radius:50%;background:var(--bg);display:grid;place-items:center;text-align:center}
.ring b{font-size:26px;display:block;line-height:1}.ring small{font-size:11px;color:var(--muted)}
.notes{display:flex;justify-content:center;gap:36px;margin-top:80px;flex-wrap:wrap;max-width:980px;margin-left:auto;margin-right:auto}
.notes div{max-width:270px}.notes b{display:block;margin-bottom:4px}.notes span{opacity:.6;font-size:14px}
`;
  const body = `<div class="top"><small>${esc(d.kicker)}</small><h1>${esc(d.title)}</h1><p>${esc(d.sub)}</p></div>
<div class="row">${d.screens.map((s) => `<div class="ph"><div class="sb"><span>9:41</span><i></i><span>●●● ▮</span></div><div class="scr">${s}</div><div class="tabbar">${d.tabs.map((t, i) => `<span class="${i ? "" : "on"}">${esc(t)}</span>`).join("")}</div></div>`).join("")}</div>
<div class="notes">${d.notes.map((n) => `<div><b>${esc(n[0])}</b><span>${esc(n[1])}</span></div>`).join("")}</div>`;
  return page(`${d.name} — ${d.title}`, css, body);
}

export { page, SANS, SERIF };
