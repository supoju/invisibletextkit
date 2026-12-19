# Power 构建可信原件与合规恢复路径

任务：`task_10e4ee6069794a689a43`  
固定基准：`main` / `10d677832a6b2119cd088ce030255d06d7a98e5e`

## 1. 结论与停止条件

**阻塞：当前没有可追溯且原始字节 SHA-256 与冻结锁完全匹配的 `build-power.py` 原件。停止恢复，不重建构建器。**

平台提供的证据表明，默认分支 HEAD 和最后记录的线上提交都是上述基准。提交相同不能证明 Git blob、实际检出文件及 ShipSite 密封源码包中的文件逐字节相同，也不能证明正式构建成功。

本次可读材料是仓库文件的文本快照和平台提供的提交查询结果，不包含 Git 对象库、工作树原始字节、密封源码包或可执行命令的环境。以下是静态分析及后续只读取证方法，不是构建修复或运行结果。

## 2. 冻结规则与证据清单

| 证据 | 当前可确定的值或状态 |
| --- | --- |
| 锁文件及键 | `power-lock.json` → `build-power.py` |
| 期望原始字节 SHA-256 | `e664beda030bd199c10c0bac8161b82309246773b853634a65307da659e1b24c` |
| 基准提交 | `10d677832a6b2119cd088ce030255d06d7a98e5e` |
| 基准 `build-power.py` Git blob OID | 缺失，未提供对象或树条目 |
| 基准 blob 原始字节 SHA-256 | 缺失，不能从展示文本可靠计算 |
| 干净检出文件原始字节 SHA-256 | 缺失，未提供工作树字节 |
| 密封源码包成员原始字节 SHA-256 | 缺失，未提供对应版本包及成员字节 |
| 历史候选提交、blob OID、原始摘要 | 缺失，未取得可读取的历史对象 |
| 可信历史匹配结果 | 未能认定任何匹配原件；不是已遍历完整历史且无匹配的结论 |
| LF、CRLF、孤立 CR、BOM、末尾换行及代码差异 | 均未判定，缺少可逐字节比较的样本 |

平台对 `45eba2fd` 和 `80e14790` 的提交查询均返回 GitHub API 422（No commit found for SHA）。这两个短串来自已合并策略标识，不能作为已验证提交或 blob 来源，也不能由此推断它们对应哪个 Git 提交。无需重复请求相同短串；需要可读的真实提交历史及对象映射。

`build-power.py` 的 `sha` 使用 `hashlib.sha256(p.read_bytes()).hexdigest()`。`build()` 在执行继承构建前读取 `power-lock.json`，检查 `power-src/`、`power-contract/`、`power-tests/` 中除 `__pycache__` 外的文件集合与锁中对应路径集合完全一致，否则触发 `POWER_CLOSURE_CHANGED`。随后逐项检查全部锁定路径，包括构建器自身及 `wrangler-power.jsonc`，不匹配触发 `POWER_CHANGED <路径>`。

因此，校验对象是文件原始字节，不是 Python 语义、文本解码后的内容、Git 对象 ID 或规范化文本摘要。`tools/check-source.py` 的 `read_text()` 与 `compile()` 只能检查语法，不能替代这一校验。不得删除、改名或重写锁文件，不得关闭断言、减少校验路径、改变摘要算法或改变入口来规避检查。

## 3. 恢复取证所需访问与可复现方法

需要平台提供以下只读访问：

1. 固定基准及其可追溯祖先的 Git 树、提交和原始 blob；若原件来自其他受信发布引用，提供该引用的完整提交 SHA 和来源关系。浅历史不足时需要完整相关历史，而非猜测短 SHA。
2. 与固定基准对应的干净检出工作树中的 `build-power.py` 原始字节及生效的 Git 属性、转换配置。
3. 与该版本和检查 ID 对应的 ShipSite 密封源码包中 `build-power.py` 的原始成员字节、包来源及版本关联；若有解包后的构建输入，也需要该文件的原始字节。

以下命令供获得访问权限后的只读环境使用，当前没有执行。应在已由平台准备、确认对应固定基准的干净工作树中操作，不在本任务中检出或写入任何文件。

