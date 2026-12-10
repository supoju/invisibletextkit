# 第一批产品合同：Text Repeater + 窄 Text Cleaner

## 结论与授权
本稿是本卡权威中文 PRD；机器细节在 route-contract.json、data-contract.json 与 schemas/。Owner 已于 default 会话消息 142961 同意本批并要求执行；本卡只形成合同，交 default 独立裁决 CONTRACT_READY / NEEDS_REPAIR。通过后由 default 建依赖实现卡，不重复要求 Owner 批准同一方向。不意味着本卡可改 V4 或部署。

仅面向已知 V4 开发分支；首页仍是 Invisible Character，新增 `/text-repeater` 与 `/text-cleaner` 两个英语工具页。旧六语言24路由保留，不制造翻译未完成的工具页。两个真实站与 all 的对应仍无权威映射，详见 handoff；这只阻断镜像/正式站归属，不阻断本地合同和已批准实现。

## 证据与竞争底线
输入：已独立接受的六方向研究五份核心文件、project-control 最新裁决、V4 spec/controller/ui/build 与本轮 browser/ 合成操作证据。流量台账见 traffic-evidence.json；Tranco 实际同域排名可读取，但不是月访问，更不是工具 URL SEO 带量证明；站级排名与 URL 贡献严格分账。需求规模、KD、ROI 仍 UNKNOWN，商业判定 WATCH，不重新做六工具选题，也不把产品批准包装成 SEO BUILD_NOW。

直接替代：TextCleaner.net 是广功能整理器；Browserling /tools/text-repeat 是开发工具集的窄重复器。相邻替代是既有首页数量复制（不处理任意文字）；手动替代是编辑器复制粘贴/本地脚本。采纳少字段、动作近结果、可撤销；不是免费/无需登录等同质条件构成壁垒。桌面/390真页面操作见 competitor-report，非真机/OS剪贴板。

## ICP 与 JTBD
1. 主 ICP：需要生成几份短文本的普通用户。一次输入、次数/分隔可理解，一次 Repeat & Copy 得到准确结果；转化=成功完成任务，不虚构付费意愿。
2. 文本整理者：从文档粘贴后想去多余普通空格/空行，怕误删重音、emoji 或非英语字符。选择操作、对照、再复制；原输入始终可看。
3. 开发/测试者：希望明确重复边界、CRLF及预算，结果可重复验证。技术口径放 details，不迫使普通用户理解 UTF-16。

## 功能与优先级
P0：两真实能力页、首页/工具导航互链、Repeater次数/四种分隔/生成复制、Cleaner四个独立选项/原文与结果/有界diff/一次撤销/重置、复制成功失败与pending生命周期、原始快照/预算拒绝、英语完整文案、旧六语言回归及noindex。
P1：输入输出计数的默认折叠细节、键盘/aria/无JS指引、极端长行与差异降级；这些仍是本批验收项目，不因标P1而可遗留缺陷。
P2（记录不承诺已测）：真实手机、其他引擎、屏幕阅读器、OS剪贴板与接收App测试。
NOT-DO：Font/Fancy/Zalgo/Symbols、/tools空hub、次数/平台/语言薄页、自动发消息、AI、账户、支付、上传、历史存储、导出文件、去重/去重音/删除所有不可见、HTML安全净化、去AI检测、分析/广告。无需在首屏逐条宣告NOT-DO。

## 成功与失败旅程
R：粘贴 `Hi` → count=3 / Space → 一次可信按钮或次数框Enter → 同步验证/冻结 `Hi Hi Hi` → 同一手势调用现代复制 → resolve才显示成功。输入事件不复制。分隔仅置于两份之间，无尾分隔。空文本或非法次数就近指导；总输出超预算保留旧快照但禁旧结果复制，减次数后可重新提交。
C：粘贴 `  A  B \n\n C ` → 明选trim/collapse/remove → Clean text → 原字段仍原样，结果 `A B\nC` 与对照 → 一次 Copy result。Cleaner必须先看结果，不把破坏性变换自动写剪贴板。无选项逐字identity；空输入引导添加文字；空结果可查看但不写空剪贴板。
F：复制拒绝/throw → 同身份锁内尝试精确legacy（选区先校验） → 不成功则打开可手选结果。Select result只报选中；超10秒只提示仍在复制，不解锁/自动重试。结束或BFCache恢复按V4销毁/重载，不能假称取消OS写入。

## 输入、结果与状态
Repeater默认输入空、count=3、separator=none，count是规范ASCII十进制1–10000（`01`/空白包围/科学计数均拒绝；不沿用首页数量字段的宽松语法）。n份原文与n−1份字面分隔；不trim/normalize。输入≤10000 UTF-16单位，分隔≤100，完整输出≤100000单位且≤200000 UTF-8字节；必须先算安全整数预算再分配，不截断。
Cleaner四个开关默认全false；顺序固定为显式CRLF/CR→LF、ASCII行边trim、连续U+0020合并、ASCII空行删除。逐行记录 `(content, following_delimiter)`，删除记录连同它自己的分隔，不额外增删末尾换行。没有虚拟尾空记录；空字符串的记录列表为空。100000 UTF-16/200000 UTF-8双上限。保留原始JS字符串与选项快照；不删ZWJ/ZWNJ/NBSP/NNBSP/VS/组合标。不使用泛化\\s清理。

浏览器textarea会规范化行尾：UI“原文”指从输入框捕获的JS值，不是上传文件原字节；纯引擎接受CR/LF/CRLF并遵守literal夹具。复制读取不可变结果而不是textarea.value。实测普通pre选区会丢尾LF；本合同要求text节点外加不选中的尾标记、Range精确范围与selection.toString===payload校验，失败则拒绝legacy/选择成功；见DOM可行性证据。尾标记绝不进入快照/复制载荷。此方案仅Chrome DOM可行，不冒称OS保真已测。

