# 版本适配与故障定位

## 先确定三个版本

1. **用户现场**。执行目标 CLI 的 `--version`，记录路径、来源、Node、profile。macOS 已有 Desktop 时，可以检查 `/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh`。PATH 中的 CLI 和应用内置 CLI 可能不同。
2. **上游**。若用户询问更新，实时查看 [DeepSeek Harness Releases](https://github.com/deepseek-ai/deepseek-harness/releases) 和官方 npm 注册表，区分 latest、next、预发布、主分支和用户指定版本。查对应 tag 的变更、类型和打包后的实现。可从[上游开发文档](https://github.com/deepseek-ai/deepseek-harness/tree/master/docs/user/develop/basic)定位章节，再切换到对应版本。
3. **插件**。查真实包名、latest 和当前项目 manifest，必要时下载归档与目标提交比较。默认分支名称、npm 标签和本地工作树可能不同。

```sh
npm view @deepseek-ai/dsh dist-tags versions --json --registry=https://registry.npmjs.org/
npm view "$PKG@latest" version dist-tags engines peerDependencies dist.integrity --json --registry=https://registry.npmjs.org/
```

## 判定是否需要改动

沿变更接口搜索真实调用点。逐项检查导出、方法签名、上下文、事件次序、服务可见性、权限、预设、数据结构、客户端入口和清理钩子。将结果标为已兼容、需要修正、可选增强或证据不足。上游新增功能不一定要在插件内重新实现。

- 先区分宿主拒绝加载和运行时接口不兼容。同步检查 `engines.dsh`、所有实际使用的 DSH peer、Node 约束、开发依赖、锁文件、测试脚本中的版本断言和 README。
- 遇到 peer 版本告警，分别核实发布归档的声明、目标 profile 中插件实际解析的版本和测试引擎所用版本。锁文件里可能同时存在多个版本。先检查构建产物或打包器元数据。依赖若已内联，顺着打包输入定位实际版本。仅对保留为外部模块且允许导出 package.json 的依赖，才可用 `createRequire(插件入口绝对路径)('zod/package.json').version` 核实 Node 的解析结果。宿主若另有模块映射，继续核对实际加载来源。
- 放宽精确声明前先用原范围复现，验证最低支持版和告警版本的真实调用，再测新范围的正反边界。同步锁文件和归档声明。例如 Zod `~4.6.6` 接受 4.6.6 和 4.6.7，排除 4.6.5 和 4.7.0。该例只适用于已验证的接口，不能直接推广到其他依赖。
- SemVer 默认会特别处理预发布。例如 `<0.3.0-0` 排除了 `0.3.0-rc.3`。曾实测的示例范围 `>=0.3.0-rc.1 <0.4.0-0` 包含 0.3.0 的 rc.1 至 rc.4 与之后的 0.3.x 正式版，排除 0.4.0 的预发布。不要把它理解为包含后续所有预发布，也不要直接照搬。用项目的 semver 工具验证边界、反例和目标版本，再让实际宿主安装确认。
- 扩大范围时，对最早支持版、最新目标和关键变更点分别验证。有少量明确目标时逐版跑。只为某版本固定的测试依赖可以保持精确版本。运行时兼容声明和实际测过的版本需分列说明。
- 公共 API 不能满足需求时，将内部桥接放在单独模块，记录依赖的版本、接口特征、回退和移除条件。应用前检查方法、属性描述符和已有包装。卸载后恢复原描述符，防止重复包装。遇到无法保障的硬性限制时明确拒绝操作。

## 从症状定位

| 现象 | 先核实 |
| --- | --- |
| 本地链接能用，用户安装后失效 | 发布包文件清单、exports、构建是否过期、用户安装的实际版本 |
| 安装成功但无功能 | bundle patch 是否合入、行名与 ID、后置覆盖、注入依赖、服务生命周期 |
| 主进程正常但插件页空白 | client manifest、模块加载、slot 和客户端错误、RPC 编解码、表单服务 |
| 列出工具但不能调用 | 当前步骤是否已捕获快照、下一次模型请求、原生与 PTC 路径、宿主权限 |
| 刷新后仍使用旧状态 | 检查变更提交与回滚顺序，失败重试应早于下一次快照捕获 |
| 预览和运行不同 | 目标模型、继承顺序、实际输出预留、原生预算回退、最终适配器派发 |
| 测试操作被遮挡 | 区分首次启动说明、权限提示和插件错误。仅处理测试环境已知的普通引导，不绕过授权 |
| npm 报成功但用户仍看到旧版 | 对比发布响应、版本端点、dist-tags 和实际下载。同步期间避免重复发布 |
