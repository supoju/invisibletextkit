# 巴西葡语工具页与文本清理页：移植诊断

任务：`task_8322fa498dbe4189b520`。本文仅供同一变更的后续实现规划，不是产品修复、构建通过记录或上线验收证明。

## 1. 基线与写入前置条件

| 项目 | 证据及状态 |
| --- | --- |
| 固定基线 | `b2732ce9c3b7c6541be984f21d301a14dca49c72`，不得回退到旧集成分支 |
| 默认分支与上次记录的线上提交 | 平台均报告为 `faab34a5468b`，相对固定基线各落后两个提交，文件差异为空；这不是线上访问验证 |
| 干净检出、Node 22、Python 3.12 | 当前只有仓库快照，没有工作目录、命令执行能力或运行时版本记录，未验证 |
| 安装、构建与测试 | 未取得任何命令的原始日志或退出状态，不能判定通过，也不能判定冻结错误已复现 |
| 工作树范围 | 本任务仅允许 `docs/shipsite/changes/pt-br-cleaner-overlay-discovery.md`；没有 Git 工作树，未运行 `git diff --name-only` |
| 部署、浏览器与线上验证 | 未执行，属于 Shipsite 后续权限范围 |

**写入门禁：**运行时必须在应用本任务任何仓库写入之前，于上述 SHA 的独立干净检出确认版本与工作树状态，再按 README 顺序执行：

```sh
npm ci
python3 -m pip install -r requirements-ci.txt
npm run ci
```

保留各步骤完整原始标准输出、错误输出、退出状态及基线标识，不能以本报告替代。若再次出现相同冻结配置错误，立即停止本变更，保留原始日志，不应用补丁、不重冻、不绕过校验、不自动重试或另起变更。当前缺失运行记录，不得把静态分析中的潜在冲突当作实际失败日志。写入后由运行时核对 `git diff --name-only`，并检查新增和未跟踪文件，确保只有指定诊断文件。

## 2. 历史证据边界

只采用平台提供的以下两个原始提交差异，不依赖旧集成分支或任何后续预览修复：

| 提交 | 父提交 | 可见差异 |
| --- | --- | --- |
| `deb028865978187a4dc1839882ff5f78d4ea6d67` | `e6447ca689ed` | 葡语构建叠加、外层 Worker 路径映射、域名与索引测试；变更清单还列出新增 `pt-br-release-overlay.json`（7 行） |
| `6ba424bf46b0b3b87db6ff1af1ae925bf92991c6` | `c58950a1da58` | 清理页构建叠加、内容日期逻辑、引擎与索引测试；变更清单还列出新增 `text-cleaner-release-overlay.json`（37 行） |

平台提供的差异足以确认规范路径和主要行为。当前材料并非下列命令的完整原始输出：缺少 fuller 元数据及两个新增 JSON 的正文。不能据此声称历史对象不存在，也不能复原未展示的原文、例子和选项组合。

```sh
git show --format=fuller --find-renames deb028865978187a4dc1839882ff5f78d4ea6d67 6ba424bf46b0b3b87db6ff1af1ae925bf92991c6
```

运行时应留存该命令的完整输出。需补齐的具体历史内容是 `deb028865978187a4dc1839882ff5f78d4ea6d67:pt-br-release-overlay.json` 与 `6ba424bf46b0b3b87db6ff1af1ae925bf92991c6:text-cleaner-release-overlay.json`；若对象不可达，记录 Git 原始错误，仅补齐对应对象或其可信原始导出，不引入其他分支。以下清单区分原始测试明确断言的行为与依据当前实现推导的要求。

## 3. 葡语工具移植清单

### 3.1 路由、内容及索引

