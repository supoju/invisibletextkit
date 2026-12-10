# V4 用户任务友好化返修报告

## 当前结论
**改完了，本地作者验证通过；未部署、未push、未自签最终QA_GO。** 请求default独立review，再由总管决定是否更新既有noindex开发预览。没有发现P0/P1候选缺陷；没有历史写入冲突或外部权限阻塞。

任务：t_9357b1f2；执行者content-lab。唯一候选目录为`/home/projects/invisible-character-planning/optimization-v4`。本轮不改根handoff/stage-status/project-control，不建新任务、不改cron或其他profile配置。当前目录没有Git仓库，commit为null，不能提供虚构commit/push证据。

开发域仅作为冻结canonical/origin配置保留：`https://invisible-character-dev-preview.syaoyong.workers.dev`。上游部署证据记录V3版本`a7c17999-ae2b-468a-8772-26d004f7aa87`，**本任务未向远端请求或重新读取控制面，不声称它已是V4**。没有任何真实deploy命令。

## Deliverables：已实现的用户旅程

### 一次点击生成并复制
- 首句直接说明点击复制空白字符，然后粘贴。Copy1/3/5保留；自定义数量输入与“Generate and copy”相邻。原正常路径“Generate→再Copy result”已取消。
- 用一个原生form submit处理指针和Enter；handler没有await。先同步新建快照、数量和结果展示，再以同一调用栈进入controller的复制effect。Chrome页内write mock在调用瞬间记录userActivation=true、快照文本与摘要，验证不是await后才开始。
- 六语言真实输入77→一次真实点击→仅一次modern写入77个U+3164→本地化77成功句；Enter在数量输入中等价，输入事件本身零写入。成功后保留次级Copy again，初始不展示竞争按钮。
- 成功只来自modern resolve或严格legacy true。拒绝/缺API/同步抛错尝试同身份fallback；false、truthy非true、throw均不得冒称成功。失败自动展开手动复制，Select仅选择，提示未复制。

### 结果看得见，但复制的仍只有空白
- 初始即有数量1摘要、一个可视圆框与“真实文字不可见，示意不会复制”。77显示明确总量和最多24个示意；大数量不创建上万个节点。
- 原始只读textarea移入默认折叠的Manual copy；失败自动展开并可真实选取。dirty/invalid旧结果失效，复制/辅助选择禁用，并有就近数量短错误。
- 数量规则继承ASCII整数1–10000、trim/前导0；不钳位、不悄悄替换字符。载荷始终精确`U+3164.repeat(n)`，无点、框、标签、空格、换行。

### 右侧变为试贴，而不是调试面板
- 标题和placeholder邀请用户自行粘贴，空态明确“尚未粘贴”。没有读剪贴板API，没有伪Paste按钮，也没有内部结果自动灌入。
- 空串、全U+3164、其他文本、混合输入分别给出短摘要。ABC、普通空格、emoji、组合字符、格式控制符或孤立代理项都不会被叫做“测试通过”或“安全空白”。只有U+3164被识别为本工具空白。
- 主示意最多24个已知/其他token。其他文本只说存在，不从JS.length推出字素数，不猜所有字符可见或不可见。超过10000 UTF-16单位则给短错误并隐藏旧结果。
- 代码点/UTF-16/前50条列表在默认关闭的Detailed information中，真实键盘Enter可开关；保留原技术能力与口径，不清洗输入。主试贴摘要一个aria-live；技术计数不是第二个live。

### 简短操作区与完整正文
数量格式、pending锁、10秒警告/刷新边界、剪贴板成功口径移Help/details；主区域只保留任务短句、数量、状态和示意声明。合成文本/无个人机密提醒保留。SEO article与FAQ没有折叠或隐藏，步骤、FAQ、About和Terms按新流程同步。

英语/pt-BR/id/es/hi/ja各完整4页，共24个规范路由。每语言47个新增或改写文案块先冻结，再实现；最终完整字典由content/{locale}.json提供。新状态、错误、aria相关label、placeholder、help及FAQ无英文fallback。Google登录仍取消；Other Tools的Font/Fancy/Zalgo未来入口不变，没有开发新工具。

