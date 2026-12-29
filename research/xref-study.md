# 找回引用 · 书签、域结果与改稿对照

[打开示例](https://vince0120.github.io/campus-kit/xref/) · [使用指南](../guides/xref.md) · [Reproduction](#reproduction)

报告新插入一张表后，原来的表 1 改成了表 2。学生打开文档，仍可能读到上次保存的「表 1」。这时要分开回答三个问题。

| 要核对的事 | 工具能做什么 | 仍需人工检查 |
| --- | --- | --- |
| 目标还在吗 | 按书签名找范围，提示缺失、重名、断开的标记、存下来的报错 | 目标存在时，实际含义也可能变了 |
| 原来指哪里 | 对照旧稿的同名书签，比较当前题注和标记范围 | 改写、重名、相同模板可能使建议失效 |
| 编号更新了吗 | 对简单 REF 比较已存文字，在副本里补书签 | 在 Word 更新域、检查跳转、核对最终 PDF |

[微软交叉引用说明](https://support.microsoft.com/zh-cn/word/create-a-cross-reference)介绍了域和目标的关系。[书签排错](https://support.microsoft.com/zh-cn/word/troubleshoot-bookmarks)和[更新域](https://support.microsoft.com/zh-cn/word/update-fields)分别涉及失去来源和重新计算。[Open XML 书签起点](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.wordprocessing.bookmarkstart?view=openxml-3.0.1)与[复杂域标记](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.wordprocessing.fieldchar?view=openxml-3.0.1)提供结构依据。

两个已关闭的历史问题影响了设计。[Pandoc #11943](https://github.com/jgm/pandoc/issues/11943) 讨论异常域指令如何影响后文。遇到这类情况，工具会报告结构问题，保留原文件。[docx4j #708](https://github.com/plutext/docx4j/issues/708) 讨论目录更新留下多个书签。不能因为一个书签暂时没被引用就删掉它。

## 怎样选出建议

1. 按文字区域读取。合并分散在多个运行片段中的域代码，区分指令与已存结果。只读本地锚点。带外部文档地址的 HYPERLINK 即使还有页内标记也跳过，带关系 ID 的超链接不按本地锚点处理。读取插入，跳过删除。备用内容只看第一个 Choice 或可用的首个分支，不能保证与 Word 的显示选择相同。
2. 按名称归组，同名比较忽略大小写。先看旧稿里是否只有一个有效同名书签。用题注所在段落、标记起点前的文字和标记内容共同匹配。比较时统一兼容字符、大小写和空白，识别开头常见中英文图、表、式的编号，保留后面实验条件里的数字和单位。
3. 只有编号、太短、截断、跨段、其他引用嵌套在目标中或存在多处相似范围时不直接推荐。旧稿起止位置完全相同的不同书签名按一处计数。当前稿里如有多个同样的候选，留给用户判断。没有建议时仍能手动查找合适的现有书签。
4. 用户确认后，在所选书签起点后、终点前分别插入新标记。只允许部分 ASCII 名称和数字型 _Ref 名称。书签名大小写混用、锁定域、TOC 内部、NOTEREF、计算目标、同名变量、复杂或损坏的结构等限制写回。备用分支、数字签名、文档保护、修订、未读取的目标区域等也会限制写回。可用范围详见[判断规则](../docs/xref/core.js)与[读取逻辑](../docs/xref/read.js)。
5. 新增标记位置由[词法扫描](../docs/xref/alias.js)确定。要求标准 w 前缀、自闭合标记和可复核的 XML 顺序。移除新增片段应恢复原 XML。下载前重新读入，核对文本、目标起止位置、引用数、包内目录及其他部件的 CRC 和大小。整个过程不运行 Word，不执行域指令，不连接外部文件。

## 247 份公开样本的独立计数

2026 年 12 月 29 日，以文件名和目录名中的书签、域、题注、目录、链接等词筛选七个仓库里的小型 DOCX，限定小于 1 MiB，排除密码、宏、损坏和特殊异常测试等文件名。固定提交与完整过滤规则在[核对脚本](../scripts/eval-xref.py)。源项目为 [docx](https://github.com/dolanmiu/docx)、[Open XML SDK](https://github.com/dotnet/Open-XML-SDK)、[Pandoc](https://github.com/jgm/pandoc)、[Mammoth](https://github.com/mwilliamson/mammoth.js)、[Open XML PowerTools](https://github.com/OfficeDev/Open-Xml-PowerTools)、[docx4j](https://github.com/plutext/docx4j) 与 [python-docx](https://github.com/python-openxml/python-docx)。

253 条路径按 Git blob 去重得到 247 份样本。仓库只附检索与核对代码。样本以 ZIP 和 XML 读取，未用桌面应用打开。独立脚本使用 lxml，直接按完整的域指令和本地锚点计数，逐份核对类型、目标名、重复次数及书签数。拆分在多个运行片段内的域另有构造测试。49 份含支持的文内引用，247 份计数均相符。

| 对象 | REF | PAGEREF | NOTEREF | 文内锚点 | 本地 HYPERLINK 域 | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 文内引用次数 | 59 | 187 | 8 | 126 | 4 | 384 |

另有 353 个书签起点、1 处脱离引用域的报错文字。程序对 384 处引用的分类是目标存在 321、缺失 17、已存文字不同 5、计算或嵌套 12、变量 12、锁定 10、需刷新 4、特殊跳转 2、范围受限 1。**独立计数不评判文字含义或分类是否正确。** 测试文档里可能刻意包含无效示例，不能按此推算学生报告出错率。

## 两个独立的问题

取 87 份符合写回条件、包含合适范围的文档，共 113 处。针对每个范围，在当前测试副本开头追加一条指向虚构名称的 REF。原始下载文件保持不变。

**能否找回原目标**　在独立构建的旧版中把对应书签改为该虚构名称。当前版保留真正的原名称和段落。用[浏览器脚本](../scripts/eval-xref.cjs)比较建议与已知原范围。

| 唯一且正确 | 唯一但错误 | 多个候选 | 无建议 |
| ---: | ---: | ---: | ---: |
| 107 | 0 | 2 | 4 |

开发时发现只有 “Table 1” 这类标签的段落也可能匹配，因此最终规则排除裸编号。另在候选列表中移除正确范围及其同位置别名后，留下唯一错误候选的次数为 0。这个检查只改变候选列表。规则曾根据这些样本调整，测试保持了段落内容。它衡量在这些案例里改名的影响，不能外推到真实两稿重写、译文、图表移动或内容替换。人工核对不可省略。

**选定目标后能否写回**　直接传入全部已知正确映射，包括没有唯一建议的情形。113 个新增名字全部连回指定范围。独立脚本重开 87 份生成文件，检查 ZIP CRC、文件集合、其他部件的解压内容、每对标记与原范围的相邻位置。逐字节删除新标记和注入的测试段后，87 份主文档 XML 都与原始文件一致。没有测量桌面 Word 重排、F9 结果或 WPS 兼容性。

应用内另有中英文各两份原创纸桥报告，特意加入了图表改号、缺失的书签和一处仍有旧值的域。分别在 320、390、760、844 像素离线窗口以及桌面浏览器检查下载、重新打开和切换语言。使用独立文档渲染器比较两种语言的示例当前稿与修补副本，新增书签前后各一页，渲染图像一致。这里比较的是尚未更新域的已存内容。

## Reproduction

Use Python 3.11 or later with lxml, Node 22 or later, Playwright and a Chromium browser. Select an installed Chrome with the CHANNEL environment variable set to chrome if needed. Start at the repository root. The optional fetch contacts GitHub and pins both revisions and the corpus file set. The subsequent evaluation uses an offline browser and temporary package copies.

~~~sh
node --test tests/xref.test.cjs
node scripts/offline.cjs
node tests/xref.browser.cjs
python scripts/eval-xref.py ./xref-fixtures --fetch
python scripts/eval-xref.py ./xref-fixtures
~~~

The pinned set has 247 distinct files, 353 bookmarks and 384 local references. A separate naming experiment yields 107 correct single suggestions, two ties and four abstentions across 113 ranges. All 113 explicit mappings passed the XML and archive checks in 87 copies. These are constructed comparisons on development data. They do not measure Word recalculation or accuracy on arbitrary student drafts.

To recreate the built-in bilingual examples, run [sample-xref.py](../scripts/sample-xref.py) with an output folder and python-docx 1.2.0. [preview-xref.cjs](../scripts/preview-xref.cjs) uses Playwright and sharp to record the real controls and a short caption in each language.