- **目标规范工具地址是 `https://invisibletextkit.com/pt-br`，不是 `/pt-BR/`。** 原始 `domain.test.mjs` 明确要求 `/pt-br` 返回真实工具页 200。当前 `routes.json`、`routes-batch1.json`、`route-data.mjs` 只显示继承的葡语首页 `/pt-BR/` 和物理文件 `pt-BR/index.html`。旧提交复用其工具资产并叠加页面内容，不能把当前首页已存在视为目标已实现。
- 原始 Worker 对 GET、HEAD 的 `/pt-br/`、`/pt-BR/`、`/pt-BR` 返回 308 到 `/pt-br`，保留查询参数。规范地址 GET 200，HEAD 200 且无响应体；正式站的 HTTP、www 继续收敛到 HTTPS 主域。不得循环重定向，不能误改 `/pt-BR/about`、`/pt-BR/privacy`、`/pt-BR/terms` 或其他语言路径。
- 原始映射替换公开路由中的继承路径，内部仍读取继承文件。当前正式包装层从 `routes-zalgo.mjs` 取路由并追加 `guidePath`；应在公开路由投影中保留现有顺序和 `/narrow-no-break-space`，使正式 sitemap 中 `/pt-br` 只出现一次，不包含三个别名。不得改写冻结路由表或增加重复物理页面来规避资产数量约束。
- 继承 `content/pt-BR.json` 的标题 `Caractere Invisível – Copiar e Colar Espaço em Branco`、葡语介绍和工具交互文案；原差异要求 H1 为 `Caractere invisível para copiar e colar`，当前冻结 H1 仅为 `Caractere invisível`。只在叠加层替换目标页的唯一锚点。
- 校验 `html lang="pt-BR"`、唯一 canonical、`og:url`、葡语 `hreflang="pt-BR"` 指向规范地址、英文 alternate 指向 `/`。正式站输出正式主机；开发主机遵循原测试的主机规则。独立预览主机的 URL 规则需平台确认，不硬编码猜测值。
- 仅正式主域的成功公开文档允许响应头及 HTML robots 为 `index, follow`；预览工具页必须同时有 `X-Robots-Tag: noindex, nofollow` 和对应 HTML meta。预览 robots 禁爬，错误和未知路径保持不可索引。禁止用错误页或首页壳的 200 冒充工具页。

### 3.2 入口和工具实测

原始域名测试明确识别以下三个入口来源：

| 来源 | 对应现有资产 | 验证要求 |
| --- | --- | --- |
| `/` | `index.html` | 葡语链接及语言切换、alternate 均指向 `/pt-br` |
| `/text-repeater` | `text-repeater.html` | 可见葡语入口，目标真实可访问 |
| `/text-cleaner` | `text-cleaner.html` | 可见葡语入口，与本地检查链接并存 |

入口文本由 `Português (Brasil)` 和 `caractere invisível` 组成，携带 `lang="pt-BR"` 和 `hreflang="pt-BR"`。葡语工具页反向链接到 `/`、`/#inspect`、`/text-cleaner`、`/text-repeater`，标记英文目标；具体链接文案以原始 JSON 为准。只替换完整首页 URL 的路径部分，保留查询、锚点和葡语支持页。日期仅在内容变更历史确实可用时输出，浅检出或来源不明时省略，不使用构建日期。

保留 `#copy-form`、`#inspection`、`/ui.mjs` 等实际交互绑定。Shipsite 在非晋升预览和上线后均须打开规范工具页，实测快捷数量 1、3、5 及自定义数量的复制、完成反馈和手动粘贴；核对生成内容是预期数量的 U+3164，而不是 U+0020 或空字符串。检查失败后的手动选择路径，不能把选择等同复制。检查 `/#inspect` 返回 200 的根页确有 `id="inspect"` 及 `textarea#inspection`，手动粘贴空值、普通空格、目标字符与混合文本验证本地反馈；不主动读取剪贴板或发送输入内容。

`home-overlay.py` 中的 `data-home-copy` 只作用于英文根页，`app/src/home-copy-check.mjs` 在该分支区分 U+3164、U+0020 和其他码点。不能把英文分支的存在当作葡语页已经拥有相同说明或已经完成复制实测。

