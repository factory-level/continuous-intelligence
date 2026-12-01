#!/usr/bin/env bash
# End-to-end proof: TWO different repositories install the continuous-intelligence action and are
# served by ONE shared DeepTutor instance (unmodified upstream image, LLM = your Claude subscription).
#
#   repo A  example/demo-app         (OAuth/OIDC change)            learner fails once, then passes
#   repo B  example/billing-service  (SQL + password hashing change) learner passes first time
#
# Each repo: own git history + bare remote + workflow copy of the action, run by act in host mode
# (= a self-hosted runner on this machine). One bridge (`continuous-intelligence tutor --backend deeptutor`)
# connects both to the single DeepTutor at :8001 (UI :3782).
#
# Prereq: deploy/deeptutor (docker compose up -d) with the claude_code provider configured.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$ROOT/.act-work/e2e"
DT_API="${DT_API:-http://127.0.0.1:8001}"
SECRET="e2e-secret"
CLI=(node "$ROOT/dist/cli.js")
PASS=0; FAILN=0; ROWS=()
ok()   { ROWS+=("OK        $1"); PASS=$((PASS+1)); }
bad()  { ROWS+=("MISMATCH  $1"); FAILN=$((FAILN+1)); }
gitq() { git -c user.name="Demo Dev" -c user.email=dev@example.com "$@"; }

curl -sf "$DT_API/health/ready" >/dev/null || { echo "DeepTutor not running at $DT_API (cd deploy/deeptutor && docker compose up -d)"; exit 2; }
(cd "$ROOT" && node build.mjs >/dev/null)
rm -rf "$WORK" && mkdir -p "$WORK"

PORT=$(node -e 's=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})')
BRIDGE="http://127.0.0.1:$PORT"
CI_SECRET="$SECRET" CI_TUTOR_HOME="$WORK/bridge-home" "${CLI[@]}" tutor --backend deeptutor --port "$PORT" \
  --deeptutor-api "$DT_API" --deeptutor-workspaces "$ROOT/deploy/deeptutor/data/user/workspace" >"$WORK/bridge.log" 2>&1 &
BRIDGE_PID=$!; trap 'kill $BRIDGE_PID 2>/dev/null || true' EXIT
for _ in $(seq 50); do curl -sf "$BRIDGE/healthz" >/dev/null && break; sleep 0.2; done
echo "bridge $BRIDGE → DeepTutor $DT_API"

