import { CSS, esc, shell } from "../tutor/ui.js";

const EXTRA = `
.tabs{display:flex;gap:6px;margin:18px 0 0}.tabs button{background:var(--panel);color:var(--muted);border:1px solid var(--line)}
.tabs button.on{color:var(--ink);border-color:var(--accent)}
.pill{display:inline-block;font-size:12px;border-radius:999px;padding:1px 9px;border:1px solid var(--line);margin-left:6px;vertical-align:1px}
.pill.owed{border-color:var(--bad);color:var(--bad)}.pill.known{border-color:var(--ok);color:var(--ok)}.pill.refresh{border-color:var(--accent);color:var(--accent)}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
`;

export function renderHome(notice?: string) {
  return shell("continuous-intelligence", `<style>${EXTRA}</style><header><div class="eyebrow">Continuous Intelligence Continuous Development</div><h1>GitHub App</h1></header>
    ${notice ? `<div class="banner bad">${esc(notice)}</div>` : ""}
    <p class="muted">Open a pull request's <strong>continuous-intelligence</strong> check and follow its Details link to reach its course and exam.</p>`);
}

/** The page behind a check's Details link: what the PR asks you to understand, the Course, and the Exam. */
export function renderGatePage(id: string) {
  return shell("continuous-intelligence", `<style>${EXTRA}</style><div id="app"><p class="muted"><span class="spin"></span>Loading…</p></div>
<script>
const ID=${JSON.stringify(id)};
let G=null, tab=null, timer=null;
const esc=(s)=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","'":"&#39;"})[c]);
const fmt=(s)=>esc(s).replace(/\`([^\`]+)\`/g,"<code>$1</code>").replace(/\\n/g,"<br>");
const pct=(n)=>Math.round((n??0)*100)+"%";
const key=(k)=>"ci-app:"+ID+":"+k;
const store={get(k){try{return JSON.parse(localStorage.getItem(key(k))||"null")}catch{return null}},set(k,v){try{localStorage.setItem(key(k),JSON.stringify(v))}catch{}}};
const api=(p,b)=>fetch("/api/g/"+ID+(p?"/"+p:""),b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{cache:"no-store"});

async function load(){
  G=await (await api()).json();
  if(!tab) tab = store.get("tab") || (G.status==="owed"?"exam":"course");
  render();
  clearTimeout(timer);
  const busy=G.status==="analyzing"||G.course.status==="generating"||["generating","grading"].includes(G.exam.status);
  if(busy) timer=setTimeout(load,1500);
}
function banner(){
  const s=G.status;
  if(s==="analyzing") return '<div class="card"><p><span class="spin"></span>Checking what this PR asks you to understand…</p></div>';
  if(s==="owed"){ const n=G.concepts.filter(c=>c.owed).length; return '<div class="banner bad"><strong>Merging is blocked.</strong> Pass the exam on the '+n+' concept'+(n===1?"":"s")+' you haven\\'t proven yet. The course is optional: you can challenge the exam directly.</div>'; }
  if(s==="passed") return '<div class="banner ok"><strong>Check passed.</strong> The PR is mergeable. What you proved is recorded in DeepTutor, so later PRs won\\'t ask again.</div>';
  if(s==="satisfied") return '<div class="banner ok"><strong>Check passed.</strong> You have already proven every concept this PR depends on. The exam is optional practice'+(G.concepts.some(c=>c.refresher)?", and some topics are due for a refresher.":".")+'</div>';
  if(s==="not_applicable") return '<div class="banner">'+esc(G.reason)+'</div>';
  if(s==="superseded") return '<div class="banner bad">A newer commit was pushed. Open the check on the latest commit.</div>';
  if(s==="error") return '<div class="banner bad"><strong>The tutor hit an error.</strong> '+esc(G.error)+' Use “Re-evaluate” on the check to retry.</div>';
  return "";
}
function concepts(){
  if(!G.concepts.length) return "";
  return '<div class="card"><h2>What this PR depends on</h2><ul class="concepts">'+G.concepts.map(c=>{
    const pill = !c.required ? '<span class="pill">not required at this level</span>' : c.passedHere ? '<span class="pill known">passed in this PR</span>' : c.owed ? '<span class="pill owed">'+(c.lapsed?"owed: lapsed in practice":"owed")+'</span>'
      : c.known ? '<span class="pill known">known · '+esc(c.knownLevel)+' · '+esc(c.where)+'</span>'+(c.refresher?'<span class="pill refresh">refresher due</span>':"")
      : '<span class="pill known">passed here</span>';
    return '<li><strong>'+esc(c.title)+'</strong> <code>'+esc(c.id)+'</code>'+pill+'<br><span class="muted">'+fmt(c.summary)+'</span></li>';
  }).join("")+'</ul>'+(G.learnerLink?'<p class="muted">Your record of what you know lives in DeepTutor: <a href="'+esc(G.learnerLink)+'" target="_blank" rel="noopener">open it</a>.</p>':"")+'</div>';
}
function course(){
  const c=G.course;
  if(c.status==="none") return '<div class="card"><h2>Course</h2><p>A lesson on '+(G.concepts.some(x=>x.owed)?"the concepts you still owe":"this PR’s concepts")+', written from your diff by DeepTutor.</p><button onclick="startCourse()">Open the course</button></div>';
  if(c.status==="generating") return '<div class="card"><p><span class="spin"></span>DeepTutor is writing your lesson from the diff…</p><p class="muted">This takes a minute or two on your Claude subscription.</p></div>';
  if(c.status==="error") return '<div class="card"><p class="poor">The course failed: '+esc(c.error)+'</p><button onclick="startCourse()">Try again</button></div>';
  return c.lessons.map(l=>'<div class="card lesson"><h2>'+esc(l.title)+'</h2>'+l.html+'</div>').join("")+
    (G.deeptutor?'<p><a href="'+esc(G.deeptutor)+'" target="_blank" rel="noopener">Keep learning in DeepTutor →</a></p>':"")+
    (["owed"].includes(G.status)?'<p><button onclick="go(\\'exam\\')">Take the exam →</button></p>':"");
}
function exam(){
  const e=G.exam, parts=[];
  for(const h of e.history){
    parts.push('<div class="banner '+(h.passed?"ok":"bad")+'"><strong>Attempt '+h.n+': '+pct(h.score)+' · '+(h.passed?"passed":"not yet")+'</strong> <span class="muted">(pass mark '+pct(G.passMark)+')</span>'+
      (h.shortConcepts&&h.shortConcepts.length?'<br>Written answers too short for: '+h.shortConcepts.map(esc).join(", "):"")+'</div>');
    parts.push('<div class="card">'+h.results.map(r=>'<div class="result"><span class="mark '+(r.score>=0.7?"good":"poor")+'">'+pct(r.score)+'</span><div><div>'+r.promptHtml+'</div><div class="muted">'+fmt(r.feedback)+'</div></div></div>').join("")+'</div>');
    if(h.remedialHtml) parts.push('<div class="card lesson"><h2>What you missed</h2>'+h.remedialHtml+'</div>');
  }
  if(e.status==="generating"||e.status==="grading") parts.push('<div class="card"><p><span class="spin"></span>'+esc(e.activity||"Working…")+'</p><p class="muted">DeepTutor runs on your Claude subscription. Exams take about a minute.</p></div>');
  else if(e.status==="error") parts.push('<div class="card"><p class="poor">'+esc(e.error)+'</p><button onclick="startExam()">Try again</button></div>');
  else if(e.open) parts.push(questions(e.open));
  else if(["owed","satisfied","passed"].includes(G.status)){
    const practice=G.status!=="owed";
    parts.push('<div class="card"><h2>'+(practice?"Practice exam (optional)":"Exam")+'</h2><p>'+(practice
      ?"The check is already green. A practice exam refreshes "+(G.concepts.some(c=>c.refresher)?"the topics due for review":"these topics")+" in DeepTutor."
      :"Questions on the concepts you still owe, generated from your diff by DeepTutor’s mimic exam. Level <strong>"+esc(G.level)+"</strong>, pass mark "+pct(G.passMark)+".")+'</p><button onclick="startExam()">'+(practice?"Start practice":(e.history.length?"Start the retake":"Take the exam"))+'</button></div>');
  }
  return parts.join("");
}
function questions(a){
  const saved=store.get("answers:"+a.n)||{};
  return '<form id="exam" class="card" onsubmit="submitExam(event,'+a.n+')"><h2>'+(G.exam.practice?"Practice":"Exam")+' · attempt '+a.n+'</h2>'+a.questions.map(q=>{
    const name='q_'+q.id.replace(/[^\\w]/g,"_");
    const head='<div class="q"><div class="kind">'+esc(q.conceptTitle)+' · '+(q.kind==="mcq"?"choose one":q.kind==="debug"?"debug":"explain")+'</div>'+q.promptHtml;
    if(q.kind==="mcq") return head+q.choices.map((c,i)=>'<label class="choice"><input type="radio" name="'+name+'" value="'+i+'" data-q="'+esc(q.id)+'" '+(String(saved[q.id])===String(i)?"checked":"")+'> <span>'+fmt(c)+'</span></label>').join("")+'</div>';
    return head+'<textarea name="'+name+'" data-q="'+esc(q.id)+'" oninput="keep('+a.n+')">'+esc(saved[q.id]||"")+'</textarea></div>';
  }).join("")+'<p><button type="submit">Submit answers</button></p></form>';
}
function collect(){ const out={}; document.querySelectorAll("#exam [data-q]").forEach(el=>{ if(el.type==="radio"){ if(el.checked) out[el.dataset.q]=Number(el.value); } else out[el.dataset.q]=el.value; }); return out; }
function keep(n){ store.set("answers:"+n, collect()); }
document.addEventListener("change",e=>{ if(e.target.closest&&e.target.closest("#exam")&&G.exam.open) keep(G.exam.open.n); });
async function submitExam(ev,n){ ev.preventDefault(); keep(n); const r=await api("submit",{attempt:n,answers:collect()}); if(!r.ok){alert((await r.json()).error);} load(); }
async function startCourse(){ await api("course",{}); load(); }
async function startExam(){ const r=await api("exam",{}); if(!r.ok){ G.exam.error=(await r.json()).error; } load(); }
function go(t){ tab=t; store.set("tab",t); render(); window.scrollTo(0,0); }
function render(){
  const tabs=["owed","satisfied","passed"].includes(G.status)
    ?'<nav class="tabs"><button class="'+(tab==="course"?"on":"")+'" onclick="go(\\'course\\')">Course</button><button class="'+(tab==="exam"?"on":"")+'" onclick="go(\\'exam\\')">Exam</button></nav>':"";
  document.getElementById("app").innerHTML=
    '<header><div class="eyebrow">continuous-intelligence</div><h1>'+esc(G.title||"Pull request")+' <span class="muted">#'+G.pr+'</span></h1>'+
    '<div class="meta"><span>'+esc(G.repo)+'</span><span>@'+esc(G.author)+'</span><span class="badge">'+esc(G.level)+'</span><span class="muted">'+esc(G.levelReason)+'</span><span>commit <code>'+esc(G.headSha.slice(0,7))+'</code></span></div></header>'+
    banner()+concepts()+tabs+(tabs?(tab==="course"?course():exam()):"");
}
load();
</script>`);
}

export { CSS };