**引流门禁：**先在隔离环境确认目标的真实 200、工具功能、重定向与语言标记，再允许同一候选版本中的入口和 sitemap 进入发布验收。不可先单独上线指往失效目标的链接；任何入口目标或检查锚点未验证时均不得对正式用户引流。

## 4. 文本清理页移植清单

原始 `6ba424bf46b0` 的目标为 `/text-cleaner`，资产为 `text-cleaner.html`。移植 title、description、OG 标题与描述、intro、示例、FAQ、指向 `/#inspect` 的本地粘贴检查入口；保留现有工具控件、结果区、复制行为和 Related tools。未取得原始 JSON 前不能声称已有准确的英文原文或完整例子。

当前 `app/src/text-engine.mjs` 的 `defaultOptions()` 将四项设为 false。`clean()` 按物理行解析，处理行边缘 ASCII 空格和 tab、连续普通空格、空白行以及可选的换行归一化。以下是**依据源码推导、等待实际引擎执行比对的测试向量**，不是原始 JSON 的逐字副本或已运行结果。表中使用转义标签展示字符，实际调用必须传真实字符。

| 仅开启的选项 | 输入（可见表示） | 按源码预期输出 | 区分点 |
| --- | --- | --- | --- |
| `collapse_ascii_space` | `A\u0020\u0020B` | `A\u0020B` | 仅合并连续 U+0020 |
| `ascii_line_edge_trim` | `\t\u0020A\u0020\t` | `A` | 仅裁掉行首尾普通空格与制表符 |
| `remove_blank_lines` | `A\n\n\u0020\t\nB` | `A\nB` | 删除空行和仅由 ASCII 空格、tab 组成的行 |
| `remove_blank_lines` | `A\n\u00A0\n\u200B\nB` | `A\n\u00A0\n\u200B\nB` | NBSP 与零宽空格不是该规则的空白行 |
| `collapse_ascii_space` | `A\u00A0\u200BB` | `A\u00A0\u200BB` | 不承诺删除不可见字符 |
| `normalize_line_breaks` | `A\r\nB\rC` | `A\nB\nC` | 换行归一化与删除空行是不同操作 |

可用 `practical-contract/cleaner-matrix.json` 的 `C-MATRIX-0000`、`0001`、`0010`、`1111` 等现有用例交叉核对组合选项，不修改历史夹具。实现时从构建产物 `dist/text-engine.mjs` 导入 `clean` 与 `defaultOptions`，逐条启用已列选项，确认选项键和页面 `data-option` 一致，断言 `result.ok` 及 `result.text` 与独立预期相符，再比对页面展示的实际输入、输出。不能只用静态文案自证。

页面明确解释 `\u0020`、`\t`、`\n`、`\u00A0`、`\u200B` 与真实字符的区别，避免 HTML 折叠空格或不可见字形掩盖差异。保留英文问答及本地检查入口；实际点击检查锚点，确认浏览器本地处理。不要暗示清理器自动删除所有不可见字符或检查器能完整识别所有 Unicode 字符。

## 5. 当前构建调用链与冻结边界

以下为快照代码的静态调用关系，不代表命令已执行。

### 5.1 CI