### 3.1 确认对象身份和有效属性

```sh
base=10d677832a6b2119cd088ce030255d06d7a98e5e
git rev-parse HEAD
git rev-parse --is-shallow-repository
git ls-tree "$base" -- build-power.py power-lock.json .gitattributes
git rev-parse "$base:build-power.py"
git log --full-history --format='%H %P' "$base" -- build-power.py
git log --follow --format='%H %P' "$base" -- build-power.py
git check-attr text eol filter working-tree-encoding ident export-subst export-ignore -- build-power.py
git check-attr --cached text eol filter working-tree-encoding ident export-subst export-ignore -- build-power.py
git ls-files --eol -- build-power.py
git config --show-origin --get-regexp '^core\.(autocrlf|eol|attributesfile)$'
```

核实 HEAD 与基准相等。配置查询无匹配项时记录为未设置，而不是推断存在转换。若存在过滤器，仅核查对应转换规则及其来源，不运行未知过滤器。若历史发生改名，仅在获得相应历史路径的读取许可后继续追溯。

### 3.2 直接读取 Git 对象并计算未经转换的摘要

以下示例从基准提交自身的锁读取期望值，核对固定的期望摘要，并枚举基准祖先中同一路径的不同对象。`git cat-file blob` 返回对象内容，不经工作树转换；对象 OID 与文件内容 SHA-256 分开记录。任何对象缺失或命令失败均应停止并报告，不得当作无匹配。

```sh
python3 -B - <<'PY'
import hashlib, json, subprocess
from pathlib import Path
base = '10d677832a6b2119cd088ce030255d06d7a98e5e'
name = 'build-power.py'
def git(*args):
    return subprocess.check_output(['git', *args])
def digest(data):
    return hashlib.sha256(data).hexdigest()
def describe(label, data):
    crlf = data.count(b'\r\n')
    print(label, 'bytes', len(data), 'sha256', digest(data),
          'utf8_bom', data.startswith(b'\xef\xbb\xbf'),
          'crlf', crlf, 'lf_only', data.count(b'\n') - crlf,
          'cr_only', data.count(b'\r') - crlf,
          'tail_hex', data[-16:].hex(), 'matches_lock', digest(data) == expected)
if git('rev-parse', 'HEAD').decode().strip() != base:
    raise SystemExit('wrong checkout')
expected = json.loads(git('cat-file', 'blob', base + ':power-lock.json'))[name]
if expected != 'e664beda030bd199c10c0bac8161b82309246773b853634a65307da659e1b24c':
    raise SystemExit('unexpected lock at pinned base')
raw = git('cat-file', 'blob', base + ':' + name)
work = Path(name).read_bytes()
describe('base-blob', raw)
describe('checkout', work)
print('blob_equals_checkout', raw == work)
seen = set()
for commit in git('rev-list', base).decode().splitlines():
    entry = git('ls-tree', commit, '--', name).decode().strip()
    if not entry:
        continue
    mode, kind, oid = entry.split('\t', 1)[0].split()
    if kind != 'blob' or mode not in ('100644', '100755'):
        raise SystemExit('unexpected file type: ' + commit)
    if oid in seen:
        continue
    seen.add(oid)
    data = git('cat-file', 'blob', oid)
    describe('commit=' + commit + ' blob=' + oid, data)
    if digest(data) == expected:
        print('RAW_MATCH', commit, oid, 'equals_base', data == raw,
              'equals_checkout', data == work)
PY
```

该示例只覆盖本地可达的基准祖先和同名路径。浅克隆、不可读对象、改名前路径或其他已授权发布引用缺失时，不能据此宣称完整历史不存在原件。对匹配候选还须核验完整提交、树中路径与 OID、提交来源和发布关系，再记录可信原件身份。不得把当前快照中的代码片段拼接成候选版本。

### 3.3 逐字节比较检出与打包阶段

对同一版本分别保留内存中的历史候选 blob、基准 blob、检出文件、包成员和解包后实际构建输入。使用二进制读取，ZIP 使用 `ZipFile.read()`，tar 使用 `TarFile.extractfile(...).read()`，仅接受唯一、路径明确的普通文件成员，不重新保存源码。对每份样本独立记录来源、字节数、原始 SHA-256、BOM、CRLF/独立 LF/独立 CR 数量及末尾字节；对相邻阶段比较完整字节序列并记录首个差异偏移和长度差。

