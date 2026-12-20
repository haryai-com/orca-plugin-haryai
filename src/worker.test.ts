import { assert, mockHost, mountWorker, test } from 'orca/testing'
import { BASE_URL, CLAUDE_KEY_VAR } from './haryai.generated'
import * as main from './worker'

type Call = { url: string; auth: string | null }
function stubFetch(status = 200, userQuota: unknown = { total_available: 6250000, total_used: 0 }): Call[] {
  const calls: Call[] = []
  ;(globalThis as any).fetch = async (url: string, init: any) => {
    calls.push({ url, auth: init?.headers?.Authorization ?? null })
    const json = (body: unknown, code = 200) => new Response(JSON.stringify(body), { status: code, headers: { 'content-type': 'application/json' } })
    if (url.endsWith('/api/status')) return json({ success: true, data: { quota_per_unit: 500000 } })
    if (status !== 200) return json({ success: false, message: 'Invalid token' }, status)
    if (url.endsWith('/api/usage/token/')) return json({ code: true, data: { unlimited_quota: true, ...(userQuota ? { user_quota: userQuota } : {}) } })
    return json({})
  }
  return calls
}

test('saves a key HaryAI accepts, shows the balance and routes Claude Code', async () => {
  const calls = stubFetch()
  const host = mockHost()
  const worker = await mountWorker(main, { host })
  assert.deepEqual(await worker.request('key.save', { key: 'sk-good-12345678' }), { ok: true, error: null })
  assert.equal(host.data().secrets.apiKey, 'sk-good-12345678')
  assert.ok(calls.every((c) => c.url.startsWith(BASE_URL + '/')))
  const state = await worker.request('state.get')
  assert.equal(state.hasKey, true)
  assert.equal(state.keyHint, '…5678')
  assert.equal(state.balance, 12.5)
  assert.equal((state as any).key, undefined)
  const bar = host.callsOf('statusBar.update').at(-1) as any
  assert.equal(bar.text, 'HaryAI $12.50')

  const decision = await worker.hooks.fire('agent.launch.before', {
    agent: 'claude', workspaceId: 'w1', workspaceKind: 'worktree', command: 'claude', env: {}
  })
  assert.equal(decision.kind, 'continue')
  if (decision.kind === 'continue') assert.equal(decision.event.env[CLAUDE_KEY_VAR], 'sk-good-12345678')
  await worker.request('key.clear')
  await worker.deactivate()
})

test('refuses a key HaryAI rejects and keeps nothing', async () => {
  stubFetch(401)
  const host = mockHost()
  const worker = await mountWorker(main, { host })
  const answer = await worker.request('key.save', { key: 'sk-bad-12345678' })
  assert.equal(answer.ok, false)
  assert.equal(host.data().secrets.apiKey, undefined)
  const decision = await worker.hooks.fire('agent.launch.before', {
    agent: 'claude', workspaceId: null, workspaceKind: null, command: 'claude', env: {}
  })
  assert.equal(decision.kind, 'continue')
  if (decision.kind === 'continue') assert.equal(decision.event.env[CLAUDE_KEY_VAR], undefined)
  await worker.deactivate()
})

test('a key that may not read the balance still saves and routes', async () => {
  stubFetch(200, null)
  const host = mockHost()
  const worker = await mountWorker(main, { host })
  assert.deepEqual(await worker.request('key.save', { key: 'sk-old-12345678' }), { ok: true, error: null })
  assert.equal((await worker.request('state.get')).balance, null)
  assert.equal((host.callsOf('statusBar.update').at(-1) as any).text, 'HaryAI')
  await worker.deactivate()
})
