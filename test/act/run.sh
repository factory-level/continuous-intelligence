#!/usr/bin/env bash
# End-to-end tests of the continuous-intelligence checks with nektos/act.
# Builds a throwaway "demo-app" repo per scenario, records assessments with the
# offline provider, runs the workflow under act and asserts each job's outcome.
#
# Usage: test/act/run.sh [scenario-name-filter]
# Env:   ACT_IMAGE (default catthehacker/ubuntu:act-latest), SKIP_HOST=1 to skip the self-hosted scenario
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$ROOT/.act-work"
FIX="$ROOT/test/act/fixtures"
IMAGE="${ACT_IMAGE:-catthehacker/ubuntu:act-latest}"
SECRET="act-test-secret"
FILTER="${1:-}"
CLI=(node "$ROOT/dist/cli.js")

command -v act >/dev/null || { echo "act is not installed"; exit 2; }
(cd "$ROOT" && node build.mjs >/dev/null)
rm -rf "$WORK" && mkdir -p "$WORK"

gitq() { git -c user.name="Demo Dev" -c user.email=dev@example.com "$@"; }

# make_fixture <dir>: main has the app skeleton + workflow; feature/oauth adds the OAuth code.
make_fixture() {
  local d="$1"
  mkdir -p "$d/.github/actions/continuous-intelligence/dist" "$d/.github/workflows" "$d/src"
  cp "$ROOT/action.yml" "$d/.github/actions/continuous-intelligence/"
  cp "$ROOT/dist/index.js" "$d/.github/actions/continuous-intelligence/dist/"
  sed 's#uses: \./  .*#uses: ./.github/actions/continuous-intelligence#; s#uses: \./$#uses: ./.github/actions/continuous-intelligence#' \
    "$ROOT/.github/workflows/continuous-intelligence.yml" > "$d/.github/workflows/continuous-intelligence.yml"
  echo '{ "name": "demo-app", "private": true }' > "$d/package.json"
  echo "export const hello = () => 'hi';" > "$d/src/index.ts"
  ( cd "$d"
    git init -q -b main
    git init -q --bare -b main "$d.origin.git"
    git remote add origin https://github.com/example/demo-app.git   # act derives the repo name from origin
    git remote add bare "$d.origin.git"                              # the real remote the tutor clones and pushes to
    gitq add -A && gitq commit -qm "Initial app"
    git checkout -q -b feature/oauth
    cp -r "$FIX/demo-app/src/." src/
    gitq add -A && gitq commit -qm "Implement OAuth authentication"
    git push -q bare main feature/oauth )
}

# assess <dir> <level> <answers-file>: records an assessment and commits the record.
assess() {
  local d="$1" level="$2" answers="$3"
  mkdir -p "$d.vault"
  ( cd "$d"
    CI_SECRET="$SECRET" "${CLI[@]}" assess --pr 42 --level "$level" --base main --provider offline \
      --vault "$d.vault" --answers "$answers" --learner "Demo Dev" >"$d.assess.log" 2>&1 || true
    gitq add -A .continuous-intelligence && gitq commit -qm "Record assessment for #42" )
}

# event <dir> <labels...>: writes a pull_request event payload with real SHAs.
event() {
  local d="$1"; shift
  local labels; labels=$(printf '%s\n' "$@" | node -e 'const l=require("fs").readFileSync(0,"utf8").split("\n").filter(Boolean);process.stdout.write(JSON.stringify(l.map(name=>({name}))))')
  local head base; head=$(git -C "$d" rev-parse HEAD); base=$(git -C "$d" rev-parse main)
  cat > "$d.event.json" <<JSON
{ "action": "synchronize", "number": 42,
  "pull_request": { "number": 42, "title": "Implement OAuth authentication", "labels": $labels,
    "user": { "login": "demo-dev" },
    "head": { "ref": "feature/oauth", "sha": "$head" }, "base": { "ref": "main", "sha": "$base" } },
  "sender": { "login": "demo-dev" },
  "repository": { "full_name": "example/demo-app", "name": "demo-app", "owner": { "login": "example" }, "clone_url": "$d.origin.git" } }
JSON
}

PASS=0; FAILN=0; ROWS=()

# job_result <log> <job name>: pass | fail | ?
job_result() {
  grep -qE "\[continuous-intelligence/$2 *\].*Job succeeded" "$1" && echo pass && return
  grep -qE "\[continuous-intelligence/$2 *\].*Job failed" "$1" && echo fail && return
  echo "?"
}

