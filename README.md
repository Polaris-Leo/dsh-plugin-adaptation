# DSH Plugin Adaptation Toolkit

面向 DeepSeek Harness 插件维护者的适配工具包。用同一份 Skill 和手册排查版本不兼容、迁移宿主接口、验证安装与运行，以及整理可复查的 PR。

| 内容 | 用途 |
| --- | --- |
| [DSH 适配手册](plugins/dsh-plugin-adaptation/skills/dsh-plugin-adaptation/references/adaptation-guide.md) | 查阅 manifest、工具作用域、客户端入口、会话数据和发布注意事项 |
| [DSH 适配工作流](plugins/dsh-plugin-adaptation/skills/dsh-plugin-adaptation/references/workflow.md) | 从版本调查和回归用例走到真实宿主验收 |
| [DSH 适配 Skill](plugins/dsh-plugin-adaptation/skills/dsh-plugin-adaptation/SKILL.md) | 让支持 Agent Skills 的助手按需执行适配流程 |
| [GitHub Actions 工作流](.github/workflows/dsh-compatibility.yml) | 在调用方 CI 安装指定版本 DSH，并执行插件自己的 `dsh:compat` |
| [rc.3 迁移案例](plugins/dsh-plugin-adaptation/skills/dsh-plugin-adaptation/references/rc3-lazy-tools.md) | 复查 dsh-lazy-tools 的原生、PTC、Chat、MCP 和失败恢复 |

## 在 Codex 使用

```bash
codex plugin marketplace add Polaris-Leo/dsh-plugin-adaptation --ref v0.1.1
```

在 ChatGPT Desktop 的 Plugins Directory 里，从 **DSH Adaptation Toolkit** 安装 **DSH Plugin Adaptation**。支持插件安装的 Codex CLI 也可运行 `codex plugin add dsh-plugin-adaptation@dsh-adaptation-toolkit`。打开插件项目后，可显式使用 `$dsh-plugin-adaptation`。例如：

> 用 $dsh-plugin-adaptation 把这个插件适配到 DSH 0.3.0-rc.3。验证 Web 安装和原生工具调用。

可下载 [Codex 插件 ZIP](https://github.com/Polaris-Leo/dsh-plugin-adaptation/releases/download/v0.1.1/dsh-plugin-adaptation-0.1.1.zip) 作为本地插件来源。把解压后包含 `plugin.json` 的目录添加到本地 marketplace，再从插件目录启用。[OpenAI 插件打包和安装说明](https://developers.openai.com/plugins/build/plugins)

## 在 DSH 使用

从 [v0.1.1 下载 DSH 安装包](https://github.com/Polaris-Leo/dsh-plugin-adaptation/releases/download/v0.1.1/nakiripolaris-dsh-plugin-adaptation-0.1.1.tgz)，也可用下方打包脚本从当前 checkout 生成归档。

| Bundle 版本 | DSH 宿主兼容范围 |
| --- | --- |
| 0.1.1 | `>=0.3.0-rc.1 <0.4.0-0`，包含 0.3.0 的候选版本和 0.3.x 正式版本 |
| 0.1.0 | `0.3.0-rc.3` |

兼容性矩阵在 rc.1 至 rc.4 上验证 bundle 安装、Web 启动、Skill 注册和工作流资源读取。

```bash
dsh plugin --profile web add /absolute/path/to/nakiripolaris-dsh-plugin-adaptation-0.1.1.tgz
```

重启对应 profile，再让助手调用 `dsh-plugin-adaptation`。Desktop 使用应用自带的 CLI 和 `--profile desktop`，安装前正常退出 Desktop。Skill 指导也可用于其他 DSH 版本的适配。只使用 Skill 文件时，可以将完整的 `skills/dsh-plugin-adaptation/` 目录复制到支持 Agent Skills 的项目技能目录。DSH 的项目级入口包括 `.dsh/skills/` 和 `.agents/skills/`。[DSH 发布指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)

## 本地验证与打包

```bash
node --test
./scripts/package.sh ./dist
```

打包生成 Codex ZIP 和 DSH npm tarball。两者都包含同一份 Skill、手册、工作流说明及可复用工作流源码。GitHub Actions 调用方配置见[工作流接入说明](plugins/dsh-plugin-adaptation/skills/dsh-plugin-adaptation/references/workflow.md)。

MIT 许可。
