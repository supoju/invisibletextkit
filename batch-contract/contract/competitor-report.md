# 第一批竞品补证与采纳清单

## 当前结论
合同候选已写；未改V4/历史源码、未部署，未发现其他活动writer。同域可核验**排名**样本已取得：Browserling.com 的重复器与 TextCleaner.net 的清理器。**这不是两工具URL有流量的证明，也不是两站访问量或“高流量”确认。** 任务允许排名补证，本报告据此选择可信代表，但月访问/URL获客仍缺；不拿未知小站填流量门槛。

资料日期：2026-12-05 CST（抓取日志用UTC，显示2026-12-04晚间，两者是同次观察）。优先读取 traffic-evidence.json 与 browser/fresh-summary.json，不用旧研究的观察替代本轮实测。

## 1. 流量证据分层
- Browserling.com：Tranco公开查询UI及其已加载图表显示2026-12-03域级rank **110538**。主工具地址 https://www.browserling.com/tools/text-repeat ，与排名域一致。它是开发工具集合中的窄替代，不是专营重复器；排名也可能来自其他业务。
- TextCleaner.net：同源图表同日rank **3865172**。主工具就在 https://textcleaner.net/ ，但域级统计仍不是根URL访问统计。这个数不能换算访问量，也不能与不同方法的Semrush排名作涨跌比较。
- 两条均为 `OBSERVED_PUBLIC_DOMAIN_RANK_ONLY`；国家、设备、渠道、聚合窗口未在当前查询中核实，均UNKNOWN。留有原始日期/数据点，不发明月量。
- 总管此前Semrush正文rank为任务提供的归档证据，不冒充本轮成功回读。96.97K/567.81K仍仅未核实搜索摘要，不称确认访问量。直接Semrush遇reCAPTCHA、Similarweb403、HypeStatCloudflare、免费checker验证失败均停止，无登录/token/CAPTCHA绕过。Tranco终端API429后不重试，仅保留此前浏览器已完成的图表。

### Editpad不能作为最终工具域的流量证明
HTTP与新浏览器均确认 https://www.editpad.org/tool/text-repeater 最终到 https://www.ilovenote.net/tool/text-repeater 。公开ExplodingTopics的Editpad原页本次读到**October 2026 / Visits 510.7K**；不是旧摘要February 2026 / 3.6M，不拼成当前数。设备/渠道/visits地区仍未核验。Editpad站级估算不能转给ilovenote，更不能转给该工具URL。iLoveNote只作附加功能观察，不计已核实流量代表。

公开搜索曾返回不相干体育/棋类/Microsoft结果，已保留并从流量判断排除；不是US Google排名调查。付费关键词工具未登录，本卡不重新跑全六方向。volume/KD/CPC/trend/ROI仍未知，产品实现批准与商业WATCH分开。

## 2. 真浏览器实测范围
主样本每工具×1365×900/390×844各新建独立临时标签、新文档，`fresh-*.json`是权威复测；早期resize样本保留但不当独立文档。四条fresh旅程均先断言合成输入精确，再验证主按钮坐标命中并点击；Undo/复制失败探针用DOM点击，不冒称全程真实触摸。Chrome视口仿真不是真手机，受控clipboard/execCommand不触碰OS剪贴板，无真实文字、账号、上传/发消息/建议提交。

已实际目视：早期两工具各桌面/390完整结果原图四张，以及fresh首屏/恢复八图组成的contact-fresh.png。不是只靠scrollWidth判断。iLoveNote两视口仅有DOM与原图留存，本报告不冒称其全部图片已目视或真机通过。

## 3. Repeater：Browserling主代表，iLoveNote为附加

### 真实观察
Browserling仅文本框+次数+Repeat Text，Copy和Undo紧贴结果；使用原字段覆盖结果。本轮把完整 `👩🏽‍💻|` 重复3份，结果字面末尾仍有`|`，因为它属于输入；不能把这个行为说成自动尾分隔bug。Undo回到完整原合成输入。count0得到空结果，没有据本轮看到就近指导；我们不采用其零次行为。

首屏有促销遮挡，关闭后才能正常操作。fresh主按钮文档位置桌面842.95px、390为1123.14px，手机需滚动；不复制这种促销/长介绍把主任务下推的结构。早期强制legacy=false的Copy标签未转成成功，modern接口未捕获写入，故**不宣称其原生复制成功或失败**。