1. `.github/workflows/ci.yml` 在 main push 和 PR 使用 `.nvmrc`、Python 3.12，执行 README 的安装与 `npm run ci`，设置 `PYTHONDONTWRITEBYTECODE=1` 和 `WRANGLER_SEND_METRICS=false`。
2. `package.json` 的 `ci` 顺序为 `npm run check` → `npm run build` → `npm test` → `python3 power-tests/contract.py`，各阶段以 `&&` 串联。
3. `check` 调用 `tools/check-source.py`，检查 Worker 和域名测试语法、各层 Python 构建脚本可编译性，以及正式 Worker 名称、入口、正式域名和资产派发配置。
4. `build` 的完整脚本是 `python3 -B build-power.py preview && node build-measurement.mjs`。`site-measurement-integration.test.mjs` 对该字符串作精确匹配，不能直接追加命令。
5. `build-power.py` 首先验证 `power-lock.json` 的路径闭包和逐文件 SHA，再调用 `build-zalgo.py` 的 `build()`，再生成 Power 内容和 Zalgo 资产。在生产环境调用 `add_measurement(D)`，随后扫描资产、断言数量并写清单。`build-zalgo.py` 正文不在当前快照，不能断言其内部是否调用其他叠加层。
6. 非生产环境中 `build-measurement.mjs` 先缓存全部路由 HTML，调用 `build-power.py` 的 `add_measurement(dist)`，再用之前缓存的 HTML 加预览事件入口覆盖这些页面；移除生产统计模块、写预览模块、更新清单哈希。生产环境跳过该分支。最后两种环境均验证每页恰有一个匹配环境的统计入口。
7. `npm test` 包含产品与回归测试、`domain.test.mjs`、`indexing.test.mjs`、统计及事件集成测试；最后 Power 合约检查路由、资产、Unicode 来源及两组继承锁等。README 指明当前文本引擎回归是 R7 v2.1，不能恢复旧的 100000 单位测试契约。

### 5.2 正式发布

README 描述的 Workers Builds 主分支门禁为安装 Python 依赖后执行 `npm run ci`，正式发布脚本为 `npm run deploy`。`package.json` 中该脚本使用 `wrangler-domain.jsonc`。这里只记录现有调用关系，不执行部署；实际合并发布及线上核验由 Shipsite 管理。

`wrangler-domain.jsonc` 继续使用 Worker `invisible-character-dev-preview`、入口 `worker-domain.mjs`、正式主域和 www、`ASSETS` 的 `run_worker_first`、现有 DB 绑定。其构建命令为 `NEXT_PUBLIC_BUILD_ENV=production PYTHONDONTWRITEBYTECODE=1 npm run build`，因此正式构建会重新执行完整 build，不会直接发布 CI 工作目录中手工修改的 dist。生产统计由 `build-power.py` 在资产清单生成前加入，后续 `build-measurement.mjs` 校验，不能把 CI 后临时补写 dist 当成共享入口。

### 5.3 共享叠加入口判断

| 候选位置 | 静态证据 | 判定 |
| --- | --- | --- |
| `build-power.py` | `power-lock.json` 明列其 SHA，脚本在调用继承构建前自检 | 冻结；不能直接 cherry-pick 两个旧提交的构建修改 |
| `home-overlay.py` | 定义 `apply(dist)`，改写根页和生成的 `ui.mjs`；已提供的 `package.json`、`build-power.py`、`build-measurement.mjs` 没有直接调用它 | 当前不能证明被执行，更不能证明 CI 和正式发布均执行；未提供的继承构建内部须只读核对 |
| `package.json` 的 build 脚本 | 两环境共用，但现有统计集成测试锁定完整命令 | 禁止改写命令或放宽断言 |
| `build-measurement.mjs` | 两环境都会执行；预览分支会恢复缓存 HTML，尾部执行统计校验 | 不是现成的独立产品钩子；统计层受本任务保护，不能为插入产品叠加而更改其行为 |
| `worker-domain.mjs` 的 `readPage` | 已有动态指南与 `/about` 链接叠加；正式和允许的开发主机均经该函数读取公开文档 | 可研究复用的**响应期**入口，不是构建期入口；不能混称构建已执行新叠加 |

**结论：在已提供的源码中未证实存在符合全部条件的非冻结、显式、产品专用构建叠加入口。** 最小补充是只读追踪 `build-zalgo.py` 及其实际调用的构建模块，确定 `home-overlay.py` 的调用点、覆盖顺序与锁覆盖范围，并核对 `zalgo-lock.json`、`zalgo-inherited-lock.json`。若无此入口，可由后续任务评审当前 Worker 响应期叠加是否能满足产品条件，不能绕过正式构建约束、使用隐藏安装钩子或修改统计脚本。

