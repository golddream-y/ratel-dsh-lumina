<picture>
  <source media="(prefers-reduced-motion: no-preference)" srcset="assets/readme/hero-zh-CN-team.gif">
  <img src="assets/readme/hero-zh-CN-team.webp" width="100%" alt="Ratel Lumina · 流光。让重要的变化，恰好被看见。玻璃光绸从主 Agent 分流，连接四位成员。">
</picture>

# Ratel Lumina · 流光

[English](README.md) · 中文 &nbsp; | &nbsp; [在线体验](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh) · [安装与更新](#安装与更新) · [设置](#设置) · [更新记录](CHANGELOG.md)

[![npm 软件包](assets/brand/npm-package.svg)](https://www.npmjs.com/package/@ratel-works/dsh-lumina) [![MIT 许可](assets/brand/license-mit.svg)](LICENSE)

**Ratel Lumina 是为 AI 开发环境打造的开发体验增强套件。**

在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 里，你可以边聊边看每个 Agent 的进度，一眼找到等你回应的会话。输入、发送、切换会话时，流光也会跟着你的操作变化。

支持桌面端和 Web / PWA。以下动图使用插件和示例数据录制。

## 看清每个 Agent 在忙什么

一起做报表导出的子 Agent 从 4 个增加到 20 个，光带随之展开成协作图谱。想知道谁把回归测试交给了谁？搜成员名或分工，选中成员就能沿着分支往回看。

<p align="center">
  <picture>
    <source media="(max-width: 480px) and (prefers-reduced-motion: no-preference)" srcset="assets/readme/team-mobile-zh-CN.gif">
    <source media="(max-width: 480px)" srcset="assets/readme/team-mobile-zh-CN.webp">
    <source media="(prefers-reduced-motion: no-preference)" srcset="assets/readme/team-zh-CN.gif">
    <img src="assets/readme/team-zh-CN.webp" width="620" alt="团队协作图谱展示 20 个子 Agent 的分工和多级委派关系。">
  </picture>
</p>

从右栏「开始 → Agent 团队」打开工作区。点成员旁的 ↗ 进入对应会话。开启 DSH「智能体团队协作」后，还能展开共享任务，查看负责人和前后依赖。

## 回到 DSH，先看哪条会话？

报表还在生成，测试环境的访问申请正等你批准。侧栏会标出需要你回应的会话。

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="assets/readme/status-zh-CN.gif">
    <img src="assets/readme/status-zh-CN.webp" width="300" alt="会话侧栏示例。报表导出运行中，测试权限待审批，接口字段待回答，导出方案待评审，回归测试异常，使用说明已更新未读。">
  </picture>
</p>

蓝红光团和星河表示正在运行。待审批、待回答和计划待审都有文字提示。红色三角表示未查看的异常，绿色光团表示本轮结束后有新内容未读。

## 让开发变得更有趣

在 DSH 默认主题和 Claude Style 下，打开[新会话](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#send)就能看到一抹缓慢流动的光绸。点进输入框，光绸变亮、加速。使用 Claude Style 时，还会有一道暖光沿绸面掠过。移开焦点，光绸又恢复轻缓的节奏。

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="assets/readme/silk-zh-CN.gif">
    <img src="assets/readme/silk-zh-CN.webp" width="600" alt="新会话输入框获得焦点，冰蓝与珊瑚色的玻璃光绸从左下向右上展开。">
  </picture>
</p>

按回车或点击发送，一缕细光从输入框掠入消息，按钮边缘亮起一道弧光。如果首条消息发出时输入框向下移动，按钮只在原位轻轻一亮。你可以单独关闭发送转场，保留按钮反馈。

等待回复时，思考图标默认显示「心流」。在「会话与页面 → 思考动效」中，也可以选择「凝光」或「跟随宿主」。启用 Claude Style 时，Lumina 会保留主题的品牌和输入框样式。

配色、动效强度和发送转场都可以单独调整。Lumina 不修改模型、请求或消息内容。审批、发消息和停止任务仍由 DSH 处理。

## 在线体验

原型使用示例数据，无需登录 DSH。

- **团队协作** · [成员关系](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#team) · [成员分工](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#members) · [任务依赖](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#tasks)
- **会话体验** · [会话状态](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#sessions) · [新会话与发送](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#send) · [思考动效](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#thinking) · [工具执行](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#tools) · [逐字回复](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#reply)
- **界面与外观** · [首屏入场](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#entrance) · [面板与浮层](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#surfaces) · [动效设置](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#settings)

<details>
<summary>在本地运行原型</summary>

在仓库根目录运行以下命令，然后打开[本地原型](http://127.0.0.1:8766/coordination.html)。

```sh
npm install
node tools/serve-motion.mjs
```

</details>

## 安装与更新

在 DeepSeek Harness 的插件商店搜索 `ratel-dsh-lumina`，选择「安装」或「更新」。**完成后请完整退出并重新打开客户端。**

<details>
<summary>用命令行安装或更新</summary>

新版本刚发布时，DSH 的包管理器可能会选中较早的版本，即使写了 `@latest` 也一样。先查 npm 上的正式版和适用的 DSH 版本范围。

```sh
npm view @ratel-works/dsh-lumina@latest version engines.dsh --registry=https://registry.npmjs.org/
```

确认兼容后，退出客户端，把下面的 `<version>` 换成查到的版本号。Web / PWA 用户将 `desktop` 换成 `web`。如果安装器要求等待新版本通过发布等待期，请到期后再试。

```sh
dsh plugin --profile desktop add "@ratel-works/dsh-lumina@<version>"
```

</details>

## 设置

打开 DSH「设置 → 流光」，调整偏好无需重启。

- **团队工作区**默认开启。智能模式下，首个本地子智能体加入或首项共享任务出现时，右栏空闲才会自动展开。正在输入或使用其他工具时只提示。也可选择「手动」或「始终」。
- **团队动效**可以单独关闭，分工、状态和依赖仍然可见。Lumina 也会遵循系统的「减少动态效果」偏好。
- **画质与性能**提供「流畅优先」「均衡」「清晰优先」「极致」四档，默认均衡。悬停或用键盘聚焦档位按钮可查看帧率上限、清晰度和细节参数。
- **品牌外观**可分别设置配色和左上角标识。蓝鲸、红鲸、动态流光环都可以搭配经典蓝或珊瑚红。

## 赞助

这是我给自己做的插件，顺手开源。初衷就是让枯燥的开发有趣一点。如果你也觉得好用，可以请我喝杯咖啡。

- [爱发电](https://afdian.com/a/golddream) —— 微信支付、支付宝
- [Ko-fi](https://ko-fi.com/golddream_y) —— PayPal、银行卡

## 文档与开发

[更新记录](CHANGELOG.md) · [交互原型](docs/demo/README.md) · [功能实现状态](docs/product/功能实现状态.md) · [发布与收录](docs/engineering/发布.md)

<details>
<summary>本地开发</summary>

```sh
npm install
npm run typecheck
npm run build
npm test
npm run install:local -- web
```

</details>

## 许可

项目采用 [MIT 许可](LICENSE)。DeepSeek 标识归各自权利人所有，MIT 许可不授予这些标识的使用权。第三方代码来源及附加条款见[第三方声明](THIRD_PARTY_NOTICES.md)。
