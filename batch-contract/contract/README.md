# batch1-v1 合同包使用说明

这是本地研究/产品/文案/设计/机器合同，不是工作产品，也不是部署包。优先读 handoff.md → competitor-report.md → prd.md → page-copy.md → route/data/design合同 → qa-plan.md。

独立复跑请设置只读源根：
```sh
BATCH1_UPSTREAM_ROOT=/home/projects/invisible-character-planning PYTHONDONTWRITEBYTECODE=1 python3 validate-package.py
```
在独立解包副本运行，保留作者证据；原项目V4/研究hash只读。若不在本主机，不要伪造上游树；先取得原冻结输入或仅跑不依赖上游的validate-copy与Node --check-fixtures，明确未完成upstream核验。

- 原型/产品SUT/浏览器性能：NOT_RUN。本包测试是literal/Schema/合同解释器/负向敏感度，不能充作产品QA。
- author-*.py是一次性作者记法脚本，拒绝覆盖；不是验收入口。collect-*.py只作采集过程出处，不能为了复跑盲目重新请求已被限流/验证阻断的平台。normalize-traffic.py依赖原始本地采集，常规复跑无需执行。
- 原始网页全文、失败页长正文与不相关搜索摘要不重复分发，避免搬运源站文章/营销内容；本机原始合法采集仍在同任务目录，列于local-only-evidence-manifest.json（路径/字节/SHA）。ZIP保留可核验的公共事实片段sources/public-facts.json、Tranco原图表数值、合成交互/截图、来源URL与置信等级。没有cookie、Token或账户材料。
- 108块是冻结文本块数，277/353/210是含metadata与互斥状态的规划块词数，不是产品浏览器当前可见总字数。
- task仅作者候选，最终需default独立给CONTRACT_READY/NEEDS_REPAIR。Owner已批两工具方向，勿重复请求；通过后default建依赖实现卡，再独立功能QA。正式域/索引/两站镜像不继承。