公共状态：initial / dirty / invalid / ready / pending / success / failure / selected / destroyed。编辑原文、次数、分隔或选项使结果dirty，保留旧快照但禁Copy/Select；重新动作生成新revision。pending全局锁覆盖编辑、生成、Copy、Select、Undo、Reset；程序绕过disabled仍须reducer拒绝。每次复制独立operationID+revision+resultID；过期resolve/reject/timer不能渲染或fallback。现代resolve/legacy严格true才success，selection不是copy。成功不被两秒timer变回未复制。

Cleaner原输入永不被Clean覆盖。一次Undo只恢复同一input_revision内上一个Clean快照及其选项；编辑原输入即清除跨输入Undo资格，即使又改回相同字符串也不复活历史。选项编辑保留同一原输入的上个结果供下一次Clean建立一层Undo，但dirty时不能执行Undo/复制。若无同输入的上次结果，Undo清空结果、保留当前输入。只保存一层undo；Reset明确清空输入/结果/undo并将选项全false。Reset、Undo不复制。空结果Copy/Select禁用。

## 对照与资源预算
原输入textarea与只读结果textarea两栏作可滚动对照（手机纵排），不额外复制第三个原文框，不用HTML注入；原输入仍可编辑，编辑后就近标dirty且禁旧Copy/Select，不能把旧结果当当前输入的对照。显示值不作为CRLF复制源。diff是单一连续替换摘要：最长公共scalar前缀/不重叠后缀，不做O(n²)LCS、不自称最小编辑。input+output扫描≤200000 UTF-16；最多8个差异内容节点。输入/输出各≤4000单位、最长物理行≤2000、删除/插入各≤2000时才inline，否则显示summary及完整原/结果，不生成逐字DOM。inline上下文各≤512单位且不切代理对；长行只在textarea或pre内部滚动，不撑宽viewport。精确阈值、边界fixtures和diff输出合同在data-contract。

## 页面/屏幕/状态与视觉
沿用V4暖白背景、深墨正文、绿色主动作、系统字体与现有header/footer；不复制竞品字库/文案/样式，不新增远程字体。桌面输入左/结果右，390单列：标题/一句用途→输入→次数或四开关→主按钮→单条status→结果/对照→帮助正文。Repeater主按钮390×844顶部目标≤600px，Cleaner≤680px，触控目标≥44px；320/390/1365无页面横溢。结果只读，明确label；焦点回到触发按钮，失败展开手选并可定位。内部quota、许可证未知、测试表不呈现首屏。

英语两页均有：initial、input error、output budget error、dirty、ready/no-change/empty-result、pending/hang、success/failure、selected/selection-unavailable、noJS。只对真实功能写FAQ，正文不强塞定价/营销段。nav从原首页Other Tools到两页，页间互链及回首页/支持页；旧非英文页新工具链接标“Text Repeater (English)”/“Text Cleaner (English)”，新页lang=en且无虚假hreflang。现有首页主词/SEO正文不重写，旧翻译不声称新页已本地化。

## 隐私、价格和NFR
免费基础工具、无账号/支付，不出现升级/退款/配额余额状态。预算不是商业额度。纯浏览器计算，无文本请求、URL、日志、storage、事件或AI；实现后必须网络检查才接受用户文案“在浏览器处理”。保留CF托管访问元数据披露、联系渠道和Unicode完整notice，不改变历史UNKNOWN。noindex不是访问认证；本卡不解除noindex，不授权正式发布。
功能预算是本合同设定，不是竞品最佳值或性能实测。实现Gate需记录最大有效输入/边界的总耗时、内存代理和实际DOM数；目标在固定测试环境单次变换≤100ms、无长任务>200ms（实测不达标先优化或返合同审查，不静默降限）。桌面Chrome与390模拟必测，不能写真机通过。

## 数据/素材/验证/时间盒
只需原创文案、既有CSS与合成fixtures，不引入第三方数据资产。source锁涵盖V4/研究；新schema、literal fixtures与validator必须同版。主入口schemas/input.schema.json、result.schema.json；机器合同引用路径均从本目录解。fixture通过只证明合同自洽，产品SUT/浏览器/性能全部留给实现卡。
建议实现时间盒：两个本地工作段，第一段引擎/状态/单测，第二段UI/26路由/浏览器/回归；具体工时未承诺。任何P0/P1不以时间到跳验收。

## Acceptance Traceability 与独立Gate
A01精确重复/无尾分隔→R-*；A02次数/代理/双预算→R-N*/R-B*；A03Cleaner语义/原始/末尾→C-*；A04diff/长行预算→D-*；A05复制身份/锁/失败恢复→copy-journeys.json与qa-plan；A06移动/键盘/可访问→qa-plan UI-*；A07两页/旧24页/互链/locale/noindex→route-contract与QA-ROUTES；A08隐私/安全/不外发→QA-NET；A09契约mutation→validation-result。产品验收必须另给真实SUT、源码mutation、实际Chrome及独立default结果，不用本卡oracle代替。
P0：假Copied/载荷错误/文本外发/越权部署。P1：预算无界、末尾换行损坏、旧回调、无可恢复原文、首页旧功能退步。P2：OS/平台/真机等UNKNOWN、搜索收益证据缺口。
Owner决策：本批方向与友好文案已批准；本卡无需重复批准。default现在只裁合同是否可实现且可测；通过后创建实现卡。dev部署范围需总管核对最新授权；正式域/两站归属/索引/推广仍未决，不能猜。
