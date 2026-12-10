# A1 合同交接 · batch1-v1

## 当前结论
**合同与竞品补证已交齐；没有实现新工具，没有部署，没有修改V4/历史/根控制板；无活动并写冲突。** 当前只是作者提交的独立审查候选，最终业务裁决只能由 default 给出 `CONTRACT_READY` / `NEEDS_REPAIR`。本文件不是作者自签放行。Owner已批准本批两个方向，不再等同一方向批准。

## Deliverables（从本文件所在目录解相对路径）
权威根：`/home/projects/invisible-character-planning/tool-expansion-batch1/contract/`

1. competitor-report.md + traffic-evidence.json：两类各一个同域可核验排名代表，4条新文档双视口合成旅程；桌面/390首屏与恢复图、contact-fresh.png及JSON，复制失败/Undo/次数0观察。
2. prd.md：权威中文自包含PRD，ICP/JTBD/旅程/功能优先级/状态/风险/视觉/NFR/验收/Owner决策。
3. page-copy.md + copy-manifest.json：两页英文完整冻结块；后者由validate-package从前者读出，统计冻结文本而非虚称已渲染。新页不用免责长条；只在触发时给操作指导。
4. route-contract.json：原六语言24路由保留，加两条en路由；无假翻译/薄次数/平台页；header/footer/Other Tools互链；noindex/既有origin/robots/sitemap404保持。
5. design-contract.json：引用真实V4纸色/墨色/绿色，桌面/390布局顺序、44px、CTA位置、控件type/IDs/默认值、长输出/有界diff、手选与空状态；是冻结设计合同，不是工作产品UI。
6. data-contract.json + 五份schemas：完整请求/结果/diff/复制事件与状态；预算、行尾、原文、精确复制/生命周期。
7. fixtures/core.json + fixtures/cleaner-matrix.json + fixtures/diff.json：74个核心literal与11个diff例子，含16种选项组合、10万空行、精确预算与+1。大期望串由独立作者记法展开为JSON字面量，没调用产品SUT。
8. copy-journeys.json + copy-identity-probes.json：14条57步literal生命周期；复制身份三元组、strict legacy、pending/hang/旧回调/不可信/空结果/卸载。validate-copy是独立简化合同解释器，不是V4或未来产品controller。
9. validate-contract.py、validate-copy.py、test-mutations.py、adapter-runner.mjs、validate-package.py；validation-result/copy-validation-result/mutation-result/package-validation为真实执行证据，不是产品QA。
10. upstream-lock.json/guard.py：314项只读输入hash；artifact-manifest.json/contract-bundle.zip/package-result.json在最终打包时产生。包不复制整个V4源树，也不含账户材料/凭据。ZIP保留必要公共事实片段、原图表数值与合成截图；长网页正文/无关搜索摘要仅在本机保留，路径/字节/SHA列于local-only-evidence-manifest.json，避免重复分发源站文章。验证入口不依赖那些长原文。test-isolation.py已真实在新目录以显式只读源根跑通合同套件，原件hash不变且临时目录已删除；不是产品冷build。

## 真实来源与V4接棒
当前最新接受裁决已回读 project-control.md 首部以及 `orchestrator-evidence/optimization-v4-deploy/default-review/review-default.md`：DEV_V4_ONLINE_QA_GO_ACCEPTED；该归档记录唯一开发预览 `https://invisible-character-dev-preview.syaoyong.workers.dev`、Version `4b72c664-e3af-4238-9f94-f8a824d65a3f`。本卡**没有再次远端查询部署版本**，不把旧审查回读写成新的线上QA。

