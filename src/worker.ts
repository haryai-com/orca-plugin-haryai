// The plugin worker: keeps the key in Orca's encrypted secrets, puts Claude Code and Codex on
// HaryAI when Orca launches them, and shows the wallet balance in the status bar.
// No analytics: the only network calls go to the HaryAI API.
import type { OrcaWorkerApi } from 'orca/worker'
import { ApiError, fetchBalance, formatUsd } from './api'
import { DASHBOARD_URL } from './haryai.generated'
import { planLaunch, readConfig, type LaunchConfig } from './launch'

const KEY = 'apiKey'
const POLL_MS = 10 * 60 * 1000

let config: LaunchConfig = readConfig({})
let apiKey: string | null = null
let balance: number | null = null
let lastError: string | null = null
let timer: ReturnType<typeof setInterval> | null = null

const hint = (key: string | null) => (key ? `…${key.slice(-4)}` : null)

async function updateStatusBar(orca: OrcaWorkerApi): Promise<void> {
  if (!orca.host.has('statusBar.update')) return
  let item: { text: string; tone: 'neutral' | 'warning' | 'danger'; tooltip: string }
  if (!apiKey) {
    item = { text: 'HaryAI: add key', tone: 'neutral', tooltip: 'Open the HaryAI panel in the right sidebar to add your HaryAI key' }
  } else if (lastError) {
    item = { text: 'HaryAI: check key', tone: 'danger', tooltip: lastError }
  } else if (balance !== null) {
    item = {
      text: `HaryAI ${formatUsd(balance)}`,
      tone: balance < 1 ? 'warning' : 'neutral',
      tooltip: `HaryAI balance. Top up at ${DASHBOARD_URL}. Click to refresh.`
    }
  } else {
    item = { text: 'HaryAI', tone: 'neutral', tooltip: `Balance on ${DASHBOARD_URL}. Click to refresh.` }
  }
  try {
    await orca.host.call('statusBar.update', { id: 'balance', ...item })
  } catch (error) {
    orca.log(`status bar: ${(error as Error).message}`)
  }
}

async function refresh(orca: OrcaWorkerApi): Promise<void> {
  if (!apiKey) {
    balance = null
    lastError = null
  } else {
    try {
      balance = await fetchBalance(apiKey)
      lastError = null
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        lastError = 'HaryAI did not accept the saved key. Open the HaryAI panel to replace it.'
      } else {
        // A network blip keeps the last balance instead of alarming the person.
        orca.log(`balance: ${(error as Error).message}`)
      }
    }
  }
  await updateStatusBar(orca)
  orca.panels.post('state.changed', {})
}

export default async function activate(orca: OrcaWorkerApi): Promise<void> {
  config = readConfig((await orca.settings.get()) as Record<string, unknown>)
  apiKey = (await orca.secrets.get(KEY)) || null

  orca.hooks.on('agent.launch.before', (event, next) => {
    const planned = planLaunch(event, config, apiKey)
    if (!planned) return next(event)
    orca.log(`launch: ${event.agent} runs on HaryAI`)
    return next({ ...event, command: planned.command, env: planned.env })
  })

  orca.settings.onDidChange(async () => {
    config = readConfig((await orca.settings.get()) as Record<string, unknown>)
  })

  orca.commands.register('refresh', async () => {
    await refresh(orca)
    if (!apiKey) return 'Add your HaryAI key in the HaryAI panel.'
    return lastError ?? (balance !== null ? `HaryAI balance: ${formatUsd(balance)}` : `Balance not available for this key; see ${DASHBOARD_URL}`)
  })

  orca.panels.handle('state.get', async () => ({
    hasKey: Boolean(apiKey),
    keyHint: hint(apiKey),
    balance,
    error: lastError,
    dashboard: DASHBOARD_URL
  }))

  orca.panels.handle('key.save', async ({ key }) => {
    const value = String(key || '').trim()
    if (!/^[\x21-\x7e]{8,256}$/.test(value)) return { ok: false, error: 'That does not look like a HaryAI key.' }
    let checked: number | null
    try {
      checked = await fetchBalance(value)
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      return { ok: false, error: status === 401 || status === 403 ? 'HaryAI did not accept this key.' : (error as Error).message }
    }
    try {
      await orca.secrets.set(KEY, value)
    } catch (error) {
      return { ok: false, error: `Orca could not store the key: ${(error as Error).message}` }
    }
    apiKey = value
    balance = checked
    lastError = null
    await updateStatusBar(orca)
    orca.panels.post('state.changed', {})
    return { ok: true, error: null }
  })

  orca.panels.handle('key.clear', async () => {
    await orca.secrets.delete(KEY)
    apiKey = null
    balance = null
    lastError = null
    await updateStatusBar(orca)
    orca.panels.post('state.changed', {})
    return { ok: true }
  })

  void refresh(orca).catch(() => {})
  timer = setInterval(() => void refresh(orca).catch(() => {}), POLL_MS)
}

export function deactivate(): void {
  if (timer) clearInterval(timer)
  timer = null
}
