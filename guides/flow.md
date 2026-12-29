# 简历读序

[在线使用](https://vince0120.github.io/campus-kit/flow/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-flow.html) · [全部工具](../README.md)

[English instructions](#reading-order) · [实习投递工具单](https://vince0120.github.io/campus-kit/#kit=flow,scrub,bind,apply,pitch)

## 猜猜哪一份会串栏

两份虚构的简历看起来一样。点「播放」，观察「联系」后的第 4 行。再切换 A、B，看看读到的是邮箱，还是右边的「教育经历」。

[![简历 A 和 B 从文件顺序到按栏整理，再粘贴核对的全过程](../research/flow-demo.gif)](https://vince0120.github.io/campus-kit/flow/)

**答案是 A。** 用这里的 PDF.js 读，两份都有 29 行。A 在正文换栏 23 次，B 只换 1 次。回到 A，选「按栏整理」，点「粘贴核对」→「用示例的文件顺序」→「开始核对」。29 行都能找到，仍有 1 处回跳。检查文字有没有少，和检查前后顺序，是两件事。

## 网申时这样用

1. 打开未加密的 PDF，用「文件顺序」看 PDF.js 提取的文字。序号标出当前和后面最多四行。在页面上点文字，或在列表用上下箭头。手机上可以同时看到原页局部和提取结果。
2. 在「逐行读」和「按栏整理」间切换。前者按行从左到右，后者先看页眉，再按栏读正文，最后读页尾。只有正文里相邻两行从一栏换到另一栏，才计作换栏。日期靠右的单栏履历、左右配对的表格都需要自己判断。
3. 点「调分栏」，选单栏、先左或先右。拖动分栏线和正文上下边界，避开姓名、页眉和通栏页脚。分隔线穿过文字时可能另起一段。确定边界后，在「按栏整理」里用「移动此行」微调。重新分栏会重排本页。
4. 网申表已有回填内容时，把**同一页**的结果粘回来。切换读法可以重新对照。优先匹配完整一行，再忽略大小写、空白和部分格式查找连续文字。两条相邻的唯一匹配在粘贴结果中反向出现就记一次回跳。编辑、重复、重叠和额外插入的文字都可能影响匹配。请逐个核对邮箱、电话、日期和岗位。
5. 复制本页，或点「导出文字」预览本页或全部页面。可以修正错字，再复制或下载 TXT。预览内的编辑仅对这次导出有效。原 PDF 保持不变。需要交 PDF 时，请在制作简历的源文件里改好并重新导出。

每次一份 PDF，最多 25 MiB、20 页。粘贴核对每页最多 125,000 个字符。文件与核对文字在设备上处理，关页后本工具不保存。导出前留意隐藏文字，尤其是用色块盖过的内容。

图标、旋转或竖排文字、复杂表格与三栏版面可能读不准。图片扫描件可以先用[扫页找词](https://vince0120.github.io/campus-kit/ocr/)。不同系统读取 PDF 的策略不同，换栏次数无法预测筛选结果。[怎么验证的](../research/flow-study.md)

![简历读序中的页内路线和文字列表](../research/flow.png)

## Reading order

[Try Résumé Order](https://vince0120.github.io/campus-kit/flow/?lang=en) · [Internship kit](https://vince0120.github.io/campus-kit/?lang=en#kit=flow,scrub,bind,apply,pitch)

Watch line 4 after Contact. In example A, PDF.js finds Education first. In B it finds the email address. The two pages look identical. Try **By column** in A, then **Check pasted text → Use example file order → Check lines**. All 29 lines match, yet one step goes backwards.

[![Compare A with B and check the text from a form](../research/flow-demo-en.gif)](https://vince0120.github.io/campus-kit/flow/?lang=en)

1. Open an unlocked PDF. **File order** follows PDF.js text items. **By row** moves across each baseline. **By column** keeps the header and footer around the body. A switch counts adjacent body lines that change columns. Check dates and tables visually.
2. Under **Columns**, choose one column, left first or right first. Drag the guides. A heading across the divider can start a new section. Set the layout before moving individual lines in **By column**. Changing it resets that page’s manual order.
3. Paste one page of a filled form back in. Exact standalone lines take priority. The fallback ignores case, spaces and some formatting. Repeated or overlapping text can be ambiguous. A backward step means consecutive unique matches occur in reverse. Check contact details, roles and dates even if all lines match.
4. Copy this page or export the current view for one or all pages. Edits in the preview affect that export only. Check for hidden text before sharing. To fix the PDF itself, edit the source document and export a new copy.

The tool processes one PDF up to 25 MiB and 20 pages locally. Closing the page discards its working state. Scans, icon fonts, rotated text and complex layouts may need manual review. Hiring platforms can extract the same PDF differently. [Test methods and limitations](../research/flow-study.md#scope)