附加iLoveNote：独立最终域，次数3、custom`|`、不加空格/换行，实际显示 `Hi|Hi|Hi`。保留输入与独立可编辑结果，存在separator/newline/space选项；没有在本轮使用Paste、上传、Share或付费。它已有多数基本能力，不能把“有分隔符”叫市场空白。

### 采纳与明确测试
R-L1：学Browserling把次数与动作放近，不把“生成”和“复制”拆成两次必需操作；结合Owner/V4要求，我们用一次 Repeat & Copy，同步冻结新结果再写入。测试R-THREE、R-RAW、COPY-REPEAT-ONE-ACTION，以及实现QA的可信pointer/Enter/typing零写入。
R-L2：学就近Copy/Undo的失败恢复，不覆盖原输入；结果保存独立快照。采用分隔选择（iLoveNote有实际工作样本）但规范明确n−1分隔。测试R-ONE/R-EMOJI/R-NEWLINE/R-LITERAL-HTML、两种输出预算exact/+1；输入改变后旧Copy失效。
R-L3：不采用促销遮挡和count0空输出。次数错误就近指导、主按钮390首屏目标≤600px，截图/命中/44px/320与390验收见qa-plan。

## 4. Cleaner：TextCleaner.net主代表

### 真实观察
文本输入与Clean/Undo直连；大量选项在下方。全不选时原样保留，勾Trim只裁整个文本两头，不是我们定义的逐行ASCII trim。合成 e+重音、emoji、中文和内部tab在本样本保留。Clean覆盖同一框；Undo逐字恢复原合成输入。

fresh首屏大块推广/介绍把工具下推，Clean桌面913.78px、390为1035.16px；390 DOM scrollWidth765（不是无溢出通过），目视可见输入下面又插发现/推广块再到Settings。主操作附近能用不代表整页手机体验已通过。

受控legacy copy返回false、modern未被调用，两视口按钮aria-label仍为Copied；这是**该受控路径的假成功反馈**，不等于真实OS是否写入。不可学习此行为。大范围删除重音/非ASCII/HTML等开关只观察UI，不据此宣称其所有选项安全或危险，也不复制字库/正文。

### 采纳与明确测试
C-L1：采纳显式选项+全不选identity，收窄四开关，不照搬“清理一切”。默认无暗改；先选再Clean。测试C-IDENTITY、19条matrix/stress、C-PRESERVE/C-BLANK-NBSP和独立literal。
C-L2：采纳Undo的即时恢复，把原框不被覆盖升级为原/结果并列及一层同输入Undo、Reset；大diff降摘要，完整文本仍在。测试C-DEL-*、C-KEEP-TAIL、C-FINAL-*、D-*，实现追加A输入两次Clean与改B后禁止跨输入Undo。
C-L3：复制反馈遵守V4：现代resolve/legacy严格true才成功；false给手选指引而不是Copied。测试COPY-CLEAN-REVIEW-FAIL-SELECT、COPY-STRICT-LEGACY-*、pending/身份/超时/卸载及实际DOM选区。

## 5. 本轮发现并纳入合同的语义坑
1. textarea.value会把CRLF/CR规范成LF，因此浏览器输入“原文”以已捕获JS值为界，不能假称保存原文件字节；纯引擎仍用CRLF literal测试。复制绝不能从结果textarea.value重取载荷。
2. 直接pre选区在本Chrome会丢末尾LF；用独立text节点并在选区外放尾标记，按精确offset选中后，五个合成样本的selection字符串逐字一致。尾标记不进payload，legacy先核相等才调用；失败留手选不可用指导。DOM可行性不是OS字节保真承诺。
3. Cleaner逐行删除必须按记录删除自己的delimiter；A+LF与A+LF+LF都可输出A+LF，不能“清理”时悄悄把最后非空行自己的换行剥走。长行/高行数/字节和diff节点预算全部已补冻结。

## 6. 裁决与交接
可学的流程优势已转成合同/夹具/QA映射，不只是功能清单。不存在“有排名所以能盈利/这工具带来该域所有流量”的推断；待补是月访问和工具URL获客、量化需求与真实用户偏好，不阻断本地功能合同。default应独立判CONTRACT_READY或NEEDS_REPAIR，通过后接已批准实现；无需再次问Owner是否做这两工具。正式站映射/公开发布仍不猜。
