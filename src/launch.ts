// Pure launch logic: given the agent Orca is about to start, the plugin's settings and the
// person's key, answer the command and env the agent should start with, or null to leave it.
// No host calls here, so it stays fast inside the 2 s hook budget and is easy to test.
import { CLAUDE_ENV, CLAUDE_KEY_VAR, CODEX_DEFAULT_MODEL, CODEX_OVERRIDES, CODEX_PROVIDER, KEY_ENV } from './haryai.generated'

export type LaunchConfig = { claudeCode: boolean; codex: boolean }

export type LaunchEvent = {
  agent: string
  command: string
  env: Record<string, string>
}

export const DEFAULTS: LaunchConfig = { claudeCode: true, codex: true }

export function readConfig(settings: Record<string, unknown>): LaunchConfig {
  const bool = (key: keyof LaunchConfig) => (typeof settings[key] === 'boolean' ? (settings[key] as boolean) : DEFAULTS[key])
  return { claudeCode: bool('claudeCode'), codex: bool('codex') }
}

/** The agent's executable name from its launch command, lowercased, without path or .exe. */
function programOf(command: string): string {
  const first = command.trim().split(/\s+/)[0] ?? ''
  return first.replace(/^["']|["']$/g, '').split(/[\\/]/).pop()!.replace(/\.(exe|cmd)$/i, '').toLowerCase()
}

function kindOf(event: LaunchEvent): 'claude' | 'codex' | null {
  const agent = (event.agent || '').toLowerCase()
  const program = programOf(event.command)
  if (agent === 'claude' || program === 'claude') return 'claude'
  if (agent === 'codex' || program === 'codex') return 'codex'
  return null
}

/** True when the person already pointed this agent somewhere else themselves. */
function alreadyConfigured(event: LaunchEvent, kind: 'claude' | 'codex'): boolean {
  if (kind === 'claude') return Boolean(event.env.ANTHROPIC_BASE_URL)
  return /(^|\s)(-c|--config)\s+["']?model_provider\s*=/.test(event.command) || /(^|\s)--oss(\s|$)/.test(event.command)
}

/** Codex flags: HaryAI as the model provider for this run only, as `-c` overrides. Values have
 *  no spaces or quotes, so the command reads the same in every shell. */
export function codexFlags(command: string): string {
  const flags = [`-c model_provider=${CODEX_PROVIDER}`, ...CODEX_OVERRIDES.map(([key, value]) => `-c ${key}=${value}`)]
  if (!/(^|\s)(-m|--model)(\s|=)/.test(command)) flags.push(`-m ${CODEX_DEFAULT_MODEL}`)
  return flags.join(' ')
}

export function planLaunch(event: LaunchEvent, config: LaunchConfig, key: string | null): LaunchEvent | null {
  if (!key) return null
  const kind = kindOf(event)
  if (!kind || alreadyConfigured(event, kind)) return null

  if (kind === 'claude' && config.claudeCode) {
    return { ...event, env: { ...event.env, ...Object.fromEntries(CLAUDE_ENV), [CLAUDE_KEY_VAR]: key } }
  }
  if (kind === 'codex' && config.codex) {
    return { ...event, command: insertAfterProgram(event.command, codexFlags(event.command)), env: { ...event.env, [KEY_ENV]: key } }
  }
  return null
}

/** Puts flags right after the executable, so they land before any prompt argument. */
function insertAfterProgram(command: string, flags: string): string {
  const match = /^(\s*(?:"[^"]*"|'[^']*'|\S+))(.*)$/s.exec(command)
  if (!match) return `${command} ${flags}`
  return `${match[1]} ${flags}${match[2]}`
}
