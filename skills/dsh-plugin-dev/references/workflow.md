# DSH 插件适配工作流

## 执行与验收

| 阶段 | 输入与动作 | 留存证据 |
| --- | --- | --- |
| 基线 | 记录插件提交、宿主版本、Node、profile、构建和测试入口 | 一条能复查的版本记录 |
| 归因 | 对比上游 tag、运行时导出与配置，按真实入口定位失效层 | 具体 API、调用顺序或 manifest 差异 |
| 修复 | 补目标回归用例，再修改适配层与兼容约束 | 回归用例、变更和锁文件 |
| 本地检查 | 执行 lint、typecheck、相关集成测试和构建 | 命令、测试数、构建物 |
| 宿主验收 | 隔离 profile 安装发布形式，确认启用及功能；按需要验证用户的 Desktop | 安装形态、宿主版本、功能断言 |
| 检视与交付 | 按权限更新 PR，逐条处理检视并核对远端提交 | 提交 SHA、PR、验证说明和已知限制 |
| npm 发布 | 确认已授权、本地 DSH 验收通过、PR 已合入，按合并提交重建并比对，内容变化时重新验收 | 合并 SHA、版本、归档校验值、注册表标签和下载结果 |

PR 说明写明目标版本与范围、变更影响的模式、能重跑的命令，以及哪些结果来自实际宿主、mock 或单测。涉及失败时记录一个反例和恢复后的首次正常请求。

## 复用 GitHub Actions

工作流面向使用 pnpm 的插件仓库。在项目的 `package.json` 中用 `packageManager` 声明 pnpm 版本，并提供 `pnpm run dsh:compat` 处理自身构建和运行时断言。工作流安装锁定的项目依赖和指定的 DSH npm 包，为脚本提供隔离的 `DSH_HOME`、绝对路径 `DSH_BIN` 和 `DSH_VERSION`。Node 版本需满足目标宿主和插件的要求。

在调用方创建 `.github/workflows/dsh-compat.yml`：

```yaml
name: DSH compatibility
on: [pull_request, workflow_dispatch]
permissions:
  contents: read
jobs:
  compatibility:
    uses: Polaris-Leo/dsh-plugin-dev/.github/workflows/dsh-compatibility.yml@fe05445c2ec0b8241ab753f07ee701a024faf6cb
    with:
      dsh-version: 0.3.0-rc.4
      node-version: 24.22.3
```

若 `package.json` 和 `pnpm-lock.yaml` 在子目录，设置 `project-dir`。验证多个版本时在调用方使用 matrix。示例已固定到历史提交。更新时先审阅工作流，再替换为所需提交的完整 SHA。

调用方的脚本可以用 `"$DSH_BIN" plugin --profile web add "$archive"` 安装归档，以 `"$DSH_BIN" --profile web --dump-config` 核对插件行，最后启动测试宿主或运行项目的集成测试。脚本应在安装、启用或功能断言失败时退出非零。工作流运行的是 npm 版 Web/CLI 路径，需要 Desktop 的行为仍需单独验证。

[可复用工作流源码](https://github.com/Polaris-Leo/dsh-plugin-dev/blob/main/.github/workflows/dsh-compatibility.yml)
