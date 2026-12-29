# 引文回查

[在线使用](https://vince0120.github.io/campus-kit/quote/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-quote.html) · [全部工具](../README.md)

[打开双语示例](https://vince0120.github.io/campus-kit/quote/) · [引文核对工具单](https://vince0120.github.io/campus-kit/#kit=quote,folio,dedupe,cite,xref) · [English guide](#quote-check)

稿件里有一句「平均等候时间缩短了18分钟」。标的出处是工作日观察报告 A，第 41 页。原句确实能找到，先别急着打勾。

[![引文回查示例，文字吻合，出处却不一样](../research/quote.png)](https://vince0120.github.io/campus-kit/quote/)

## 跟着两份虚构报告查一遍

1. 第一条文字来自周末报告 B。点「对照文献 A」，看到工作日写的是 **1.8 分钟**。回到论文里，先弄清要讨论的是哪一天。标记「需修改」，可在本条备注里记下问题。
2. 看第二条。橙色部分是省略掉的「并不」，删去它改变了原意。程序会展开省略处，句意由你判断。
3. 第三条跨两页。点「查看全文」，在两页间切换。报告第一页的页码标签是 41，第二页是 42。第四条是另一个问题，文献对了，标的页码却不同。
4. 第五条出现过多次，可以切换候选并标记实际选用的位置。浏览别的候选不会改变之前的标记。最后一条没有定位到，仍可手动翻查。
5. 导出简版 TXT，保留序号、文献代号、页码、匹配类型和人工标记。需要保留原句时，再勾选附上文件名、引文、选定原文和备注。请在发给别人之前核对内容。

[![对照小数点、展开省略和检查跨页引文](../research/quote-demo.gif)](https://vince0120.github.io/campus-kit/quote/)

## 换成自己的文献

选择「导入文献」，可选多份 PDF，也可以粘贴原文。纯文本用单独一行 `---` 分页。文献按列表顺序编号 A 到 F。移除或替换资料后请检查字母对应关系。

把稿件里的直接引文逐行贴入，去掉最外层引号。直接写文字会在全部文献中查找。指定出处时，在引文前写文献代号和页码，再按一次 Tab，也可以用「给本行加出处」。页码可以省略，跨页写范围。下面三行可直接复制到示例的「粘贴引文」中。

```text
A:41	平均等候时间缩短了18分钟。
A:42	现有数据[…]支持延长开馆时间。
B	差异最大的是周日下午。
```

- **页序和页码**　PDF 第 1 页从第一张算起，包括封面。引用位置优先采用手动设置的连续页码，再用 PDF 文件标签，没有标签时采用文件页序。标签可能与印刷页码不同。发现偏差时，在「文献与页码 → 设置页码」里填一组对应关系。比如文件第 3 页印着 1，前两页的推算值不作为页码使用。
- **省略和断词**　每句最多用一次 `[…]` 或 `[...]`。两边各保留至少 4 个字符，中间最多跳过 480 个整理后的字符。普通省略号按原文字面查。只查同一页和同一文献的相邻两页。遇到独立成行的页脚数字，可启用忽略匹配页码，之后查看原页。
- **候选和结论**　颜色区分相同文字、排版差异、断词、省略和相似片段。数字版本只提示部分格式。有同样一句话时也请查看周围段落。遇到未定位、分栏错序、图表、数学公式或扫描页，请直接核对原页。扫描件可先用[扫页找词](ocr.md)做 OCR 并校对。
- **范围和保存**　一次最多 6 份资料、500 页、约 250 万字符。单份 PDF 最多 48 MiB，合计 96 MiB。一次 1–24 条直接引文，单条 4–460 个字符。文字块太多的文献请拆分。页面不会保存会话，重新核对或刷新之前请导出需要的记录。文件只在本机读取。

[5 篇论文实测、7 个未定位案例及限制](../research/quote-study.md)

## Quote Check

[Try the English example](https://vince0120.github.io/campus-kit/quote/?lang=en) · [Citation review kit](https://vince0120.github.io/campus-kit/?lang=en#kit=quote,folio,dedupe,cite,xref)

The draft says the wait fell by 18 minutes. Source B says exactly that, but the draft cites A. Click **Compare A**. The weekday study reports 1.8 minutes. Check which study the paragraph is discussing. The next quote omits the word “not”. The reports are fictional.

[![Look at the decimal point, the omitted word and the two pages of one quote](../research/quote-demo-en.gif)](https://vince0120.github.io/campus-kit/quote/?lang=en)

1. Add PDFs or paste text. Split plain text pages with a line containing three dashes. Check the source letters after rearranging files.
2. Paste one quote per line without enclosing quotation marks. You can prefix the quote with a source locator like `A:12` or `B:7-8` followed by a tab. Use **Add a locator** on mobile. Enter one explicit omission as `[…]` or `[...]`. Keep at least four characters on both sides.
3. The cover counts as PDF page 1. A manual offset overrides file labels, which take precedence over physical page order. Check the printed footer and edition. Open each relevant page when a quotation spans two pages.
4. Compare the surrounding text. Near matches, hyphenation and numerical alternatives need review. A missing hit can also reflect columns, scans or formulas. The app neither validates a claim nor searches outside your files.
5. Mark a specific candidate and save your review before reloading. The short report leaves out names, passages and notes by default. The full report can contain private information.

Use up to six sources, 500 pages or 2.5 million characters. Maximum 48 MiB per PDF, 96 MiB total. Check up to 24 direct quotes at a time, 4–460 characters each. [Methods and limitations](../research/quote-study.md#reproduction)
