![Ratel Lumina 流光 — 让开发，有趣一点。DeepSeek Harness 动效创意示意图。](assets/readme/hero-zh-CN-optical-motion.gif)

# Ratel Lumina · 流光

[English](README.md) · 中文

[![npm package](assets/brand/npm-package.svg)](https://www.npmjs.com/package/@ratel-works/dsh-lumina) [![License: MIT](https://img.shields.io/badge/License-MIT-0969da?style=flat-square)](LICENSE)

**让重要的变化，恰好被看见。让开发变得更有趣。**

Ratel Lumina 是为 AI 开发环境打造的开发体验增强套件。在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 桌面端和 Web / PWA 客户端，装一个插件，就能在主对话旁查看 Agent 团队的分工和进度，也能按自己的习惯调整界面动效。

## 看清 Agent 团队在忙什么

在主会话打开右栏 **「开始 → Agent 团队」**。已有本地子智能体或已开启团队协作时，也可以点会话标题栏的「团队」。

- **谁在运行？** 主 Agent 外圈和通往运行中成员的光绸亮起。下方默认显示全部分工，点选成员可筛选，再点一次恢复全部。
- **任务卡在哪里？** 开启 DSH「智能体团队协作」后，展开共享任务就能查看负责人、未完成的前置任务和受影响的后续任务。
- **想看执行细节？** 从成员分工进入对应的原生会话。团队工作区只展示 DSH 已提供的信息，审批、发送和停止操作仍在 DSH 中完成。

## 让日常操作更有趣

侧栏的光团标出正在运行的会话。新会话中，光绸沿输入框展开。点击发送，流光跟随文字进入对话。配色、动效强度和发送转场都可调整，Lumina 不修改模型、请求或消息内容。

## 安装与更新

支持 DSH 0.3 和 0.4 系列，均从 rc.1 起。使用 DSH 0.4 时，请安装 Lumina **1.3.1 或更高版本**。

先安装 DeepSeek Harness，然后在插件商店搜索 **`ratel-dsh-lumina`**（作者 golddream-y）安装。

也可以用命令行安装到指定 profile：

```sh
dsh plugin --profile <profile> add @ratel-works/dsh-lumina
```

将 `<profile>` 替换为实际使用的配置名称：桌面端通常为 `desktop`，Web / PWA 通常为 `web`。

**更新插件后，完整退出并重新打开客户端**，才能加载新的插件代码。通过命令行更新时，重新执行安装命令即可。

## 设置

打开 DSH 设置中的 **Lumina / 流光** 页面，调整偏好无需重启。

- **团队工作区**默认开启。智能模式下，首个本地子智能体加入或首项共享任务出现时，右栏空闲才会自动展开。正在输入或使用其他工具时只提示。也可选择「手动」或「始终」。
- **团队动效**可以单独关闭，分工、状态和依赖仍然可见。系统启用「减少动态效果」时，Lumina 自动减少或停用动画。
- **画质与性能**提供「流畅优先」「均衡」「清晰优先」「极致」四档，默认均衡。悬停或用键盘聚焦档位按钮可查看绘制频率、清晰度和细节参数。

## 赞助

这是我给自己做的插件，顺手开源。初衷就是让枯燥的开发有趣一点。如果你也觉得好用，可以请我喝杯咖啡：

- [爱发电](https://afdian.com/a/golddream) —— 微信支付、支付宝
- [Ko-fi](https://ko-fi.com/golddream_y) —— PayPal、银行卡

## 文档与开发

- [更新记录](CHANGELOG.md)：各版本的功能、优化与修复。
- [动效演示](docs/demo/README.md)：交互探索与设计原型，不代表全部已作为客户端效果发布。
- [功能实现状态](docs/product/功能实现状态.md)：已发布功能、验证范围与后续计划。
- [发布与收录](docs/engineering/发布.md)：npm 发布流程和插件列表条目。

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

项目采用 MIT 许可。第三方代码的来源及附加许可条款见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

DeepSeek 标识归其各自权利人所有。本项目不主张这些标识的所有权，MIT 许可不代表授予品牌使用权。详见[第三方声明](THIRD_PARTY_NOTICES.md)。
