# HaryAI for Orca

An [Orca](https://orca.dev) plugin for [HaryAI](https://haryai.com/en?utm_source=orca&utm_medium=plugin&utm_campaign=orca-plugin-haryai), the model store for builders, AI filmmakers and dreamers. It sells chat, video, image and audio models at a discount off their official prices, paid from one balance.

中文说明见 [README.zh-CN.md](README.zh-CN.md)。

## What it does

- **Claude Code on HaryAI.** When Orca starts Claude Code in a terminal, the plugin sets `ANTHROPIC_BASE_URL`, your key and HaryAI's model settings, the same ones HaryAI's own Claude Code setup uses.
- **Codex on HaryAI.** When Orca starts Codex, the plugin adds HaryAI as the model provider for that run with `-c` overrides and puts your key in `HARYAI_API_KEY`. Your `~/.codex/config.toml` is not changed.
- **Video, images and audio for every agent.** The plugin adds HaryAI's MCP server (`https://haryai.com/api/mcp`) to Orca's MCP servers, so every agent Orca starts can make videos, images and audio. Orca signs in to it once in your browser.
- **Balance in the status bar.** Refreshed every 10 minutes and when you click it. It turns into a warning under $1.

Each agent can be switched off on its own in Orca's Settings → Plugins → HaryAI, for example to keep Claude Code on your Claude subscription while Codex workers run on HaryAI. A launch is also left alone when no key is saved, or when you already set `ANTHROPIC_BASE_URL` (Claude Code) or a `model_provider` / `--oss` (Codex) yourself.

## Models and prices

What each Claude Code slot and Codex run on unless you pick another model. Prices in US dollars as of 2026-12-20, peak rates for DeepSeek.

| Slot | Model | Input, per 1M tokens | Output, per 1M tokens | Off the official price |
|---|---|---|---|---|
| Main and Sonnet | DeepSeek V4.1 Flash 1214 (`deepseek-v4.1-flash-1214`) | $0.18 (official $0.3) | $0.72 (official $1.2) | 40% |
| Opus | MiniMax M4 (`MiniMax-M4`) | $0.704 (official $0.8) | $2.728 (official $3.1) | 12% |
| Haiku and subagents | DeepSeek V4.1 Flash 1017 (`deepseek-flash`) | $0.135 (official $0.3) | $0.54 (official $1.2) | 55% |
| Codex default | DeepSeek V4.1 Flash 1017 (`deepseek-flash`) | $0.135 (official $0.3) | $0.54 (official $1.2) | 55% |

To run a worker on another model, give Orca its id (`--model <id>` on `orca agent launch` or `orca orchestration worker-start`). Every model and its price is on the [pricing page](https://haryai.com/en/pricing?utm_source=orca&utm_medium=plugin&utm_campaign=orca-plugin-haryai) and at `https://api.haryai.com/v1/models`.

## Install

1. From a terminal, or from Orca's plugin list once it is listed there:

   ```sh
   orca plugin install haryai-com/orca-plugin-haryai
   ```

   Orca shows what the plugin needs (its own worker, its own encrypted secret and settings) and asks you to approve it.
2. Copy a key from your [HaryAI account page](https://haryai.com/en/dashboard?utm_source=orca&utm_medium=plugin&utm_campaign=orca-plugin-haryai). New accounts get a trial balance after email verification.
3. Open the **HaryAI** panel in the right sidebar, paste the key and press **Save key**. The plugin checks it with HaryAI before storing it.
4. In Settings → MCP servers, sign in to **haryai** under From plugins.
5. Start Claude Code or Codex from Orca as usual.

## Settings

| Setting | Default |
|---|---|
| Claude Code runs on HaryAI | on |
| Codex runs on HaryAI | on |

## Limits

- Orca's `agent.launch.before` hook covers terminal launches (new tabs, workspace creation, the CLI, automations and orchestration workers). Orca's Chat view and restored sessions are not covered. For those, set the variables yourself in Settings → Agents → Claude Code → Environment:

  ```
  ANTHROPIC_AUTH_TOKEN=<your HaryAI key>
  ANTHROPIC_BASE_URL=https://api.haryai.com
  ANTHROPIC_MODEL=deepseek-v4.1-flash-1214[1m]
  ANTHROPIC_DEFAULT_OPUS_MODEL=MiniMax-M4[1m]
  ANTHROPIC_DEFAULT_SONNET_MODEL=deepseek-v4.1-flash-1214[1m]
  ANTHROPIC_DEFAULT_HAIKU_MODEL=deepseek-flash
  CLAUDE_CODE_SUBAGENT_MODEL=deepseek-flash
  CLAUDE_CODE_EFFORT_LEVEL=max
  CLAUDE_CODE_AUTO_COMPACT_WINDOW=786432
  CLAUDE_CODE_DISABLE_ARTIFACT=1
  ```

  For Codex, the same provider as one command:

  ```sh
  HARYAI_API_KEY=<your HaryAI key> codex -c model_provider=haryai -c forced_login_method=api -c model_reasoning_effort=high -c model_providers.haryai.name=HaryAI -c model_providers.haryai.base_url=https://api.haryai.com/v1 -c model_providers.haryai.wire_api=responses -c model_providers.haryai.env_key=HARYAI_API_KEY -c model_providers.haryai.model_catalog_url=https://api.haryai.com/v1/models -c features.image_generation=false -c memories.extract_model=deepseek-flash -c memories.consolidation_model=deepseek-flash -m deepseek-flash
  ```

- The status bar item shows in the Orca desktop app, not the web client.
- Orca keeps the key in its encrypted secrets, which need the system key store (Keychain, Credential Manager, or a Secret Service such as GNOME Keyring on Linux).

## Privacy

The key never leaves your machine except as the `Authorization` header to `https://api.haryai.com`, and in the environment of the agents it starts. The plugin calls only the HaryAI API (balance and the API's status). No analytics.

## License

MIT
