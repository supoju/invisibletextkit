# Font / Fancy 文字工作台 PRD v1（中文权威冻结）

## 结论、证据与授权
本卡 t_89c71104 是 Owner 已批准研究后的完整本地实施，不再开启方向投票。已验收研究 t_36a15582 为唯一竞品输入：.net 的分类/批次卡片、Messletters 的按名查找与长列表编辑、LingoJam 的原文结果关系。研究只核验带引号 Bing 样本排名，未核验月访问量，不承诺 SEO 排名、增长或商业 ROI。证据逐项见 adoption-matrix.json；研究文件与R7原件不改。免费、匿名、本地文本转换，继承既有商业/合规；新增仅 Unicode 映射来源和notice。作者只交候选，default独立QA；部署由总管另执行，当前不部署。

## 定位与 ICP
一句话：输入短句，同文比较12种可复制Unicode文字样式，找到喜欢的一项并明确复制。
主 ICP：需要装饰昵称/短简介的普通英文用户，急需预览并复制，不需要懂码点。次 ICP：内容创作者比较标题样式，需保留emoji和其他语言。第三类：多语言/技术用户，关注重音、复杂簇与准确复制，需要可信失败恢复和可选结果。不是下载字体的设计师，也不以长篇无障碍正文装饰为主任务。
JTBD：当我改昵称/短标题时，用自己的原文比较样式并复制单项，而不是从一个大结果框找一行。成功旅程：输入→6种结果→按名/类别筛选全目录或Show more到12→Copy确认→自行粘贴。失败旅程：权限拒绝→保留结果→Select text→系统手动复制或重试；超预算→原文仍在→缩短后恢复。空态明确Example且不允许复制示例，Use example显式载入后才可复制。搜索零结果提供Clear filters。

## 竞争最低能力与优先级
P0：12个实质不同的已核验样式；一文多输出；名称搜索与分类交集；初始6个、Show more全部剩余；搜索覆盖12个；每项Copy/Select text与独立状态；大于等于44px控件；完整字素簇保真；有界输入/输出；无输入外发、URL或storage；串行pending/操作身份/旧回调保护；390与320任务可达；旧26路由和两个工具不退化。
P1：桌面左类目/右结果，输入sticky；手机紧凑Edit text条回到输入，滚到长列表仍可编辑；FAQ/来源notice、键盘与ARIA、零态和恢复提示。
P2/NOT-DO：不做Favorites/最近记录（12项已有搜索，无需引入storage）；不做整卡复制（保留拖选且只有显式大Copy）；不做评级、随机排序、TTF/OTF/图片、反转/小字近似替代、平台兼容承诺、账号/付费/analytics、Zalgo、Symbols、重复/font-generator路由、非英文新页。

## 页面/屏幕/状态矩阵
唯一新增 /fancy-text-generator，英文、既有dev self canonical，noindex/nofollow；不进sitemap，不生成hreflang伪翻译。原26页在真实Other Tools/导航/页脚增加该英文链接，非英文标English。首页主定位不变。相关链接只到首页、Repeater、Cleaner与法律页。
屏幕：1440桌面双列类目与结果，390×844和320×760单列可换行类别；首屏完整输入和第一结果Copy可见，长输出完整显示但在卡内有界纵向滚动，不裁剪内容。
状态：boot/noJS禁用→empty示例→ready→filtered/expanded→no match；over budget/invalid Unicode禁用copy但保留原文；pending全局串行锁；hang仅提示仍锁；success仅modern resolve或legacy严格true；failure不称copied→selected不称copied；编辑/筛选/clear后旧反馈失效；pagehide销毁、persisted pageshow重载丢内存。

## 功能与数据合同
12样式：Bold、Italic、Script、Double-struck、Monospace、Sans bold、Bold italic、Bold script、Fraktur、Bold fraktur、Sans、Sans italic。前六覆盖不同家族，后六非随机包边。数学样式数字只在官方存在该家族数字时转换，不借其他家族数字凑全；其余数字完整保留。italic h和Script/Fraktur/Double-struck的Letterlike例外通过独立literal与官方逐字段对账。映射只作用于单ASCII字母/数字的完整字素簇；组合重音、emoji/ZWJ/肤色/旗帜/keycap、CJK/阿拉伯/印度文字等原样保留，不normalize。浏览器textarea的原生换行规范化是输入边界，不宣称保持粘贴前CRLF字节。无Intl.Segmenter则安全停用，不退化成拆字符。
输入最多2000 UTF-16单位、8000 UTF-8字节、40逻辑行；每输出最多4000单位/16000字节；12项总48000单位。单次过限保留完整原文、不截断，结果不再可复制。预先按单位预算拦截，避免超大输入先做昂贵字素遍历。实时转换不等待Generate；IME在composition期间不出新结果，结束统一计算。无自动剪贴板读写。Copy固定style+revision不可变快照，同一时刻至多一个写入；pending禁用输入、筛选、clear和copy，超时不允许另起操作；回调身份不匹配无效。不能撤销已提交给OS的Promise。

## 素材、视觉、NFR、验收追踪
无图片/第三方字库，只用现有系统字体和本地CSS。浅底深字、青绿色主CTA与细边框沿用站点体系，不仿竞品logo；标题左对齐，状态文本非仅颜色；输入可展开，长词换行不推开按钮。数据/Schema/literal/来源快照/notice全部随包离线可核。独立literal先冻结再引擎，不由实现生成expected。每映射字段含source/version/name/decomposition/动作；Schema递归拒未知。
性能工程目标（实验阈值非真实手机承诺）：上限原生隔离粘贴→可用frame正常速率<500ms、4x slowdown<1500ms；记录LongTask、单键和Show more/Copy分段，不用批量CDP事件冒充paste、不读Selection污染计时。旧原生输入guard和工具不改。浏览器仿真不是真机软键盘、屏幕阅读器或OS剪贴板认证。
验收追踪：F01/A03→分类/搜索/零态；F02→6→12/全量检索；F04/A02→44px/逐项点击payload/键盘；F05/A06→完整62字符oracle+复杂簇；A04→长列表Edit；A05→失败、pending/超时/旧回调/reset/卸载/BFCache；历史→旧26HTTP与Repeater/Cleaner回归；安全→保护SHA、新guard负测、冷ZIP资产一致。P0/P1问题需修复后重跑，作者不能自签独立QA。

## 时间盒、风险与Owner决策表
120分钟：先冻结→TDD/实现→浏览器/回归→冷包与独立审查。保留可续实质checkpoint，不把计划当交付。主要风险：Unicode字体缺字/目标平台替换（不承诺全兼容）；慢设备卡顿（实测预算）；剪贴板原生异步不可撤销（串行锁）；历史许可UNKNOWN不被新来源覆盖；独立QA和dev读回尚待下游执行。无需新增Owner操作：本地实施已批准；正式域/DNS/index/ads/accounts/payment/真实数据/外发均不授权。只有default独立接受后，按既有授权由总管同ZIP dev部署，不能作者越权。