## 状态/合同的有意变更
1. 旧reducer事件`generate`由`generate_copy`替代：可信提交同步建快照并发起复制；纯`generate(request)`仍无副作用。新合同为contracts/v4-contract.json；六语言冻结说明、spec在实施前落盘。
2. 旧“C-generate-never-copies”夹具已迁移为“C-generate-and-copies-same-event”，相关QA交叉引用和Q02通过条件一并改写。没有保留错误expected来恢复旧交互。4个包含旧generate的场景作显式迁移，未从SUT自动生成expected。
3. 新contracts/v4-journeys.json用独立literal期望覆盖77的edit、一次generate_copy、重复pending提交、success、timer、再次编辑和迟到reject；完整运行event/reduction进入Schema验证。
4. 成功timer只清除内部timer，不再把成功改回“尚未复制”；编辑/新操作取消旧timer。UI只有文本变化时才写live区域，避免timer无意义重播。
5. 新summarizePaste/PasteSummary闭合字段、kind枚举、计数范围、最大24sample、超限/null与分类条件；JSON Schema跨字段算术和完整状态语义仍由SUT/literal测试补充，不夸称Schema可做全部相关性验证。
6. V4 schemas只保留17个可执行类型；V3大包中的literal政策/流程证据移到reference历史，只作迁移输入，不能否决Owner已批准行为。controller与Unicode license.raw保持原字节；core/UI是有意修改的新实现，用新implementation-lock守护，不拿V3引擎hash误阻断。

异步安全继承：pending全局锁数量/提交/快捷/再次复制/手选，检查独立；operation+revision+result唯一身份；10秒不解锁、不重试；迟到回调不能render/fallback；pagehide销毁，BFCache返回重载新文档、不自动复制。无法承诺取消已提交的OS写入或跨页面事务顺序。

## Acceptance：真实执行结果
以下都是本轮最终源码实际执行，不借用V3绿色结果：

- Python AST与Node --check语法门禁、build：通过。
- **90个SUT单测**：原数量/inspection/guard/controller/lifecycle加V4事件、摘要、77literal旅程、引用一致性等。
- **134个完整Schema运行输出**通过；**36个负例**拒绝（缺字段/多字段/旧generate/错误类型/分类/计数/样本上限等）。
- **102个Worker单测**通过。**12个构建负向**均拒绝：公开/生产模式、任意origin、额外route/log、改冻结字典/notice/engine/registry等。
- **17个真实源码mutations全部RED**：不复制custom、不同步snapshot、放过非可信提交、示意符污染载荷、换行/空格污染、UTF16冒充代码点、锁提前解开、legacy false假成功、timer/身份/stale effect等。每项单独复制源码改坏，语法有效后运行SUT；恢复后的完整static门禁再次GREEN。
- **真实workerd HTTP 121次**：24页GET/HEAD、规范化保留query、JS/CSS/plain MIME、未知/内部/未来/auth/sitemap路径404、405、精确host和安全headers；HTML/meta noindex、no-store、nosniff、CSP connect-src none、无Set-Cookie。不是Python通用静态服务。
- **独立Chrome149：1776个断言组**，24页×320/390/1365布局/metadata/互返语言切换/内链、六语言完整数量/复制/失败/手选/pending/试贴/无JS、真实键盘Enter和details、真实history BFCache/迟到回调、network/console/storage等。正常旅程console/runtime/network错误和外域资源列表均为空；预期404错误另列。
- 390×844六语言：首个Copy顶部**255.71875px**、底部303.71875；自定义生成复制顶部**396px**、底部447.59375。两者完整可见；320/390/桌面无横向溢出，可见交互目标至少44px。
- 10000数量的真实提交在1×和4×CPU模拟下：页面总节点**173**，示意**24**；提交事件→同步生成/render→页内write mock耗时主候选样本**0.5–6.8ms**，均低于200ms。不是OS权限等待、paint、真实手机或真人性能结论；另保留纯generate+textarea微基准并明确边界。
- **目标Worker dry-run通过**，唯一ASSETS绑定；无真实上传/部署。目标compatibility_date仍2026-12-04，本地workerd使用显式2026-06-24覆盖，不改目标配置。Wrangler4.102.0日志提示可更新，本轮不升级环境。CLI日志写Read41，构建manifest与文件系统实际枚举为36个常规资产文件；交付计数按常规文件及SHA，不把CLI条目文案当新增资产。
- **完整冷隔离重跑通过**：仅复制闭包，无历史目录、无dist，再跑相同full suite（含mutation/workerd/Chrome/dry-run），仍90/134/121/1776通过，重建36资产SHA逐一一致。隔离截图在临时树验证生成，交付的27张原图来自主候选最终跑，避免重复计数。
- **3972个历史文件SHA未变**（V3及app/preview/contracts/copy/design/commercial/prd/seo/research）。总管拥有的根快照未写；不把总管并行修改它们误当worker冲突。

## 截图与视觉理解
27张原图+3张派生拼图。已实际目视六语言390初始原图、六语言最终初始/成功拼图、六语言桌面拼图、英语77成功、拒绝及手选、试贴空/混合、详细信息前后/代码点列表。未见标题/主要CTA裁切、缺字方框、横向错位或无解释空结果。精确查看记录：evidence/visual-review.md。不是27张都逐字人工读完，更不是母语人工审校或真人实验。

