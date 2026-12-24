# 验收与发布流程

## 构建要交付的文件

开发时可用 `link:/absolute/path` 快速迭代。遇到 linked peer 提示要核对实际解析、Cordis 服务和类型身份。发布前依照 [DSH 发布指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)检查实际归档。

使用插件自己的锁文件与 CI 脚本。自动压缩项目曾用 `npm ci --legacy-peer-deps` 配合宿主提供的 peer，Lazy Tools 曾用 `pnpm install --frozen-lockfile` 和 `pnpm run check`。先查当前项目约定，不能靠忽略 peer 错误证明兼容。记录提交、工作树与运行时版本，清点实际打包文件。

```bash
out="$(mktemp -d)"
npm pack --pack-destination "$out"
```

用返回的精确文件名设置归档路径。测试目录里存在多个版本时，不要用通配符决定发布对象。

### 排查同一提交的归档差异

1. 分别对两个归档运行 `tar -tzf` 核对文件清单，解到两个空目录后用 `diff -qr` 检查文件内容。另用 `tar -tvzf` 查看归档内的权限位。解包时的权限掩码也会影响落盘结果，只看解包目录可能漏掉差异。
2. 在两个独立的私有临时目录复现。对同一提交，分别在子进程内设置 `umask 077` 和 `umask 022`，再执行 `git archive` 导出、解包、按锁文件安装、构建和 `npm pack`。核对归档条目的读写和执行权限。Git 技能管理器 0.1.8 在 macOS、npm 11.12.1 下两次生成的 12 个文件内容相同，权限分别为 600 和 644。
3. 按项目要求固定构建条件，在新的空目录从导出开始重建并重新验收。保留必要的执行位，不递归放宽工作区权限，不改全局设置。合并后按相同条件复建，仍须用 `cmp` 验证完整归档相同。清理临时目录，保留待发布的精确归档。

## 运行本机 DSH

在可信项目上使用 Bash、Node 和 tar。将 `SKILL_DIR` 设为本技能目录，`ARCHIVE` 为归档路径，`DSH_BIN` 指向目标可执行文件。脚本在临时目录设置独立 DSH_HOME，使用本地回环地址和随机端口。依赖安装可能需要网络和宿主指定的 pnpm。隔离 profile 不提供代码沙箱，只运行可信插件和探针。

```bash
DSH_BIN="/absolute/path/to/dsh" DSH_EXPECT_VERSION="0.3.0-rc.4" \
  bash "$SKILL_DIR/scripts/verify-web.sh" "$ARCHIVE"
```

支持追加其他明确的 tgz 路径做共存验证。脚本检查归档中 `dsh.bundle.patch` 的声明，核对 `profiles/web/node_modules/<包名>/package.json` 的包名和版本、组合包配置层及 Web 启动信号。相同版本仍可能有不同内容，发布时另做字节比对。宿主安装布局变化时先核对实际路径。配置标记基于本次实测版本。若目标版本的输出格式改变，核实启动器再更新匹配规则。没有传入功能探针时，结果只证明安装、合成配置和启动。

默认加 `--ignore-scripts`，结果仅适用于禁用生命周期脚本的安装方式。插件或依赖需要安装脚本时，先确认可信和执行授权，再设 `DSH_INSTALL_SCRIPTS=1`，按宿主的常规安装策略重验。排错时显式设置 `DSH_KEEP_FAILED=1` 可在失败时保留私有临时目录。仅在本机查看 install.log、config.log 和 web.log，排查结束清理目录。默认自动清理。

项目有本地 probe 时，同时设置 `DSH_PROBE_PATCH` 和 `DSH_PROBE_SUCCESS`。前者为测试 overlay 文件，后者为单行标记。探针完成全部断言后向专用文件写入标记及换行。仅在日志打印标记不会通过。以下为 Node ESM 探针末尾的示例，运行脚本时设 `DSH_PROBE_SUCCESS=CHECK_OK`。

```js
const { writeFileSync } = await import('node:fs')
writeFileSync(process.env.DSH_PROBE_RESULT, 'CHECK_OK\n', { flag: 'wx' })
```

探针应使用真实宿主服务、独立会话和本地模拟模型。脚本验证后自动停服。

手动启动带探针的 Web 时，把 `--patch "$DSH_PROBE_PATCH"` 放在 `--profile web` 后、Web 启动选项前。`verify-web.sh` 已按这个顺序传参。在 0.3.0-rc.1 至 rc.4 上，保持同一临时配置和探针，分别验证两种顺序。每次使用新的结果文件，结束后停服并清理临时配置。

