# 已验证经验

按版本和症状查找，先复现再套用。证据中的提交属于 [Compaction Studio](https://github.com/Polaris-Leo/dsh-compaction-studio) 或 [Lazy Tools](https://github.com/Polaris-Leo/dsh-lazy-tools)。新增与修订见[回写流程](continuous-improvement.md)。

| 稳定键 | 适用版本与场景 | 复现条件 | 处理与回归断言 | 验证依据 |
| --- | --- | --- | --- | --- |
| chart-edit-scope | Compaction Studio 0.5.4，全局与供应商策略 | 草稿未保存时切换图表模型 | 只更新容量与阈值，保存后核对原编辑范围和草稿，覆盖同名模型 | PR #6，769cc01，切换预览与保存范围回归 |
| tool-step-recovery | Lazy Tools，DSH 0.3.0-rc.3 | 替换限制失败后下一次请求仍取到旧快照 | 保留最后生效限制，在再次捕获前重试，核对首次恢复请求及真实派发 | PR #1，026e81d，故障注入和 ToolStep 回归 |
| probe-result-file | DSH 0.3.0-rc.4，Web 功能探针 | 宿主其他组件提前打印了成功标记 | 全部断言通过后再写专用结果文件，只有同名日志时必须判失败 | dsh-plugin-dev 的 toolkit.test.mjs 反例，Studio 0.5.4 与 Lazy Tools 0.3.5 共存实测 |
| cold-tool-isolation | DSH 0.3.0-rc.4，Web 冷启动对照 | 全新配置仍可能向模型暴露桌面工具，干扰选择并触发无关调用 | 限制为合成工具和发现入口，请求前核对可见集合，派发前再校验。按实际调用顺序和参数判分，分别记录缓存读写、未缓存输入与输出。 | Lazy Tools PR #9，两个版本的独立会话对照和本地模拟派发探针 |
| dsh-menu-selection | DSH 0.3.0-rc.1 至 rc.4，设置页菜单 | 首次选中后菜单未关闭，再点触发器只会关掉旧菜单 | 在 Menu 的 onSelect 显式关闭并重置查询，连续选两次并断言弹层消失、草稿和保存范围不变 | Compaction Studio PR #7，scripts/ui/verify.mjs 与四版归档 Web 回归 |
| dsh-glob-relative | DSH 0.3.0-rc.4，Web standard 文件发现 | 同一目录含 iris.csv，glob 传 ./*.csv 时调用成功但没有命中，传 *.csv 时命中 | 用独立目录和已知样本检查真实返回的文件名，区分空结果和派发失败。当前目录的匹配模式省略 ./ 前缀。 | Lazy Tools PR #9，本机安装包的 Web 模拟模型连续派发两种模式并断言返回内容 |
| turn-tail-rpc | DSH 0.3.0-rc.4 Web，回合后后台任务 | 组件已挂载但 RPC 通道缺少前导斜线，浏览器报 invalid RPC target | 两端共用以斜线开头的通道，在真实浏览器暂停并释放后台响应，核对回合尾部计数变化 | Lazy Tools PR #9，隔离 Web 与 Chrome 实测，处理中 1 变为已分类 1 |
| tool-input-delta | DSH 0.3.0-rc.4，工具定义与插件上下文占用 | 只对比工具 JSON 字节或未缓存输入，混入协议开销或缓存变化 | 固定同一请求，分别移除目录、入口声明及全部工具，按总输入差分。另测默认常驻集与全部延迟，逐步统计后续激活和后台请求 | Lazy Tools PR #9，DeepSeek Flash 对 77 份定义的隔离回放，空工具与全量首步输入相差 26910 token |
| dsh-route-options | DSH 0.3.0-rc.1 至 rc.4 的纯选择式模型菜单 | 取消手填后，只依赖在线目录会使已保存的离线摘要模型无法重新选择 | 按供应商合并已保存的摘要模型，跳过无模型的候选，检查长列表无输入框且摘要候选与策略目标隔离 | Compaction Studio PR #8，tests/scope.test.js 和 scripts/ui/verify.mjs |
| long-tool-surface | DSH 0.3.0-rc.4 Web，长对话 | 只看当前声明数会漏算工具增删历史，把单条结果精简算作首次摘要又会低估有效容量 | 在相同轮次拆分声明和可见历史，另用固定压力阈值核对首次摘要前的业务记录。回访时检查获准工具重新激活和下一步派发。撤权后搜索不再暴露该工具，激活和直接派发均失败 | Lazy Tools PR #9，77 个工具的 115 轮隔离回放，另有原生与 PTC 卸载回归 |
| resolved-peer-range | DSH 0.3.0-rc.4，插件 peer 依赖告警 | 引擎测试解析到 Zod 4.6.6，目标 profile 的插件实际解析到 4.6.7，精确声明产生告警 | 从插件安装位置核实实际解析版本，再验证声明边界和两版真实调用，按验证结果限定兼容区间 | Compaction Studio 0.5.6 复现，Zod 4.6.6 与 4.6.7 分别通过 DSH 引擎和 Web 保存回读 |
| runtime-catalog-churn | DSH 0.3.0-rc.4 Web，动态工具目录 | 只改候选名也会再次携带其他运行环境信息，长输入截断还可能掩盖目录变化 | 检查快照的来源和其他贡献，保留最新快照与环境变化。用前置和后置任务对照，另核对工具增删配对、正式名与旧别名 | Lazy Tools PR #9，77 份定义的隔离回放及工具历史投影回归测试 |
| dsh-tool-schema-limit | DSH 0.3.0-rc.4，工具整数参数 | 类型检查通过后，带 minimum 的 top_k 在注册时被宿主值 schema 拒绝。负数直接传给 slice 又会返回超出预期的结果。 | 用宿主实际注册工具并执行边界用例。只声明支持的字段，在检索和激活的共用入口校验范围，断言负数不返回匹配也不激活工具。 | Lazy Tools PR #9，rc.4 注册失败反例与负数预览、激活回归测试 |
| host-control-typography | DSH 0.3.0-rc.1 至 rc.4，Web 设置页 | 插件根节点下统一重置按钮字体和焦点，覆盖宿主小号按钮与分段标签 | 仅给自定义元素设规则，切换主题后检查计算字号、行高、字重、内边距和键盘焦点偏移 | Compaction Studio PR #11，0.5.8 复现及 scripts/ui/verify.mjs 四版回归 |
| profile-dashboard | DSH 0.3.0-rc.4 Web，跨回合的插件后台任务 | 在插件设置页通过专用 RPC 展示进度，不依赖已完成回合或为面板创建会话。把只读快照与付费操作分开。 | 首轮前和两轮之间操作面板，核对会话事件及模型请求的系统提示、消息和工具定义，单独统计后台请求。 | Lazy Tools 使用 77 份已安装工具定义、隔离 DSH Web 和浏览器回放验证 |
| manual-retry-limit | DSH 0.3.0-rc.4，手动确认的后台分类 | 面板已显示失败且解锁，冷却期结束后刷新工具仍多发一次模型请求。 | 耗尽有限重试后清除手动请求，单独记录失败状态，保留可用缓存。用虚拟时钟越过冷却期后刷新，分别断言有缓存和无缓存时都不再调用，重新确认后可恢复。 | Lazy Tools PR #11，分类器两项回归在修复前各多发一次，修复后通过 |
| input-menu-height | DSH 0.3.0-rc.4 Web，设置页搜索与筛选 | Input 和小号 Button 并排时外高分别为 34px 和 28px。 | 只在筛选行对 Input 外层和菜单触发器统一 border-box、外高和主题圆角。在浅深主题和窄屏下测外框，验证菜单展开及选择前后对齐。 | Polaris-Leo/dsh-lazy-tools PR #12 验证段，d34e269，Chrome 两种主题和三种视口实测均为 32px 且顶部对齐 |
| stream-finish-reason | DSH 0.3.0-rc.4 Web，无会话批量分类 | 适配器抛错或输出长度达到上限时整批 0/8，若只捕获异常，两者都可能被报为格式错误。 | 检查 finish.reason.kind，仅 stop 时解析结果。分别注入适配器抛错和 max-tokens，后者即使有完整 JSON 也不写缓存。核对设置页的失败类别、重试范围与前台隔离。 | Lazy Tools PR #13，隔离 Web 和 Chrome 使用本地适配器验证，两个失败批次各重试一次后恢复到 8/8 |
| settings-footer-notices | DSH 0.3.0-rc.1 至 rc.4，Web 设置页 | 清理 CSS 时移除底栏覆盖、误将提示字号限定到底栏，导致保存行变高且预览警告继承正文字号 | 分别检查无草稿保存行和编辑状态，主动触发底栏外的警告，对比两处字号与行高，放弃修改后确认警告消失 | Compaction Studio PR #12，0.5.9 双主题复现及 0.5.10 四版 Web 回归 |
| fixed-input-budget | Compaction Studio 0.5.11，DSH rc.4 火山方舟适配器 | 归一化后缺少默认输出，短请求仍带模型最大输出，降低单次输出可能放大输入预算 | 按模型原始上限固定输入预算，核对实际请求体。切换摘要目标和目录刷新后复测等于上限及超过一个 token 的派发次数。 | Compaction Studio PR #13，608a3f5，隔离 DSH Web、10 模型模拟网关与五档输出边界 |
| preflight-compaction | Compaction Studio 0.5.12 至 0.5.16，DSH 0.3.0-rc.1 至 rc.4 | 常规压力检查没有本轮输入，旧回执也可能低于原生计量。 | 开启校验时优先使用整请求计数器。仅自动模式缺少该计数器时，在准入后、写入前用原生用量加本轮消息预判。只压缩旧历史并独立校验最终请求。摘要失败不派发原请求，后期超限只对本地拦截且历史已更新的同一步重试一次。0.5.16 关闭预检时验证最终计数也跳过，原生压力预算与输出保护仍生效。 | 0.5.15 在五组隔离 Web 环境验证原生计量触发和失败阻断，rc.4 回环检查摘要与主请求内容及顺序。0.5.16 在五组 Web 环境核对开关两侧的计数和派发次数。 |
| multimodal-history | Compaction Studio 0.5.13 至 0.5.14，DSH 0.3.0-rc.1 至 rc.4 | 纯文本续聊仍会携带旧工具图片。来源标记变化可能让整段历史被重复估算。 | 覆盖直接和委托图片计数、无接口的尺寸估算。只复用同会话同路由的最近用量。验证同路由跨会话隔离，分别核对纯文字变化、重新附图和工具变化的增量。 | 0.5.13 在隔离 Web 复现误拦。0.5.14 五组环境验证短续聊、压缩一次与单条超限拦截，pi-ai 回环验证图片载荷。 |
| exact-input-admission | Compaction Studio PR #19，DSH 0.3.0-rc.4 | 同一请求的本地估算、历史用量和网关精确计数可能不同。估算过高或摘要失败会导致误拦。 | 区分压缩预判与实际派发。只对最终整请求精确超限执行输入拦截。摘要失败后分别模拟无计数、等于上限、超一个 token，断言主请求派发 1、1、0 次。 | 隔离 Web 的 400K 模拟模型，固定预算 376832。带图回环另测缺少精确计数时放行，精确超限时零派发。 |
| skill-provider-invalidate | DSH 0.3.0-rc.4 Web，动态技能目录 | 注册 SkillProvider 并读取完整目录后，仅切换列表数据，启用和停用后仍返回旧目录。 | 变更成功后调用注册回调提供的 control.invalidate()。在相同范围预热目录，再依次启用、刷新、停用、刷新，每步查询可见性，并核对实际加载的正文与相对资源。 | 隔离 Web 的临时 provider 五次 snapshot 均完整，可见性依次为否、否、是、是、否。Chrome 安装、停用和再次启用时，宿主列出的该来源技能数为 1、0、1。重启后仍能加载同一技能，正文长度保持 1715，资源基目录下的 references/lessons.md 仍存在，移除后该来源计数为 0。 |
| skill-slash-cache | DSH 0.3.0-rc.4 Web，已有会话的技能指令 | 预热斜杠菜单后，单独调用 control.invalidate() 能刷新宿主目录，但原会话重新打开菜单仍缺少新技能。 | 插件贡献变化提交成功后先刷新宿主，再发出 plugin-manager/changed 使原生技能源清除会话缓存。客户端在事件监听结束后对已有作用域调用 refreshOpenMenu()，覆盖菜单已展开的情况。 | 隔离 Web 双窗口实测。一侧保持原生菜单展开，另一侧依次安装、停用、启用、移除，条目依次出现、消失、出现、消失，无需重开会话。 |
| connection-rpc-failure | DSH 0.3.0-rc.4 Web，插件自定义 RPC | 扫描不存在的子目录，服务端返回 ok 为 false 且 error 是字符串，客户端解码失败，被误报为连接中断。 | 失败时 error 对象必须包含字符串 code、字符串 message 和对象 details。客户端显示经过脱敏的业务提示，另行处理传输失败。 | 同一隔离 Web 用例在修复前显示连接中断，修复后显示子目录错误，改正输入后成功扫描并安装。 |