### 5.4 需要运行时判定的静态冲突

- `power-lock.json` 同时列出 `build-power.py`、`wrangler-power.jsonc`，错误断言形式为 `POWER_CHANGED <路径>`。快照不能代替实际字节 SHA 核对。若原冻结配置错误复现，按第 1 节立即停止。
- `build-power.py` 对普通构建断言 66 个资产，生产增加 2。`build-measurement.mjs` 的预览分支将两个事件资产名加入 manifest 的文件映射，而 `power-tests/contract.py` 对最终清单仍断言 `len(assets)==66`。若两项原本不存在，存在数量冲突风险；必须根据干净构建原始输出确定，不能擅改锁、清单或合约。
- 原始路由变化要求继承的 `/pt-BR/` 改为 308，但当前 `site-measurement-integration.test.mjs` 对从 `routes-zalgo.mjs` 导出的每条路径在 DOMAIN、DEV 均断言 200。若该路由集合仍包含继承路径，则与原始要求冲突。需核对实际导出；未获得测试兼容性评审前不得新增绕过分支、排除失败用例或直接放宽断言。
- `domain.test.mjs` 的 `preview unchanged` 断言 DEV 根页响应字节与 `dist/index.html` 完全一致。只在 Worker 响应时给根页追加葡语入口会违反该契约。因此即使复用响应期入口，也尚不能证明能在不改变现有验收含义的情况下覆盖全部需求。

## 6. Worker 兼容边界

`worker-domain.mjs` 导入的是 `worker-zalgo.mjs` 的 `accepted` 与 `securityHeaders`，不是仓库中的旧 `worker.mjs`。后者是历史预览入口，不能以其实现替代对真实下层 Worker 的核对。

- 当前正式分支先执行主域及协议归一化，再处理事件 POST、统计模块、指南尾斜杠、robots 和 sitemap；其余请求内部改为 DEV 主机，公开 HEAD 通过 GET 读取文档以保持 CSP 一致。`readPage` 处理动态指南、继承 Worker 及 `/about` 的指南链接。正式 HTML 再替换来源、应用成功公开页索引策略和 CSP、删除失效缓存验证头。
- 开发分支仅允许 `DEV`、`127.0.0.1`、`localhost`、`[::1]`；先处理事件、统计模块和指南重定向，公开 GET/HEAD 走共享 `readPage`，其余交给 `accepted.fetch`。非允许主机直接返回带 noindex 的 403。
- 后续路径投影须保持正式及预览分支一致，不覆盖现有指南、`/about` 链接、统计模块、预览事件入口、正式统计入口、CSP、DB 事件分发、HEAD 语义、错误状态、未知主机拒绝及非读取方法限制。不得用旧版本整个 `worker-domain.mjs` 覆盖当前包装层。
- `routes-zalgo.mjs`、`routes-zalgo.json` 和 `worker-zalgo.mjs` 的内容不在当前可读材料，需只读确认继承映射、主机限制、文件派发及别名行为，避免只根据早期 `route-data.mjs` 推断全部正式路由。

## 7. Shipsite 非晋升预览契约

### 已知事实

- 保持现有 Worker 目标不变。正式 `wrangler-domain.jsonc` 配置了正式域名且 `preview_urls` 为 false。历史 `wrangler.jsonc`、`wrangler-power.jsonc` 入口分别是 `worker.mjs`、`worker-zalgo.mjs`，也都设置 `preview_urls` 为 false，不是可直接复用的独立预览契约。
- README 表示原生 Git 仅配置 main 的生产触发器，没有非 main 预览触发器。`.github/workflows/shipsite-check.yml` 描述构建检查及会话，其中只读会话提供工作目录和平台访问通道，但没有给出本任务需要的非晋升发布命令、配置参数或实际版本预览主机。
- 源码中的 DEV 常量为 `invisible-character-dev-preview.syaoyong.workers.dev`。它是允许的代码常量，不代表平台已经为本变更创建或指定独立版本 URL。`build-power.py preview` 的 `preview` 参数同样不是部署隔离或不晋升保证。