权威当前作者源树：`/home/projects/invisible-character-planning/optimization-v4/`。
- 源码：app/src/core.mjs、controller.mjs、ui.mjs、app/style.css。
- 构建：build.py；命令 `PYTHONDONTWRITEBYTECODE=1 python3 build.py preview`，必须在将来的隔离派生实现树运行，**不要在冻结V4原树执行**。
- 资源/边缘路由：routes.json、worker.mjs、route-data.mjs、wrangler.jsonc；content/{en,pt-BR,id,es,hi,ja}.json、freeze-lock.json、implementation-lock.json；notices/license.raw。
- 现行行为：spec.md、contracts/v4-contract.json、contracts/v4-journeys.json。V4已替代历史“Generate后Copy”流程与success timer清成功。core中U+3164专用生成器不能直接冒充任意文本引擎；复用的是已验证的动作/身份/锁模式，新引擎与schema要按本批合同实现。
- 自包含冻结包：optimization-v4-candidate.zip；历史已部署独立clone为 `orchestrator-evidence/optimization-v4-deploy/default-review/candidate/`（本卡已只读列目录确认，build.py/app/content/dist直接在candidate下，无额外optimization-v4层）；事实以原ZIP与manifest为准。
- V4构建器严格锁24路由与既有文件hash。新26路由/新模块必须在派生树显式版本化guard/源码清单/合同；不靠关闭锁、自动重冻或修改原V4过检。

历史输入只读：tool-expansion-research/content-lab/{report.md,implementation-handoff.md,page-matrix.json,evidence.json,synthetic-fixtures.json}、tool-expansion-research/parent-assessment.md、prd/prd-v2.md、contracts/、copy/、design/、app/、preview/、optimization-v3/。旧流程/旧公开权限false快照不覆盖Owner当前本批实现批准，但旧研究也不授予部署。

### all与两站身份：明确未解决的差异缺口
已只读检索当前控制板、研究交接及default会话：20261203_113338_36047d08，Owner消息142764提出“all topic前面修复2个invisible网站”，142961批准本批。另以“两个站”“invisible all”“invisible 修复”查default历史，仅找到该要求和已知V4/cron记录，未得到第二站正式URL→源码→部署→授权的一对一表。不能把.net/.com竞品当Owner两站，也不能把六语言/两个版本当两站。

本卡因此只冻结**已知V4开发派生分支**。第二站的正式身份、各站受众/分工、允许路由与差异化仍UNKNOWN；不镜像两站、不改正式站、不触碰已有线上内容。这个缺口只阻断站点归属/镜像/正式发布，不阻断已批准的本地实现；default不得用它让安全实现停回“等方向批准”。

## 证据边界与采纳
- 主代表：Browserling重复器、TextCleaner清理器。Tranco现有图表2026-12-03同域rank110538/3865172；这是域级流行度排名，不是确认月访问/工具页流量。primary月访问、国家/设备/渠道未知。
- Editpad工具HTTP与浏览器都跳到ilovenote.net；Editpad的公开510.7K/October2026估算不转给最终域。旧February3.6M/96.97K/567.81K摘要不当确认数据。
- competitor-report逐项把少字段/就近动作、Undo与显式选项、失败恢复转成fixture与QA；不抄竞品文案、样式、字库，不声称免费/多功能是独家壁垒。
- Semrush验证/Similarweb403/HypeStat阻断/checker验证失败停止；TrancoAPI429停止；只读既有图表。未登录、取token或绕验证码。web_extract配置不支持正文与execute_code审批拒绝均未取得数据，不改权限/后台。
- fresh四条独立新页面实跑；Chrome仿真不是手机，接口mock不是OS。cleanup.json回读5个已知ID均No target、原ilovenote URL亦不在列表；首次清理因原标签已不存在而断言退出，**没有执行关闭调用，不假报人工关闭成功**。

## 必须保留的语义裁决
1. Repeater计数采用规范ASCII整数1–10000，不接受前导0/首尾空白/科学计数（与首页宽松数量框有意分开）；无/空格/LF/字面自定义分隔，n−1份。总输出双预算先算，原文不trim/normalize/截断。
2. Cleaner四开关全false；处理顺序normalize→ASCII行边trim→U+0020合并→空行删除；每记录自己的delimiter跟着保留/删除，没有虚拟尾记录，不额外剥尾LF。原字段与结果分开；同input_revision内一层Undo，输入变更不能撤销回不同原文。
3. 文本/字节、最多8差异内容节点、长行2000、inline文本4000、上下文512等已冻结。diff是单连续替换，不是最小编辑。describeDiff只接受已通过本批输入/输出预算的内部字符串，不是任意无界外部API。
4. UI原文边界是textarea已捕获值，不是原文件字节；pure engine的CRLF必须保留。复制用不可变snapshot，不从textarea.value重取。实际DOM已证明普通pre会丢尾LF；合同改用选区外尾标记+精确Range+字符串相等检查，不相等就失败，绝不谎报载荷正确。OS结果仍NOT_RUN。
5. Repeater一次手势生成复制；Cleaner先Clean查看、再一次Copy，避免未看清破坏性结果就外写。编辑不复制，pending全局锁，三元身份与旧timer防污染，10秒不解锁，success保留，BFCache销毁后重载。
6. 只给英语新工具，旧24页与已有hreflang保持，新工具无翻译伪路由。新英语页语言picker省略，非英文旧页只增加明确(English)工具链接；首页主词/正文不重写。所有隐私事实须经实现Network检查才接受，必要托管披露/notice不删。