# make_repo <full_name> <fixture-src-dir> <pr-title>
make_repo() {
  local name="$1" src="$2" title="$3" d="$WORK/${1#*/}"
  mkdir -p "$d/.github/actions/continuous-intelligence/dist" "$d/.github/workflows" "$d/src"
  # "Installing the action": copy it in, as `uses: <owner>/continuous-intelligence@v0` would fetch it.
  cp "$ROOT/action.yml" "$d/.github/actions/continuous-intelligence/"; cp "$ROOT/dist/index.js" "$d/.github/actions/continuous-intelligence/dist/"
  sed 's#uses: \./  .*#uses: ./.github/actions/continuous-intelligence#; s#uses: \./$#uses: ./.github/actions/continuous-intelligence#' \
    "$ROOT/.github/workflows/continuous-intelligence.yml" > "$d/.github/workflows/continuous-intelligence.yml"
  echo "{ \"name\": \"${name#*/}\", \"private\": true }" > "$d/package.json"; echo "export const ok = true;" > "$d/src/index.ts"
  ( cd "$d"; git init -q -b main; git init -q --bare -b main "$d.origin.git"
    git remote add origin "https://github.com/$name.git"; git remote add bare "$d.origin.git"
    gitq add -A; gitq commit -qm "Initial commit"; git checkout -q -b feature/change
    cp -r "$src/." src/; gitq add -A; gitq commit -qm "$title"; git push -q bare main feature/change )
  echo "$d"
}
# event <dir> <full_name> <title>
event() {
  local d="$1" name="$2" title="$3"
  cat > "$d.event.json" <<JSON
{ "action": "synchronize", "number": 7,
  "pull_request": { "number": 7, "title": "$title", "labels": [{"name": "learning:medium"}], "user": {"login": "demo-dev"},
    "head": { "ref": "feature/change", "sha": "$(git -C "$d" rev-parse HEAD)" }, "base": { "ref": "main", "sha": "$(git -C "$d" rev-parse main)" } },
  "sender": {"login": "demo-dev"},
  "repository": { "full_name": "$name", "name": "${name#*/}", "owner": {"login": "${name%/*}"}, "clone_url": "$d.origin.git" } }
JSON
}
# run_checks <dir> <label> <expect-assessment> [expect-evidence]  — act host mode == self-hosted runner on this machine
run_checks() {
  local d="$1" label="$2" want="$3" wante="${4:-$3}" log="$1.act.$2.log"
  ( cd "$d" && act pull_request -e "$d.event.json" -s CI_SECRET="$SECRET" -P self-hosted=-self-hosted --var CI_TUTOR_URL="$BRIDGE" >"$log" 2>&1 ) || true
  local a e t
  t=$(grep -qE '\[continuous-intelligence/Tutor *\].*Job succeeded' "$log" && echo pass || echo fail)
  a=$(grep -qE '\[continuous-intelligence/Human assessment *\].*Job succeeded' "$log" && echo pass || echo fail)
  e=$(grep -qE '\[continuous-intelligence/Knowledge evidence *\].*Job succeeded' "$log" && echo pass || echo fail)
  local msg; msg=$(printf '%-44s tutor=%s assessment=%s evidence=%s (want %s/%s)' "$(basename "$d") $label" "$t" "$a" "$e" "$want" "$wante")
  [[ "$t" == pass && "$a" == "$want" && "$e" == "$wante" ]] && ok "$msg" || bad "$msg  log: $log"
}

A=$(make_repo example/demo-app "$ROOT/test/act/fixtures/demo-app/src" "Implement OAuth authentication")
B=$(make_repo example/billing-service "$ROOT/test/e2e/fixtures/billing-service/src" "Add customer accounts with secure password storage")
event "$A" example/demo-app "Implement OAuth authentication"
event "$B" example/billing-service "Add customer accounts with secure password storage"

# 1) Both PRs open: each repo's self-hosted run registers with the ONE bridge/DeepTutor and fails with a link.
run_checks "$A" "PR opened" fail
run_checks "$B" "PR opened" fail
idA=$(grep -oE "$BRIDGE/s/[0-9a-f]{16}" "$A.act.PR opened.log" | head -1 | sed 's#.*/s/##')
idB=$(grep -oE "$BRIDGE/s/[0-9a-f]{16}" "$B.act.PR opened.log" | head -1 | sed 's#.*/s/##')
[[ -n "$idA" ]] && ok "checks link to the tutor: $BRIDGE/s/$idA and /s/$idB" || bad "no tutor link in demo-app checks"
[[ -n "$idB" && "$idA" != "$idB" ]] && ok "two distinct tutor sessions: $idA / $idB" || bad "session ids: '$idA' '$idB'"

# 2) Learners study the DeepTutor lesson and answer the quiz (in parallel; the single DeepTutor serves both).
node "$ROOT/test/e2e/learner.mjs" "$BRIDGE" "$idA" "$WORK/bridge-home" fail,pass >"$WORK/learner-A.log" 2>&1 & LA=$!
node "$ROOT/test/e2e/learner.mjs" "$BRIDGE" "$idB" "$WORK/bridge-home" pass      >"$WORK/learner-B.log" 2>&1 & LB=$!
wait $LA && ok "demo-app learner: $(tail -1 "$WORK/learner-A.log" | cut -c1-150)" || bad "demo-app learner: $(tail -2 "$WORK/learner-A.log")"
wait $LB && ok "billing-service learner: $(tail -1 "$WORK/learner-B.log" | cut -c1-150)" || bad "billing-service learner: $(tail -2 "$WORK/learner-B.log")"