### 缺失访问与最小补充

需要 Shipsite 从现行站点设置或部署执行器提供以下只读契约，不需要在仓库中写入凭据：

1. 平台支持的仅创建候选版本、不切换活跃流量的确切命令或 API 操作，以及如何由版本标识证明未晋升、未绑定正式路由。
2. 该操作支持的独立配置路径参数、实际配置来源及允许的独立配置路径；确认不会改写任何被冻结的 Wrangler 输入、不修改正式配置、不复用错误的旧入口。
3. 实际分配的预览主机及 URL、请求进入 Worker 时看到的 hostname，是否存在可信的主机转换；确认预览需要哪些现有资产、事件与绑定，以及与正式数据隔离的规则。
4. 外层 `worker-domain.mjs` 和下层 `accepted.fetch` 如何同时接受该主机或由平台规范化到允许主机，且不放宽任意未知主机的 403 防护；确认页面 canonical、alternate 与资源 URL 的预览主机规则。
5. 由平台提供预览版本与活跃版本的前后对应关系、访问状态及完整验证日志。不得把普通正式部署流程、直接访问现有 workers.dev 活跃地址或某个猜测的版本地址当作非晋升预览。

**当前判定：平台契约未取得，预览受阻。** 预览验收至少需要对实际主机的 `/pt-br` GET 验证 200、葡语工具正文和真实交互、响应头与 HTML noindex、HEAD 无正文、别名 308 保留查询、`/text-cleaner` 真实页面和 `/#inspect` 可用，以及 robots 禁爬。403 即便带正确的 noindex 也必须判失败。不得以解除主机限制或更改生产统计换取预览通过。

## 8. 后续实现的精确文件范围与继续条件

本任务唯一可写路径为本文。下表是后续另行授权的候选范围，不是本次修改清单，也不表示这些文件已全部核实为非冻结。

| 路径 | 后续用途与条件 |
| --- | --- |
| `pt-br-release-overlay.json` | 取自第一原始提交的路径、H1、入口、回链数据；取得原始正文后核对 |
| `text-cleaner-release-overlay.json` | 取自第二原始提交的内容、例子、FAQ 数据；必须用当前引擎验证 |
| `worker-domain.mjs` | 在现有包装层内评审规范路径映射、别名和公开路由投影，保留全部现行兼容逻辑 |
| `domain.test.mjs` | 后续新增真实工具、别名、查询、语言、三入口和回链回归覆盖，不删除已有断言 |
| `indexing.test.mjs` | 后续新增规范 sitemap、预览 noindex、清理结果和检查锚点覆盖，保留现有指南回归 |
| `home-overlay.py` | 仅在证实现行调用点、执行顺序、未冻结且获授权后才能考虑复用；当前不具备写入依据 |

新的产品叠加模块及独立预览配置路径须在共享入口和平台契约明确后确定，不能预先虚构文件名。`site-measurement-integration.test.mjs` 中的路径兼容性为待裁决阻塞，不授权改写校验。`build-power.py`、`wrangler-power.jsonc`、正式 Wrangler 配置、历史预览配置、冻结内容、原始引擎、全部锁、校验脚本及统计配置和实现均保持不变。

继续条件：运行时取得干净基线的真实结果及历史差异缺失部分；不存在要求立即停止的冻结错误；已确定安全叠加入口且解决现有测试契约冲突；Shipsite 已给出不晋升的独立预览契约。未满足时只记录阻塞，不以本文或静态源码分析替代产品交付和验收。
