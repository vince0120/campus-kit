# 扫页找词

[在线使用](https://vince0120.github.io/campus-kit/ocr/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-ocr.html) · [全部工具](../README.md)

在扫描的光学讲义里找 **焦距**。点第二页的命中，原图会翻到相应的行，下面还有一块放大镜。示例是程序画成的两张 JPEG，页面打开后会真的运行 OCR。第一次加载需下载本机识别引擎和字库，请稍等片刻。

[![凸透镜误读成号透镜，换成中文重读一行后，对照原图确认并再次检索](../research/ocr-demo.gif)](https://vince0120.github.io/campus-kit/ocr/)

## 把读错的字改回来

1. 打开「待核」并点一行。在这次演示里，第一张图把「凸透镜」读成了「号透镜」。不同机器的字体和识别结果可能不同。
2. 点「对照校字」，先检查原图。可以手动改，也可以点「用中文重读」或「用英文重读」。黄色标记显示建议与输入框里文字的差异。点「填入上方校对框」后仍能编辑，最后「确认并保存」。
3. 输入「凸透镜」重新搜索。Enter 和 Shift + Enter 在命中位置之间切换。右侧的「摘录」会把选中的一行加入笔记，可以按摘录顺序导出带来源页码的 Markdown。
4. 找不到时试试缩短关键词。勾选「容许一字误差」后，四个字符起尝试一次增删或替换。纯数字保持精确匹配。相近的结果要看原文确认。

![扫页找词的搜索结果、所在页面和原图放大镜](../research/ocr.png)

## 处理自己的讲义

- **选择文件**。打开 PDF、JPEG、PNG 或静态 WebP，或拖进窗口。文件按传入顺序合并编号。点「已识别」可以按文件名与原页码导航。建议从一页试起。
- **调整版面**。中文为主先试「简体中文」。有两列正文时选择左右两栏，拖动分界条，按先左后右的顺序读。标题或图表干扰时，在预览上拖框，或输入四条边相对整页的位置。右边界从左侧起算，下边界从顶部起算。
- **旋转与批量**。先旋转，再框选。轻微歪斜可以估算，或在 ±5° 内手动调。输入 `1-3,5` 会把同一组选区、角度、语言和版面应用到第 1、2、3、5 页。重扫会清除所选页的摘录和校对，操作前先导出。中途停止保留已完成的页。
- **核对**。行平均分低于 82 或有词低于 68 会标为待核。分数只用于排队，数值高也可能出错或漏掉整行。姓名、数字、单位和引文要回看原件。公式、手写、表格、竖排、阴影、小字和复杂排版容易出错。
- **导出**。TXT 和 PDF 可选范围，按材料顺序保存已识别页。没有文字的页需单独确认。摘录按自己的选择顺序导出。原文件名可选。用[讲义页签](folio.md)打开新的可搜索 PDF，就能与其他课件一起做索引。

## 先保留原件

可搜索 PDF 重新压缩所选页的**整页图像**，并叠放隐形文字层。框选只控制识别范围。校字、删行不会修改可见的图片，选区外的内容仍在。**不能用来打码**。超大图像或特殊字体可能缺失。原文字层、表单、链接和批注不会迁移。请检查导出的页数、图片与关键文字。输出没有文档结构标签，不能替代完整的无障碍处理。

上限为 20 个文件、合计 64 MiB 和 200 页，含最多 4 份 PDF。单份 PDF 48 MiB，每张照片 24 MiB、6400 万像素、单边 12288 像素。每批最多识别 40 页，处理图的长边最高 3200 像素，微调旋转时会补白边。图片过多时分段导出。手机内存紧张时先选一张图片或单独几页。

浏览器需支持 WebAssembly SIMD、Worker 与 DecompressionStream。离线 HTML 内含中英文模型。搜索词、图片和改字不写入链接，不保留草稿。离开、刷新或换文件前先导出。完整演示与限制可查[验证记录](../research/ocr-study.md)。

## Scan Finder

[Try in English](https://vince0120.github.io/campus-kit/ocr/?lang=en) · [Offline HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-ocr.html) · [Evaluation](../research/ocr-study.md)

Search the two sample images for **focal length**. Select a hit to see that line on the source. Open **Review**, pick a flagged line and compare the crop. Try reading just that line again in one language. Accept a suggestion only if it agrees with the image. Check numbers and quotes even when the score is high.

[![Replay the same Chinese example using English controls. A second reading fixes one mistaken character.](../research/ocr-demo-en.gif)](https://vince0120.github.io/campus-kit/ocr/?lang=en)

Rotate before selecting a region. Try two columns for a journal or one line for a caption. Scan up to 40 pages at once. Mobile devices work best in small batches. Export a transcript, Markdown clips or a searchable PDF before closing the tab. The offline file includes both OCR models.

**The full raster image stays visible in the PDF**, including everything outside the selection. Edits only change the text layer. Never use this for redaction. Forms, annotations, original text and links are dropped. Check diagrams and page counts against the original. This tool does not interpret the figures, tag the document or assure accessibility.
