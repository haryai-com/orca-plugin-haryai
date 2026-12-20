#!/usr/bin/env bash
# Loads the plugin into a headless Orca (orca-ide serve), saves the no-balance key through the
# plugin's own panel request, launches Claude Code and Codex through Orca and checks what each
# agent process got. Run on a GitHub runner only.
set -u
# The key goes in only through the plugin; agents must not see it from the job's env.
KEY=$HARYAI_FORMAT_CHECK_KEY; unset HARYAI_FORMAT_CHECK_KEY
OUT=$(pwd)/out
mkdir -p "$OUT"
trap 'rm -f "$OUT"/*.raw' EXIT
# Load the plugin from a copy of exactly what's committed, as an install would see it.
PLUGIN=$(mktemp -d)/orca-plugin-haryai
mkdir -p "$PLUGIN"; git ls-files -z | xargs -0 -I{} cp --parents {} "$PLUGIN"/
cd "$PLUGIN"
FAIL=0
pass() { echo "PASS $*" | tee -a "$OUT/summary.txt"; }
fail() { echo "FAIL $*" | tee -a "$OUT/summary.txt"; FAIL=1; }
o() { orca-ide "$@"; }

o --version | tee "$OUT/version.txt"; ls /opt/Orca | head -30

echo "== validate, unit tests, panel check"
o plugin validate . && pass "plugin validate" || fail "plugin validate"
o plugin test . 2>&1 | tee "$OUT/plugin-test.txt"; [ "${PIPESTATUS[0]}" = 0 ] && pass "plugin test (orca/testing)" || fail "plugin test"
o plugin check . 2>&1 | tee "$OUT/plugin-check.txt"; [ "${PIPESTATUS[0]}" = 0 ] && pass "plugin check" || fail "plugin check"

echo "== Orca desktop app on a virtual display (orca serve has no plugin service)"
o open --json > "$OUT/open.json" 2>&1; cat "$OUT/open.json"
if ! grep -q '"ok": *true' "$OUT/open.json"; then (/opt/Orca/orca-ide --no-sandbox > "$OUT/serve.log" 2>&1 &); fi
for i in $(seq 1 90); do o status --json > "$OUT/status.json" 2>/dev/null; grep -q '"reachable": *true' "$OUT/status.json" && break; sleep 2; done
cat "$OUT/status.json"; tail -30 "$OUT/serve.log" 2>/dev/null
grep -q '"reachable": *true' "$OUT/status.json" && pass "Orca running" || { fail "Orca did not start"; cat "$OUT/summary.txt"; exit 1; }

echo "== load the plugin"
o plugin dev load . --json > "$OUT/load1.json" 2>&1; cat "$OUT/load1.json"
FP=$(jq -r '.error.data.approvalFingerprint // empty' "$OUT/load1.json")
[ -n "$FP" ] && { o plugin dev load . --approve "$FP" --json > "$OUT/load2.json" 2>&1; cat "$OUT/load2.json"; }
o plugin list --json > "$OUT/plugins.json" 2>&1; cat "$OUT/plugins.json"
sleep 5
o plugin logs local.haryai > "$OUT/plugin-logs-1.txt" 2>&1; cat "$OUT/plugin-logs-1.txt"

echo "== save the key through the panel's request"
o plugin dev request . key.save --data "{\"key\":\"$KEY\"}" --json > "$OUT/key-save.json" 2>&1; cat "$OUT/key-save.json"
grep -q '"ok": *true' "$OUT/key-save.json" && pass "key saved in plugin secrets" || fail "key save"
o plugin dev request . state.get --json > "$OUT/state.json" 2>&1; cat "$OUT/state.json"

echo "== MCP servers"
o mcp list --json > "$OUT/mcp.json" 2>&1; cat "$OUT/mcp.json"
jq -e '.result.servers[] | select(.name=="haryai" and .pluginKey=="local.haryai")' "$OUT/mcp.json" > /dev/null && pass "MCP server haryai listed on the host, from the plugin" || fail "MCP server not listed"

echo "== workspace"
WS=$(mktemp -d)/ws; mkdir -p "$WS"; git -C "$WS" init -q; git -C "$WS" -c user.email=t@t -c user.name=t commit -q --allow-empty -m init
o repo add --path "$WS" --json > "$OUT/repo.json" 2>&1; cat "$OUT/repo.json"
o agent installed --worktree "path:$WS" --json > "$OUT/agents.json" 2>&1; cat "$OUT/agents.json"
# Claude Code's first-run screens (theme, folder trust) would hold the TUI before any request.
node -e '
const fs=require("fs"),p=require("os").homedir()+"/.claude.json";
const c=fs.existsSync(p)?JSON.parse(fs.readFileSync(p,"utf8")):{};
c.hasCompletedOnboarding=true;c.bypassPermissionsModeAccepted=true;c.projects=c.projects||{};c.projects[process.argv[1]]={hasTrustDialogAccepted:true};
fs.writeFileSync(p,JSON.stringify(c));
const d=require("os").homedir()+"/.claude";fs.mkdirSync(d,{recursive:true});
fs.writeFileSync(d+"/settings.json",JSON.stringify({skipDangerousModePermissionPrompt:true}));' "$WS"