差异分类仅用于诊断，不参与可信原件认定：

- **完全一致**：原始字节序列相同。仅当来源可追溯且原始摘要命中锁值，才是可信原件。
- **换行转换**：原始字节不同，但仅将 CRLF 映射为 LF 后逐字节相同；若混有独立 CR，单独记录，不能笼统归为普通 LF/CRLF 转换。
- **BOM 差异**：只在文件开头存在可确认的 BOM 增删。UTF-8 BOM 为 `EF BB BF`；其他编码标记另行报告，不猜测转码。
- **末尾换行差异**：主体字节相同，仅末尾一个或多个换行序列不同；逐一记录末尾序列，不使用 `strip()` 或 `rstrip()` 隐藏空格差异。
- **组合格式差异**：在只读内存中分别隔离上述变化后主体完全一致，列出每种变化及其发生阶段。
- **源码内容或其他字节差异**：排除上述格式因素后仍不同，查看原始字节差异与对应行，区分代码、注释、缩进、编码及其他内容变化。不得仅根据当前存在 `add_measurement` 或 Windows 分支就认定其是后加代码。

任何规范化比较都不能代替原始摘要，不能把规范化结果作为恢复文件。不得从锁值反推或试凑候选文件。

## 4. 配置纠正的判定边界

基准 `.gitattributes` 已声明 `* -text`，意图禁用 Git 的文本换行转换，保留 Git 中包括既有换行在内的字节。因此没有依据再添加通用 LF/CRLF 规则。该声明不能证明外部打包器、其他有效属性、过滤器及解包过程没有变更字节。

`.github/workflows/ci.yml` 使用普通 `actions/checkout@v4`。`.github/workflows/shipsite-check.yml` 的 `check` 作业实际由 `shipsite-link --ci-check` 下载密封源码进行检查，稀疏检出仅用于缓存键；其 `read-session` 另有深度为 50 的检出。三者不能作为同一份字节证据互相替代。

| 后续证据 | 合规判断 |
| --- | --- |
| 基准 blob 命中锁，检出不同 | 检查实际生效属性、过滤器与工作树转换。仅在证明仓库内非冻结配置导致转换、且另获写权限后，才评估 `.gitattributes` 等对应配置的最小纠正；当前无此证据。 |
| 基准 blob 与检出均命中锁，仅密封包或解包输入不同 | 定位封包、传输、解包中的首个变化阶段。若由平台转换引起，需要平台修复字节保真；不能假定仓库 Git 属性可控制外部打包器。 |
| 基准 blob 本身不命中锁，历史存在可信匹配 blob | 不是单纯检出问题。应另行批准精确原件恢复任务；只能采用已验证原始 blob，禁止构建时改写冻结输入、借配置合成或猜测重建。 |
| 各阶段均命中锁 | 不能再归因于此文件。需要实际失败日志和对应构建输入，按原冻结检查定位其他失败项。 |
| 历史不可访问或无可信匹配 | 停止，不修改配置、源码、锁或检查，不以覆盖层替代冻结构建。 |

当前属于最后一行。不存在已获证据支持的配置修复或可执行恢复补丁。

## 5. 必须保持的正式构建及 CI 顺序

以 `package.json` 的实际脚本为准，保留以下入口：

