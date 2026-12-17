---
name: dsh-plugin-adaptation
description: Adapt a DeepSeek Harness (DSH) plugin to a specified DSH release, diagnose compatibility failures, or verify plugin installation and runtime behavior across profiles.
---

# DSH 插件适配

完成目标版本上的可安装构建，并用真实宿主或明确标注的替代环境验证功能。开始时确认目标 DSH 版本、插件 checkout、使用的 profile 和本次验收范围。需要发布或推送时沿用用户给出的授权。

1. **固定证据。** 从目标宿主取得 `dsh --version`，读取对应发布说明、tag 和实际安装包的导出。核对宿主的 Node 版本、插件的 `engines.dsh`、peer 依赖和锁文件。预发布 SemVer 要用目标运行时验证。
2. **定位变更层。** 追踪真实入口到加载、执行和持久化。配置能安装时仍要检查 bundle 是否启用。工具类插件分别确认原生声明、PTC 绑定和派发、Chat 白名单与 MCP 的加载边界。根据插件功能选取相关层。
3. **先写能暴露回归的验证。** 对照真实调用顺序。跨一步生效的操作验证当前快照和下一步，刷新失败验证旧状态、新状态及重试点。保留宿主权限和作用域边界。
4. **最小修改。** 优先公开接口。若目标版本缺少接口，把内部桥接集中到单独模块、固定已验证的兼容范围，并注明移除桥接的条件。
5. **验证发布产物。** 先运行项目检查，再用现场对应版本的 CLI 在隔离 profile 安装实际目录或 tarball，确认 bundle 启用、宿主启动和入口可用。涉及桌面安装时，先确认用户授权及当前运行状态，使用已安装应用的自带 CLI。使用本地 fixture 或已获授权的真实服务验证功能。
6. **记录结果。** 写明版本、构建物、覆盖的行为、验证环境和剩余限制。用户要求创建或更新 PR 时，再提交、推送并复查相关检视。

按需读取以下材料。

- [适配手册](references/adaptation-guide.md)说明安装、组合、运行时与发布常见问题。
- [执行工作流](references/workflow.md)提供步骤、验收表和 GitHub Actions 接入方法。
- [rc.3 案例](references/rc3-lazy-tools.md)记录工具快照、PTC、Chat、MCP 与失败恢复的具体做法。
