# Ratel Lumina · Motion Lab

这里收录产品交互和动效原型。它**不随 npm 包发布**，也不依赖客户端登录或插件加载。

## 主原型与目录

在仓库根目录安装依赖后运行 `node tools/serve-motion.mjs`。打开[原型目录](http://127.0.0.1:8766/)或直接进入[主原型](http://127.0.0.1:8766/coordination.html)。载入实际插件的页面需先运行 `npm run build`。

| 入口 | 评审内容 | 源码 |
| --- | --- | --- |
| [团队协作](http://127.0.0.1:8766/coordination.html#team) | 默认打开。成员关系用图谱展示委派、等待和回传。任务依赖展示空状态和共享任务 | [协作演示](coordination/main.jsx) |
| [新会话与发送](http://127.0.0.1:8766/coordination.html#send) | 在 Claude Style 和 DSH 默认外观之间切换，试用页面光绸、发送流光和按钮弧光 | [发送演示](coordination/SendPreview.jsx) |
| [思考动效](http://127.0.0.1:8766/coordination.html#thinking) | 在 DSH 默认与 Claude Style 示意外观中对比心流和凝光 | [思考动效](coordination/main.jsx) |

- 在「团队协作 → 成员关系」切换 3、4、5、20、50、150 个子 Agent，或逐个调整人数。用「两级委派」查看子 Agent 再派发，搜索姓名或分工，在结果中定位成员并聚焦分支。成员详情下方可以沿委派路径回看对应节点。
- 点「模拟回应」观察解除阻塞和结果回传，或播放全程。权限请求和回传事件为示例。需要检查高密度布局时，可直达 [20 人两级委派](http://127.0.0.1:8766/coordination.html?count=20&nested=1#team)。
- 在「团队协作 → 任务依赖」打开「演示场景」，对比「暂无共享任务」和「首项任务到达」。用「接口完成」查看解除依赖后的变化。
- 在「新会话与发送」先看 Claude Style 的暖色光绸，点输入框让它持续流动。切到 DSH 默认后，聚焦输入框查看蓝红玻璃光绸。按回车或点击发送，随后可填入示例继续发送，或点「新会话」重看首发。选择「仅按钮」可单独对比弧光。示例只在本页运行，动效使用客户端源码。默认光绸需要 WebGPU，Claude Style 光绸需要 WebGL 2。
- 在「思考动效」优先查看对话中的实际大小，放大图用于检查材质。

### 后续怎么维护

- 日常评审更新同一份主原型，沿用原地址。用 `node tools/build-team-atlas.mjs --coordination` 生成离线单页，随后运行 `node tools/verify-coordination-send.mjs` 检查新会话与发送。可用 `LUMINA_PLAYWRIGHT_PATH` 指定已有的 Playwright 路径，用 `LUMINA_COORDINATION_URL` 指向原型地址。旧方案源码归入 `archive/`，旧预览可从历史版本打开。
- [独立图谱早期稿](http://127.0.0.1:8766/archive/team-atlas.html)保留窄栏、状态压力和布局回归场景。可运行 `node tools/verify-team-atlas.mjs` 检查。开发时也可独立打开[团队工作区示例](http://127.0.0.1:8766/team-workspace.html)，对照自动展开和成员新增。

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
