# 统计配置来源与共享接入边界

- 变更：`chg-a5e5bd0bd58f4b5ea3e9`，继续使用现有替代变更，不新建。
- 固定基线：`6c8196e4c5f8ad00d793cc671e699e563872080a`。
- 任务：`task_c21d824444484d56ba76`。
- 性质：仅分析提供的源码快照及平台只读证据。本记录用于解除输入阻塞，不是统计实现、构建通过、预览成功或正式采集成功的证明。

## 1. 配置来源及证据边界

### 固定基线中可以证实的内容

`package.json`、`tools/build.mjs` 和 `wrangler-domain.jsonc` 已包含跨平台构建入口及两种外层构建参数。保留这些已集成的构建改动，不重复替换入口。它们不是原统计补丁，也没有提供可供 Worker 使用的统计配置。

本次匹配的文件索引未包含 `site-settings.json`，虽然该路径在允许读取范围内。提供的 `worker-domain.mjs`、`worker-zalgo.mjs`、`worker-fancy.mjs`、`worker.mjs`、构建入口和相关测试中均未见 GA4、Plausible 或 `analyticsTags` 的设置读取及双统计加载逻辑。没有取得 `lib/site-config.json` 的内容，也不能确认基线使用该路径。`finalize.py` 的历史 V4 结果中有 `analytics: False`，这是历史归档元数据，不是当前站点设置或线上行为证据。

### Shipsite 提供的站点设置

以下值来自本任务随附的 Shipsite 站点设置，不来自固定基线的文件读取，也不应从旧补丁重新寻找或推导标识：

| 设置字段 | 平台提供的精确值 | 当前仓库读取状态 |
| --- | --- | --- |
| `analyticsTags.ga4` | `G-BDB8FEE0YP` | 未取得设置文件或读取逻辑 |
| `analyticsTags.plausible.src` | `https://plausible.shipsolo.io/js/script.js` | 未取得设置文件或读取逻辑 |
| `analyticsTags.plausible.domain` | `invisibletextkit.com` | 未取得设置文件或读取逻辑 |
| `analyticsTags.clarity` | `zre055i6vi` | 平台已有设置，本任务不接入 Clarity |

平台已给出 GA4 测量 ID、Plausible 站点标识及脚本地址；这不等于已从仓库读取这些字段，更不等于脚本和请求已生效。下一轮应以平台给定值为准，从同一份站点设置读取两家配置，不在页面、Worker 和构建脚本分别硬编码，不引入占位实现。

### 默认分支及最后记录的线上提交

平台只读比较显示，默认分支与最后记录的线上提交均为 `eae1c2c22bdf`，相对固定基线为 ahead 42 / behind 2。差异文件列表包含 `site-settings.json`、`site-analytics.mjs`、`site-measurement.test.mjs`、`worker-domain.mjs`、`wrangler-domain.jsonc`、`package.json`、`indexing.test.mjs`，另有 `site-events-client.mjs`、`site-events-worker.mjs` 等文件。

这是可追查的统计相关改动线索，但只取得文件名差异，未取得这些版本的文件正文、原统计提交差异或平台保存的补丁。不能据此确认设置结构、具体实现、采集地址、测试结果或当前活跃 Worker 版本，也不能认定这些差异全部属于原统计补丁。不可整体移植分支差异或覆盖已集成的构建修复。

## 2. 权威构建入口与模式传递

`README.md` 的 Authoritative release、`package.json` 的 `deploy` 和 `tools/check-source.py` 对发布配置的断言共同指向 `wrangler-domain.jsonc`。其入口为 `worker-domain.mjs`，Worker 名称保持 `invisible-character-dev-preview`，自定义域名保持 `invisibletextkit.com` 和 `www.invisibletextkit.com`，静态资产绑定为 `ASSETS`，目录为 `./dist`，启用 `run_worker_first`。名称中的 preview 是历史标识，不代表本次构建的模式。

