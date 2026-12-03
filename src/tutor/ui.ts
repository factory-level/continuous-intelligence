import { Marked } from "marked";

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Lessons are model output about a diff that other people may have written: never pass raw HTML through.
const md = new Marked({ gfm: true, renderer: { html: ({ text }) => esc(text) } });
export const renderMarkdown = (text: string) => md.parse(text, { async: false }) as string;

export const CSS = `
:root{--bg:#f7f6f3;--panel:#fff;--ink:#1d1d1f;--muted:#6b6b70;--line:#e4e2dc;--accent:#4f46e5;--accent-ink:#fff;--ok:#15803d;--ok-bg:#ecfdf3;--bad:#b42318;--bad-bg:#fef3f2;--code:#f1efe9}
@media (prefers-color-scheme:dark){:root{--bg:#121214;--panel:#1b1b1f;--ink:#ececf1;--muted:#9a9aa5;--line:#2c2c33;--accent:#8b85ff;--accent-ink:#0d0d12;--ok:#4ade80;--ok-bg:#0f2a1a;--bad:#f97066;--bad-bg:#2d1513;--code:#24242b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:860px;margin:0 auto;padding:28px 16px 80px}
header .eyebrow{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
h1{font-size:26px;line-height:1.25;margin:4px 0 6px}h2{font-size:20px;margin:0 0 8px}h3{font-size:17px}
.meta{color:var(--muted);font-size:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.badge{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:1px 10px;font-size:13px;background:var(--panel)}
.steps{display:flex;gap:6px;margin:22px 0;flex-wrap:wrap}.steps span{flex:1;min-width:110px;text-align:center;padding:8px;border-radius:8px;background:var(--panel);border:1px solid var(--line);color:var(--muted);font-size:14px}
.steps span.on{border-color:var(--accent);color:var(--ink);font-weight:600}.steps span.done{color:var(--ok)}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:20px 22px;margin:14px 0}
.lesson{border-left:3px solid var(--accent)}.lesson pre{background:var(--code);padding:12px;border-radius:8px;overflow:auto;font-size:14px}
code{background:var(--code);padding:1px 5px;border-radius:4px;font-size:.92em;overflow-wrap:anywhere}pre{max-width:100%;overflow:auto}main{overflow-wrap:break-word}pre code{background:none;padding:0}
label.check{display:flex;gap:8px;align-items:center;margin-top:12px;font-weight:600;cursor:pointer}
button{font:inherit;font-weight:600;border:0;border-radius:8px;padding:10px 18px;background:var(--accent);color:var(--accent-ink);cursor:pointer}
button[disabled]{opacity:.45;cursor:not-allowed}button.secondary{background:transparent;color:var(--ink);border:1px solid var(--line)}
.q{margin:18px 0 0;padding-top:18px;border-top:1px solid var(--line)}.q:first-child{border:0;padding:0;margin:0}
.q .kind{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.choice{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border:1px solid var(--line);border-radius:8px;margin:6px 0;cursor:pointer}
.choice:has(input:checked){border-color:var(--accent)}
textarea{width:100%;min-height:150px;font:inherit;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
.count{font-size:13px;color:var(--muted);text-align:right}.count.short{color:var(--bad)}
.result{display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.result:first-of-type{border:0}
.mark{font-weight:700;min-width:48px}.good{color:var(--ok)}.poor{color:var(--bad)}
.banner{border-radius:12px;padding:18px 22px;margin:14px 0;border:1px solid var(--line)}.banner.ok{background:var(--ok-bg);border-color:var(--ok)}.banner.bad{background:var(--bad-bg);border-color:var(--bad)}
.spin{display:inline-block;width:16px;height:16px;border:2px solid var(--line);border-top-color:var(--accent);border-radius:50%;animation:s 1s linear infinite;vertical-align:-3px;margin-right:8px}@keyframes s{to{transform:rotate(360deg)}}
.muted{color:var(--muted)}a{color:var(--accent)}ul.concepts{padding-left:18px}
@media (prefers-reduced-motion:reduce){.spin{animation:none}}
`;

export const shell = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>${CSS}</style></head><body><main>${body}</main></body></html>`;

export function renderIndex(sessions: Array<{ id: string; repo: string; pr: number; title?: string; status: string; level: string; updatedAt?: string }>, notice?: string) {
  const rows = sessions.map((s) => `<div class="card"><a href="/s/${s.id}"><strong>${esc(s.repo)} #${s.pr}</strong></a> ${s.title ? `— ${esc(s.title)}` : ""}
    <div class="meta"><span class="badge">${esc(s.level)}</span><span>${esc(s.status)}</span></div></div>`).join("");
  return shell("Continuous Intelligence Tutor", `<header><div class="eyebrow">Continuous Intelligence Continuous Development</div><h1>Tutor</h1></header>
    ${notice ? `<div class="banner bad">${esc(notice)}</div>` : ""}${rows || `<p class="muted">No sessions yet. They appear when a PR check registers one.</p>`}`);
}

export function renderSessionPage(id: string) {
  return shell("Continuous Intelligence Tutor", `<div id="app"><p class="muted"><span class="spin"></span>Loading…</p></div>