# 3) Isolation + tracking inside the single DeepTutor: one workspace per repo, each holding only its own
#    session, and each repo's quiz attempts recorded in that workspace's question notebook.
vA=$(curl -s "$BRIDGE/api/s/$idA"); vB=$(curl -s "$BRIDGE/api/s/$idB")
wsA=$(node -e 'console.log(JSON.parse(process.argv[1]).deeptutor?.workspace??"")' "$vA"); sA=$(node -e 'console.log(JSON.parse(process.argv[1]).deeptutor?.sessionId??"")' "$vA")
wsB=$(node -e 'console.log(JSON.parse(process.argv[1]).deeptutor?.workspace??"")' "$vB"); sB=$(node -e 'console.log(JSON.parse(process.argv[1]).deeptutor?.sessionId??"")' "$vB")
sessions() { curl -s "$DT_API/api/sessions?limit=100" -H "x-deeptutor-workspace: $1" | node -e 'const s=JSON.parse(require("fs").readFileSync(0));console.log((s.sessions??s).map(x=>x.id).join(" "))'; }
notebook() { curl -s "$DT_API/api/question-notebook/entries?limit=200" -H "x-deeptutor-workspace: $1" | node -e 'const r=JSON.parse(require("fs").readFileSync(0));const it=r.items.filter(e=>e.session_id===process.argv[1]);console.log(it.length, it.filter(e=>e.is_correct).length)' "$2"; }
if [[ -n "$wsA" && -n "$wsB" && "$wsA" != "$wsB" ]]; then
  inA=$(sessions "$wsA"); inB=$(sessions "$wsB")
  [[ "$inA" == *"$sA"* && "$inA" != *"$sB"* && "$inB" == *"$sB"* && "$inB" != *"$sA"* ]] \
    && ok "one DeepTutor, two workspaces: $wsA holds only demo-app's session, $wsB only billing-service's" || bad "isolation: A=[$inA] B=[$inB]"
  read -r nA cA <<<"$(notebook "$wsA" "$sA")"; read -r nB cB <<<"$(notebook "$wsB" "$sB")"
  [[ "${nA:-0}" -gt 0 && "${nB:-0}" -gt 0 ]] && ok "DeepTutor notebook tracks learning: demo-app $nA answers ($cA correct, incl. failed attempt), billing-service $nB ($cB correct)" || bad "notebook entries A=$nA B=$nB"
else bad "no DeepTutor workspaces in sessions: A=$wsA B=$wsB"; fi

# 4) The bridge pushed each signed record to its own repo's PR branch → re-run (synchronize) passes.
for d in "$A" "$B"; do
  name=$(basename "$d"); full="example/$name"; title=$(git -C "$d" log -1 --format=%s feature/change)
  ( cd "$d" && git pull -q --ff-only bare feature/change ) || true
  git -C "$d" show --stat --format='%s' HEAD | grep -q 'records/pr-7.json' && ok "$name: record commit pulled ($(git -C "$d" log -1 --format='%h %s'))" || bad "$name: no record commit"
  event "$d" "$full" "$title"
  run_checks "$d" "after record push" pass
done

# 5) A record from one repo can't unlock the other (bound to that repo's assessed commit).
if [[ -f "$A/.continuous-intelligence/records/pr-7.json" && -f "$B/.continuous-intelligence/records/pr-7.json" ]]; then
  cp "$A/.continuous-intelligence/records/pr-7.json" "$B/.continuous-intelligence/records/pr-7.json"
  ( cd "$B" && gitq commit -qam "Try reusing demo-app's record" )
  event "$B" example/billing-service "Add customer accounts with secure password storage"
  run_checks "$B" "with demo-app's record" fail pass   # assessment rejects the foreign binding
  grep -q "is not in this history" "$B.act.with demo-app's record.log" && ok "billing-service rejects demo-app's record: assessed commit not in its history" || bad "foreign record reason"
else bad "cross-repo record test skipped: a record is missing"; fi

echo; printf '%s\n' "${ROWS[@]}"; echo; echo "$PASS ok, $FAILN mismatched"
echo "bridge log: $WORK/bridge.log"
[[ $FAILN -eq 0 ]]