# run_act <name> <dir> <expect-assessment> <expect-evidence> [platform] [tutor-url]
# Workflow jobs run on `self-hosted`; by default act maps that to a container. "-self-hosted"
# runs them directly on this machine, exactly like a real self-hosted runner.
run_act() {
  local name="$1" d="$2" ea="$3" ee="$4" platform="${5:-self-hosted=$IMAGE}" tutor="${6:-http://127.0.0.1:9}"
  local log="$d.act.log"
  ( cd "$d" && act pull_request -e "$d.event.json" -s CI_SECRET="$SECRET" -P "$platform" --var CI_TUTOR_URL="$tutor" \
      --pull=false --container-architecture linux/amd64 >"$log" 2>&1 ) || true
  local gt; gt=$(job_result "$log" "Tutor")
  local ga ge
  ga=$(job_result "$log" "Human assessment")
  ge=$(job_result "$log" "Knowledge evidence")
  local reason; reason=$( { grep -oE '(✗|✓) [^"]*' "$log" | sed 's/\x1b\[[0-9;]*m//g' | sort -u | tr '\n' ';' | cut -c1-110; } || true)
  local ok="OK"
  if [[ "$ga" != "$ea" || "$ee" != "$ge" || "$gt" != "pass" ]]; then ok="MISMATCH"; FAILN=$((FAILN+1)); else PASS=$((PASS+1)); fi
  ROWS+=("$(printf '%-9s %-36s %-6s %-17s %-17s %s' "$ok" "$name" "$gt" "$ga (want $ea)" "$ge (want $ee)" "$reason")")
  [[ "$ok" == "OK" ]] || echo "  log: $log"
}

scenario() { [[ -z "$FILTER" || "$1" == *"$FILTER"* ]]; }

if scenario "1-no-record"; then
  d="$WORK/s1"; make_fixture "$d"; event "$d" learning:medium
  run_act "1-no-record" "$d" fail fail
fi
if scenario "2-valid-record"; then
  d="$WORK/s2"; make_fixture "$d"; assess "$d" medium "$FIX/answers-pass.json"; event "$d" learning:medium
  run_act "2-valid-record" "$d" pass pass
fi
if scenario "3-tampered-record"; then
  d="$WORK/s3"; make_fixture "$d"; assess "$d" medium "$FIX/answers-fail.json"
  ( cd "$d" && node -e 'const f=".continuous-intelligence/records/pr-42.json";const r=JSON.parse(require("fs").readFileSync(f));r.score=1;r.passed=true;require("fs").writeFileSync(f,JSON.stringify(r,null,2))' \
    && gitq commit -qam "totally legit score" )
  event "$d" learning:medium
  run_act "3-tampered-record" "$d" fail fail
fi
if scenario "4-code-after-assessment"; then
  d="$WORK/s4"; make_fixture "$d"; assess "$d" medium "$FIX/answers-pass.json"
  ( cd "$d" && echo "// vibe-coded follow-up" >> src/auth/oauth.ts && gitq commit -qam "More AI changes" )
  event "$d" learning:medium
  run_act "4-code-after-assessment" "$d" fail pass
fi
if scenario "5-level-too-low"; then
  d="$WORK/s5"; make_fixture "$d"; assess "$d" light "$FIX/answers-pass.json"; event "$d" learning:comprehensive
  run_act "5-level-too-low" "$d" fail fail
fi
if scenario "6-failed-attempt"; then
  d="$WORK/s6"; make_fixture "$d"; assess "$d" medium "$FIX/answers-fail.json"; event "$d" learning:medium
  run_act "6-failed-attempt" "$d" fail fail
fi
if scenario "7a-exempt-allowed"; then
  d="$WORK/s7a"; make_fixture "$d"
  ( cd "$d" && mkdir -p .continuous-intelligence && echo "allowExempt: true" > .continuous-intelligence/policy.yml && gitq add -A && gitq commit -qm policy )
  event "$d" learning:exempt
  run_act "7a-exempt-allowed" "$d" pass pass
fi
if scenario "7b-exempt-denied"; then
  d="$WORK/s7b"; make_fixture "$d"; event "$d" learning:exempt
  run_act "7b-exempt-denied" "$d" fail fail
