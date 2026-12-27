# DSH 兼容核查

Ratel Lumina 是宿主 DSH 的**增强层**，它的能力全部来自宿主：槽位、注入服务、DOM 钩子、CSS 变量。DSH 每次升级都可能改动其中任何一项，而插件不会因为钩子消失而报错——它只会**安静地不生效**。

这个目录把「我们依赖宿主的什么」变成一份可执行的清单，每次升级逐条核对。

## 当前核查范围

先检查插件声明的 `engines.dsh` 是否接受待测版本，同时检查 DSH peer 与它是否一致。版本不匹配时，DSH 在加载插件前就会跳过整个包，即使全部接口标识仍然存在。使用 `--asar` 时读取对应应用的 `Info.plist`，避免拿另一份安装的版本做判断。

支持 0.3 和 0.4 系列，各自从 rc.1 起。新增兼容范围时用隔离的 DSH 配置检查 `--dump-config` 是否包含 `ui-lumina`，再进入 Web 客户端验证入口。

### 0.4.0-rc.1 验证

2026-12-27 使用相同的隔离配置做了加载对照。DSH 在合并插件前因 `engines.dsh` 跳过 1.3.0，换成 1.3.1 候选包后出现 `ui-lumina`。[版本与 66 项接口核查](reports/0.4.0-rc.1.md)通过。DSH Web 中打开了流光设置和团队工作区，使用本地模拟模型验证了三名子智能体加入、成员筛选、恢复全部和打开原生成员会话。未重启用户的桌面客户端。

### 0.3 版本记录

2026-12-27 在 DSH `0.3.0-rc.5` 上核查了 [66 项依赖](reports/0.3.0-rc.5.md)，必需 33 项、可选 33 项均命中。1.3.0 新增团队工作区的 16 个检查项，覆盖右栏、会话入口、成员与任务数据、主输入框和请求卡片。若宿主没有提供所需服务，团队工作区不加载，其他效果和设置仍可用。接口标识核查与[联调范围](../Agent团队能力矩阵.md)分开记录。

### 历史基线

2026-12-15 对本机 DSH `0.3.0-rc.2` 执行只读核查，**50 项依赖全部命中**（必需 33 项，可选 17 项，缺失 0）。脚本检查的是已安装程序中的依赖名称、钩子和 token 标识，不证明动态挂载、渲染顺序或实际画面一定正确；完整验收仍使用受控页面与原生客户端。

同轮把构建期 `@deepseek-ai/dsh-client-*` 类型包从 `0.2.2-rc.3` 对齐到 `0.3.0-rc.2`，`@deepseek-ai/cordis` 升到 4.2.0，React 及其类型包对齐 19；`tsc --noEmit`、构建与 138 项测试均通过，客户端 bundle 仍只 require `react` 与 `react/jsx-runtime`。`@deepseek-ai/dsh-client-ui-primitives` 不再被解析，代码已不引用它（品牌美术改为包内生成）。

### 安装这些类型包要指定版本

`@deepseek-ai/dsh-client-*` 在 npm 上的 **`latest` 是占位版本 `0.0.1-rc.1`**，真实版本挂在 `next` 标签下。裸写包名（或 `@latest`）会装到占位包，类型全错。必须显式锁定精确版本，或使用 `@next`：

```bash
pnpm add -D @deepseek-ai/dsh-client-ui-slots@0.3.0-rc.2
```

## 目录结构

```text
docs/engineering/dsh-compat/
  README.md           本文件
  manifest.json       依赖清单（唯一事实源，脚本读取它）
  reports/            每次核查的报告，按版本命名
tools/check-dsh-compat.mjs   核查脚本
```

放在 `docs/engineering/` 是因为它首先是**人读的参考**（谁改插件都能查"我碰的这个钩子还成立吗"），报告按版本留档；脚本放在 `tools/`，与 `verify-hooks.mjs`、`verify-send-transfer.mjs` 一致。

## 什么时候跑

1. **每次 DSH 升级后**（rc 或正式版），升级完先跑一次，再重启客户端看观感；
2. 准备发版前；
3. 改动了 `src/client/adapter/targets.ts`、`inject` 列表、`occupySlot` 调用、或新增 CSS 变量依赖之后。

## 怎么跑

```bash
npm run check:dsh          # 核查 + 写报告 + 回写清单的 verified 段
npm run check:dsh:json     # 机器可读，不落盘
node tools/check-dsh-compat.mjs --dry-run          # 只看结果
node tools/check-dsh-compat.mjs --asar /path/to/app.asar
```

退出码为 1 表示版本不匹配、版本无法确认、DSH peer 声明不一致或必需依赖缺失。

## 输出

- 终端：宿主版本与插件声明、逐条 `✓ / ✗ / —`、命中次数、构建期依赖漂移；
- 报告：`reports/<版本>.md`，包含明细表、漂移对照、后续动作；
- 回写：`manifest.json` 的 `verified.version / checkedAt / missing`。

## 判定与修复

| 结果 | 含义 | 处理 |
| --- | --- | --- |
| ✓ 必需 | 名字仍在 asar 中 | 通过 |
| ✗ 必需 | 钩子/槽位/服务/变量改名或删除 | 在 `targets.ts`、`inject`、`occupySlot` 或样式里换成新值，再跑一次 |
| — 可选 | 可选项缺失 | 不阻断，但要在报告里确认降级表现是否可接受 |

修复步骤：

1. 在客户端里找到新版本的对应钩子（DevTools 或 `grep -ao` 搜 asar）；
2. 改代码里的常量，**同步改 `manifest.json` 的条目**（pattern 或 regex）；
3. 再跑一次核查，把报告一起提交。

## 维护清单的规则

- **新增依赖必须加条目**：新增一个 `data-*` 钩子、槽位、注入服务或 `--dsw-*` 变量时，同一条提交里补 `manifest.json`；
- **删除依赖时删条目**，不要留下永远为真的空检查；
- 每条必须写 `usedBy`（哪些效果依赖）和 `why`（为什么依赖，坏了会怎样）；
- `required: false` 只用于"缺了能降级"的项；不确定就写 `true`，宁可误报；
- 清单是**声明**，不是推断：不要用自动扫描生成条目，人工确认后再加。

## 已知局限

- 只验证**名字存在**，不验证**行为不变**（同一个钩子可能换了语义）——所以核查通过后仍要重启客户端做一次视觉/交互抽查；
- 文本匹配对压缩、动态拼接的名字可能误判（例如 `data-state":"ongoing"` 用 regex 覆盖几种写法）；
- 不覆盖宿主内部状态机（例如提交确认时序），那部分只能靠受控页面与真实客户端验证。
