# dsh-plugin-dev

用一个 [Agent Skill](skills/dsh-plugin-dev/SKILL.md) 开发和适配 DeepSeek Harness 插件，验证实际安装包，并把经过验证的经验留给下一次优化。

## 安装与迁移

[下载 ZIP](https://github.com/Polaris-Leo/dsh-plugin-dev/archive/refs/heads/main.zip) 解压，或克隆仓库。选择下表中的一个位置，放入完整的 [skills/dsh-plugin-dev](skills/dsh-plugin-dev) 目录，保留 `references/`、`scripts/` 和 `agents/`。重新打开项目。无需注册运行时插件或安装 npm 包。

| 使用范围 | 安装后的文件 |
| --- | --- |
| 当前项目，DSH 和 Codex 共用 | `.agents/skills/dsh-plugin-dev/SKILL.md` |
| 当前 DSH 项目 | `.dsh/skills/dsh-plugin-dev/SKILL.md` |
| 当前用户的 DSH 项目 | `$DSH_HOME/skills/dsh-plugin-dev/SKILL.md`，默认位于 `~/.dsh/skills/` |
| 当前用户的 Codex 项目 | `~/.agents/skills/dsh-plugin-dev/SKILL.md`，本机 Codex CLI 0.179.0-alpha.5.1 也实测可发现 `~/.codex/skills/dsh-plugin-dev/SKILL.md`，二选一 |

从 `dsh-plugin-adaptation` 迁移时，先备份有自定义修改的旧目录，确认新入口可用后停用旧插件或移出旧 Skill。已有 Git 克隆可用 `git remote set-url origin https://github.com/Polaris-Leo/dsh-plugin-dev.git` 更新地址。调用可复用工作流的项目请同步更新仓库名，参见[接入示例](skills/dsh-plugin-dev/references/workflow.md)。

## 使用

在 DSH 标准模式中输入 `/dsh-plugin-dev`，或在 Codex 中提及 `$dsh-plugin-dev`。例如可以这样提出请求。

> 检查插件是否适配本机 DSH。用独立 Web profile 验证安装、工具搜索和下一步调用，仅报告兼容性问题。

> 优化插件设置页，切换预览模型时保留草稿和保存范围。用本地 DSH 验证，并把新增的回归经验写回 Skill。

- [开发指南](skills/dsh-plugin-dev/references/development.md)涵盖 Cordis 服务、工具、配置、会话和 Web/Desktop 页面。
- [适配指南](skills/dsh-plugin-dev/references/compatibility.md)涵盖上游版本、npm 归档、预发布范围和接口变更。
- [自动压缩与 Lazy Tools](skills/dsh-plugin-dev/references/cases.md)以及 [rc.3 迁移案例](skills/dsh-plugin-dev/references/rc3-lazy-tools.md)给出可复现的测试条件。
- [验收与发布](skills/dsh-plugin-dev/references/release.md)说明如何使用隔离验证脚本。发布插件需有明确授权、本地 DSH 功能验证通过、对应 PR 已合入默认分支，再核对重建归档。

## 持续更新经验

使用这个 Skill 的 Agent 在开始时查[经验表](skills/dsh-plugin-dev/references/lessons.md)，每次优化完成后按[回写流程](skills/dsh-plugin-dev/references/continuous-improvement.md)复盘。新结论要有适用版本、可复现条件、做法和验证依据。遇到重复结论就复用或修订原条目。

建议让各项目共用同一份可写的本地仓库源码。若使用独立副本，回写只会影响该副本。可在插件项目的 `AGENTS.md` 加入以下约定。

> 处理 DSH 插件开发、优化、修复或适配时使用 $dsh-plugin-dev。交付前复盘并回写已验证的新经验，说明新增、修订或跳过原因。只读检查不写入。

记录脚本只更新本地 Markdown 文件，不监听其他项目，也不联网。从仓库根目录用 Node.js 24 执行 `node --test`，CI 还会用多版 DSH 实测 Skill 的发现、调用和资源读取。

自动同步需要可写的 Git 克隆。使用 ZIP 或独立副本时，在个人指令中指定目标 Skill 仓库、对应的本地克隆和授权操作。获得完整授权后，Agent 会检查本次对整个 Skill 的新增与修改，将本次差异同步到该克隆，单独提交、验证、推送、创建或更新 PR，检查通过后合入默认分支并报告结果。没有变更就跳过。未授予同步权限时只更新本地。此流程不授权发布插件或 npm 包。

[MIT 许可](LICENSE)