<script>
const ID=${JSON.stringify(id)};
let S=null, view=null, timer=null;
const $=(h)=>{const t=document.createElement("template");t.innerHTML=h.trim();return t.content};
const esc=(s)=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","'":"&#39;"})[c]);
// Inline \`code\` in model-written prompts, choices and feedback (escaped first).
const fmt=(s)=>esc(s).replace(/\`([^\`]+)\`/g,"<code>$1</code>");
const pct=(n)=>Math.round((n??0)*100)+"%";
const key=(k)=>"ci-tutor:"+ID+":"+k;
const store={get(k){try{return JSON.parse(localStorage.getItem(key(k))||"null")}catch{return null}},set(k,v){try{localStorage.setItem(key(k),JSON.stringify(v))}catch{}}};

async function load(){
  const r=await fetch("/api/s/"+ID,{cache:"no-store"}); S=await r.json(); render();
  clearTimeout(timer); if(S.status==="generating"||S.status==="grading") timer=setTimeout(load,1500);
}
function header(){
  const step = S.status==="passed"?3 : (view==="assess"||S.status==="grading")?2 : 1;
  const cls=(n)=> n<step?"done":n===step?"on":"";
  return \`<header><div class="eyebrow">Continuous Intelligence Tutor</div><h1>\${esc(S.title||"Pull request")} <span class="muted">#\${S.pr}</span></h1>
  <div class="meta"><span>\${esc(S.repo)}</span><span class="badge">learning:\${esc(S.level)}</span><span>\${esc(S.levelDescription)}</span>
  <span>pass mark \${pct(S.passMark)}</span><span>commit <code>\${esc(S.headSha.slice(0,7))}</code></span><span>tutor: \${esc(S.provider)}</span></div></header>
  <nav class="steps"><span class="\${cls(1)}">1 · Learn</span><span class="\${cls(2)}">2 · Assess</span><span class="\${cls(3)}">3 · Merge-ready</span></nav>\`;
}
function concepts(){
  if(!S.concepts.length) return "";
  return \`<div class="card"><h2>What this PR asks you to understand</h2><ul class="concepts">\${S.concepts.map(c=>\`<li><strong>\${esc(c.title)}</strong>\${c.prior?' <span class="badge">already demonstrated in your vault</span>':""}<br><span class="muted">\${fmt(c.summary)}</span></li>\`).join("")}</ul></div>\`;
}
function busy(){ return \`<div class="card"><p><span class="spin"></span>\${esc(S.activity||"Working…")}</p><p class="muted">Your Claude subscription is generating this on your machine. This usually takes under a minute.</p></div>\`; }
function lessons(){
  const read=store.get("read")||{};
  const all=S.lessons.every(l=>read[l.conceptId]);
  return S.lessons.map(l=>\`<article class="card lesson"><h2>\${esc(l.title)}</h2>\${l.html}
    <label class="check"><input type="checkbox" data-read="\${esc(l.conceptId)}" \${read[l.conceptId]?"checked":""}> I've studied this</label></article>\`).join("")
   + \`<div class="card"><button id="start" \${all?"":"disabled"}>Start the assessment</button> <span class="muted">\${all?"":"Tick each lesson once you've studied it."}</span></div>\`;
}
function lastFailed(){ const h=S.history.at(-1); return h && !h.passed ? h : null; }
function results(h){
  return h.results.map(r=>\`<div class="result"><div class="mark \${r.score>=0.7?"good":"poor"}">\${pct(r.score)}</div><div><div>\${fmt(r.prompt)}</div>
    <div class="muted">Your answer: \${esc(r.answer).slice(0,600)}</div><div>\${fmt(r.feedback)}</div></div></div>\`).join("");
}
function failed(h){
  return \`<div class="banner bad"><h2>Attempt \${h.n}: \${pct(h.score)} — not yet</h2><p>You need \${pct(S.passMark)}\${h.shortConcepts?.length?", and explanations of at least "+S.minChars+" characters per concept":""}. Study the course below, then retake with fresh questions.</p></div>
    <div class="card"><h2>Your answers</h2>\${results(h)}</div>
    \${h.remedialHtml?\`<article class="card lesson"><h2>Your targeted course</h2>\${h.remedialHtml}\${h.remedialPath?\`<p class="muted">Saved to Obsidian: \${esc(h.remedialPath)}</p>\`:""}</article>\`:""}
    <div class="card"><button id="retake">Start the retake</button></div>\`;
}
function assess(){
  const a=S.attempt, d=store.get("draft-"+a.n)||{};
  const qs=a.questions.map((q,i)=>{
    const head=\`<div class="kind">Question \${i+1} of \${a.questions.length} · \${q.kind==="mcq"?"multiple choice":q.kind==="debug"?"debugging exercise":"explain in your own words"}</div><h3>\${fmt(q.prompt)}</h3>\`;
    if(q.kind==="mcq") return \`<div class="q">\${head}\${q.choices.map((c,j)=>\`<label class="choice"><input type="radio" name="\${esc(q.id)}" value="\${j}" \${String(d[q.id])===String(j)?"checked":""}><span>\${fmt(c)}</span></label>\`).join("")}</div>\`;
    return \`<div class="q">\${head}<textarea name="\${esc(q.id)}" data-explain="\${q.kind==="explain"?1:0}" placeholder="Explain it as you would to a teammate reviewing this PR.">\${esc(d[q.id]||"")}</textarea><div class="count" data-count="\${esc(q.id)}"></div></div>\`;
  }).join("");
  return \`<form id="quiz" class="card"><h2>Assessment · attempt \${a.n}</h2><p class="muted">Explanations are saved to your Obsidian vault as evidence when you pass. Minimum \${S.minChars} characters of explanation per concept.</p>\${qs}
    <p style="margin-top:20px"><button type="submit">Submit for grading</button> <button type="button" class="secondary" id="back">Back to the lessons</button></p></form>\`;
}
function passed(){
  const p=S.push||{}, r=S.record||{};
  return \`<div class="banner ok"><h2>Passed: \${pct(r.score)} at \${esc(r.level)}</h2><p>Your knowledge is recorded in Obsidian and the signed record is bound to commit <code>\${esc(S.headSha.slice(0,7))}</code>.</p></div>
    <div class="card"><h2>\${p.ok?"Record pushed":"Push the record yourself"}</h2><p>\${esc(p.message||"")}</p>
    \${p.ok?"":\`<p>Save this as <code>.continuous-intelligence/records/pr-\${S.pr}.json</code> on the PR branch, commit and push:</p><pre><code>\${esc(p.recordJson||"")}</code></pre>\`}</div>
    <div class="card"><h2>Evidence</h2><ul>\${(r.evidence||[]).map(e=>\`<li><strong>\${esc(e.concept)}</strong> — \${esc(e.notePath)} <span class="muted">(\${esc(e.source)}, \${e.chars} chars)</span></li>\`).join("")}</ul></div>
    \${S.history.length?\`<div class="card"><h2>Your answers</h2>\${results(S.history.at(-1))}</div>\`:""}\`;
}
function render(){
  const app=document.getElementById("app");
  let body="";
  if(S.error && S.status==="error") body=\`<div class="banner bad"><h2>The tutor hit a problem</h2><p>\${esc(S.error)}</p></div>\`;
  else if(S.status==="generating"||S.status==="grading") body=concepts()+busy();
  else if(S.status==="passed") body=passed();
  else if(S.status==="ready"){
    if(!view) view = lastFailed() ? "failed" : (store.get("view")==="assess" ? "assess" : "learn");
    body = view==="failed" ? failed(lastFailed()) : view==="assess" ? assess() : concepts()+lessons();
  }
  app.replaceChildren($(header()+body));
  wire();
}
function counts(){
  document.querySelectorAll("[data-count]").forEach(el=>{const t=document.querySelector('textarea[name="'+CSS.escape(el.dataset.count)+'"]');
    const n=t.value.trim().length, need=t.dataset.explain==="1"; el.textContent=n+" characters"+(need?" · minimum "+S.minChars+" per concept":""); el.classList.toggle("short",need&&n<S.minChars);});
}
function wire(){
  document.querySelectorAll("[data-read]").forEach(cb=>cb.onchange=()=>{const r=store.get("read")||{};r[cb.dataset.read]=cb.checked;store.set("read",r);render();});
  const go=(v)=>{view=v;store.set("view",v);render();scrollTo(0,0)};
  document.getElementById("start")?.addEventListener("click",()=>go("assess"));
  document.getElementById("retake")?.addEventListener("click",()=>go("assess"));
  document.getElementById("back")?.addEventListener("click",()=>go("learn"));
  const f=document.getElementById("quiz"); if(!f) return;
  const save=()=>{const d={};new FormData(f).forEach((v,k)=>d[k]=v);store.set("draft-"+S.attempt.n,d);counts();};
  f.addEventListener("input",save); counts();
  f.addEventListener("submit",async(e)=>{e.preventDefault();
    const answers={};
    for(const q of S.attempt.questions){const v=new FormData(f).get(q.id); if(v===null||v===""){alertBox("Answer every question before submitting.");return;} answers[q.id]=q.kind==="mcq"?Number(v):String(v);}
    f.querySelector("button[type=submit]").disabled=true;
    const r=await fetch("/api/s/"+ID+"/submit",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({attempt:S.attempt.n,answers})});
    if(!r.ok){alertBox((await r.json()).error||"Submit failed");f.querySelector("button[type=submit]").disabled=false;return;}
    view=null; store.set("view",null); load();
  });
}
function alertBox(msg){const f=document.getElementById("quiz");f.querySelector(".banner")?.remove();f.prepend($(\`<div class="banner bad">\${esc(msg)}</div>\`));scrollTo(0,0);}
load();
</script>`);
}
