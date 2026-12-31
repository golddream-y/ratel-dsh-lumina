<picture>
  <source media="(prefers-reduced-motion: no-preference)" srcset="assets/readme/hero-en-team.gif">
  <img src="assets/readme/hero-en-team.webp" width="100%" alt="Ratel Lumina. See what matters as it happens. Glass ribbons branch out from the lead agent to four teammates.">
</picture>

# Ratel Lumina

English · [中文](README.zh.md) &nbsp; | &nbsp; [Live demo](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en) · [Install and update](#install-and-update) · [Settings](#settings) · [Changelog](CHANGELOG.md)

[![npm package](assets/brand/npm-package.svg)](https://www.npmjs.com/package/@ratel-works/dsh-lumina) [![MIT license](assets/brand/license-mit.svg)](LICENSE)

**Ratel Lumina is a developer experience suite for AI coding environments.**

Follow your agents alongside the main chat in [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) and spot sessions that need your input. A little light follows along as you type, send messages and switch sessions.

Available on desktop, web and PWA. The demos use Lumina’s components with sample data.

## See what each agent is working on

As the CSV export team grows from 4 to 20 subagents, the ribbons spread out into a map. To find out who assigned the regression tests, search by name or assignment and select a teammate to trace the work back up the branch.

<p align="center">
  <picture>
    <source media="(max-width: 480px) and (prefers-reduced-motion: no-preference)" srcset="assets/readme/team-mobile-en.gif">
    <source media="(max-width: 480px)" srcset="assets/readme/team-mobile-en.webp">
    <source media="(prefers-reduced-motion: no-preference)" srcset="assets/readme/team-en.gif">
    <img src="assets/readme/team-en.webp" width="620" alt="A team map showing how work flows through several levels of delegation across 20 subagents.">
  </picture>
</p>

Open **Start → Agent team** in the right sidebar. Select ↗ next to a member to open their chat. With teamwork enabled in DSH, expand a shared task to see its owner, prerequisites and dependent tasks.

## Know where to pick up

The report is still exporting, but access to the test environment needs your approval. The sidebar flags the session that needs your input.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="assets/readme/status-en.gif">
    <img src="assets/readme/status-en.webp" width="300" alt="Exporting is in progress. Three sessions await approval, an answer and a plan review. A test run failed and the updated guide is unread.">
  </picture>
</p>

A blue and coral orb with a trail of light marks an active session. Labels flag approvals, questions and plan reviews. A red triangle marks an unseen error. A green orb marks unread results from a finished turn.

## Make development more fun

Open a [new chat](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#send) in the default DSH theme or Claude Style and a faint ribbon drifts across the page. Focus the composer and the ribbon brightens and picks up speed. In Claude Style, a warm highlight also sweeps along it once. Click away and the ribbon dims and slows again.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="assets/readme/silk-en.gif">
    <img src="assets/readme/silk-en.webp" width="600" alt="An ice-blue and coral glass ribbon unfolds beneath the focused new-chat composer.">
  </picture>
</p>

Press Enter or click Send and a streak of light travels from the composer to your message. A soft arc lights up the button. If the composer moves down on the first send, the button gives a brief glint instead. You can keep the button feedback even with send transitions off.

While you wait for a reply, the thinking indicator shows **Flow** by default. Choose **Pearl** or **Use theme** under **Conversation & page → Thinking indicator**. When Claude Style is active, Lumina keeps the theme’s branding and composer styling.

Choose your colors, motion intensity and send transition. Lumina leaves models, requests and message content unchanged. DSH still handles approvals, messages and stopping tasks.

## Try it in your browser

The demo uses sample data and works without a DSH account. The controls are in Chinese.

- **Team collaboration** · [Team map](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#team) · [Assignments](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#members) · [Task dependencies](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#tasks)
- **Conversations** · [Session states](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#sessions) · [New chat and sending](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#send) · [Thinking indicator](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#thinking) · [Tool calls](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#tools) · [Streaming replies](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#reply)
- **Appearance and motion** · [New chat entrance](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#entrance) · [Panels and overlays](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#surfaces) · [Motion settings](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en#settings)

<details>
<summary>Run the demo locally</summary>

Run these commands from the repository root, then open the [local demo](http://127.0.0.1:8766/coordination.html).

```sh
npm install
node tools/serve-motion.mjs
```

</details>

## Install and update

Search for `ratel-dsh-lumina` in the DeepSeek Harness plugin store and select **Install** or **Update**. **Fully quit and reopen the client afterward.**

<details>
<summary>Install or update from the command line</summary>

Just after a release, DSH’s package manager may pick an older build even with `@latest`. Check the current npm release and the DSH versions it supports first.

```sh
npm view @ratel-works/dsh-lumina@latest version engines.dsh --registry=https://registry.npmjs.org/
```

If your DSH version is compatible, quit the client and replace `<version>` with the release number above. For web and PWA, replace `desktop` with `web`. If the installer enforces a waiting period for new releases, retry after it ends.

```sh
dsh plugin --profile desktop add "@ratel-works/dsh-lumina@<version>"
```

</details>

## Settings

Open **Settings → Lumina** in DSH. Changes take effect without restarting.

- **Team workspace** is on by default. In **Smart** mode, the first local subagent or shared task opens the workspace if the sidebar is free. If you’re typing or using another tool, you’ll just see a hint. You can also choose **Manual** or **Always**.
- **Team animations** can be turned off while assignments, statuses and dependencies stay visible. Lumina respects the system’s reduced-motion setting.
- **Performance and quality** profiles include **Smooth**, **Balanced** (default), **Crisp** and **Ultra**. Hover or focus a profile to see its frame rate limit, resolution and detail settings.
- **Appearance** lets you choose the accent color and sidebar logo independently. Pair the blue whale, red whale or animated Lumina ring with classic blue or coral red.

## Support

This is a plugin I built for myself, released in the open. The whole point is to make tedious development a little more fun. If you find it useful too, you can buy me a coffee.

- [Afdian](https://afdian.com/a/golddream) — WeChat Pay or Alipay
- [Ko-fi](https://ko-fi.com/golddream_y) — PayPal, card

## Documentation and development

[Changelog](CHANGELOG.md) · [Interaction prototypes](docs/demo/README.md) · [Implementation status](docs/product/功能实现状态.md) · [Publishing and listing](docs/engineering/发布.md)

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

The project uses the [MIT license](LICENSE). DeepSeek marks belong to their respective rights holders. The MIT license does not grant rights to use those marks. See [third-party notices](THIRD_PARTY_NOTICES.md) for sources and additional license terms.
