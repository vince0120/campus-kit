# 找回引用

[在线使用](https://vince0120.github.io/campus-kit/xref/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-xref.html) · [全部工具](../README.md)

[English](#reference-rescue) · [匹配与写回测试](../research/xref-study.md)

纸桥实验报告里有两张表。改稿时，同学把尺寸表加在最前面。正文还写「首次弯曲时的硬币数见表 1」。**现在的表 1 记录的是尺寸。** 先从旧稿看这句话原来指向什么。

[![对照新旧题注，选定表 2 和附录 A，在副本补回两个书签](../research/xref-demo.gif)](https://vince0120.github.io/campus-kit/xref/)

## 用示例试一遍

1. 点第一条「找不到书签」。原稿的「表 1」和当前的「表 2」都写着「首次弯曲时的硬币数」。灰色与绿色标记显示两个书签各自框住的文字。
2. 点「同一目标共 2 处引用」，会看到两句话。读完两句再点「选用此处」，两条记录都会显示「已选目标」。一枚书签可以被很多处引用，修改会一起生效。
3. 点「清除筛选」。检查第二条里的附录 A，核对后选用。点「另存副本」看两枚书签和三处引用的对应关系。如果不确定，点「返回修改」或「撤销选择」。
4. 勾选确认后下载示例副本。工具先重新打开它，检查引用、位置和正文。示例里目标缺失从 3 变成 0，仍有 3 处需要核对。两处刚接回的编号还显示旧值，另外一处本来就有文字差异。页面保留当前稿，便于回去重选。

## 检查自己的报告

- 选择「打开 DOCX」，导入当前稿。可同时导入一份能看到正确题注的旧稿，或稍后添加旧稿。更换文件会清空本次选择。只有当前稿时，点「手动选目标」，按文字或书签名搜索。
- **目标缺失** 表示没找到指定书签。保存的文字可能仍很正常。**需核对** 包括文字不一致、报错文字、未更新、特殊域、重复名称或检查范围受限等情形。**目标存在** 只说明找到可读的书签，仍要检查是不是你想要的那一处。
- 点顶部数字筛选，按正文片段、书签或引用类型定位。段号按各文本区域中的 XML 顺序计算，包括空段和表格单元格。用「复制原句」去 Word 里搜，再看上下文。目录里的链接和页码域可能分别计数。
- 「导出清单」始终包含全部检查结果和结构提示，包括筛选隐藏的行。默认不含文件名、书签名、正文片段和已存结果。勾选附上原文后，分享前请检查敏感内容。

![找回引用检查页](../research/xref.png)

## 交稿前还有一步

副本只在所选范围增加同名书签。域代码、已存文字、原有链接、批注和元数据都保留。**仅处理自己信任的文件**，保留原件，勿把副本当作脱敏稿。

用 Word 打开副本，右键单击引用并选择「更新域」。在 Windows 版可点入正文，按 Ctrl+A 后按 F9。表格、页眉页脚、脚注、文本框等位置需要另行核对，必要时分别更新。更新整个目录，再逐处点开链接检查指向。另存后可再次导入核对。最终再看一次 PDF。[微软更新域说明](https://support.microsoft.com/zh-cn/word/update-fields) · [排查书签问题](https://support.microsoft.com/zh-cn/word/troubleshoot-bookmarks)

如果新稿里已经没有目标范围，或者题注改了含义，请在 Word 里重新插入[交叉引用](https://support.microsoft.com/zh-cn/word/create-a-cross-reference)。手打的「见图 1」要自行核对。使用 LaTeX 和 BibTeX 的参考文献请看[引文核对](cite.md)。

## 适用范围

- 在浏览器本机读取未加密的普通 DOCX。每份最多 128 MiB，正文 XML 最多 16 MiB，其他单个待读部件最多 8 MiB，读取的 XML 合计最多 48 MiB。每份最多核对 50,000 条记录，一次最多补 500 个书签名。超大或结构复杂的文件建议分章节处理。
- 读取正文、表格、已引用的页眉页脚、脚注、尾注和可解析的文本框。识别 REF、PAGEREF、NOTEREF、带本地锚点且无关系 ID 的链接、常见的 HYPERLINK 本地跳转和中英文报错。跳过删除的修订，读取插入的文字。批注、参考文献插件、外部链接、自动排版和域计算在范围之外。
- 有修订、受保护、已签名、含某些嵌入对象或存在结构异常时只提供检查。只有部分缺失的普通名称和数字型 _Ref 名称可修补。锁定域、目录条目、注释编号等留给 Word。
- 候选取自当前正文中已有、边界明确的单段文字书签。按旧稿相同书签名查回原位置，再比较题注或标题及标记范围。题注可以改号。过短、只有编号、候选不唯一等情形留给你手动选择。题注相同也可能内容不同，务必自己核实。更多例外见[验证记录](../research/xref-study.md)。

## Reference Rescue

[Open in English](https://vince0120.github.io/campus-kit/xref/?lang=en) · [Offline HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-xref.html) · [Validation](../research/xref-study.md#reproduction)

The paper bridge report still says “Table 1”. A new dimensions table took that spot. Compare the old caption with Table 2 to find the original first-bend measurements. Pick the target once to reconnect both mentions. Clear filters and check the Appendix A link too.

[![Compare captions and restore two bookmark names in a copy](../research/xref-demo-en.gif)](https://vince0120.github.io/campus-kit/xref/?lang=en)

1. Open a trusted unencrypted DOCX with an optional older version. Both stay in the browser. Without an earlier file, search existing bookmarks by name or text. Replacing a file clears pending choices.
2. Check the highlighted ranges and every use of the same name. A target can exist yet point to the wrong passage. Paragraphs count in XML order within each area, including empty paragraphs and table cells. The CSV covers all findings, including filtered rows. File names are omitted. Text and bookmark names are opt-in.
3. Save a separate copy. It adds bookmark pairs and preserves all stored field results, metadata, comments and links. In the demo, three missing targets become zero. Three stored values still need review.
4. Keep the original. In Word for Windows, click in the main body, press Ctrl+A and then F9. Check tables, headers, footers, notes, text boxes and the contents table separately. Follow the links. Save, reopen and inspect the final PDF. [Microsoft field instructions](https://support.microsoft.com/en-us/word/update-fields)

Each file can be up to 128 MiB with 16 MiB for the main XML. Supports REF, PAGEREF, NOTEREF, common local links and some literal errors. No page calculation or external requests. Revisions, protection, signatures and certain complex structures restrict the tool to a checklist. Only selected missing names and existing single-paragraph body ranges can be used for a copy. Treat every match as a suggestion. Restore other targets manually in Word.
