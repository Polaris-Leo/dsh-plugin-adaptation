# 从一个用户动作设计插件

## 决定入口和边界

| 用户动作 | 代码路径 | 最小验证 |
| --- | --- | --- |
| 启用一个后台能力 | npm 包入口 → Cordis patch → 服务注入与生命周期 | 安装生效，卸载后无遗留监听，重新启用不重复注册 |
| 让 Agent 调用工具 | 定义参数与输出 → 注册表 → Agent 可见范围 → 请求声明或 PTC 绑定 → 派发 | 允许时能执行，限制时不能借搜索或别名绕过 |
| 在插件页修改设置 | 客户端入口 → 服务与 slot → 配置表单或 RPC → 持久化 | 实际页面可达，保存后重载和宿主行为一致 |
| 恢复历史会话 | 会话事件 → 持久化服务 → 公开查询 API | 旧记录、空工作区、读取失败与恢复、跨会话隔离，测试结束清理数据 |
| 仅提供操作方法 | 独立 Skill 目录 → 正文 → 相对资源 | 在未安装同名插件的项目可发现、可调用、可读资源 |

新建项目先查看目标发行版的开发文档、同类内置组件和实际导出。已有插件优先沿用其语言、包管理器、目录约定和构建流程。先写一个最小可运行入口，再增加策略与 UI。

## 打包与装配

以下为组合包的局部示例。按项目选择字段。示例路径均相对包根目录。

```json
{
  "name": "@example/dsh-policy",
  "type": "module",
  "main": "./lib/host.js",
  "exports": { ".": "./lib/host.js", "./package.json": "./package.json" },
  "files": ["lib/host.js", "cordis.patch.yml"],
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
}
```

```yaml
- insert:
    - id: example-policy
      name: '@example/dsh-policy'
```

- 插件行 ID 保持稳定，引用已安装的包名。核对 profile 中的 bundle 顺序和用户后置 patch，避免覆盖用户设置。缺少 bundle 声明的依赖可能安装成功却没有激活层。
- 按实际依赖声明 `engines.node`、`engines.dsh` 和宿主共享的 peer。共享服务、运行时和类型身份应由宿主提供。将构建器、测试夹具、固定版本验证依赖留在 devDependencies。
- 检查 `npm pack --dry-run --json` 和真实 tgz 中的入口、patch、依赖、语言包和相对路径。私有仓库链接不可作为运行时依赖。升级有 scope 的包时注意旧无 scope 包与同一行重复加载。
- 用 `inject` 声明依赖，按目标版本的 `apply`、服务构造器或 effect 约定注册。监听器、RPC、工具、UI slot 和内部包装都要能释放。以实际上下文或 Agent 为状态边界。

## 共享策略和配置

把继承、默认值、校验、预览和写入计划放在能独立测试的纯函数中。主进程在落盘前重验输入，页面和 Agent 工具调用同一套计算。明确缺省、零、清空、继承和重置的差异。切换互斥字段时清理旧值。

涉及写操作的工具可分为 `inspect`、`preview`、`apply`。预览返回保存范围、变化、风险和 revision。按用户要求取得写入同意，提交时检查 revision。遇到并发修改要重新读取、预览并确认冲突，避免以旧快照覆盖新值。

## 客户端与交互

- 核对目标宿主识别的 `dsh.client`、平台、注入项、客户端导出与发布文件。用宿主提供的前端模块和主题变量。浏览器包不要夹带 Node API、第二份 React 或宿主私有运行时。
- 0.3.0-rc 系列的实际案例中，插件页可注册 `plugins.tab` 和 `plugins.row.config`。详情行的 key 应对应真实包名与 patch 行 ID。确认表单在相应服务可用时挂载，卸载时注销。不要把此版本的 slot 名当作通用常量。
- 通过 RPC 传输的数据要以真实编解码器做往返测试。可选字段、嵌套模型策略和精确计数能力不能被 schema 过滤。目录加载和保存分别处理等待、失败、过期响应与重试。
- 首屏优先展示用户做决定需要的信息。将高级参数按用途分组，宽屏等宽两列并对齐对应字段，窄屏单列。折叠后保留草稿和错误，失效输入仍应阻止保存。实测主题、键盘、下拉菜单、长 ID、滚动、窗口缩放和刷新回读。

