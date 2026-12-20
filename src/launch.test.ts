import { assert, test } from 'orca/testing'
import { CLAUDE_ENV, CLAUDE_KEY_VAR, CODEX_DEFAULT_MODEL, CODEX_PROVIDER, KEY_ENV } from './haryai.generated'
import { DEFAULTS, planLaunch, readConfig } from './launch'

const KEY = 'sk-test-0000000000'

test('Claude Code gets the HaryAI address, key, model slots and extra env', () => {
  const out = planLaunch({ agent: 'claude', command: 'claude', env: { FOO: '1' } }, DEFAULTS, KEY)
  assert.equal(out?.command, 'claude')
  assert.equal(out?.env.FOO, '1')
  assert.equal(out?.env[CLAUDE_KEY_VAR], KEY)
  for (const [name, value] of CLAUDE_ENV) assert.equal(out?.env[name], value)
  assert.ok(out?.env.ANTHROPIC_BASE_URL?.startsWith('https://'))
})

test('Claude Code already pointed elsewhere is left alone', () => {
  assert.equal(planLaunch({ agent: 'claude', command: 'claude', env: { ANTHROPIC_BASE_URL: 'https://x.dev' } }, DEFAULTS, KEY), null)
})

test('Codex gets HaryAI as provider on the command line and the key in env', () => {
  const out = planLaunch({ agent: 'codex', command: 'codex "fix the bug"', env: {} }, DEFAULTS, KEY)
  assert.ok(out?.command.startsWith(`codex -c model_provider=${CODEX_PROVIDER} `))
  assert.ok(out?.command.includes(`-c model_providers.${CODEX_PROVIDER}.env_key=${KEY_ENV}`))
  assert.ok(out?.command.includes(`-m ${CODEX_DEFAULT_MODEL} "fix the bug"`))
  assert.ok(!out?.command.includes(KEY))
  assert.ok(!/["']/.test(out!.command.replace('"fix the bug"', '')))
  assert.equal(out?.env[KEY_ENV], KEY)
})

test('Codex keeps a model the person chose and skips a custom provider', () => {
  const out = planLaunch({ agent: 'codex', command: '/usr/bin/codex --model deepseek-v4-pro', env: {} }, DEFAULTS, KEY)
  assert.ok(out && !out.command.includes(`-m ${CODEX_DEFAULT_MODEL}`) && out.command.endsWith('--model deepseek-v4-pro'))
  assert.equal(planLaunch({ agent: 'codex', command: 'codex -c model_provider=ollama', env: {} }, DEFAULTS, KEY), null)
})

test('nothing changes without a key, when switched off, or for other agents', () => {
  assert.equal(planLaunch({ agent: 'claude', command: 'claude', env: {} }, DEFAULTS, null), null)
  assert.equal(planLaunch({ agent: 'claude', command: 'claude', env: {} }, readConfig({ claudeCode: false }), KEY), null)
  assert.ok(planLaunch({ agent: 'codex', command: 'codex', env: {} }, readConfig({ claudeCode: false }), KEY))
  assert.equal(planLaunch({ agent: 'codex', command: 'codex', env: {} }, readConfig({ codex: false }), KEY), null)
  assert.equal(planLaunch({ agent: 'gemini', command: 'gemini', env: {} }, DEFAULTS, KEY), null)
})
