# 主原型共享场景和设置

## Decision

产品演示统一从 `docs/demo/coordination/main.jsx` 进入，场景名称、分组和地址在 `Navigation.jsx` 一处维护。团队视图共用成员、委派层级和阶段。主页面保存临时偏好，只挂载当前场景，切换时释放场景内的监听和绘制。需要与旧实现对比的独立样例保留在开发目录。

## Alternatives considered

按功能列出独立页面便于单独调试，跨页比较时却会重置设置。把每个页面嵌入主原型还要同步多份偏好和动画时钟。直接复用客户端组件和效果安装函数，可以在同一个示例里验证从发送到回复的全过程，也能离线演示。

## Evidence

`tools/verify-coordination.mjs` 覆盖宽窄屏导航、任务负责人定位、设置联动、场景清理与减少动态。`tools/verify-coordination-send.mjs` 在独立页和内嵌预览中验证发送转场、按钮反馈、暂停和恢复。
