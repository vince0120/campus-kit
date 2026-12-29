# 同一家公司投两个岗位，怎么核对回信？

[试三封示例邮件](https://vince0120.github.io/campus-kit/apply/) · [English](https://vince0120.github.io/campus-kit/apply/?lang=en) · [双语指南](../guides/apply.md)

## 需求从哪里来

[本轮 GitHub 周榜](trending-2026-12-29.md)第一名 [Horizon](https://github.com/Thysrael/Horizon) 把个人订阅里有用的消息筛出来。换到实习投递，消息即使都是相关的，也可能被记到错误的岗位上。

- [rapport #14](https://github.com/EGulinsky/rapport/issues/14) 记录了同公司多次申请的邮件误配给已被拒的记录。该项目报告已修复。
- [JobPilot #82](https://github.com/SagiEv/JobPilot/issues/82) 描述了另一个失误，一个公司的通知改变了另一家公司的投递进度。
- [JobSensei #123](https://github.com/johaninho17/JobSensei/issues/123) 讨论多岗位情形的复核流程。

这些是独立项目的案例，不能据此估算学生遇到此类问题的比例。已有 [Gmail Job Tracker](https://github.com/SarahEGood/gmail_job_tracker) 等项目将邮箱信息整理成表格。我们的取舍是由学生挑选少数 .eml 文件或直接粘贴文字，无需授予读邮箱的权限。

## 什么能用作线索

| 输入 | 用法 | 限制 |
| --- | --- | --- |
| 申请编号 | 查带有「申请编号」「投递编号」或 Application ID 等标签的 3 至 40 位编号 | 不拿职位编号当申请编号。不同公司可能重复用号。 |
| 回复关系 | 参考 [RFC 5322 §3.6.4](https://www.rfc-editor.org/rfc/rfc5322.html#section-3.6.4)，将 References 和 In-Reply-To 里的标识与已归档的 Message-ID 指纹比较 | 只识别常见尖括号格式。转用同一个线程讨论新职位时仍可能出错。 |
| 公司和岗位 | 在主题与正文中查找投递本里的全称，规范全角字符和英文字母大小写 | 简称、翻译和同名岗位都可能产生歧义。不会按招聘系统的发信地址自动分组。 |
| 笔试、面试、录用等词 | 最多列出原文提到的几类进度 | 否定、假设和往期经历都可能触发提示，记录类型始终由本人选。 |

先对命中的线索取交集。只有一个候选，且具备申请编号、回复关系、公司与岗位组合三者之一，才考虑预选。已结束的岗位、已知冲突、无法匹配的编号、截断、转发标记和重复使用的邮件标识等都会阻止预选。没有录入的公司或岗位可能漏检。已知的公司名也可能是另一家公司的子串。每次入账都要确认，不能根据工具提示推断录用结果。

日期按当前设备的本地时间填写，存档保留填写时的钟表时间。换时区时不自动转换旧记录。收到较早邮件时可插入原位置。按时间取最后一条改变进度的记录，备注不影响当前状态。全天待办由用户填写，以 [RFC 5545 §3.6.1](https://www.rfc-editor.org/rfc/rfc5545.html#section-3.6.1) 的日期形式导出，结束日期为次日。

## 本机边界

本机工作线程用 [postal-mime 4.3.1](https://github.com/postalsys/postal-mime) 解析邮件。单封最多 4 MiB、120 个 MIME 部分、16 层嵌套，邮件头计量上限 96 KiB。单封解析超过 9 秒就终止。附件可能随 MIME 结构在工作线程中临时解码，附件内容、远程图片和原始 HTML 都不用于显示或匹配。优先使用纯文本，只有 HTML 时转换成文字。常见引文标记之后的内容会截去，正文最多取 6000 个 UTF-16 单元，主题 320 个。带样式的隐藏文字仍可能出现在纯文本里。

邮件正文与草稿留在当前标签页，供切换和一步撤销使用。清空队列或关闭页面会移除应用内的待核对内容。没有持久化邮箱连接。存档可选保留文件和邮件标识各自的 SHA-256 指纹。指纹可以关联同一份文件，不能视为匿名。自行抄入公司、岗位、备注与待办的内容会出现在相应导出中。请用虚构内容报告问题。

## Verification

[Generate the messages](../scripts/eval-apply.py) · [Run the parser](../scripts/eval-apply.cjs) · [Unit tests](../tests/apply.test.cjs) · [Browser tests](../tests/apply.browser.cjs)

Run `python scripts/eval-apply.py` with Python 3.10+ and Node.js 22+. The script writes 192 temporary messages from 32 cases using the standard email library. Each case has six variants. A plain message, HTML only, an alternative pair, GB18030 body, a binary attachment and a nested message. The generator specifies the expected role or reason to withhold a match before Node reads the files. No personal mail, account tokens or remote service are needed.

| Test | Observed |
| --- | ---: |
| Expected single suggestion, correct role | 60 / 60 |
| Expected manual review, no preselection | 132 / 132 |
| Quote marker trimmed and distractor absent | 192 / 192 |
| Attachments excluded from the matched text | 64 / 64 |
| Reply chains checked against known IDs | 30 / 30 |
| Changes to the application log during matching | 0 |

These are designed regression cases. They measure agreement with specified behavior on those inputs. They do not estimate recall or precision on real mail. A message may contain several decisions, undocumented identifiers or a forwarded discussion that the rules cannot resolve.

The offline page was also checked at 1366, 375 and 320 CSS pixels with one variant per case in a single batch. Each run suggested 10 roles and held 22 for review. A second parser, Python icalendar 7.3.3, read six calendar exports with generic or detailed titles, including long Chinese text, punctuation and the leap day 2028-02-29. No appointments were added to a real calendar.

To rebuild the MIT-0 mail parser from the pinned npm tarball, run `python scripts/vendor-apply.py`. The script checks its SHA-512 before bundling. See [source and license](../docs/apply/vendor/LICENSES.txt).
