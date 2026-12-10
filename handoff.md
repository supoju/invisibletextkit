# V4 前端与文案交接摘要

## 当前结论
- 状态：**NEEDS_REVIEW / AUTHOR_LOCAL_V4_PASS_ONLY**。
- 改完；未部署、未push，未自签独立QA_GO。未发现本地P0/P1，无历史写入冲突。
- 交default做独立复验；完整范围验收通过后才由总管更新既有noindex开发Worker并线上smoke。此文件只位于optimization-v4内，不修改根总控快照。

## 关键输入
- Owner用户旅程要求：一次生成复制、明确结果数量/示意、失败手选、简明手动试贴。
- 先读spec.md、ack.md、content/ux-freeze.json与完整六语言字典、contracts/v4-contract.json、contracts/v4-journeys.json、contracts/migration.json。
- V3基线来自上游总控部署交接，版本a7c17999-ae2b-468a-8772-26d004f7aa87；本任务不读回远端或部署，不能把V4本地结果当线上版本。

## Deliverables
候选根：`/home/projects/invisible-character-planning/optimization-v4`

- report.md：中文执行报告、异常和修复、边界、可见英文词频。
- result.json：机器结果；manifest/result.json是相同结果镜像。
- app/src/core.mjs、controller.mjs、ui.mjs、app/style.css：真实实现；controller与license.raw保留原字节，core/UI有意升级。
- build.py、routes.json、worker.mjs、route-data.mjs、wrangler.jsonc、dist/：24规范页/36常规资产，自包含工具和路由闭包。
- content/{en,pt-BR,id,es,hi,ja}.json：最终完整字典；ux-freeze.json的47个变更块/每语言已合并。freeze-lock与implementation-lock显式冻结，不由build悄悄重置。
- contracts/schemas.json：17个可执行类型；qa-fixtures、v4-journeys、v4-contract为新状态/行为证据。reference/v3-*只是历史迁移输入，非V4规范，不要用“生成不复制”否决Owner已批准改变。
- tests/与app/tests/：可复跑SUT/Schema/Worker/负向/mutation/workerd/Chrome/冷隔离。
- evidence/：最终命令日志、原始HTTP与Chrome结果、27张原图、3张派生拼图、实际目视记录、资源回收与历史SHA审计。
- manifest/files.json、assets.json、integrity.json、package.json：逐文件字节/SHA/来源/边界及ZIP校验。
- optimization-v4-candidate.zip：完整候选与证据（不含隐藏工具缓存、ZIP本身、manifest/package.json）。

## Acceptance：实际通过
90 SUT、134完整Schema输出、36 Schema负例、102 Worker、12构建负向、17源码mutation均RED后恢复GREEN、121workerd HTTP、1776 Chrome断言组。独立临时树不复制历史目录、不带dist，重跑同full suite通过，36重建资产SHA一致。3972历史文件不变。

六语言390首屏首个Copy顶部255.71875px，自定义生成复制顶部396px；全部可见且触控目标>=44px。24页320/390/1365无溢出。真实指针77与数量框Enter各仅一次纯U+3164写入；typing零写入，mock调用时user activation仍为true。10000时仅24个示意，真实动作提交→页内write模拟0.5–6.8ms，非OS或真机时间。

英文真实初始可见main849词、article722词（含FAQ204）、操作UI99词；完整article仍公开可见，不在details内。六语言文案已同步；模型翻译，不称母语人工校对。

## 精确复跑（不要在冻结原候选重写测试证据）
首先只读验证原交付：
```sh
cd /home/projects/invisible-character-planning/optimization-v4
PYTHONDONTWRITEBYTECODE=1 python3 finalize.py --verify
PYTHONDONTWRITEBYTECODE=1 python3 finalize.py --historical-verify
```

推荐把ZIP展开到独立review目录，先核验文件，再执行测试。例：
```sh
candidate=/home/projects/invisible-character-planning/optimization-v4
review=$(mktemp -d "${TMPDIR:?}/invisible-v4-review.XXXXXX")
unzip -q "$candidate/optimization-v4-candidate.zip" -d "$review"
cd "$review/optimization-v4"
PYTHONDONTWRITEBYTECODE=1 python3 finalize.py --verify-files
export PYTHONDONTWRITEBYTECODE=1
export WRANGLER_SEND_METRICS=false WRANGLER_WRITE_LOGS=false
export CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false
python3 tests/run_all.py
```
这会在独立目录重新生成dist、日志和截图，因此之后不能要求这些新的计时/日志SHA仍等于原冻结证据。比对dist的build-manifest即可，不重新冻结原作者manifest。原ZIP不包含自身与外部manifest/package.json，展开验证用`--verify-files`，不是要求它在解压树内验证不存在的嵌套ZIP。

作者做过的完整无dist隔离流程可再次独立运行：
```sh
python3 tests/isolated_suite.py
```
该脚本复制最小闭包、确保dist不存在，再实跑full suite并比较36资产SHA，结束删除临时profile/运行树。它不需要历史源码目录。`prepare.py`只是一开始的一次性V3 provenance采集，已完成，**不要重跑**。正常build与tests也不需要materialize/migrate/freeze；这三项只用于明确修改规范后的显式重新物化，不得为了绿测重冻被破坏输入。

依赖：已安装Python3+jsonschema、Node（内建WebSocket）、Google Chrome、Wrangler；Contact sheet脚本另需Pillow，不属于运行站点依赖。所有UI资源同源，无远程字体/SDK。run_all只调用`wrangler deploy --dry-run`，不是真实deploy；本地workerd日期显式覆盖2026-06-24，目标配置仍2026-12-04。

## 精确部署候选（仅供总管review通过后使用；作者未执行）
- 配置：`optimization-v4/wrangler.jsonc`
- Worker入口：`optimization-v4/worker.mjs`
- 静态目录：`optimization-v4/dist`
- 资源路由：`optimization-v4/route-data.mjs`
- 唯一Worker名：`invisible-character-dev-preview`
- 精确canonical/develop origin：`https://invisible-character-dev-preview.syaoyong.workers.dev`
- 只可更新既有授权noindex开发预览。不要切正式域/DNS、不要更改索引/广告/分析/付费/真实数据/推广权限。
- review后从同一冻结候选/独立重建的同SHA资产部署；回读版本100%、全24页/资产/headers/交互线上smoke再改总控快照。V3原已部署版本保留作回退依据，本文不声称已验证回滚。

## P0/P1/P2与不能假设
- P0/P1：作者本地未发现；不是独立裁决。
- P2：模型翻译无母语审校；Firefox/WebKit/真机/屏幕阅读器未测；OS剪贴板/接收平台未测。页内modern/legacy模拟不是用户平台实证。
- Unicode历史许可UNKNOWN、完整notice不变；Owner身份/邮箱送达/CF账户驻留保留未独立核验。法律页面不等于律师意见。
- noindex不是认证，仍可能互联网访问；文本只留document memory，Cloudflare仍处理连接元数据，NEL/Report-To历史披露保留。
- 成功timer保留success；不能因旧timer输出“未复制”测试不绿而恢复错误交互。选中不是已复制，生成快照不是剪贴板成功。
- 不开发其他工具。可向Owner另提本地字符/词数统计、大小写转换、逐行去重作为未调研建议；不替换既有Other Tools待推出名单。

## 下游最小动作
读report/result/manifest和截图，真实隔离重跑并审阅代码/文案；有返修通过same-card request_changes给出可复现缺陷。独立本地review通过也不等于已部署；总管另行更新既有开发域与线上验证，最后才更新根事实源。

[NEEDS_REVIEW]
