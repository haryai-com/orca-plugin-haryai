# HaryAI 的 Orca 插件

给 [Orca](https://orca.dev) 用的 [HaryAI](https://haryai.com/zh?utm_source=orca&utm_medium=plugin&utm_campaign=orca-plugin-haryai) 插件。HaryAI 是超创、AI 导演和独立开发者的模型超市：对话、视频、图片和音频模型都比官方价便宜，从同一个余额里扣费。

English: [README.md](README.md).

## 它做什么

- **Claude Code 走 HaryAI。** Orca 在终端里启动 Claude Code 时，插件设置 `ANTHROPIC_BASE_URL`、你的 key 和 HaryAI 的模型配置，跟 HaryAI 自己的 Claude Code 设置一样。
- **Codex 走 HaryAI。** Orca 启动 Codex 时，插件用 `-c` 参数把这一次运行的模型提供方设为 HaryAI，key 放在 `HARYAI_API_KEY` 环境变量里。不会改你的 `~/.codex/config.toml`。
- **每个智能体都能做视频、图片和音频。** 插件把 HaryAI 的 MCP 服务器（`https://haryai.com/api/mcp`）加进 Orca 的 MCP 服务器列表，Orca 启动的每个智能体都能调用。Orca 会在浏览器里登录一次。
- **状态栏显示余额。** 每 10 分钟刷新一次，点一下也会刷新；低于 1 美元时变成提醒色。

每个智能体都可以在 Orca 的 设置 → 插件 → HaryAI 里单独关掉。比如 Claude Code 继续用你自己的 Claude 订阅，Codex 子任务走 HaryAI。没保存 key，或者你自己已经设置了 `ANTHROPIC_BASE_URL`（Claude Code）、`model_provider` 或 `--oss`（Codex）时，插件也不会改动这次启动。

## 模型和价格

不另选模型时，Claude Code 各个槽位和 Codex 用的模型。价格以美元计，截至 2026-12-20，DeepSeek 按高峰时段价格。

| 槽位 | 模型 | 输入，每百万 tokens | 输出，每百万 tokens | 比官方价便宜 |
|---|---|---|---|---|
| 主模型和 Sonnet | DeepSeek V4.1 Flash 1214 (`deepseek-v4.1-flash-1214`) | $0.18 (官方 $0.3) | $0.72 (官方 $1.2) | 40% |
| Opus | MiniMax M4 (`MiniMax-M4`) | $0.704 (官方 $0.8) | $2.728 (官方 $3.1) | 12% |
| Haiku 和子代理 | DeepSeek V4.1 Flash 1017 (`deepseek-flash`) | $0.135 (官方 $0.3) | $0.54 (官方 $1.2) | 55% |
| Codex 默认 | DeepSeek V4.1 Flash 1017 (`deepseek-flash`) | $0.135 (官方 $0.3) | $0.54 (官方 $1.2) | 55% |

想让某个子任务用别的模型，在 Orca 里传它的 id（`orca agent launch` 或 `orca orchestration worker-start` 的 `--model <id>`）。所有模型和价格见[价格页](https://haryai.com/zh/pricing?utm_source=orca&utm_medium=plugin&utm_campaign=orca-plugin-haryai)，也可以请求 `https://api.haryai.com/v1/models`。

## 安装

1. 在终端里运行下面的命令。插件上架 Orca 插件列表后，也可以在列表里安装：

   ```sh
   orca plugin install haryai-com/orca-plugin-haryai
   ```

   Orca 会列出插件需要的权限（它自己的后台进程、加密保存的 key 和设置），请你确认。
2. 在 [HaryAI 账户页](https://haryai.com/zh/dashboard?utm_source=orca&utm_medium=plugin&utm_campaign=orca-plugin-haryai)复制一个 key。新账户验证邮箱后会送试用余额。
3. 打开右侧边栏的 **HaryAI** 面板，粘贴 key，点 **Save key**。插件会先向 HaryAI 核对这个 key，再保存。
4. 在 设置 → MCP 服务器 的 From plugins 下面，登录 **haryai**。
5. 照常在 Orca 里启动 Claude Code 或 Codex。

## 设置

| 设置 | 默认 |
|---|---|
| Claude Code runs on HaryAI（Claude Code 走 HaryAI） | 开 |
| Codex runs on HaryAI（Codex 走 HaryAI） | 开 |

## 限制

- Orca 的 `agent.launch.before` 钩子只管终端里的启动：新标签页、新建工作区、命令行、自动化和编排子任务。Orca 的聊天视图和恢复的会话不经过它。这两种情况请自己在 设置 → Agents → Claude Code → Environment 里填写这些变量：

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

  Codex 用同样的提供方，写成一条命令是：

  ```sh
  HARYAI_API_KEY=<your HaryAI key> codex -c model_provider=haryai -c forced_login_method=api -c model_reasoning_effort=high -c model_providers.haryai.name=HaryAI -c model_providers.haryai.base_url=https://api.haryai.com/v1 -c model_providers.haryai.wire_api=responses -c model_providers.haryai.env_key=HARYAI_API_KEY -c model_providers.haryai.model_catalog_url=https://api.haryai.com/v1/models -c features.image_generation=false -c memories.extract_model=deepseek-flash -c memories.consolidation_model=deepseek-flash -m deepseek-flash
  ```

- 状态栏只在 Orca 桌面版里显示，网页客户端里没有。
- Orca 用系统的密钥存储加密保存 key（macOS 钥匙串、Windows 凭据管理器，Linux 上需要 GNOME Keyring 这类 Secret Service）。

## 隐私

key 只会作为 `Authorization` 请求头发给 `https://api.haryai.com`，以及放进插件启动的智能体的环境变量里。插件只调用 HaryAI 的 API（余额和 API 状态），不做任何统计。

## 许可证

MIT
