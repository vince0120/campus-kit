# 遮住再想

[在线使用](https://vince0120.github.io/campus-kit/mask/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-mask.html) · [全部工具](../README.md)

先别点答案。示例的 1 号框指向神经元左侧的分支，叫什么？想好后点深绿色的框。选「没记住」试一次，剩下的题选「记住了」。最后只重练 1 号，其他答案仍会遮住。

[English instructions](#recall-sheet) · [验证方法与样本](../research/mask-study.md) · [在线示例](https://vince0120.github.io/campus-kit/mask/)

![逐题揭晓，在第 8 题一次查看两行内容，最后只重练第一题](../research/mask-demo.gif)

## 从你的高亮开始

1. 打开或拖入一份 PDF。工具会跳到第一处标准高亮。没有这种批注也能手动画框，照片支持 JPEG、PNG 和 WebP。一次一份资料。
2. 勾选要盖住的颜色。**未勾选的内容会显示**。用「向外扩框」盖住露出的笔画，检查虚线是否遮到了必要的上下文。调整按框在两个方向所占的页面比例中较小的一个计算。
3. 拖动空白处画框。单击一个框或从列表选中，再拖它的位置或角点。题目分两处时，勾选「下个框并入所选题」后再画。选中一条多行高亮可拆为单框。如果遮挡仍相交，会一起揭开，以免露出另一道题的一部分。
4. 小屏上用「＋」放大。编辑时切到「移动纸张」即可滑动。选中后让纸张获得焦点，方向键可移动，按住 Shift 配合方向键调整右下角，Delete 删框，Ctrl 或 ⌘ 加 Z 撤销。
5. 可以只练本页，也可以打乱顺序。按空格揭开，按 1 表示没记住，按 2 表示记住了。揭开时显示局部放大图，特别长的题请看原页。编辑遮挡会结束当前一轮并显示原文。

![遮住再想的神经元示例，深绿色是一号题，其余四题保持遮挡](../research/mask.png)

## 下次复习或给同学使用

- **保存遮挡文件**。JSON 保留所有页的框、分组、颜色、扩框设置、页数和原文件 SHA-256 校验值。文件名、批注作者、评语、原图、原文和分数均不写入。先打开完全相同的资料再载入 JSON。改名可以，重新另存或改动批注可能改变文件内容。示例也可以下载原始 PDF，换设备请一并保留。
- **打印**。空白卷和答案分别下载。只包含当前练习范围里有题的页面，错题轮次不会缩小导出范围。输出按原页宽高选择 A4 横版或竖版，正文转成图片，原 PDF 的批注、表单和链接均不复制。手写批注可能消失。只分享你有权分享的资料，先查看预览和导出文件。
- **边界**。这是一款自测工具，不能用于隐私打码或正式考试保密。没有识别扫描件里的荧光笔颜色，也不会猜隐藏笔记中的答案。可能还有未遮挡的提示词。刷新会清空本轮进度。页面底部「复制工具网址」只复制公共入口。
- **上限**。一次 48 MiB、240 页、600 条标记、2,400 个框。单张图片不超过 3,600 万像素，单边不超过 12,288 像素。打印时一次至多 80 页、60 MiB 编码图片。超出时分章节或只选本页。

## Recall Sheet

[Open the English sample](https://vince0120.github.io/campus-kit/mask/?lang=en) · [Technical checks](../research/mask-study.md)

![Reveal one label, grade it, see a multi-line answer and retry a missed prompt](../research/mask-demo-en.gif)

Open a highlighted PDF or an image. Choose the colors to cover and check the dashed boundaries. Unchecked colors stay visible. Drag on the page to add a box. Move it or resize a corner. Join the next box to the current one, or split a multi-line mark. Overlapping masks are one prompt.

Think first, then press Space or tap the dark box. Use 1 for **Again** or 2 for **Got it**. Retry missed prompts while leaving other selected answers covered. Editing reveals the page and ends the round.

Save a JSON layout to reuse with the exact original. It contains a digest and geometry settings, with no page images or scores. The practice and answer PDFs are separate. Pages are rasterized with PDF annotations off, so ink notes may disappear. This is a study aid. Never use it to redact private information.

Only standard PDF Highlight annotations are imported. Mark scans and flattened highlights manually. Use one PDF or JPEG, PNG or WebP up to 48 MiB. Split long documents into chapters of up to 240 pages, 600 marks and 2,400 boxes. Export up to 80 marked pages with 60 MiB of encoded images per PDF.
