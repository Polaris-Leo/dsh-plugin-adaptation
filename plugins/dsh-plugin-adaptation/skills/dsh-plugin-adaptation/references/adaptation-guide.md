# DeepSeek Harness 插件适配手册

本文面向已有 DSH 插件的维护者。以目标版本的文档、发布标签及 npm 实际安装包作为依据。0.3.0-rc.3 的行为只能直接证明该版本。

## 建立兼容范围

1. 记下插件基线提交、目标 `dsh --version`、宿主来源（Desktop、npm 或源码）、Node 版本和 profile 名称。
2. 对照上游发布 tag 和目标包的 `package.json`、`exports`、公开类型与实现。检查 `engines.dsh`、Node 要求、运行期共享的 DSH/Cordis peer，以及供测试使用的依赖版本。
3. 用目标宿主确认准入。类似 `<0.3.0-0` 的范围会排除 `0.3.0-rc.3`。需要私有桥接时可以先把范围钉在通过验证的版本，再用额外版本的测试扩大范围。
4. 用项目自己的包管理器更新锁文件，同步维护依赖和构建产物。安装成功、bundle 已启用、运行正常分别采证。

## 按插件类型检查边界

| 插件类型 | 从哪里追踪 | 必测的变化 |
| --- | --- | --- |
| 组合包和服务插件 | `package.json` → `dsh.bundle.patch` → Cordis 行 → `inject` 和 `apply` | 包导出、patch 层顺序、服务是否可见、装卸生命周期 |
| 工具和 Agent 插件 | 宿主注册表 → agent/preset 作用域 → 模型声明或 PTC 绑定 → 派发 | 当前步与下一步，隐藏与执行口径，继承限制，动态注册和清理 |
| Web/Desktop 扩展 | `dsh.client` → 浏览器启动图 → 插件服务或 slot | 浏览器入口和发布文件、模块依赖、设置保存、实际 UI 入口 |
| 会话、历史与存储 | 会话事件、持久化服务与公开查询 API | 老记录、空工作区、加载失败、恢复、隔离测试数据 |
| Skill 和资源 | Skill 注册或发现 → 调用入口 → 相对资源 | Skill 可发现、正文可读、附带资源解析、卸载后消失 |

涉及工具时，先读目标版本中“何时捕获工具、何时生成提示词、何时派发”的顺序。作用域限制、工具快照和执行审批服务分别决定不同阶段。搜索目录保留宿主限制，原生调用和 PTC 绑定各自采证。内置模式的 allowlist、外部工具加载器与 agent 自己注册的工具需要根据实际组合回归。

## 验证安装和加载

在插件仓库根目录执行项目的安装、检查和构建脚本，查看待分发文件。例如 pnpm 项目可以使用：

```bash
pnpm install --frozen-lockfile
pnpm run check
npm pack --dry-run
```

在 Bash 或 Zsh 中用隔离的 Web profile 验证实际包。这里的 `plugin.tgz` 是已构建归档的绝对路径。

```bash
export DSH_HOME="$(mktemp -d)"
dsh --version
dsh plugin --profile web add /absolute/path/to/plugin.tgz
dsh --profile web --dump-config
dsh --profile web --host 127.0.0.1 --no-open
```

检查实际 bundle 行、启动日志和插件入口。Web 端可能要求启动时产生的临时登录链接。验证报告记录 HTTP 状态和功能结果，避免复制链接中的凭据。测试完成后停止临时宿主。仅验证配置和首页时，应把结论写成“安装与启动通过”，并用插件入口测试补齐功能证据。

开发时可用 `link:/absolute/path` 直接链接 checkout。发布前用 tarball 再跑一次，确认包内包含构建入口、patch、客户端模块和 Skill 资源。pnpm 对 linked peer 发出提示时，核对 DSH 的实际运行时解析与插件功能，尤其是共享的 Cordis 服务和工具类型身份。

用户授权后，先完全退出 Desktop，再用该安装自带的 CLI 运行 `dsh plugin --profile desktop add <package-spec>`，重开应用后检查插件状态。macOS 可以直接使用 `/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh`。CLI、Web 和 Desktop 的验证结果按实际环境记录。

## 故障定位

| 现象 | 优先验证 |
| --- | --- |
| 依赖已安装，插件没有加载 | 兼容范围、bundle 声明、启用状态、合成 patch 和插件行 ID |
| 宿主启动，UI 中没有页面 | 发布包中的客户端字段与入口、宿主启动图、服务注入、slot 注册 |
| 搜索结果可见但工具不能执行 | 是否进入了新的一次模型步骤，调用的是原生工具还是 PTC 绑定，宿主是否仍允许该工具 |
| 刷新后出现上一轮状态 | 新旧状态的提交顺序、错误回滚、重试是否早于快照 |
| 本地链接通过，归档安装失败 | `npm pack --dry-run` 的文件清单、相对地址、运行依赖和外部构建前置条件 |

## 上游资料

- [DSH 插件发布指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)
- [DSH 0.3.0-rc.3 发布记录](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.3)
- [DSH 桌面自带 CLI](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.3/apps/desktop/README.zh.md#bundled-command-runtime)
