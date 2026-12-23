# Git 技能管理器可选设置 v1

在 Skill 根目录与 `SKILL.md` 并列放置可选的 `git-skill-settings.json`。保持标准技能入口和独立运行方式。无需修改 YAML 头、依赖插件 API 或注册脚本。没有该文件时管理器不显示控件。其他工具可以忽略这个文件。

```json
{
  "version": 1,
  "settings": [
    { "key": "summary", "type": "toggle", "label": "生成摘要", "default": "off" },
    {
      "key": "style",
      "type": "choice",
      "label": "输出风格",
      "description": "下次运行时生效。",
      "default": "brief",
      "options": [
        { "value": "brief", "label": "精简" },
        { "value": "full", "label": "详细", "description": "附带依据。" }
      ]
    }
  ]
}
```

## 声明与存储

- UTF-8 JSON 普通文件，上限 16 KiB。版本号为数字 1。每份声明有 1 至 8 项。拒绝未知字段。声明错误仅停用该 Skill 的扩展设置，不阻止安装和加载。
- 单项必填 `key`、`type`、`label`、`default`。可选 `description`。开关 `toggle` 只用字符串 `on`、`off`。单选 `choice` 另需 2 至 8 个 `options`，各含 `value`、`label` 和可选 `description`。默认值必须存在。涉及写入、联网或提交时默认关闭。
- 键和单选值匹配 `^[a-z][a-z0-9-]{0,39}$`。键在本文件中唯一，值在同一选项组内唯一。标签和说明均为非空纯文本，上限分别为 40、200 个 UTF-16 码元，不含控制或格式字符。
- 管理器从已安装记录确定路径，拒绝自定义路径、命令和回调。只有宿主所有者可在可写配置中修改。声明不能授予网络、写入或 Git 权限。不要在此保存凭据。
- 快照根为 `<profile>/git-skills/snapshots/<id>/`。对应值为 `<profile>/git-skills/preferences/<id>/feature-<key>.txt`，内容是一个 UTF-8 选项值加换行。默认值可省略文件。只在真实路径符合此布局且 `git-skills/state.json` 的 `items` 中有匹配快照 ID 和技能名时使用该路径。文件缺失、值无效或无法读取时使用安全默认值。其他环境沿用技能自己的配置方式。
- 升级时只迁移键、类型匹配且仍被支持的非默认值。语义变化时换键。移除安装后清理本插件管理的对应选项。开关只表示偏好。技能应在实际使用前读取并校验，按用户授权执行操作，管理器不会自动运行仓库代码。

## 接入与验收

参考[自进化模式声明](../git-skill-settings.json)和[读取脚本](../scripts/record-lesson.mjs)。普通工具应能在没有插件、没有声明时继续加载 Skill。用独立 profile 安装有声明和无声明的两个技能，在原生窗口切换控件并核对脚本输出。再从命令行改值、刷新列表、检查两端一致。复测兼容升级保留偏好、移除清理，以及另一配置不受影响。在测试副本里验证损坏声明、重复键、非法路径和越权请求。禁止对日常快照注入故障。
