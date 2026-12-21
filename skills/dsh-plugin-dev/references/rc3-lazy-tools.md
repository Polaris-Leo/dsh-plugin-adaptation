# 案例 · dsh-lazy-tools 适配 DSH 0.3.0-rc.3

[rc.3 发行说明](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.3)对应这一历史案例。后续版本的回归见[实战案例](cases.md)。这次迁移从 0.2.x 的工具接口切到 0.3.0-rc.3 的宿主注册表。下面的取舍服务于延迟工具插件。其他插件先定位自身依赖的接口和生命周期。

## 迁移中的关键变化

- **原生模式**从选中的根注册表获取模型可直接调用的工具。**PTC 模式**通常只直接声明 `run_code`，工具作为程序绑定由 SDK 暴露。只从原生声明读取目录会漏掉 PTC 绑定。
- **Chat**可以由根注册表限制为特定工具，甚至排除发现工具。缺少发现入口时继续遵守宿主的 allowlist，避免把仍可用的能力一起隐藏。
- **MCP**有自己的按需加载器。已经加载到 agent 自身作用域的工具在 DSH 的继承限制之外，保留可调用状态。应使用语义识别加载器，因为实际工具名可能带哈希。
- **捕获时点**在 prompt assembly 之前。工具激活从下一模型步骤生效。用真实 `ToolStep` 检查当前步骤、下一步骤及 PTC 的子调用。
- **失败恢复**必须持有最后一次生效的限制。读取候选目录失败、替换失败和初始化失败都需要明确状态，并在捕获前重试。只比较两个空签名会漏掉初始化失败。

## 如何验收

本次把 rc.3 内部桥接集中到独立模块，将包的兼容范围钉在该版本。原生测试覆盖 agent 隔离、宿主白名单和作用域内的 MCP 工具。PTC 测试让固定的 fixture 程序通过真实 `run_code` 派发并检查工具返回值。故障用例在读取和替换限制时注入一次失败，验证旧限制以及恢复后的首次模型请求。

本次在 Desktop 配置通过自带 CLI 链接安装，在隔离配置中用相同的已安装运行时验证启动和客户端清单。又对安装路径指向的构建产物运行功能用例。实际账号模型调用不在这组验证内。

- [原始适配 PR](https://github.com/Polaris-Leo/dsh-lazy-tools/pull/1)
- [修复刷新与捕获顺序的提交](https://github.com/Polaris-Leo/dsh-lazy-tools/commit/026e81da57163a64587ccf93a2fd3d9d7717c13c)
- [rc.3 的 AgentLoop 调用顺序](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.3/packages/core/agent-loop/src/agent.ts)