`wrangler.jsonc` 指向历史 `worker.mjs`，无正式域名路由，仍使用 POSIX 形式的 `PYTHONDONTWRITEBYTECODE=1 python3 build.py preview`。它不是发布入口，不应据此切换部署目标或修改历史配置。

| 路径 | 基线中可见的模式传递 |
| --- | --- |
| `package.json` → `scripts.build` | `node tools/build.mjs preview`，`ci` 也调用该构建脚本。 |
| `wrangler-domain.jsonc` → `build.command` | `node tools/build.mjs production`，当前配置固定传入 production。 |
| `tools/build.mjs` | 从命令行取 `preview` 或 `production`，缺省为 `preview`，拒绝非法参数；通过 `spawnSync` 的 `env` 向 Python 子进程设置 `SITE_BUILD_MODE` 和 `PYTHONDONTWRITEBYTECODE`，不依赖 shell。 |
| 内层冻结构建 | 两种外层模式均设置 `sys.argv = [str(entry), 'preview']`，调用 `build-power.py` 的 `build()`，保留 noindex 基础产物。内层 preview 不是外层正式模式的判据。 |
| `worker-domain.mjs` | `fetch(request, env, ctx)` 当前按主机名判断 `formal`，没有读取 `SITE_BUILD_MODE` 或统计开关。未见外层模式传入 Worker 运行时的绑定或产物。 |

**尚未解决的边界：** 若预览执行器直接采用权威 Wrangler 配置的当前 `build.command`，它也会收到 `production` 参数。不能把 npm 预览参数、正式域名判断或构建子进程环境变量当成 Worker 已获得可信构建模式的证据。当前快照未提供 Shipsite 预览命令覆盖或生产专用绑定的证据。

下一轮应核对平台真实预览和正式构建调用方式，确保共享配置不会默认把预览标记为生产。沿用现有跨平台入口，使正式发布显式选择生产模式，并将可信模式传至共享页面逻辑；缺失、未知或预览模式均关闭统计。正式域名检查作为附加限制，不能替代构建模式检查。不得改变 Worker、域名或资产绑定来规避此问题。

## 3. 冻结文件和完整性边界

`tools/build.mjs` 的 `PortablePaths.visit_Call()` 在内存中将构建器里的 `str(...relative_to(...))` 转换为 `.as_posix()`，并为未指定换行方式的 `write_text` 设置 LF。`load_builder()` 限定可加载的构建器，外层要求 `power-lock.json` 和 `zalgo-lock.json` 存在。Windows 依次尝试 `py -3`、`python`、`python3`，使用 `shell: false`。可见的 `build.py` 使用 `shutil.copyfile` 复制文件。

`build-power.py` 的 `build()` 对 `power-src`、`power-contract`、`power-tests` 的实际文件集和锁内文件集做相等比较，并逐项校验 SHA-256；还检查生成资产数量为 66。`build.py` 逐项校验 `repair-round1-lock.json` 中的摘要。路径格式适配不应删除文件、过滤差异、跳过断言或调整摘要。

统计适合在正式 Worker 的 HTML 响应层接入，不需要修改冻结的页面生成器、工具源码、冻结合同、测试夹具、锁文件或 `dist` 中已校验的资产。不要通过重写清单、增加冻结资产数量或重新冻结锁来容纳统计脚本。上述检查仅为源码所示约束，尚无本轮执行结果。

## 4. 共享页面响应与 CSP

### 共享 HTML 接入点

`worker-domain.mjs` 默认导出的 `async fetch(request, env, ctx)` 是正式域名共享入口：

1. `formal` 判定正式域名及 www。DEV 和本地主机直接转交 `accepted.fetch(request, env, ctx)`；其他未知主机返回 403。
2. www 或非 HTTPS 正式请求返回 308；`/robots.txt`、`/sitemap.xml` 走独立响应。
3. 正式页面请求在内部改写主机名为 DEV，调用从 `worker-zalgo.mjs` 导入的 `accepted.fetch()`，再复制响应头。`publicPaths` 来自 `routes-zalgo.mjs` 导出的 `routes`，`indexable` 要求响应状态为 200 且路径属于该集合。
4. `Content-Type` 包含 `text/html` 且不是 HEAD 时，现有逻辑读取 HTML、替换正式来源、更新可索引页 robots 标签，并删除 `ETag`、`Last-Modified`、`Content-Length`、`Content-Encoding` 后返回响应。

