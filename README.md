![Ratel Lumina — Make development more fun. A concept illustration of subtle motion for DeepSeek Harness.](assets/readme/hero-en-optical-motion.gif)

# Ratel Lumina

English · [中文](README.zh.md)

[![npm package](assets/brand/npm-package.svg)](https://www.npmjs.com/package/@ratel-works/dsh-lumina) [![License: MIT](https://img.shields.io/badge/License-MIT-0969da?style=flat-square)](LICENSE)

**Make important changes easy to spot. Make development more fun.**

Ratel Lumina is a developer experience suite for AI development environments. One plugin brings an agent team workspace and customizable motion to [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) on desktop, web and PWA.

## See what your agents are working on

In the main chat, open **Start → Agent team** in the right sidebar. When the session has local subagents or teamwork is enabled, you can also select **Team** in the chat header.

- **Who’s active?** A halo around the lead agent and flowing ribbons highlight active branches. See all assignments by default. Select a member to filter the list, then select them again to clear the filter.
- **What’s blocked?** With teamwork enabled in DSH, expand a shared task to see its owner, unfinished prerequisites and the tasks that depend on it.
- **Need more detail?** Open a member’s chat from their assignment. The workspace shows information from DSH. Approvals, messages and stop controls stay in the native interface.

## Bring motion to everyday actions

Glowing orbs mark running sessions in the sidebar. A glass ribbon unfolds around the composer in a new chat. When you send a message, a streak of light follows it into the conversation. Choose your colors, motion intensity and send transition. Lumina leaves models, requests and message content unchanged.

## Install and update

Lumina supports DSH 0.3 and 0.4, starting with rc.1 of each series. For DSH 0.4, install **Lumina 1.3.1 or later**.

Install DeepSeek Harness first, then search for **`ratel-dsh-lumina`** (author golddream-y) in the plugin store.

You can also install from the command line:

```sh
dsh plugin --profile <profile> add @ratel-works/dsh-lumina
```

Replace `<profile>` with the profile you use: typically `desktop` for the desktop client or `web` for Web / PWA.

**After updating the plugin, fully quit and reopen the client** to load the new code. To update from the command line, run the installation command again.

## Settings

Open **Lumina / 流光** in DSH settings. Changes take effect without restarting.

- **Team workspace** is on by default. In **Smart** mode, the first local subagent or shared task opens the workspace if the sidebar is free. If you’re typing or using another tool, you’ll just see a hint. You can also choose **Manual** or **Always**.
- **Team animations** can be turned off while assignments, statuses and dependencies stay visible. Lumina also respects the system’s reduced-motion setting.
- **Performance and quality** profiles include **Smooth**, **Balanced** (default), **Crisp** and **Ultra**. Hover or focus a profile to see its frame rate limit, resolution and detail settings.

## Support

This is a plugin I built for myself, released in the open. The whole point is to make tedious development a little more fun. If you find it useful too, you can buy me a coffee:

- [Afdian](https://afdian.com/a/golddream) — WeChat Pay or Alipay
- [Ko-fi](https://ko-fi.com/golddream_y) — PayPal, card

## Documentation and development

- [Changelog](CHANGELOG.md): features, improvements and fixes in each release.
- [Motion demos](docs/demo/README.md): interaction studies and design prototypes; these are not all shipped client effects.
- [Implementation status](docs/product/功能实现状态.md): shipped features, verification scope and future work.
- [Publishing and listing](docs/engineering/发布.md): npm releases and plugin-list submissions.

<details>
<summary>Local development</summary>

```sh
npm install
npm run typecheck
npm run build
npm test
npm run install:local -- web
```

</details>

## License

The project uses the MIT license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party sources and additional license terms.

DeepSeek marks belong to their respective rights holders. This project does not claim ownership of those marks or grant brand usage rights under its MIT license. See [third-party notices](THIRD_PARTY_NOTICES.md).