probe() { # agent, process name
  local agent=$1 name=$2
  echo "== launch $agent"
  o agent launch --agent "$agent" --worktree "path:$WS" --prompt "Reply with the single word OK." --json > "$OUT/launch-$agent.json" 2>&1; cat "$OUT/launch-$agent.json"
  local pid=""
  for i in $(seq 1 30); do pid=$(pgrep -n -x "$name" || pgrep -n -f "bin/$name" || true); [ -n "$pid" ] && break; sleep 1; done
  if [ -z "$pid" ]; then fail "$agent: no process"; return; fi
  tr '\0' ' ' < /proc/$pid/cmdline > "$OUT/$agent-cmdline.txt"; echo >> "$OUT/$agent-cmdline.txt"
  tr '\0' '\n' < /proc/$pid/environ > "$OUT/$agent-environ.raw"
  grep -E '^(ANTHROPIC|CLAUDE_CODE|HARYAI|ORCA)' "$OUT/$agent-environ.raw" | sed -E 's/^((ANTHROPIC_AUTH_TOKEN|HARYAI_API_KEY|ORCA_[A-Z_]*TOKEN)=).*/\1<set>/' > "$OUT/$agent-env.txt"
  cat "$OUT/$agent-cmdline.txt" "$OUT/$agent-env.txt"
  sleep 40
  local term=$(grep -o '"handle"[^,}]*' "$OUT/launch-$agent.json" | head -1 | sed 's/.*"\([^"]*\)"$/\1/')
  o terminal read ${term:+--terminal "$term"} --json > "$OUT/$agent-terminal.json" 2>&1
  o terminal read ${term:+--terminal "$term"} --screen --json > "$OUT/$agent-screen.json" 2>&1
  tail -c 4000 "$OUT/$agent-screen.json"
}

probe claude claude
grep -q '^ANTHROPIC_BASE_URL=https://api.haryai.com$' "$OUT/claude-env.txt" && grep -q '^ANTHROPIC_AUTH_TOKEN=<set>' "$OUT/claude-env.txt" && grep -q '^CLAUDE_CODE_DISABLE_ARTIFACT=1' "$OUT/claude-env.txt" \
  && pass "Claude Code env reached the process" || fail "Claude Code env"
CFG=$(grep -o -- '--mcp-config=[^ ]*' "$OUT/claude-cmdline.txt" | cut -d= -f2)
[ -n "$CFG" ] && cp "$CFG" "$OUT/claude-mcp-config.json" && jq -e '.mcpServers.haryai' "$OUT/claude-mcp-config.json" && pass "Claude Code started with the haryai MCP server (--mcp-config)" || fail "Claude Code MCP config"
grep -Eqi '402|insufficient|quota|余额' "$OUT/claude-screen.json" "$OUT/claude-terminal.json" && pass "Claude Code request reached api.haryai.com (402)" || fail "Claude Code: no 402 seen"

probe codex codex
grep -q 'model_provider=haryai' "$OUT/codex-cmdline.txt" && grep -q '^HARYAI_API_KEY=<set>' "$OUT/codex-env.txt" && pass "Codex provider and key reached the process" || fail "Codex provider"
grep -Eqi '402|insufficient|quota' "$OUT/codex-screen.json" "$OUT/codex-terminal.json" && pass "Codex request reached api.haryai.com (402)" || fail "Codex: no 402 seen"
URL=$(grep -o "mcp_servers.haryai.url='[^']*'" "$OUT/codex-cmdline.txt" | cut -d"'" -f2)
[ -n "$URL" ] && pass "Codex started with the haryai MCP server (relayed by Orca)" || fail "Codex MCP"
# Through Orca's relay to haryai.com/api/mcp without a sign-in (that needs a person in a browser).
TOKEN=$(grep '^ORCA_MCP_TOKEN=' "$OUT/codex-environ.raw" | cut -d= -f2-)
[ -n "$URL" ] && curl -s -m 30 -o "$OUT/mcp-relay.txt" -w '%{http_code}\n' -X POST "$URL" -H "Authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"e2e","version":"0"}}}' | tee "$OUT/mcp-relay-status.txt"
head -c 1500 "$OUT/mcp-relay.txt"; echo

o plugin logs local.haryai > "$OUT/plugin-logs.txt" 2>&1; cat "$OUT/plugin-logs.txt"
echo; echo "== summary"; cat "$OUT/summary.txt"
exit $FAIL