1. `wrangler-domain.jsonc` 的正式构建命令为 `NEXT_PUBLIC_BUILD_ENV=production PYTHONDONTWRITEBYTECODE=1 npm run build`。
2. `npm run build` 执行 `NEXT_PUBLIC_BUILD_ENV=preview python3 -B build-power.py preview && node build-measurement.mjs`。内联的 `preview` 仅作用于 Python 命令，使冻结构建先产生未加入统计的基础产物；Node 覆盖层读取外部构建环境。冻结检查先于继承构建及所有后续覆盖层。
3. `build-measurement.mjs` 从临时输入树调用现有构建器的 `add_measurement`，对生成副本加入操作钩子，按环境选用生产统计或预览事件入口，并更新生成清单。它依赖构建器实际导出的该函数，恢复原件后必须核对接口兼容性。
4. npm 自动执行 `postbuild`，顺序为 `node build-narrow-no-break-space.mjs && node build-home-empty-text.mjs && node build-text-repeater-examples.mjs && node build-id-search-metadata.mjs`。两个已合并页面覆盖层均应保留。
5. `.github/workflows/ci.yml` 使用 Node 版本文件、Python 3.12、`npm ci`、`python3 -m pip install -r requirements-ci.txt`、`npm run ci`。现有 CI 脚本严格依次执行 `npm run check && NEXT_PUBLIC_BUILD_ENV=preview python3 -B build-power.py preview && python3 power-tests/contract.py && npm run build && npm test`。
6. `power-tests/contract.py` 在页面覆盖前要求 Power 基础产物为 28 条路由、66 个资源，并检查数据契约、来源、页面结构及 `zalgo-inherited-lock.json`、`zalgo-lock.json` 的原始字节摘要。不能把覆盖后的清单拿去替代该阶段，不能删减检查。

`build-release-overlay.mjs` 导出 `applyReleaseOverlay()`，负责葡语入口、清理器内容及相关页面链接；它不是 `package.json` 中单独列出的命令。其调用者的完整源码不在本次可读材料内，因此不推断精确的间接调用位置，不新增重复调用。

### 独立的 CI 静态冲突

`site-measurement-integration.test.mjs` 的 `formal release target, D1 binding and product build remain authoritative` 测试对 `pkg.scripts.postbuild` 使用严格相等断言，预期链在 `node build-text-repeater-examples.mjs` 结束。当前 `package.json` 在该步骤后还包含 `&& node build-id-search-metadata.mjs`。两个字符串不相等，这一静态冲突独立于 Power 摘要问题，即使取得原件也需处理。

后续应在获得对应测试文件修改许可、确认不属于任何继承冻结集后，使该断言精确覆盖已合并的四步链，保持顺序和严格性，不删除印尼语步骤、不降低为宽松匹配、不跳过测试。本轮不修改该文件。现有可读测试未提供针对印尼语两个最终元数据值的专用精确断言，后续应明确核对产物。

## 6. 必要差异的覆盖层归属

在取得可信原件并完成真实差异分类前，不认定当前任何代码块必须迁移。以下路径是按已有职责划分的后续审查位置，不是本轮写授权：

- `build-measurement.mjs`：若可信原件缺少或具有不同的统计辅助接口，先审查该覆盖层当前对 `add_measurement` 的依赖。经批准后，必要的统计挂接、生成副本处理、环境选择和清单更新应归此层；不得向可信冻结原件追加实现。保留原有同意机制、隐私披露、Clarity 遮罩、操作事件和单一加载入口，不增加设置服务依赖。
- `build-release-overlay.mjs`：保留现有葡语、清理器和跨页链接职责，不以其替代 Power 构建或重做两项已合并内容。
- `build-text-repeater-examples.mjs`：既有英文单字符示例覆盖层，不重复生成。
- `build-id-search-metadata.mjs`：既有印尼语首页标题摘要覆盖层，不扩大修改范围。
- `site-measurement-integration.test.mjs`：上述独立的四步链契约冲突，须另行授权审查。

冻结检查发生在所有这些覆盖层之前，因此它们不能修复或掩盖输入摘要失败。若真实差异涉及冻结构建核心且没有合规覆盖位置，应停止并上报，不创建替代构建器。

## 7. 已合并页面及回归约束

### `/text-repeater`

`route-data.mjs` 映射英文页面到 `text-repeater.html`。`build-text-repeater-examples.mjs` 保留原 `<title>`、H1 和工具主体，移走工作台之前的原介绍段，将两组示例置于 `#text-details` 结束之后、原介绍段之前。生成清单中仅更新该页面对应的摘要。