关键原图：home-en-390.png；custom77-en-390.png；copy-rejected-en-390.png；copy-failure-selection-en-390.png；paste-empty-en-390.png；paste-mixed-folded-en-390.png；paste-mixed-details-en-390.png；paste-mixed-codepoints-en-390.png。六语言首页和成功态原图均保留。

## 英文可见词数与词频
真实Chrome初始innerText：main **849词**，其中完整article **722词**（含FAQ **204词**），默认操作区UI **99词**；body882、header7、footer26。闭合技术details、语言菜单和其他动态态不计初始可见正文。计数按ASCII字母数字token，内部连字符/撇号合并，数字及标识符计入；不是自然语言字素计数。

main精确短语（忽略大小写、单数不自动匹配复数）：
- invisible character：3次；每100词0.3534次，短语占词0.7067%；title/H1/定义H2各1，首段0。
- invisible text：4次；每100词0.4711次，短语占词0.9423%；正文与FAQ自然使用。
- blank text：6次；每100词0.7067次，短语占词1.4134%；title1、比较H2有覆盖。
- blank space copy and paste：1次；每100词0.1178次，短语占词0.5889%；三步H2。
- empty character、invisible space：各1次；每100词各0.1178次，短语占词各0.2356%。

完整分布及分母在evidence/seo-metrics.json。首页首句优先说明“复制后粘贴”的任务，没有为维持旧密度而硬塞主词。原main877词不是新硬阈值；现在保留完整可见正文与更多适配新流程的解释，技术重复说明折叠而不是把SEO正文折叠。频率不是排名保证；站点仍noindex、robots阻挡、sitemap404。

## 执行中失败、修复和边界
- 预期TDD RED：新核心测试因旧引擎不认识generate_copy/缺少摘要能力失败；旧渲染HTML缺copy-form，结构测试失败。实现后GREEN，原始RED/GREEN日志都保留，不伪称开始就通过。
- 初次批量读取的execute_code因headless审批限制被阻止，未运行；改用并行read_file。UI首次write_file因尚未读取V4当前副本被安全拒写，回读后才写入，没有覆盖未知改动。
- 自查发现迁移夹具的Q02交叉引用和“Generate alone never writes”通过条件仍指旧行为，已在迁移器和实际夹具中同步更新，并加引用回归测试。不是保留错误expected绕过新要求。
- 压缩超长试贴错误时发现“见Help”定位不够精确，最终六语言统一成“文本太多，缩短或清空”，精确技术上限留Detailed information。之后重跑主候选和完整冷隔离suite，不沿用修改前绿测。
- 所有故障夹具使用合成文本、现代/legacy页内模拟，没有读写OS剪贴板或个人信息。浏览器成功报告不等于目标平台接收，更不等于人工验证剪贴板。

## 风险 P0/P1/P2
- P0：作者本地未发现；非独立最终裁决。
- P1：作者本地未发现；交default复验。
- P2：模型翻译无母语人工审校；未测Firefox/WebKit/真机/屏幕阅读器/OS剪贴板/接收平台；历史Unicode14许可UNKNOWN、完整notice不变；Owner身份/邮箱送达及Cloudflare账户保留/驻留未独立核验；本地workerd日期覆盖已披露。独立review、开发域部署与线上smoke尚未执行。

不接模型、分析、广告、登录、账户、支付、真实数据/文本上传、持久化。noindex不是认证、互联网可访问及Cloudflare连接元数据处理披露仍在。应用text不进URL/请求/console/存储；Clear不是安全擦除/清OS剪贴板。

## 资源回收
每轮隔离Chrome使用候选树内临时profile、动态回环CDP，不使用共享VNC/9222。最终主候选session在evidence/browser-session.json：CDP40583；清理确认Chrome/workerd PID退出、profile/runtime-state移除、40583已关闭、无本候选Chrome/renderer/workerd残留。完整隔离复跑也退出并移除临时树。evidence/candidate-audit.json记录进程检查与当时MemAvailable实值，不推断用户个人机器环境。

## Downstream Handoff与复跑
详见handoff.md。本轮所有测试已实际结束，不留后台浏览器或服务。先读spec、content冻结、contracts/v4-contract/v4-journeys、report、result与manifest，再独立复验，不能只看作者统计。

只建议、不开发的下一步简单工具：可另评估本地字符/词数统计、大小写转换、逐行去重。它们只是未调研的候选点子，不代表需求证据、路线批准或已创建页面；既有Other Tools待推出名单不变。

最终状态：NEEDS_REVIEW；正式域/DNS/索引/广告/分析/付款/真实用户数据/推广均未授权。