## 真实复跑（合同，不是产品）
在项目根运行：
```sh
PYTHONDONTWRITEBYTECODE=1 python3 tool-expansion-batch1/contract/validate-package.py
```
该命令只在contract内记录新日志/manifest文本，不构建产品、不访问网络、不部署。会重新写作者运行证据，default如需保留作者快照，应先复制contract到独立审查目录，并在原项目树保持只读。单项只读/不record命令：
```sh
PYTHONDONTWRITEBYTECODE=1 python3 tool-expansion-batch1/contract/validate-contract.py
PYTHONDONTWRITEBYTECODE=1 python3 tool-expansion-batch1/contract/validate-copy.py
node tool-expansion-batch1/contract/adapter-runner.mjs --check-fixtures
PYTHONDONTWRITEBYTECODE=1 python3 tool-expansion-batch1/contract/guard.py --verify
```
隔离审查可把本目录复制/解包到 `tool-expansion-batch1/contract/review-default/isolated/` 等独立目录，设置 `BATCH1_UPSTREAM_ROOT=/home/projects/invisible-character-planning` 后执行其中validate-package.py；只读上游根可显式注入，不需要复制庞大历史目录。原路径运行时默认根已正确；不要在冻结作者原件上用--record重写证据。复制轨迹是规范解释器而非产品controller；只有真实实现的adapter/浏览器结果才可升级产品验收。当前目录不是Git仓库（rev-parse实际返回not a git repository），无commit/push；batch1-v1+manifest哈希是包版本，不冒充Git提交。

未来真实产品导出repeat(request)、clean(request)、describeDiff(input,output)，返回严格schema对象；用：
```sh
node tool-expansion-batch1/contract/adapter-runner.mjs --adapter /ABSOLUTE/IMPLEMENTATION/core.mjs --output /ABSOLUTE/REVIEW/product-outputs.json
```
该runner按literal deep equality，不调用SUT造expected；schema输出校验另需用本卡schemas逐项验证。未传adapter会明确退出2/NOT_RUN，已实际验证此拒绝路径，不把fixture stub当产品通过。

## Acceptance / P0 P1 P2
作者已实跑74core/11diff共413合同检查、Node独立47字串口径/7预算、14复制轨迹57步及4负向轨迹、16真文件合同mutation并恢复绿；314原输入hash保持。最终细项/时间以package-validation.json为准。这里不是新产品SUT/浏览器/性能/独立QA通过；真实实现后需qa-plan全量与default另写的负向旅程。
P0：假Copied/原文破坏/文本外发/越权部署；P1：资源无界、CRLF尾规则错、旧快照复制、跨输入Undo、旧24页退步；P2：排名不证明工具流量、SEO商业WATCH、真机/其他引擎/OS/平台/母语/Unicode历史法律UNKNOWN。

## Default接棒（不自派工）
先回读完整合同并独立实跑/核实际截图，唯一裁决CONTRACT_READY或NEEDS_REPAIR。通过后**立即由default创建依赖本卡的实现卡交content-lab**，按本批文案/设计/API数据合同在独立派生目录落地，再交default独立功能QA；不重复问Owner是否做第一批，不让研究旧“待批准”措辞阻断已授权链。
本卡没有创建下游。dev部署仍由总管核对当前授权范围后安排专职执行与线上回读；正式域/DNS/索引/广告/分析/付款/账号/真实用户数据/公开推广不继承。实际quota时保存断点与reset，未知至少2h冷却，不换账号。

[NEEDS_REVIEW]
