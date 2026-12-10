# Zalgo Text 中文权威 PRD（本任务完整实施合同）

## 1. 决策、依据与授权
目标市场：英语工具用户，沿用当前 US/English 假设。唯一新路由 /zalgo-text-generator；旧候选没有实际 Zalgo 路由，禁止另开 cursed/glitch 同义薄页。Owner 本任务明确允许研究→合同→本地实现→独审；覆盖旧等待 Font 发布的时间条件，但作者不部署。独审通过后仅由总管串行接既有 noindex dev，正式域/DNS/index/账号/付费/外发仍不授权。
证据台账：已验收研究 competitor-report §5，feature-design-matrix Z01–Z06，adopt-adapt-avoid §Z，design-direction §5，page-plan §2/3。三个实际替代分别有即时强度、语义方向和Shuffle观察；LingoJam零档非identity和字符损坏作为AVOID。研究Bing样本不是流量/ROI，商业WATCH继续；不再调查六工具。数据证据另见source-ledger，版本17，不改历史许可UNKNOWN。

## 2. 用户与旅程
主ICP：想把名字/短消息变成轻微glitch效果的聊天/游戏用户；JTBD输入→轻效果→一次复制。成功以当前结果精确复制与原文保留；失败以复制拒绝给手选恢复而非假成功。
次ICP：想调效果方向/强度的创意排版者；JTBD相同文本比较低高档→选择方向→Shuffle，不把原文重新输入。预算超限应保留原文并指导缩短。
第三ICP：含emoji/重音/多文字系统的使用者；JTBD不损坏名字，未支持簇保持原样；不是所有语言装饰器。无 eligible 字符时解释“原样保留”，不制造随机变化。
离页/Back 是明确 fresh session：输入/结果/设置均不恢复，无文本持久化；pending旧Promise不得复活。不能撤回已提交的系统写入。

## 3. 定位、竞争最低能力及范围
定位：保留原文、可控强度/方向、可重摇并可信复制的单结果Zalgo工具。免费/免注册为既有边界，不当独有差异化。
P0：默认轻强度1，0逐字identity；单ASCII基础字素可加marks，其他完整簇原样；强度0–3、三方向、可复验Shuffle、Copy/Select、错误恢复和全局锁/身份校验、原文保留/Reset/Clear区分、合规来源与28路由守卫、390/320可用。
P1：低高真实示例、三步、FAQ、自然工具互链、noJS安全状态、性能分段证据与独立冷包。
P2：真手机软键盘/屏幕阅读器/Firefox/WebKit/目标平台视觉；不冒充已认证。
NOT-DO：UnZalgo、全mark picker、账号/上传/广告/分析/保存历史、分享原文URL、TTF/图片/字体下载、Symbols及其他新工具、同义页面。

## 4. 页面/屏幕/状态与功能合同
路由/SEO/page matrix见 route-contract：仅新英文页，28总路由，noindex canonical指当前dev，自包含WebApplication和6条真实FAQ；不新增未翻译hreflang；旧六语言24页及原两工具/Fancy完整保留。唯一既有变更限明确导航、相关入口、Coming soon去除及Terms英文delta，不改首页SEO主体或Privacy事实。
屏幕：桌面双列、390/320单列。source input始终真实原文，输出一块pre，所有操作44px，Advanced在文档流里不遮控件。状态包括空/有效/identity/unsupported/超限/输入拒绝/IME/pending/成功/失败/手选/hang/noJS/history，详见design-contract。
确定性合同：每个 eligible cluster 按above-through-below方向顺序、每方向intensity次LCG选marks；seed默认1，仅Shuffle推进seed。普通render不改变seed，不每次输入随机；输入/效果变更刷新结果、撤销旧成功与快照。Shuffle不保证无可修饰字符时改变。Copy只能当前屏幕结果，未信任脚本点击不写剪贴板。Reset effects保留input、回默认效果；Clear仅清input/output和copy，保留效果设置。强度0复制内存原input，不推断外来字符串原文。未normalize/trim/删marks。

## 5. 数据、来源、fixture与素材
9项有限marks、属性固定Unicode17字段、项目派生direction、完整license notice；marks.schema拒未知字段。英文字母数字单簇白名单，其他原样。独立Python整数oracle预先冻结literal（不导入SUT），包括4强度×8方向×4seed，复杂簇保留、多尾LF与Shuffle。无远程图、字体或竞品资产；视觉只用已有系统字体与原创HTML/CSS。

## 6. NFR、预算与验证
输入2000 UTF16/8000 UTF8/40行；输出20000UTF16/64000UTF8，每基础簇最多9附标；总结果含两个小示例不超过20256。输入预插入硬保护4096/80行，超者整体拒绝保留先前文本，普通超2000仍显示invalid不剪截。预算须先Chrome仿真校准再冻结，不为过检临时改阈值。正常500ms/4x1500ms实验frame代理沿继承，不称field INP；200ms观察目标与LongTask尾部风险单独报告。Selection探针只功能上下文，性能不用污染热路径。安全CSP connect-src none、no input network/URL/storage、严格legacy===true、revision/operation_id/卸载守卫；沿用Font P1 Range尾LF和普通/BFCache next-task重绘。

## 7. 时间盒、验收追踪和风险
本阶段约120分钟；不足保留持久checkpoint，不新建重复卡/提高轮数。Z01→引擎fixture/0/低高截图；Z02→8方向组合literal+真实控件；Z03→seededShuffle+copy当前；Z04→reset/clear+Advanced几何；Z05→Unicode/0/不trim/尾LF；Z06→预算+mobile containment+原生paste/单键分段。P0按引擎/Session/Chrome/Worker四层复验，至少一源码mutation实RED→恢复GREEN；原27路由、Fancy12样式及R7/旧24页完整门禁重跑，最终精确ZIP冷解包删dist build同SHA。作者门禁不是独审。
Owner决策表：本卡允许实现=已明确；本地研究采用=已接受；新数据许可delta=候选待default检查；输入预算=待实测冻结；本地最终验收=default待裁决；dev发布=作者无权、后续串行；正式域/DNS/index=未授权。无domain未购阻塞。
风险：历史许可UNKNOWN、commercialWATCH、真机/OS剪贴板/平台兼容未测；UI显示随字体变，使用指导而非免责墙；LCG非安全随机，不用于密码。脚本绿不替代产品语义/视觉核对。

## 8. 下游最小交接
读本PRD、copy-en、design/route/data合同、marks/Schema/fixtures/NOTICE，再读候选report与实测结果。仅签CANDIDATE_FOR_DEFAULT_QA交default；独审不通过原卡修复。通过后总管核Font发布卡和当前目标版本后交专职发布，同一候选部署，不自建新站、不升级权限。
