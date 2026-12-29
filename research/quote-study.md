# 命中原句，为什么还要查来源

[引文回查](https://vince0120.github.io/campus-kit/quote/)的两份虚构报告用了同一种措辞。工作日等候时间缩短 1.8 分钟，周末缩短 18 分钟。把周末原句放进稿件，却标上工作日的出处，单看有没有完全相同的句子会漏掉问题。

## 需求从哪里来

[本轮 GitHub Trending 日榜第 6 位的 RAGFlow](trending-2026-12-29-night.md)涉及文档检索和来源定位。[反馈 16735](https://github.com/infiniflow/ragflow/issues/16735)记录了一段跨页内容只高亮首页的现象，[反馈 22116](https://github.com/infiniflow/ragflow/issues/22116)涉及跨页表格对应的页码。另有 [PDF.js 11752](https://github.com/mozilla/pdf.js/issues/11752) 记录行末断词影响查找的例子。这些是历史问题线索，未复测这些项目的当前版本。

[Purdue OWL 关于 APA 文内引文的说明](https://owl.purdue.edu/owl/research_and_citation/apa_style/apa_formatting_and_style_guide/in_text_citations_the_basics.html)涉及直接引语的具体位置。[MLA 引用说明](https://owl.purdue.edu/owl/research_and_citation/mla_style/mla_formatting_and_style_guide/mla_formatting_quotations.html)举例解释如何标示省略。工具里的 `[…]` 是检索指令，定稿请按课程或期刊要求排版。

## 检查方法

- 每条引文可带文献代号和页码。先在全部文件的现有文字层查找，再比较所填文献和实际位置。同一文献内最多跨相邻两页，保留每段对应的页序和原始字符区间。允许手动给连续页码设置一个锚点。未手动设置时先取 PDF 标签，没有标签再看物理页序。
- 保留大小写、数字、正负号和标点。合并空白、处理汉字和部分东亚标点旁的空格、去掉软连字符，标明是否经过这些调整。英文字母之间遇到行末连字符，兼看保留和接回两种拼法。仅有省略标记时才查找一处有界缺口。显示省去的内容，交由阅读者判断含义。
- 如果没有适合的原句，用最多六段短文本提出局部候选，以受限编辑距离选出相近位置。每份文件最多搜索 12 个局部窗口，保留至多 3 条近似线索。另查最多 8 个常见数字片段周围的固定文字，提示只改了一个数字的版本，即使其他地方完全匹配。显示整段有差异的数字。字面检索每份资料保留至多 40 个候选，达到上限时提示。未命中不证明文献里没有这句话。
- PDF 查看器标出和命中区间相交的文字块。标记覆盖范围可能大于实际字形。竖排、合字、扫描、数学符号、栏间错序和页眉页脚都可能影响结果。相同文字也可能出现在不同的段落、统计对象和版本中。

## 五篇公开文献

抽样工具使用 PyMuPDF 1.28.2，产品用随包的 PDF.js。读取论文前核对文件 SHA-256，逐页对照页脚数字。前三份文件有连续的页标签。后两份没有，手动将 PDF 第 1 页设为 57 和 481。54 个文件标签、25 个手动推算的页码与对应页脚一致。

| 论文 | 纸面页码 | 案例数 |
| --- | --- | ---: |
| [Enabling Large Language Models to Generate Text with Citations](https://aclanthology.org/2023.emnlp-main.398/) | 6465–6488 | 243 |
| [RAGTruth](https://aclanthology.org/2024.acl-long.585/) | 10862–10878 | 170 |
| [Verifiable Generation with Subsentence-Level Fine-Grained Citations](https://aclanthology.org/2024.findings-acl.920/) | 15584–15596 | 148 |
| [NNP-TDGM](https://aclanthology.org/2024.ccl-1.5/) | 57–70 | 137 |
| [基于生成式语言模型的立场检测探究](https://aclanthology.org/2024.ccl-1.37/) | 481–491 | 107 |

[生成脚本](../scripts/quote-corpus.py)按页、按 PDF 内容块顺序选符合长度与文字条件的行。每页每类最多 2–3 个案例。单行和同块相邻行直接取自提取结果。行末断词样本去掉一个行末连字符。省略样本掐掉一个英文词或中间四个字符。改数字样本把中间区域第一个数字加一，9 变成 0。没有随机抽样，也没有在仓库分发论文或摘句。

| 输入 | 案例 | 原样在目标页找到 | 工具在目标页给出候选 | 候选类型 |
| --- | ---: | ---: | ---: | --- |
| 英文单行 | 149 | 149 | 149 | 149 文字相同 |
| 英文换行 | 139 | 0 | 139 | 139 排版差异 |
| 英文断词 | 76 | 0 | 76 | 76 疑似断词 |
| 英文省略 | 100 | 0 | 100 | 100 省略 |
| 英文改数字 | 97 | 1 | 97 | 1 文字相同，96 相似 |
| 中文单行 | 75 | 38 | 73 | 38 文字相同，32 排版差异，3 相似 |
| 中文换行 | 69 | 0 | 69 | 60 排版差异，9 相似 |
| 中文省略 | 50 | 0 | 46 | 46 省略 |
| 中文改数字 | 50 | 0 | 49 | 49 相似 |

**如何读这张表**　原样列直接用 PDF.js 本页提取文本做子串查找，包括用户保留的标点、换行或省略记号。它没有处理断行和缺口，也没有预设能找到改写。工具列只要求第一条满足目标位置的候选落在预期文献与页码上，不验证原文含义或推论。合计 805 个案例，798 个有同页候选，包含 157 个相似片段。2 条中文单行、4 条中文省略、1 条中文改数字未定位到目标页。两套解析器的文字层提取与空格、片段边界会影响回查。

有一个改动数字的英文案例在同一页撞上了另一处完全相同的文字。启用数字版本提示后，97 个英文改数字案例都能看到数字不同的候选，中文为 47 个。也有 3 条未改动的英文原句能在同页找到数字不同的版本，不能把提示直接当作错误。很多中文改数字案例来自重复的会议页眉或页脚，50 条里只有 18 种不同输入。修正空格处理和相似结果的优先顺序前后，带指定页码的同页候选从 22/50 变成了 49/50。测试集参与调试，不能外推为陌生论文的准确率。

另取完全匹配或排版、断词、省略匹配中，只有一个直接候选且不含改数字操作的 558 条。保持引文不变，把页码加一或将来源切换到另一篇。工具分别标出 558 次页码不一致和 558 次来源不一致。只覆盖单一候选的这些构造错误。

再用 [手机界面测试](../scripts/quote-pages.cjs)在 390 像素宽的断网 Chrome 中选择全部五份文件。每份取单行、换行、省略、数字各一条，逐条打开原页。20 次都显示预期的文件页序与文献页码，画布中有高亮颜色。像素检查不能判断具体字形选区是否精准。另以自制 PDF 检查跨页、旋转、封面偏移、空白页和简版导出。

## Reproduction

Use Python 3.11+ with PyMuPDF 1.28.2, Node and Playwright with Chromium. The first command downloads five PDFs from ACL Anthology to a private scratch folder **outside** the checkout. It checks hashes and creates a local JSON file containing excerpts. Keep the folder private. The two evaluation scripts run with browser networking disabled. Set `CHANNEL=chrome` to use installed Chrome.

```sh
python scripts/quote-corpus.py ../quote-scratch
node scripts/offline.cjs
node --test tests/quote.test.cjs
node tests/quote.browser.cjs
node scripts/quote-eval.cjs ../quote-scratch
node scripts/quote-pages.cjs ../quote-scratch
```

A lead on the expected source page was available in 798 out of 805 constructed cases. These include 157 approximate matches. There were seven misses and one exact textual collision after a digit was changed. Source letters and intended page labels were available during retrieval. The data include repeated headers and were used while refining the tool. This measures page retrieval on these files, not support for an academic claim.

[使用指南](../guides/quote.md) · [English](../guides/quote.md#quote-check) · [所有记录](README.md)