下一轮应复用第 4 步的共享响应处理，在明确为生产构建、规范正式域名、GET、`indexable` 且为 HTML 的条件下，从同一份设置生成两家的统计内容，每页只插入一次。不能只依赖 HTML 类型，因为 404 也可能返回 HTML。保留现有来源替换、索引策略、失效响应头清理及 HEAD 空响应。预览、本地、错误页、静态资源、跳转、robots 和 sitemap 均不注入。不要对每个语言和工具模板分别修改。

`routes.json` 和 `route-data.mjs` 对应较早的路由层，不能替代正式入口实际使用的 `routes-zalgo.mjs`。后者正文未包含在本次快照中，不能凭旧列表声称已核对全部正式路由。

### CSP 最小边界

实际下游 `worker-zalgo.mjs` 的 `securityHeaders` 定义 CSP，`reply()` 将其加入响应。`worker-domain.mjs` 通过 `new Headers(response.headers)` 继承。与统计有关的现状是 `default-src 'none'`、`script-src 'self'`、`connect-src 'none'`、`img-src 'self' data:`。`worker.mjs` 和 `worker-fancy.mjs` 也有类似定义，但不是本次正式共享响应的修改位置。

- 只在满足正式统计条件的共享 HTML 响应上按需调整 CSP，不改变冻结下游 Worker 或预览的安全头。
- `script-src` 保留 `'self'`，只加入已确认的脚本来源。平台提供的 Plausible 脚本来源为 `https://plausible.shipsolo.io`；GA4 脚本来源仍需从原改动确认。
- `connect-src` 现为 `'none'`，启用时应替换为经确认的必要采集来源，而不是把 `'none'` 和其他来源混用。不能由脚本地址推断采集端点。
- 只有经原配置及网络行为证实需要图片形式的采集时才调整 `img-src`。如有内联初始化，优先复用原实现的受限授权方式，不新增宽泛的脚本 `'unsafe-inline'` 或通配符。
- 保留与统计无关的默认、样式、字体、对象、基础 URL、表单及嵌入限制。当前缺少双方完整脚本和采集配置，不能给出已验证的最终来源清单。

## 5. 需要 Shipsite 恢复的原改动

请 Shipsite 将平台保存的原统计补丁挂载到现有变更 `chg-a5e5bd0bd58f4b5ea3e9`，或提供原统计提交的可读差异及必要上下文。优先恢复与统计相关的设置、共享模块、Worker 接入及测试，不另建变更，不整体搬运默认分支。

| 缺失的仓库证据 | 恢复要求 |
| --- | --- |
| 站点设置文件及读取位置 | 提供原 `site-settings.json` 或实际使用的站点设置文件、字段结构、导入及读取函数。核对平台已给出的 `analyticsTags`，不从旧补丁选取替代标识。 |
| GA4 原实现 | 提供包含测量 ID 使用位置、脚本 URL、初始化、页面浏览事件及采集来源/路径配置的可读差异；测量 ID 以平台的 `G-BDB8FEE0YP` 为准。 |
| Plausible 原实现 | 提供站点标识绑定、脚本属性、加载逻辑、采集端点及覆盖参数的可读差异；站点与脚本使用平台已给出的 `invisibletextkit.com` 和 `https://plausible.shipsolo.io/js/script.js`。 |
| 共享统计及安全策略 | 提供原共享模块、模式判定、HTML 插入点、CSP 修改和相关测试；确认默认分支差异中的 `site-analytics.mjs`、`site-measurement.test.mjs` 是否属于原统计改动。 |
| 模式与发布边界 | 提供权威 Wrangler 配置在预览和正式发布中的实际模式选择、传递及 Worker 可见方式，避免共享的 production 参数污染预览。 |

