# DSH 插件适配 Skill

用这个 [Agent Skill](skills/dsh-plugin-adaptation/SKILL.md) 检查 DeepSeek Harness 插件与目标版本的兼容性，定位接口变化，并在本机 DSH 中验证实际安装包。

## 安装

在要维护的项目根目录运行下面的命令。它只复制 [skills/dsh-plugin-adaptation](skills/dsh-plugin-adaptation) 目录，包含 `SKILL.md` 和三份参考资料。无需 npm 安装、编译或注册插件。

```sh
(
  set -eu
  source_dir="$(mktemp -d)"
  trap 'rm -rf -- "$source_dir"' EXIT
  git clone --quiet --depth 1 https://github.com/Polaris-Leo/dsh-plugin-adaptation.git "$source_dir"
  mkdir -p .agents/skills
  cp -R "$source_dir/skills/dsh-plugin-adaptation" .agents/skills/
)
```

也可以直接下载仓库，将完整的 `skills/dsh-plugin-adaptation/` 目录复制到以下任意一个位置。更新前请备份本地修改。

| 使用范围 | 安装后的入口 |
| --- | --- |
| 当前项目，DSH 和 Codex 共用 | `.agents/skills/dsh-plugin-adaptation/SKILL.md` |
| 仅当前 DSH 项目 | `.dsh/skills/dsh-plugin-adaptation/SKILL.md` |
| 当前用户的所有 DSH 项目 | `$DSH_HOME/skills/dsh-plugin-adaptation/SKILL.md`，默认位于 `~/.dsh/skills/` |

## 使用

在 DSH 标准模式中输入 `/dsh-plugin-adaptation`，或在 Codex 中提及 `$dsh-plugin-adaptation`。可以这样提出请求。

> 检查这个插件是否兼容本机 DSH。用隔离的 Web profile 验证安装、工具搜索和下一次调用，列出必须修改的地方。

检查兼容性不会自动发布。若已授权发布插件，须先通过本地 DSH 验证并合入 PR，再核对合并后的构建产物。这个 Skill 本身直接由 GitHub 提供。

## 参考资料

- [适配手册](skills/dsh-plugin-adaptation/references/adaptation-guide.md) 介绍宿主、工具、界面与数据的兼容边界。
- [验证流程](skills/dsh-plugin-adaptation/references/workflow.md) 说明如何接入可选的 [GitHub Actions 工作流](.github/workflows/dsh-compatibility.yml)。
- [Lazy Tools 迁移案例](skills/dsh-plugin-adaptation/references/rc3-lazy-tools.md) 记录原生工具、PTC、Chat、MCP 与刷新失败的测试方法。

此前使用插件安装的用户可以继续使用 [v0.1.1](https://github.com/Polaris-Leo/dsh-plugin-adaptation/releases/tag/v0.1.1)。切换到独立 Skill 时，请避免在同一环境中同时启用两个同名版本。

[MIT 许可](LICENSE)
