# V4 用户任务与实现冻结合同

## Deliverables / 写入边界
只写 optimization-v4/**；V3 与历史目录只读，不运行其构建器，不改总控快照。不部署、不 push、不建卡、不碰其他 profile。交付自包含源码、六语言最终文案、状态/Schema/fixtures、测试、dist、中文报告、截图、manifest 和 ZIP；default 独立复验后才考虑更新既有 noindex 开发域。候选不是最终 QA_GO 或商业 GO。

## 用户旅程：旧 → 新
旧：看到空白结果 → 理解 U+3164 与 revision → 输入数量 → Generate → 再 Copy → 看调试计数。新：看到“点击复制空白字符，再粘贴” → 直接 Copy 1/3/5，或输入数量点一次“生成并复制” → 看到明确数量及复制反馈 → 手动粘贴到需要的位置，或到右侧试贴。初始结果也有“1 个空白字符”及有限框示意，不将看不见误认为没有结果。

自定义数量与主按钮相邻；快捷操作保持首屏。成功后显示“已复制 {quantity} 个空白字符，现在可以粘贴”（各语言对应）。结果摘要永远描述快照数量，未复制不称成功；输入改变后显示待提交数量与旧结果失效，错误就近短提示。原始真实文本放在默认折叠的手动复制区，无 JS 仍可打开选取。失败自动打开，Select 只选取不冒称复制。次级再次复制仅当前结果可用时提供，不与主动作竞争。

## 有意替代的旧合同
1. UI 的 generate 动作为可信手势内同步生成+复制。旧 `generate` reducer 事件有意更名为 `generate_copy`，旧“生成不复制”状态夹具在 V4 删除并被新 literal journey fixtures 替代；纯 `generate(request)` 仍是无副作用引擎。Schema、fixtures、测试同步更新，不用旧 expected 否决新行为。
2. 点击/Enter 共享一个 form submit handler，只发一个 generate_copy；输入事件仅 edit，不读写剪贴板。进入 handler 后无 await，controller 同步运行复制 effects（异步 resolve 后才显示成功）。非可信程序事件不能生成/写入。
3. 成功反馈不在 2 秒后改成“尚未复制”；内部 success timer 只收束计时器并保留 success，不重复播报。编辑/新操作取消旧 timer；陈旧回调不得污染状态。结果 revision/operation identity 保留在内部而不要求用户理解。
4. inspector 主反馈改为试贴摘要；技术计数及前50代码点保留在默认关闭的详细信息。ABC/emoji/普通空格/未知控制符不显示测试通过或安全判定；不称 .length 为用户感知字数。

## 状态与数据合同
继承数量 ASCII 整数1–10000、首尾 trim/前导0规则；非法不钳位。输入后 invalid 或 dirty，旧快照保留但禁复制/辅助选择；提交新快照和复制捕获必须一致。payload 精确 U+3164.repeat(n)，不得含可视框/点、标签、空格、换行。可视示意最多24个框，加本地化总量说明；不生成10000 DOM节点。

生成复制状态：initial → edit(dirty/invalid) → trusted generate_copy → 新 revision/snapshot +唯一operation ID + pending全局锁 → modern resolve或严格legacy true才success；reject/throw/无API只在同身份同锁内回退，legacy false/throw为failure；failure允许手选；selection不是复制。pending锁数量、所有生成/复制/手选，检查区独立。10秒警告不解锁/不重试。unload destroy；BFCache返回重载新文档，不复用旧promise/timer，不能保证取消已交OS的写入或跨页顺序。

新增纯 `summarizePaste({text})`：闭合对象字段 kind（empty/known/mixed/other/too_long）、known_count/other_count（代码点个数而非字素）、sample（最多24个 known/other token）、truncated、error。全输入上限10000 UTF-16单位，与 inspect一致；已知只认U+3164，其他token不猜类型；只用“其他文本存在”，不猜都是可见文字/安全空白。空串、全U+3164、混合、仅其他分别短提示；超限隐藏旧技术与示意结果。无原始文本出现在摘要对象/DOM日志/存储/URL/请求。inspect保留所有原技术口径及孤立代理项行为。

Schema新增PasteSummary闭合枚举/计数/样本上限与条件分支；CopyEvent枚举替换generate为generate_copy，旧政策/流程记录明确为V3历史参考，不作为V4可执行合同；新的contracts/v4-contract.json是本轮规范。literal新copy fixtures独立人工给定期望；Schema校验完整运行输出及负例，语义相关性由SUT tests补足，不声称JSON Schema跨字段算术校验。

## 六语言 Copy Freeze / SEO
en、pt-BR、id、es、hi、ja完整24页继续；content/ux-freeze.json记录本轮变更与新增全部UI/aria/help/FAQ/支持页文案，materialize_content.py将变更合并为完整content/{locale}.json；freeze lock覆盖最终内容及本spec/routes。禁止英文回退、缺key、占位符不一致。模板只读取最终字典。数字口径一致；翻译是模型编写，未母语人工审校。

主要操作区仅短用途、数量/按钮、快照摘要/框及非复制声明、单条status、简短合成文本提醒。数量格式/锁/UTF16/隐私和边界移help details；正文SEO article不折叠，步骤/FAQ/About/Terms与新行为一致。Title/Meta不夸大运行时检测或平台兼容。所有页面仍相同noindex/canonical/hreflang/robots/sitemap404精确origin，Other tools只即将推出，完整Unicode notice不动。最终从真实浏览器innerText分main/article/FAQ/UI统计英文词数、词频与分布，不凑877词阈值。

## Acceptance / 质量闸门
先记录新generate_copy及可视/试贴结构测试RED，再实现GREEN。回归继承数量/inspection/guard/controller/lifecycle；替换旧分离生成夹具，不以跳过旧错误expected换绿。新77点击/Enter真实Chrome每次只一次写入77个U+3164，输入不copy；拒绝/无API/legacyfalse/throw/快速多击/pending/迟到回调/旧timer/unload/BFCache、真实selection范围；10000框数有界、性能计时从动作开始；破坏单击/载荷/成功/锁/结果同步的源码mutations必须RED。

24路由×320/390/桌面布局/metadata、workerd真实HTTP/HEAD/405/404/MIME/security、目标Worker dry-run、自包含从无dist隔离重建SHA一致；六语言完整真实Chrome旅程、键盘details、noJS、网络/console/storage检查。390主CTA顶部<=400px、全按钮至少44px、无横向溢出。独立临时Chrome动态回环CDP，无OS剪贴板；截图原图逐张或拼图实际目视，明确非真人实验。结束验证临时Chrome/workerd/profile已回收。

## 风险 / Downstream Handoff
P0/P1出现须修复并重新全量跑，未完成不得声称通过。P2保留：模型翻译、无母语/真机/屏幕阅读器/其他引擎/OS剪贴板/接收平台验证；Unicode历史UNKNOWN、法律身份邮箱/CF账户驻留保留未知。总管读取report、result、manifest、handoff和截图后独立复验；正式域/DNS/索引/统计/广告/支付/真实数据/推广均未授权。其他简单工具只建议，不实施。
