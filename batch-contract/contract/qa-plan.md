# 下游产品验证合同（本卡NOT_RUN，非产品通过）

实现必须先记录新增失败测试RED，再实现GREEN；不得靠oracle输出替产品生成expected。

## Core
A01–A04：用adapter-runner.mjs加载真实产品导出repeat/clean/describeDiff；逐一消费fixtures JSON的literal expected，结果严格deep equal且通过schema；任何输出截断、改变原文/CRLF/复杂Unicode、错误预算、未知选项放过都应红。对每条成功Cleaner再执行一次相同选项确认幂等；不得修改原请求对象。边界最长输入/输出记录端到端耗时、节点数和是否在分配前拒绝。Python合同解释器不是产品SUT。

## Copy state / lifecycle
A05：真实可信pointer/次数框Enter仅一次Repeat & Copy；textarea Enter只输入换行，选项输入零写入。Cleaner Clean不复制，Copy result直接复制当前快照。pending时所有编辑/提交/Copy/Select/Undo/Reset锁住，直接reducer事件也拒绝；inspection/页面链接不误触发复制。现代resolve与legacy===true才success；throw/reject/missing→同身份legacy；false/1/字符串true/throw均failure。重复点击零第二次写入。10秒挂起只警告，不解锁；success旧timer不重置状态，操作A旧timer不能动B；过期resolve/reject不能fallback或渲染。unload销毁，BFCache返回重载且不复制。记录无法撤销已提交原生写入，不把OS内容当已核。

原文/分隔含CRLF、末尾LF、仅换行、空格、emoji、HTML字面字符串都要检查port payload、DOM textContent和Range字符串。现代写原始snapshot而非textarea.value；legacy先核selection.toString===snapshot，尾标记不在Range。无法做到就failure/selection_unavailable，不伪报精确。测试实际选区，不仅测传参。

## UI-01 / A06
Chrome桌面1365×900、390×844与320×844；新两页首屏/结果/错误/pending/失败/对照/重置截图，按原图目视记录，不凭scrollWidth自证。44px触控目标，390主CTA位置Repeater≤600/Cleaner≤680，无横溢/挡CTA条。键盘Tab/Enter/details/focus/aria-live；无JS显示启用提示且控件禁用，不给假计算/复制。大输入/长行/diff summary不丢完整载荷。输入/结果可读label且未锁时原文可看；Dirty时不允许旧Copy/Select。追加Undo旅程：原输入A先Clean选项1再选项2，可Undo到A/选项1；编辑为B后Clean，不得Undo出A结果配B输入。即使B再次编辑成A字面，也不能复活旧revision。

## QA-ROUTES / A07
完整旧24页/36资产行为基线加新两页；26规范route但资产数量以真实build计。新两页只有en，无 /es/text-cleaner 等伪翻译与新页hreflang；旧6语support互返保持。首页仍invisible character，Other Tools和header/footer引到两真实工具，两工具互链且回首页；不出现薄次数/平台路由。真实Worker HTTP GET/HEAD/405/404、MIME、安全头、统一noindex/no-store、robots及sitemap404/canonical/dev origin按当前V4基线。不得因合同提页就自动部署。

## QA-NET / A08
合成canary输入、分隔、结果不进入URL/query/request/console/storage/events/analytics/AI；仅手势write，禁止clipboard read。字面HTML不执行；无新增远程字体/脚本/追踪，CSP不放宽。CF元数据披露/完整notice/旧UNKNOWN保留。旧六语言UI/生成复制回归完整运行，不只验证新两页。

## Source mutations（真实产品源码，不是更改expected）
删n−1→n、normalize/trim原文、错字节预算、删CRLF尾规则、泛化\\s、删ZWJ/NBSP、关闭长行diff降级、把Copy读textarea.value、legacy truthy、timer清成功、pending提前解锁、旧身份不校验、跳过noindex；每个变体必须RED，恢复后全GREEN。独立default另写至少一个未共享mutation/用户旅程。

## 收口
作者报告将SUT、schema、browser、性能、路由、隐私、文案/SEO分账；明确真实Chrome仿真不是手机/OS/平台实证。default独立实跑和目视后才能QA_GO。任何P0/P1回原实现卡request_changes。总管另核当前dev发布范围后才安排部署，正式域/索引不继承。
