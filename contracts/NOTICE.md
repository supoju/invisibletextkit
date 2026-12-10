# Unicode 字段来源与通知范围

本合同仅使用固定Unicode14.0.0的U+3164两事实字段：code_point_hex与official_name。实际载荷由`chr(0x3164)`/未来`String.fromCodePoint(0x3164)`独立生成，没有复制竞品表、标准长正文、字体、PDF图表或Logo。

## 实际取证

- 版本声明：`https://www.unicode.org/Public/14.0.0/ucd/ReadMe.txt`，归档unicode-readme.txt，声明Version14.0.0。
- 数据字段：`https://www.unicode.org/Public/14.0.0/ucd/UnicodeData.txt`。逐行读取，到`3164;`即关闭流；仅保留63字节原行于unicode-3164-row.txt。真实流经655948字节，未保留完整数据库；hash只指保留原行，不冒充整文件/完整HTTP响应校验和。
- 当前通知：`https://www.unicode.org/license.txt`，完整1995字节存UNICODE-LICENSE.txt。原文为UNICODE LICENSE V3，Copyright ©1991–2026 Unicode, Inc.，本地保留全文未改写。
- URL/requested_at/retrieved_at/HTTP/content-type/bytes/hash及范围详见unicode-retrieval.json，关联字段/变换/动作详见unicode-provenance.json。三次请求均200，中间2秒节流；没有403/429/challenge，没有重试绕过。

## 许可状态与限界

当前License V3文本包含使用/复制/修改/分发许可及版权和许可通知保留条件（随副本或关联文档）；同时有AS IS免责及权利人名称不得无授权用于推广的限制。此全文仅关联当前归档的少量数据事实，不许可竞品正文、Unicode字体/Logo/图表，也不表示Unicode官方背书。

**UNKNOWN：本轮未把2026当前通用许可与2021固定14.0.0版的适用关系/可能例外核成最终法律结论。** 单行数据无许可header；ReadMe只有terms_of_use链接，本轮未追加访问该路径。上游合规已读当前Terms区分Data Files/PDF，但这仍不能替代独立审查针对该历史版本的适用认定。不得把公开可读或owner私有授权改写为来源公开许可。

状态为`CURRENT_V3_NOTICE_ARCHIVED_HISTORICAL_APPLICABILITY_UNKNOWN`。本地私有事实合同可继续；该字段**公开展示与产品再分发不放行**，须content-lab核查适用关系、必要历史通知或明确保留UNKNOWN，再由总管按scope裁决。当前版权年份是实际读取文本，不宣称是2021原版的版权页。所有产品发布权限依旧false。

## 独立重算

本机真实Python3.11.15，unicodedata14.0.0，`unicodedata.name(chr(0x3164))`返回HANGUL FILLER。payload为一代码点/一UTF-16单元。stdlib版本是本地对照，不叫“最新Unicode”。源行第三方事实与本地原创显示标签/解释分开；没有导入整库作全量命名功能。

## 后续通知要求

未来如经来源/合规/Owner独立公开Gate，应将最终适用通知随数据或关联文档一起纳入发布包，并在资产/字段清单记录准确hash/通知路径。不得只留一个官网链接就声称通知义务已履行。撤回时停用相关字段公开与再分发，不凭noindex替代授权。当前通知副本与取证文件保持在contracts，不进入公开产品；独立审查不得把该副本存在本身等同公共许可通过。
