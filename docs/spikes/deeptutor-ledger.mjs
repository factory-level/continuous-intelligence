// Spikes 1+2: can DeepTutor hold a per-learner concept ledger with review dates the App can read back? No LLM calls.
// Usage: node docs/spikes/deeptutor-ledger.mjs   (needs deploy/deeptutor running; creates workspace "ci: spike-learner")
const API="http://127.0.0.1:8001";
const j = async (method, path, ws, body) => { const r = await fetch(API+path, {method, headers:{"content-type":"application/json", ...(ws?{"x-deeptutor-workspace":ws}:{})}, body: body?JSON.stringify(body):undefined}); const t = await r.text(); let d; try{d=JSON.parse(t)}catch{d=t}; if(!r.ok) console.log("!!", method, path, r.status, String(t).slice(0,300)); return d; };
const reg = await j("GET","/api/settings/workspace/registrations");
let ws = (reg.workspaces||reg.items||reg||[]).find?.(w=>w.name==="ci: spike-learner")?.workspace_id;
if(!ws){ const c = await j("POST","/api/settings/workspace/registrations",null,{name:"ci: spike-learner",path:"/workspace/ci/_spike-learner",instructions:"spike"}); ws=c.workspace?.workspace_id; }
console.log("workspace", ws);
const base = {origin_type:"external_import", source:"import", assessment_type:"quiz", question_type:"choice", options:{A:"a",B:"b"}, correct_answer:"A", explanation:"x"};
const rows = [
 {kp:"oauth2.state", lvl:"medium", ok:true, repo:"example/demo-app", pr:7},
 {kp:"oauth2.pkce", lvl:"medium", ok:false, repo:"example/demo-app", pr:7},
 {kp:"sql.parameterized-queries", lvl:"light", ok:true, repo:"example/billing-service", pr:3},
];
const ids={};
for (const [i,r] of rows.entries()) {
  const e = await j("POST","/api/question-notebook/entries/upsert",ws,{...base, origin_ref:`github:${r.repo}#${r.pr}`, turn_id:`ci-attempt-1`, question_id:`${r.kp}|lvl:${r.lvl}|q${i}`, question:`Spike question about ${r.kp}`, difficulty:r.lvl, user_answer:r.ok?"A":"B", is_correct:r.ok, result:r.ok?"correct":"incorrect", knowledge_point_id:r.kp, material_id:r.repo, material_title:`${r.repo}#${r.pr}`});
  ids[r.kp]=e.id; console.log("upsert", r.kp, "-> id", e.id, "kp", e.knowledge_point_id, "material", e.material_id, "diff", e.difficulty);
}
const byKp = await j("GET","/api/question-notebook/entries?knowledge_point_id=oauth2.state",ws);
console.log("filter kp=oauth2.state ->", byKp.total, byKp.items?.map(x=>x.question_id));
for (const kp of Object.keys(ids)) { const s = await j("GET",`/api/question-notebook/practice/questions/${ids[kp]}`,ws); console.log("state", kp, JSON.stringify(s.state)); }
const q = await j("GET","/api/question-notebook/practice/queue?timezone=UTC",ws); console.log("queue now", q.map?.(x=>x.entry.knowledge_point_id));
const st = (await j("GET",`/api/question-notebook/practice/questions/${ids["oauth2.state"]}`,ws)).state;
const rv = await j("POST",`/api/question-notebook/practice/questions/${ids["oauth2.state"]}/review`,ws,{answer:"A", request_id:`spike-review-${Date.now()}`, version:st.version??0, rating:"good"});
console.log("review good ->", JSON.stringify(rv).slice(0,400));
const st2 = (await j("GET",`/api/question-notebook/practice/questions/${ids["oauth2.state"]}`,ws)).state; console.log("after review", JSON.stringify(st2), "due in days", ((st2.due_at-Date.now()/1000)/86400).toFixed(2));
const other = await j("GET","/api/question-notebook/entries?knowledge_point_id=oauth2.state","ws_27d83129a0f54ac39ad731bf24ae14d1"); console.log("same query in demo-app workspace ->", other.total);