缺失的是可复用的原实现及其仓库上下文，不是平台已经明确提供的统计标识。本任务不凭常见服务默认值补造配置，也不把上轮输入缺失诊断描述成已确认的 Windows 预览失败。

## 6. 下一轮最小实施范围

取得原补丁后先逐项对照固定基线及现有线上差异，避免重复注入或覆盖已有功能。以下仅是后续实施候选范围，不是本轮写入授权：

1. 原站点设置文件一份，优先核对 `site-settings.json`，不创建第二套配置源。
2. `worker-domain.mjs` 的共享 `fetch()` 响应分支；若原补丁确有 `site-analytics.mjs`，复用该模块集中处理配置和双统计，避免在多个 Worker 复制逻辑。
3. `wrangler-domain.jsonc` 的模式选择，以及仅在确有必要时调整 `tools/build.mjs` 或 `package.json` 的模式传递。保留当前跨平台入口、目标和文件完整性机制，不修改历史 Wrangler 配置。
4. `domain.test.mjs`、`indexing.test.mjs` 中相关覆盖，或复用原统计专用测试 `site-measurement.test.mjs`；只在测试发现需要时调整测试入口。专用模块和测试正文尚未取得，应在下一轮明确授权后处理。

不将事件数据库、迁移、其他跟踪服务、首页文案或工具功能纳入本次双统计接入。

## 7. 后续运行时验收清单（全部待验证）

源码中的 `domain.test.mjs` 覆盖正式页面、预览首页字节一致性、重定向、错误、HEAD 和静态资产；`indexing.test.mjs` 按正式路由测试索引、DEV、robots 和 sitemap。两者模拟 `ASSETS.fetch`，不能证明浏览器发出了或没有发出统计请求。`tests/worker.test.mjs` 导入历史 `worker.mjs`，不能作为正式 Worker 双统计验收依据。

| 待验证事项 | 应记录的真实证据 |
| --- | --- |
| Windows 预览构建与完整性 | Shipsite 使用 `wrangler-domain.jsonc` 的实际命令、模式、构建结果、冻结文件集与哈希检查结果、预览版本及 URL。确认预览未被共享配置标为 production。 |
| 设置读取与页面覆盖 | 分别记录预览和正式版本实际读取的设置文件、字段结果、有效模式及统计启用状态。候选路由为 `/`、`/ja/`、`/privacy`、`/text-repeater`、`/text-cleaner`、`/fancy-text-generator`、`/zalgo-text-generator`，另检查 `/not-found`、HEAD、静态资源和跳转。以上来自测试源码，不是已访问清单；验收须填写实际访问的 URL、状态和结果。 |
| 预览浏览器零请求 | 在真实浏览器中从导航开始保留网络记录，逐页核对两家脚本、采集请求及原补丁配置的代理端点均为零；留存带路由和版本的网络证据。不能以 CSP 拦截、HTML 搜索或构建日志代替。 |
| 正式版本匹配 | 前置检查通过后由 Shipsite 按现有合并发布流程自动上线，核对实际合并提交、Worker Version ID 与活跃流量版本，确认规范正式域名服务的是待验版本。最后记录的提交不能代替本次核对。 |
| 正式浏览器双统计 | 在 `https://invisibletextkit.com` 的实际页面上分别记录 GA4、Plausible 脚本 URL、成功加载结果、采集请求 URL、对应测量 ID 或站点标识、事件及成功响应状态。检查无重复注入或 CSP 阻断。仅看到脚本、构建成功或部署成功均不能证明采集成功。 |

本轮未执行构建、测试、预览、部署或浏览器检查，没有实际路由访问结果、仓库设置读取结果或网络记录。上述操作由 Shipsite 运行时负责。若再次遇到同一个预览阻塞，保留错误、命令及版本信息，向平台报告并停止，不重试、不另建变更。
