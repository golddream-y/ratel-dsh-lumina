# Ratel Lumina · Motion Lab

这里收录产品交互和动效原型。它**不随 npm 包发布**，也不依赖客户端登录或插件加载。

## 一个主原型，三类场景

打开[中文主原型](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh)或[英文主原型](https://golddream-y.github.io/ratel-dsh-lumina/?lang=en)。从左侧切换场景，窄屏点顶部的场景名展开导航。可随时点击「English」或「中文」切换语言。复制地址即可分享当前语言的场景。点击明暗切换旁的 GitHub 图标，可在新标签页打开[项目仓库](https://github.com/golddream-y/ratel-dsh-lumina)。

| 分类 | 场景 | 可以试什么 |
| --- | --- | --- |
| 团队协作 | [成员关系](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#team) · [成员分工](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#members) · [任务依赖](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#tasks) | 搜索与两级委派、成员会话、任务阻塞与回传 |
| 会话体验 | [会话状态](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#sessions) · [新会话与发送](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#send) · [思考动效](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#thinking) · [工具执行](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#tools) · [逐字回复](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#reply) | 侧栏提示、主题光绸、发送转场和回复过程 |
| 界面与外观 | [首屏入场](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#entrance) · [面板与浮层](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#surfaces) · [动效设置](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh#settings) | 重播入场、开合面板、比较品牌、强度与渲染质量 |

- 进入[20 名子 Agent 两级委派](https://golddream-y.github.io/ratel-dsh-lumina/?lang=zh&count=20&nested=1#team)，选中一个成员查看委派路径。在「成员分工」点 ↗ 查看示例会话。三个场景共用团队和进度，点「准备」可从没有共享任务时重新演示。
- 在「任务依赖」从「验证结果」追到「导出接口」，可进入负责人的示例会话后返回。先点「模拟回应」，再点「接口完成」，观察下载入口变为可认领。前端认领后可以重开接口，查看联调中的前置变化。
- 在「新会话与发送」中切换两种主题。点进输入框，光绸提亮加速。移开焦点，光绸变淡，继续缓慢流动。按回车或点击发送，可观察转场、思考、工具执行和逐字回复。默认光绸需要 WebGPU，Claude Style 光绸需要 WebGL 2。
- 在「动效设置」调整品牌和渲染档位后回到对应场景。设置只保存在当前页面，刷新恢复默认。可切换明暗或暂停动效，系统减少动态优先。

### 维护与验证

在仓库根目录安装依赖并运行 `node tools/serve-motion.mjs`，打开[本地主原型](http://127.0.0.1:8766/coordination.html)。[发布流程](../../.github/workflows/demo.yml)从主分支构建同一页面，仅将生成的 `index.html` 部署到 GitHub Pages。

主原型入口为 `coordination/main.jsx`，左侧分类与链接在 `coordination/Navigation.jsx` 中维护。页面直接导入客户端效果与组件。执行下列命令即可打包并验证，离线文件生成在 `.local/diagnostics/coordination/index.html`。

```sh
node tools/build-team-atlas.mjs --coordination
node tools/verify-coordination-language.mjs
node tools/verify-coordination.mjs
node tools/verify-coordination-send.mjs
```

浏览器检查使用 Playwright 和 Chrome。可通过 `LUMINA_PLAYWRIGHT_PATH` 指定已有的 Playwright 路径。独立调试与材质试验保留在[开发目录](http://127.0.0.1:8766/index.html)。使用插件打包文件的专项页需先运行 `npm run build`。旧稿保留在 `archive/`，用于对照。

## README 团队工作区

从仓库根目录运行 `npm install` 和 `node tools/serve-motion.mjs`。打开[中文版](http://127.0.0.1:8766/team-board.html)或[英文版](http://127.0.0.1:8766/team-board.html?lang=en)，选中「回归测试」查看分工，点 ↗ 查看示例会话，返回后点「查看全部」。页面直接加载客户端的团队组件和样式，成员数据和会话内容来自本地示例。缩窄窗口可查看单栏布局。

## 会话状态感知

从仓库根目录运行 `node tools/serve-motion.mjs`，打开[会话侧栏](http://127.0.0.1:8766/sidebar-motion.html)。右上角可以切换显示模式，同一批会话保留选中、折叠和草稿。运行光团、星河和选中底板直接加载当前仓库的客户端源码。会话行模拟 DSH 侧栏的布局，所有请求和对话均为本地示例。

- **看状态。** 启用状态提示后，待审批为琥珀金圆角菱形，待回答和计划待审为两个朝向的蓝紫光团，异常为珊瑚红圆角三角形，未读为较小的翡翠绿光团。折叠 `report-center` 可查看工作区汇总。
- **看动效。** 待审批从四角聚光，待回答与计划待审沿不同方向翻卷，异常在三个角之间传光，未读有缓慢流转的余辉。只有运行中带星河。用「演示状态」切换，能额外看到状态变化时的一次提醒。关闭「会话状态动效」后可对比静态轮廓。
- **看切回。** 点「模拟切回」，第一次有两条新请求，只有首条可见的新请求轻亮。再选中草稿中的几个字，点一次「模拟切回」，检查光标和选区是否保留。真实切换应用不会改写示例数据。
- **看收尾。** 在「实现报表导出」中点「模拟完成」，观察星河收回。用「演示状态」直接改为空闲或执行异常时不播放成功效果。「演示设置」可分别关闭提示和动效。

本轮只演示[需求稿](../product/1.4-会话状态感知与光绸交互.md)中的侧栏部分。五种光团与客户端共用绘制代码，原型中的状态来源、折叠和返回由本地示例模拟。旧版面板和侧栏实验保存在[原型存档](archive/sidebar-motion-2026-10.html)。

## 当前新会话预览

`particle-stroke.html` 加载实际插件构建。先运行 `npm run build`，再运行 `node tools/serve-motion.mjs`，打开 <http://127.0.0.1:8766/particle-stroke.html>。支持重播、三档节奏、聚合中改变宽度，以及主动画完成后的辅助控件 Echo 入场；系统减少动态直接显示内容。该页必须使用这个服务，普通静态服务不提供实际构建与 React 路径。

## 历史动效与对照

| 页面 | 内容 |
| --- | --- |
| `archive/compose-entrance.html` | 已替代的 A＋C 联动设计：新字点亮、柔光入场，支持手动输入与减少动态 |
| `archive/pulse.html` | 旧版存档：0.88 缩放 + 520ms 光环 + 卡片柔光 |
| `archive/typing.html` | 旧版存档：逐键柔光；当前基线为输入常亮 360ms |
| `archive/dissolve.html` | 文字消解与合成的早期选型 |
| `archive/mist.html` | 候选模式：红色雾气飘过 |
| `archive/ghost.html` | 旧版存档：圆润小幽灵三种形态 |
| `archive/glow.html` | 参考：文字辉光 / 流光四种做法 |

原型页尽量复用正式实现的 CSS keyframes、时长和缓动；差异只在于用静态 mock DOM 代替客户端真实 DOM。
最终验收仍以 desktop 客户端重启后的真实行为为准。

动效素材（只读参考、不引入）见 [动效素材库](../reference/动效素材库.md)。

## 页面丝带流光

运行 `npm run build` 与 `node tools/serve-motion.mjs`，打开 <http://127.0.0.1:8766/silk-ribbon.html>。页面使用实际插件构建，可检查聚焦显现、失焦淡出和窗口尺寸变化；原型不发送消息。

- [WebGPU 静态材质样板](http://127.0.0.1:8766/archive/silk-material.html)：与客户端共用渲染内核，默认定格，时间滑块和播放用于比较折面与反光。服务由 `node tools/serve-motion.mjs` 启动。

编辑 `assets/motion/silk-study.svg` 后执行 `npm run gen:silk`，不要直接修改生成的 TypeScript 资产。

- [静态 SVG 美术样板](http://127.0.0.1:8766/archive/silk-art.html)：查看当前美术稿及 README 参考。

`archive/silk-material.html` 与客户端共用 SVG 纹理和 WebGPU 网格渲染；主高光来自 SVG。旧参数曲面实验、上一版对照资产与入口已清理，历史方案可从 Git 查询。

## 发送反馈

[按钮与流光](http://127.0.0.1:8766/send-feedback.html)使用实际 bundle，提供仅按钮、水滴、流光和主题配色对照，可点击发送或 Enter 提交，Shift+Enter 换行。消息仅在本地 fixture 中显示，不发送请求。

缩放回归：启动本地服务后执行 `node tools/verify-viewport-scale.mjs`，可通过 `LUMINA_PLAYWRIGHT_PATH` 指定已有 Playwright 路径。脚本用实际 bundle 检查 html/body 的 67%–150% 连续比例变化、GPU 裁切对齐、顶部排除区和按钮弧光圆心。

## 水滴近景样板

[融合与剥离](http://127.0.0.1:8766/liquid-study.html)直接复用正式 liquid renderer，提供慢放/正常速度、暂停、重播、时间滑块及深浅底对照。水体近景约1.8倍，用于检查材质与连接颈；当前水滴已本地安装并定版，近景放大仅供对照；新增流光模式见下方独立原型。


## 流光发送

[从输入到消息](http://127.0.0.1:8766/flow-study.html)共用正式 flow renderer，提供实际尺寸、慢放、重播、时间拖动与深浅底对照，不发送请求。默认模式为流光，已有保存的模式选择保持不变。正常档600 ms；验证脚本 `node tools/verify-flow.mjs` 使用实际 bundle 核对流动、消息交接和清理。


首次发送回归：`node tools/verify-first-send.mjs` 检查居中输入框归位、文字同步、重新挂载和取消恢复。可用 `LUMINA_EVIDENCE_DIR` 指向 `.local/diagnostics/`，诊断输出不入库。普通静态发送预览不代表已覆盖首次布局迁移。