fi
if scenario "9-no-label"; then
  d="$WORK/s9"; make_fixture "$d"; assess "$d" medium "$FIX/answers-pass.json"; event "$d"
  run_act "9-no-label" "$d" fail fail
fi
if scenario "8-self-hosted" && [[ -z "${SKIP_HOST:-}" ]]; then
  d="$WORK/s8"; make_fixture "$d"; assess "$d" medium "$FIX/answers-pass.json"; event "$d" learning:medium
  run_act "8-self-hosted (act host mode)" "$d" pass pass "self-hosted=-self-hosted"
fi

# --- Tutor scenarios: real self-hosted (host mode) runner + tutor server on this machine ---
free_port() { node -e 's=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})'; }
TUTOR_PID=""
stop_tutor() { [[ -n "$TUTOR_PID" ]] && kill "$TUTOR_PID" 2>/dev/null || true; TUTOR_PID=""; }
trap stop_tutor EXIT

if scenario "10-tutor-loop" && [[ -z "${SKIP_HOST:-}" ]]; then
  d="$WORK/s10"; make_fixture "$d"; event "$d" learning:medium
  port=$(free_port); TUTOR="http://127.0.0.1:$port"; mkdir -p "$d.vault"
  CI_SECRET="$SECRET" CI_TUTOR_HOME="$d.tutor-home" "${CLI[@]}" tutor --provider offline --port "$port" --vault "$d.vault" >"$d.tutor.log" 2>&1 &
  TUTOR_PID=$!
  for _ in $(seq 50); do curl -sf "$TUTOR/healthz" >/dev/null && break; sleep 0.1; done
  # 1) PR opened: Tutor job registers a session; both checks fail and link to it.
  run_act "10a-tutor: PR opened → link" "$d" fail fail "self-hosted=-self-hosted" "$TUTOR"
  id=$(grep -oE "$TUTOR/s/[0-9a-f]{16}" "$d.act.log" | head -1 | sed 's#.*/s/##')
  if [[ -z "$id" ]]; then ROWS+=("MISMATCH  10b-tutor: no tutor link in check output"); FAILN=$((FAILN+1)); else
    ROWS+=("$(printf '%-9s %-36s %s' OK "10b-tutor link in checks" "$TUTOR/s/$id")"); PASS=$((PASS+1))
    # 2) Learner uses the tutor: fail, remedial course, retake, pass → record pushed to the PR branch.
    if node "$ROOT/test/act/drive-tutor.mjs" "$TUTOR" "$id" "$FIX/answers-fail.json" "$FIX/answers-pass.json" >"$d.drive.log" 2>&1; then
      ROWS+=("$(printf '%-9s %-36s %s' OK "10c-tutor learn/fail/retake/pass" "$(tr '\n' ' ' < "$d.drive.log" | cut -c1-150)")"); PASS=$((PASS+1))
    else ROWS+=("MISMATCH  10c-tutor drive failed: $(tail -1 "$d.drive.log")"); FAILN=$((FAILN+1)); fi
    # 3) The push triggers a new run (synchronize): both checks pass.
    ( cd "$d" && git pull -q --ff-only bare feature/oauth )
    event "$d" learning:medium
    run_act "10d-tutor: record pushed → re-run" "$d" pass pass "self-hosted=-self-hosted" "$TUTOR"
  fi
  stop_tutor
fi

if scenario "11-tutor-down" && [[ -z "${SKIP_HOST:-}" ]]; then
  d="$WORK/s11"; make_fixture "$d"; event "$d" learning:medium
  run_act "11-tutor down (warns, checks fail)" "$d" fail fail "self-hosted=-self-hosted" "http://127.0.0.1:$(free_port)"
  grep -q "Tutor unreachable" "$d.act.log" && grep -qE "/s/[0-9a-f]{16}" "$d.act.log" \
    && { ROWS+=("$(printf '%-9s %-36s %s' OK "11b-warning + link still shown" "")"); PASS=$((PASS+1)); } \
    || { ROWS+=("MISMATCH  11b-no unreachable warning or link"); FAILN=$((FAILN+1)); }
fi

echo
printf '%-9s %-36s %-6s %-17s %-17s %s\n' RESULT SCENARIO TUTOR "HUMAN ASSESSMENT" "KNOWLEDGE EVID." "CHECK OUTPUT"
printf '%s\n' "${ROWS[@]}"
echo
echo "$PASS matched, $FAILN mismatched"
[[ $FAILN -eq 0 ]]
