# dsh-plugin-dev

用一个 [Agent Skill](skills/dsh-plugin-dev/SKILL.md) 开发和适配 DeepSeek Harness 插件，验证实际安装包，可选在本机积累经过验证的经验。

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

> 优化插件设置页，切换预览模型时保留草稿和保存范围。用本地 DSH 验证。

- [开发指南](skills/dsh-plugin-dev/references/development.md)涵盖 Cordis 服务、工具、配置、会话和 Web/Desktop 页面。
- [适配指南](skills/dsh-plugin-dev/references/compatibility.md)涵盖上游版本、npm 归档、预发布范围和接口变更。
- [自动压缩与 Lazy Tools](skills/dsh-plugin-dev/references/cases.md)以及 [rc.3 迁移案例](skills/dsh-plugin-dev/references/rc3-lazy-tools.md)给出可复现的测试条件。
- [验收与发布](skills/dsh-plugin-dev/references/release.md)说明如何使用隔离验证脚本。发布插件需有明确授权、本地 DSH 功能验证通过、对应 PR 已合入默认分支，再核对重建归档。

## 自进化与 PR 同步可选，默认关闭

直接下载、克隆或安装即可使用[已有经验](skills/dsh-plugin-dev/references/lessons.md)。无需修改 Skill 或向上游提交 PR/MR。维护者的本机偏好不会随仓库分发。

在仓库根目录运行以下命令之一。独立安装时可进入 Skill 目录，将脚本路径改为 `scripts/record-lesson.mjs`。

| 用途 | 命令 |
| --- | --- |
| 查看当前模式 | `node skills/dsh-plugin-dev/scripts/record-lesson.mjs --mode` |
| 不优化 Skill，也不提交修改 | `node skills/dsh-plugin-dev/scripts/record-lesson.mjs --mode off` |
| 只在本地积累经验，不提交修改 | `node skills/dsh-plugin-dev/scripts/record-lesson.mjs --mode local` |
| 本地回写并按授权同步 | `node skills/dsh-plugin-dev/scripts/record-lesson.mjs --mode pr` |

使用 Git 技能管理器 0.1.7 及以上版本时，可在已安装的 dsh-plugin-dev 下直接选择自进化模式。独立的 [git-skill-settings.json](skills/dsh-plugin-dev/git-skill-settings.json) 声明控件，参见[通用接入规范](skills/dsh-plugin-dev/references/git-skill-settings.md)。其他工具无需解析该文件。托管模式只影响对应配置，兼容升级保留选项。本地补充经验单独保存，可用记录脚本的 `--lessons-path` 查找。

独立安装的设置仅对当前用户和当前 Skill 真实目录生效。关闭不会清空已积累的经验。也可只对当次任务说“这次不优化 Skill”或“这次不要提交 PR”。其余插件开发和验收流程不受影响。

希望在默认工作区自动提 PR 时，在实际使用的 Skill 目录中选好 `pr`，然后用 `node scripts/record-lesson.mjs --authorize-pr OWNER/REPO "/absolute/path/to/clone"` 保存对指定 Skill 仓库的本机授权。默认只提 PR，明确允许合并才追加 `--merge`。用 `--status` 检查，用 `--revoke-pr` 撤销。无需项目 AGENTS.md。当前 Agent 在插件任务中执行维护，脚本不会自行推送或启动后台任务。

没有权限、无法创建 PR/MR 或没有差异时跳过同步，不阻塞插件交付。详见[本机偏好、回写和同步流程](skills/dsh-plugin-dev/references/continuous-improvement.md)。维护者可在仓库根目录用 Node.js 24 运行 `node --test`。

[MIT 许可](LICENSE)