- 原 H1 为 `Text Repeater`；现有测试要求 `<title>` 包含 `Text Repeater`。完整原始 `<title>` 字符串未在可读快照中提供，后续必须以可信基础产物逐字比较，不猜测、不改写。
- 验收中的 `Repeating one character with and without a separator` 是需要核对的单字符连续/分隔对照。当前合并覆盖层实际使用两个 H2：`Repeat a single character with no spaces` 和 `Add a separator between copies`。快照中该对照短语不是这两个 H2 的字面值；不得将其误报为已有标题，也不得擅自新增或替换标题。
- 保留 text repeater / character repeat 的操作语义：输入 `A`、数量 `3`，`None` 输出 `AAA`，只将分隔设置改成 `Space` 时输出 `A A A`。结果、示例和剪贴板均须精确一致，无前导空格、无尾部分隔符。
- `text-repeater-examples.test.mjs` 约束唯一锚点、错误时拒绝猜测、幂等性、其他页面不变、引擎输出、复制控制器、清单摘要及既有链接。示例不得增加表单、脚本或其他交互控件。
- 浏览器 QA 环境需保留 320×568 和 1365×768 检查：不滚动即可编辑 `#repeat-input`，可见且可命中高度至少 44 像素；数量、分隔选择、生成并复制、再次复制及结果状态均保持原行为。该浏览器测试在缺少 Playwright 时可能跳过，不能以跳过代替验证。

### `/id` 印尼语首页

`route-data.mjs` 中唯一印尼语首页映射为 `/id/` → `id/index.html`。保留已有 `/id` 访问行为和该映射，不推断或改变未经核实的重定向规则。

`build-id-search-metadata.mjs` 只替换唯一 `<head>` 中的标题文本与 description 的 content 值，并更新 `build-manifest-zalgo.json` 对应条目。已合并版本为：

- 标题：`Teks Kosong – Salin Karakter Kosong dan Cek Jumlahnya`
- 摘要：`Salin 1, 3, 5, atau sejumlah karakter kosong sesuai kebutuhan. Tempel kembali di sini untuk memeriksa jumlahnya dan melihat kode Unicode tiap karakter.`

后续核对这两个值及最终页面摘要，同时保留原正文、语言标记、首屏输入、复制 1/3/5 或自定义数量、粘贴核对数量及 Unicode 展示行为。不得将其扩展为页面重写或其他语言的元数据变更。

### 路由、语言、统计与发布目标

- `route-data.mjs` 列出 26 条基础路由，涵盖 `en`、`pt-BR`、`id`、`es`、`hi`、`ja` 六种语言；英文另含 repeater 和 cleaner。Power 契约阶段为 28 条路由，索引测试在基础 Power 路由外另覆盖 `/narrow-no-break-space`。这些是不同阶段的约束，不能混为一个资源计数。
- 保留 `domain.test.mjs`、`indexing.test.mjs` 与 `site-measurement-integration.test.mjs` 约束的正式站索引、预览 noindex、站点地图、语言入口、`/pt-br` 规范路径、GET/HEAD、重定向、错误页、CSP、统计事件及清单一致性。
- 生产及预览必须保持各自唯一的统计入口。保留现有 GA4 `G-BDB8FEE0YP`、Clarity `zre055i6vi`、Plausible `https://plausible.shipsolo.io/js/script.js` / `invisibletextkit.com` 和既有同意控制，预览不加载生产厂商配置。
- 正式目标保持 `wrangler-domain.jsonc`、`worker-domain.mjs`、Worker `invisible-character-dev-preview`、`invisibletextkit.com` 与 `www.invisibletextkit.com`。不改发布目标、部署命令或绑定，不执行部署；发布和线上验证由 ShipSite 负责。

## 8. 下一轮准入条件

只有拿到可追溯的完整提交 SHA、对应 `build-power.py` blob OID、命中固定锁值的原始 SHA-256，以及同版本检出与打包阶段的字节差异证据后，才能决定是纠正转换配置、交由平台纠正封包，还是申请精确恢复原件的独立任务。需同时核实原件与统计覆盖层接口，处理四步 postbuild 的契约冲突，并在干净检出上保留正式构建和完整 CI 入口。

本轮权限仅覆盖本分析文件。没有原件时保持停止状态；不修改任何冻结输入、锁、校验逻辑、构建命令、页面覆盖层、测试或生产配置。本文件不构成修复交付，也不表示构建、CI、浏览器检查或上线验证已通过。
