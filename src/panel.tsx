// The HaryAI sidebar panel. It never sees the saved key: the worker keeps it and answers.
import { atom, Button, Callout, Heading, Input, KeyValue, Link, plugin, read, Row, set, Stack, Text, type PanelContext } from 'orca'

type State = Awaited<ReturnType<typeof loadState>>

const state = atom<State | null>(null)
const draft = atom('')
const saving = atom(false)
const message = atom<{ tone: 'success' | 'danger'; text: string } | null>(null)

function loadState() {
  return plugin.request('state.get')
}

async function reload(): Promise<void> {
  set(state, await loadState())
}

async function saveKey(): Promise<void> {
  const key = read(draft).trim()
  if (!key) return
  set(saving, true)
  set(message, null)
  try {
    const answer = await plugin.request('key.save', { key }, { timeoutMs: 30000 })
    if (answer.ok) {
      set(draft, '')
      set(message, { tone: 'success', text: 'Key saved. New Claude Code and Codex agents run on HaryAI.' })
    } else {
      set(message, { tone: 'danger', text: answer.error ?? 'The key was not saved.' })
    }
  } finally {
    set(saving, false)
    await reload()
  }
}

async function clearKey(): Promise<void> {
  await plugin.request('key.clear')
  set(message, null)
  await reload()
}

export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(plugin.on('state.changed', () => void reload()))
  void reload()
}

const usd = (n: number) => `$${n.toFixed(2)}`

function Account({ s }: { s: State }) {
  if (!s.hasKey) {
    return (
      <Stack gap="sm">
        <Text>Paste a HaryAI key. Orca keeps it in its encrypted secrets; it is sent only to the HaryAI API.</Text>
        <Input
          label="HaryAI key"
          type="password"
          placeholder="sk-..."
          value={read(draft)}
          onChange={(v) => set(draft, v)}
          onSubmit={() => void saveKey()}
        />
        <Row gap="xs">
          <Button onPress={() => void saveKey()} disabled={read(saving) || !read(draft).trim()}>
            {read(saving) ? 'Checking…' : 'Save key'}
          </Button>
        </Row>
        <Text muted size="sm">
          Copy a key from your <Link href={s.dashboard}>HaryAI account page</Link>.
        </Text>
      </Stack>
    )
  }
  const items = [
    { label: 'Key', value: s.keyHint ?? '', code: true },
    { label: 'Balance', value: s.balance === null ? '-' : usd(s.balance) }
  ]
  return (
    <Stack gap="sm">
      {s.error ? <Callout tone="danger">{s.error}</Callout> : null}
      <KeyValue items={items} />
      <Row gap="xs">
        <Button variant="ghost" tone="danger" onPress={() => void clearKey()}>
          Remove key
        </Button>
      </Row>
      <Text muted size="sm">
        Top up and see usage on your <Link href={s.dashboard}>HaryAI account page</Link>. Which agents run on HaryAI is under
        Settings, Plugins, HaryAI.
      </Text>
    </Stack>
  )
}

export default function Panel() {
  const s = read(state)
  const note = read(message)
  return (
    <Stack gap="md">
      <Heading>HaryAI</Heading>
      {note ? <Callout tone={note.tone}>{note.text}</Callout> : null}
      {s === null ? <Text muted>Loading…</Text> : <Account s={s} />}
    </Stack>
  )
}
