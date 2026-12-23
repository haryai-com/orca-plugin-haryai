// Generated from HaryAI's site source by haryai-geo/build/orca-plugin-haryai.mts; don't edit.
// Model ids here are the defaults HaryAI's own setups use; any id from https://api.haryai.com/v1/models works.

/** The HaryAI API. */
export const BASE_URL = "https://api.haryai.com"
/** Where a buyer gets a key, tops up and sees usage. */
export const DASHBOARD_URL = "https://haryai.com/en/dashboard"
/** The variable a key travels in to agents that read it from the environment (Codex here). */
export const KEY_ENV = "HARYAI_API_KEY"

/** Claude Code: the variable that carries the key, and everything else it gets. */
export const CLAUDE_KEY_VAR = "ANTHROPIC_AUTH_TOKEN"
export const CLAUDE_ENV: ReadonlyArray<readonly [string, string]> = [
  ["ANTHROPIC_BASE_URL", "https://api.haryai.com"],
  ["ANTHROPIC_MODEL", "deepseek-flash[1m]"],
  ["ANTHROPIC_DEFAULT_OPUS_MODEL", "MiniMax-M4[1m]"],
  ["ANTHROPIC_DEFAULT_FABLE_MODEL", "deepseek-flash[1m]"],
  ["ANTHROPIC_DEFAULT_SONNET_MODEL", "deepseek-flash[1m]"],
  ["ANTHROPIC_DEFAULT_HAIKU_MODEL", "deepseek-flash"],
  ["CLAUDE_CODE_SUBAGENT_MODEL", "deepseek-flash"],
  ["CLAUDE_CODE_EFFORT_LEVEL", "max"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "786432"],
  ["CLAUDE_CODE_DISABLE_ARTIFACT", "1"],
]

/** Codex: the provider id, its settings as `-c` overrides, and the model when none is given. */
export const CODEX_PROVIDER = "haryai"
export const CODEX_OVERRIDES: ReadonlyArray<readonly [string, string]> = [
  ["forced_login_method", "api"],
  ["model_reasoning_effort", "high"],
  ["model_providers.haryai.name", "HaryAI"],
  ["model_providers.haryai.base_url", "https://api.haryai.com/v1"],
  ["model_providers.haryai.wire_api", "responses"],
  ["model_providers.haryai.env_key", "HARYAI_API_KEY"],
  ["model_providers.haryai.model_catalog_url", "https://api.haryai.com/v1/models"],
  ["features.image_generation", "false"],
  ["memories.extract_model", "deepseek-flash"],
  ["memories.consolidation_model", "deepseek-flash"],
]
export const CODEX_DEFAULT_MODEL = "deepseek-flash"