## 只需 Skill 时

完整目录含 `SKILL.md` 及其引用的资源。项目内可放在 `.agents/skills/<name>/` 供支持该路径的宿主发现，或按目标 DSH 的约定放在 `.dsh/skills/<name>/`。在新项目排除同名插件和旧副本，用标准 Agent 验证实际来源、调用结果和相对引用。移除测试副本后确认入口消失。按需在 GitHub 保存源目录，无需制作 npm 插件。

## DSH 设置页的跨平台控件

在 0.3.0-rc.1 至 rc.4 的 Web 端，先核对宿主模块表和实际导出。共享组件可从 `@deepseek-ai/dsh-client-ui-primitives/client` 引入，构建时将它与使用到的 React、React DOM 标为 external。用宿主的 Button、Input、SegmentedControl、图标与主题令牌。Input 的 className 落在包裹元素，检查带单位的数字框是否被通用 span 样式撑出边界。

- 宿主组件的字体和焦点环交给宿主样式。即使使用 `:where(button)`，外层插件类仍有选择器权重，后加载的 `font: inherit` 会覆盖同权重的小号按钮和分段标签。用键盘 Tab 触发焦点，在浅色和深色下对照宿主检查计算字号、行高、字重和内边距。对使用 outline 的焦点环，检查样式、宽度、颜色与偏移，断言线型可见、宽度大于零、颜色非透明，并通过截图确认两个主题下焦点环均清晰可见。参考[自动压缩控件回归](https://github.com/Polaris-Leo/dsh-compaction-studio/pull/11)。
- 替换自绘标签和原生提示时，检查组件实际转发的属性。Tag 不转发 id，可将 id 留在外层以维持 aria-describedby。用 Tooltip 包裹选择按钮时，重复选项名的提示可用 onlyWhenClipped，菜单打开时禁用提示。悬停后验证实际提示和菜单遮挡情况。
- 固定选项用 Button 触发受控 Menu，开启 portal 和 minWidthFromAnchor。在 onSelect 里显式关闭，再通知业务层。仅在允许搜索时传入搜索配置并在关闭时重置查询。搜索模式可能有独立最小宽度，验证空查询和菜单边缘对齐。纯选择模式要用长列表验证没有输入框，测试键盘选中、再次打开、按 Esc 和重复选中。
- 同行的 Input 和来源菜单要量外框。DSH 0.3.0-rc.4 Web 的 Input 外层使用 content-box，在 1 倍像素密度下 32px 高度加边框实测为 34px，Button 使用 border-box。只对这两个控件的外层统一 box-sizing、总高度和主题圆角，保留宿主的键盘焦点和悬停样式。分别在默认、展开和选中后比对 getBoundingClientRect() 的 top、height 和 bottom，并用窄屏检查是否横向溢出。
- 统一外观时在浅色和深色下比较触发器的实际边框、阴影、圆角和箭头位置。旋转中的箭头会改变 getBoundingClientRect() 返回的宽度。等待触发器及子元素的过渡动画结束，再比较展开和收起时的尺寸与右边距。
- 取消手填前检查离线目录。按供应商补齐已保存的模型选项，切换供应商后校验模型归属。摘要、预览、策略编辑分别构造候选，避免将仅用于摘要的模型加入策略范围。覆盖空目录、同名模型和离线已保存值，参考[自动压缩的选择框用例](https://github.com/Polaris-Leo/dsh-compaction-studio/pull/8)。
- 允许手输 ID 时保留输入焦点和输入法组合事件。可把 MenuSurface 挂到文档层，滚动区域放在其内部，避免背景随列表滚走。点击外部时同时判断输入区和弹层，滚动、缩放、过滤后重新计算位置。
- 用真实安装归档覆盖长名称、空结果、快捷键、主题切换和打开菜单后缩小视口。区分平台样式模拟、不同系统的 Web 测试与原生 Desktop 验证。参考[自动压缩的跨平台用例](https://github.com/Polaris-Leo/dsh-compaction-studio/pull/7)。
