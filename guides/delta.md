# 课件找改动

[在线使用](https://vince0120.github.io/campus-kit/delta/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-delta.html) · [全部工具](../README.md)

[Open the English demo](https://vince0120.github.io/campus-kit/delta/?lang=en)

老师撤回了课件，又发了一份“最终版”。之前记在第 3 页的公式搬到哪儿了？打开示例，先看旧第 3 页和新第 4 页。每秒采样数从 8 改成了 12，图上的采样点也跟着变了。再查旧第 5 页和第 7 页。它们的相对顺序换了，页面采样仍一致。

![课件找改动](../research/delta.png)

## 核对一份更新

1. **先选旧版，再选新版**。每份不超过 240 页、40 MiB，需无密码保护。按 PDF 实际页序数，封面是第 1 页。建议先用短章节试试。
2. **查页码**。从任一版的页码都能查。切到「有差异」集中看已配对页面的变化。「顺序交叉」表示至少有另一个对应页和它交换了先后顺序。插一页造成的整体顺延本身不会算作交叉。
3. **看原文**。并排时橙框圈出超过阈值的变化。取消「标出变化」可以去框。点图打开较大页面，或用「放大改动」逐处看。叠色按亮度比较，旧页较深处标红，新页较深处标蓝。纯色变化请并排核对。阈值只影响标记和局部放大。文字模式使用 PDF 文字层，次序可能与排版不同。
4. **决定是否对应**。差异页、重复页、近空白页、文字提取受限和单侧页面需要核对。「改配页码」列出相似候选，可直接输入任意页码，也可标记没有对应页。先看预览和将被替换的建议，再保存。其他人工确认会保留。对应关系是一对一的，一页拆成多页时请把额外页码写进备注。
5. **带走笔记**。输入旧页码如 `2, 5-8`，或粘贴两列表格，每行先填旧页码，再填备注。也能载入[讲义页签](folio.md)导出的原始 Markdown，按文件名和页数选择对应卷。只导入选中卷的有效引用。不会改动原文件。导出 CSV 或 Markdown 时只有已确认的配对和唯一采样一致且无警告的配对会填写新页码。待核对和已确认无对应的旧页独立列出。
6. **只补印有变化的页**。导出面板默认选已确认的差异页和新增页。可以扩大到含候选的范围，或手动输入。复制页码在原件或[讲义拼印](handout.md)里使用。也可生成仅含所选新版页的图片 PDF，按新页码升序，每次至多 60 页、图片数据合计不超过 64 MiB。转成图片后没有可选文字层、链接、交互项和批注。

## 使用边界

- 匹配是建议。相似度用来排候选，与正确率无关。长边 1080 像素的画面、页面尺寸和已提取文字一致时标「采样一致」。微小改动可能漏掉，文件内容或语义也可能不同。显示的版面相似度对重复模板做了降权，不能代替原图核对。
- 无 OCR。文本每页最多保留前 30,000 个字符，文字模式最多对齐前 450 个非空行。扫描件、增量动画、字体替换、超大图片、图层和多栏排版都可能影响结果。页面比较不含交互表单和批注。工具不搬运高亮、手写批注或坐标。
- 文件和笔记在本机处理。刷新后需重新打开文件。「私人存档」含两份 PDF 的 SHA-256 指纹、确认决定和录入的笔记，不含原 PDF。请自行保管。读取存档时需先按原顺序打开字节完全相同的文件。
- [PDF.js 依赖与许可](../docs/folio/vendor/LICENSES.txt) · [pdf-lib 许可](../docs/handout/vendor/LICENSES.txt) · [匹配器](../docs/delta/match.js) · [模拟测试](../scripts/eval-delta.cjs)

## English quick start

Open the old lecture PDF first, then the revision. The demo changes the sampling rate from 8 to 12 on old page 3, now page 4. Toggle **Boxes**, zoom to individual changes or click either page for a larger view. **Reordered** marks crossings in the page map. **Change pairing** previews alternatives. Save a choice to lock it.

Paste old references as one range per line with an optional tab-separated note, or open a Lecture Index export. Only unique matching samples with no warnings and pairs you confirm supply new note references. Unverified and unpaired pages stay separate. Save a private JSON before reloading. Restore against the same two PDF files in the same order.

Matching uses text and 1080-pixel renders. Check the originals for fine changes, fonts, scans and forms. There is no OCR or transfer of annotations. Each file can have up to 240 pages and 40 MiB. The optional reprint PDF contains rasterized pages only.