- `--profile web --no-open --patch "$DSH_PROBE_PATCH" --host 127.0.0.1 --port 0` 会报 `unknown option '--patch'`，不会生成探针结果。
- `--profile web --patch "$DSH_PROBE_PATCH" --no-open --host 127.0.0.1 --port 0` 应当启动 Web。再核对独立结果文件的完整成功行，区分参数解析失败和探针断言失败。

UI 测试若需持续访问，可在项目测试脚本中复用以下步骤，确保结束时清理进程和临时目录。

```bash
export DSH_HOME="$(mktemp -d)" DSH_TELEMETRY_DISABLED=1
"$DSH_BIN" plugin --profile web add "$ARCHIVE" --ignore-scripts
"$DSH_BIN" --profile web --dump-config
"$DSH_BIN" --profile web --host 127.0.0.1 --port 0 --no-open
```

- 不要外发带登录参数的 URL、完整配置、密钥或包含会话的日志。使用本机 Desktop 内置 CLI 启动 Web 仍属于 Web 验收。需要实际变更日常 Desktop 时，先核对授权、安装来源、正在运行的进程和用户配置。完全退出应用后再用[自带 CLI](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.3/apps/desktop/README.zh.md#bundled-command-runtime)执行 `dsh plugin --profile desktop add <package-spec>`，重开应用检查状态。
- 分别记录每版 CLI、安装与激活、原生行为、页面操作。保留失败反例，修复后重新验证最终归档。仅打印工具名、首页可达、CI 通过，都不足以证明实际功能。

### 从插件页升级本地归档

上面的退出步骤适用于在应用外执行 CLI。使用宿主的插件管理服务升级时，保留发起操作的窗口，验证 DSH 如何重新加载插件。以下流程在 DSH 0.3.0-rc.1 至 rc.4 Web 和 rc.4 macOS Desktop 验证过。

1. 用独立的 `DSH_HOME` 安装旧版，保存一项可复查的设置。通过 `pluginManager.listBundles` 检查安装来源。rc.4 Web 对本地 `.tgz` 调用 `listVersions` 返回 `not-updatable`，不能据此判断已经是最新版。注册表来源的 `listVersions` 和 `updateBundle` 需要另测。
2. 由服务端检查所有者权限、配置可写性、可信来源、版本、兼容范围和归档摘要。只允许安装本次检查过的目标，避免让页面直接传入安装地址。调用 `pluginManager.installBundle(file, { expected: { name, version } })`。保留当前配置的 `file:` 依赖引用的归档。
3. 先用摘要正确、包内版本与预期不符的可信测试包。确认升级失败后原版仍可使用，设置未变。再换成正确新版，通过同一入口升级。两次操作都可能卸载插件页并切回已安装列表。可在发起窗口短时保存目标版本，重新加载后由 `shell.overlay` 复查并显示结果。
4. 重启前分别核对磁盘包、服务端运行代码和页面版本。三者均为目标版本时才提示升级生效。重新打开插件页操作一项原有功能，再重启宿主复查版本和设置。退出隔离宿主后清理测试配置、归档和日志。

### 核对 Desktop 插件页的 npm 升级

在 macOS DSH Desktop 0.3.0-rc.4 中，从插件详情页将 Git 技能管理器从 0.1.8 升到 0.1.9 时，宿主把目标包从 `dsh.profile.bundles` 的倒数第二位移到了末尾。只忽略目标依赖版本再比较整个 `package.json` 仍会失败。这个现象只在本次升级中确认，不能假定其他版本的顺序变化都无害。

1. 升级前留存配置、锁文件、插件数据和开关状态。核对默认安装源的目标包、版本和兼容范围。记录目标在 `dsh.profile.bundles` 中的位置。
2. 升级后确认目标包前后各出现一次，记录位置变化。在内存副本中排除目标依赖和目标列表项，再按原顺序比较其他项。不要排序、忽略整个列表或改写实际配置。检查锁文件和工作区设置的差异是否仅涉及预期包。若功能依赖注册顺序，另测与相邻插件的交互。
3. 比对公开归档与本地安装文件，核实运行版本。用临时仓库提供已启用有更新、已停用有更新、已是最新三项。确认默认选中前两项，点「只选已启用」后只勾选第一项。确认更新后，核对其余两项的快照、提交和开关未变。
4. 再查一次，只剩停用项可更新时，按插件版本核对「只选已启用」。也可用同一临时仓库对照升级前后行为。安装两个技能，停用其中一个，仅修改并提交停用项，再点「检查此仓库」。应显示一项可更新、一项已是最新。
   - 0.1.9 的「只选已启用」按钮禁用，停用项仍被勾选。
   - 0.1.10 的「只选已启用」按钮可点击。点击后应清空勾选，显示「已选 0 / 1」和「没有已启用的技能可更新」，禁用「更新所选（0）」。重复点击应保持此状态，管理器记录和快照内容均不变。
   - 在 0.1.10 分别用手动勾选和「全选更新」恢复选择，确认提示消失、更新按钮可用。普通取消全选不应出现上述提示。重新勾选停用项并确认更新，核对其提交和快照已更新、开关仍为停用，已启用项保持原样。
5. 移除临时样例并核对原有技能和偏好，允许管理器正常更新修订号。

## 获得发布授权后的顺序

1. 确认工作范围、用户授权和本地 DSH 功能验收。提交实际测试过的变更，按仓库规则开 PR，复核目标分支、最后提交、检查与审查。合并需要相应授权。跳过的检查记为跳过。
2. 等待 PR 合入默认分支。取真实合并提交，核对它包含的改动。用同一个 SHA 进行 diff、导出与重建，避免误用上一次合并提交。不要假设主分支叫 main，也不要用移动中的分支名替代已核对的 SHA。
3. 在新目录按锁文件复建、测试、打包。用 `cmp "$TESTED" "$REBUILT"` 比对。不同则暂停发布，定位源码、构建环境或打包差异，对最终文件重新验收。用户追加修改后重新打包、测试和合入，不能沿用旧的成功记录。
4. 从归档内的 `package/package.json` 核对包名、版本、兼容范围和 `publishConfig`，再核对发布命令实际使用的注册表、访问级别和标签。标记为 latest 可能来自命令行，归档中可以没有这个字段。只发布已验证的精确归档。未获发布授权时止于本地交付。发布公共 npm 包会产生外部变更，既有版本不可覆盖。需要本人验证时请用户在官方页面操作，不索取验证码。
5. 发布返回受理后若暂未可见，间隔十几秒只读查询几分钟，查版本端点和标签。超时如实报告已受理但尚未核实，先查状态，避免盲目重发或修改标签。若追加要求改变待发插件内容，停止旧流程并重新查注册表。单独改开发指南不影响已验证的插件归档。
6. 回下载目标标签核对版本、peer、兼容范围和实际字节。公共 npm 的只读核对示例如下。预发布按用户授权的标签检查，不移动 latest。

```bash
registry=https://registry.npmjs.org/
npm view "$PKG@$TAG" version dist-tags engines peerDependencies dist.integrity --json --prefer-online --registry="$registry"
download="$(mktemp -d)"
cache="$download/cache"
file="$(npm pack "$PKG@$TAG" --silent --ignore-scripts --prefer-online --cache="$cache" --registry="$registry" --pack-destination "$download")"
cmp "$REBUILT" "$download/$file"
```

### npm 正在等待，桌面看不到本人验证页

在 macOS 和 npm 11.12.1 发布 Git 技能管理器 0.1.14 时，交互终端收到回车后仍在轮询，桌面没有显示验证页。只确认终端响应时，说明已请求打开页面。用户看到官方页面后才能在那里完成本人验证。

1. 先检查浏览器是否已有本次验证页。不要把一次性验证地址、令牌、验证码或完整终端输出写进对话和日志。若已经验证、命令已返回受理或结果不明确，先核实原进程、精确版本和标签，避免并发发布或重复发布。
2. 确认尚未完成本人验证且页面无法使用时，先结束原等待，核实没有发布成功或待处理的迹象。需要重新发起时沿用同一份已验证归档、登录配置、目标注册表、访问级别和标签。
3. 本次在已安装 Google Chrome 的 Mac 上，给这一条发布命令追加 `--browser='/usr/bin/open -a "Google Chrome"'`，在提示时按回车，用户看到新页面并完成验证。无需修改全局默认浏览器或 npm 配置。其他平台按本机可用的浏览器处理。
4. 检查终端退出状态和返回信息。已受理后按上面的步骤等待注册表可用，并核对标签和下载内容。

### 检查用户实际获得的版本

标签、归档和宿主安装分别核对。注册表元数据已更新时，归档地址仍可能暂时返回 404。按标签回下载比对后，在全新隔离配置按用户安装方式测试，核对实际安装的 package.json、锁文件及配置层。若与目标不符，检查注册表、缓存和 pnpm 的 `minimumReleaseAge` 策略。仅凭版本差异无法认定原因。

Git 技能管理器 0.1.2 发布后，公共 npm 的 latest 与回下载内容已是 0.1.2，DSH rc.4 Web 通过 `包名@latest` 首次安装却得到 0.1.1。对已验收的目标包，在同一隔离配置中改用 `包名@0.1.2` 后升级成功。保留用户已有的全局安全策略。只在安装方式和结果都核实后，才报告按标签安装或按精确版本安装通过。

最终列出目标版本、已测与未测环境、PR 和合并 SHA、归档校验值、注册表确认状态。仅在核实标签和下载内容后报告发布已验证。
