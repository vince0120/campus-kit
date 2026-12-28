# 随页笔记

[在线使用](https://vince0120.github.io/campus-kit/notes/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-notes.html) · [全部工具](../README.md)

老师发来一份 50 页的课件。讲解写在备注栏里，但你想一张纸放三页课件，还要给自己的疑问留个位置。打开「随页笔记」，先用内置的食堂排队调查试一下。

![随页笔记，课件目录、食堂排队示例和两种笔记](../research/notes.png)

[English instructions](#slide-notes) · [公开课件验证](../research/notes-study.md) · [下载整套离线包](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-offline.zip)

## 先做一份两页讲义

1. 点第 2 张「先定观察规则」。老师让你每 3 位记录 1 位。在「我的笔记」写下“第一位该怎么选？”。讲者备注仍在上面，两个框可分别修改。
2. 点「预览打印」。示例有 7 张，第 3 张是隐藏的排练页。检查第一页有第 1、2、4 张，第二页有第 5、6、7 张。每张旁边可见讲者备注、你的笔记，以及容得下的书写线。
3. 点「打印或存 PDF」得到定版讲义。按实际尺寸和所选纸张打印，关闭浏览器页眉和页脚。如果还想批注，关掉预览再点「导出 Word」。Word 里的表格、备注和笔记可以直接编辑，图版的课件画面是一张静态图片。

![从第二张记下疑问、逐页预览到导出 Word](../research/notes-demo.gif)

## 换成自己的文件

| 你手上有 | 如何打开 | 能得到什么 |
| --- | --- | --- |
| PPTX | 直接选课件 | 文字版。按放映顺序提取标题、文本框、表格文字和讲者备注。图表、公式、配色和原版式可能缺失。 |
| PPTX 和同一份课件的逐页 PDF | 同时选择，或打开 PPTX 后点「加 PDF」 | 配图版。PDF 提供每张课件的画面，PPTX 提供备注和隐藏页标记。 |
| 只有 PDF | 只选 PDF | 在每页画面旁边记笔记或留书写线。没有演讲者备注，也无法知道哪些原本是隐藏页。 |

要给 PPTX 配图，请从同一版演示文稿导出 PDF，每页一张幻灯片。避开多合一讲义、备注页和已打印的页眉。若你只需把 PDF 多页拼到一张纸，可用[讲义拼印](https://vince0120.github.io/campus-kit/handout/)。

## 课件和 PDF 对不上怎么办

如果只有零星几页能对上，工具会请你先核实是不是同一讲，所有配图都等你确认。选错了就点「换一份 PDF」，原有笔记会保留。扫描件缺少文字层也会出现这条提醒。

- 点「配页概览」，左边是原幻灯片序号，右边是 PDF 页码。程序用课件与 PDF 的文字找对应关系。它不识别图片里的字。两页只改了一张图，即使文字相同也可能需要手动调整。
- 在「待核对」中看图，用箭头翻页或直接选页码。确认后可连续看下一张。选中的 PDF 页已有归属时，需要明确同意改配，原来那张会回到待核对。PDF 确实缺页时选「这张只放文字」。
- 扫描件往往每页都没有可提取文字。如果 PDF 页数刚好等于课件总数或非隐藏页数，且已确定的对应关系都符合该顺序，概览里可以「按页序补齐」。先核实是否省略隐藏页，再勾选确认。缺一页又多一页也可能总数相等，请对照首尾和中间几页。
- 只有已经选中、需要配图的页面才会阻止图版输出。着急带走笔记时，可改用文字版或导出 Markdown。

## 复习与分享

点星标标出要问助教的部分，再用「批量选择」只保留星标页。也可指定原序号，如 1,3,5-8。批量选择会替换原有选择，跳过所有隐藏页。要带上一张隐藏页，请单独勾选，输出时再次确认。备注可能含答案、内部说明或人名，分享前务必逐页检查。

在上方选择每页 2 张或 3 张。「排版设置」可选 A4 或 Letter、标题、文字或图版以及书写线。长备注会续排。浏览器打印和桌面 Word 的分页可能因字体不同而有差异。Markdown 只含文本，只有 PDF 时可带走页码和自己的笔记。

文件在浏览器内处理，不上传。离开页面前点「存取草稿」下载 JSON。草稿含笔记、改过的讲者备注、版式、页码对应和文件指纹，可能含敏感内容。恢复时先打开完全相同的原文件，再导入草稿。重新保存过的文件可能无法匹配。恢复后隐藏页需要重新选择。

## 读取范围

支持未加密的 PPTX 和 PDF。PPTX 限 300 张、320 MiB，单张课件文字和讲者备注各限 64,000 字符，总计不超过 260 万字符。PDF 限 320 页、100 MiB。单张个人笔记限 16,000 字符。预览最多 120 行，Word 最多 900 行，续排也计入。图片合计上限 148 MiB。大文件可分章节导出。

只提取讲者备注正文占位符里的可读文字。页脚、额外文本框、批注、备注内图片、公式和隐藏对象都可能被忽略。看到兼容分支或引用异常的提示，请回原课件核实。工具不会执行宏或访问外部备注链接。PDF 画面可能包含敏感内容，输出前检查可见图像。

## Slide Notes

[Try it in English](https://vince0120.github.io/campus-kit/notes/?lang=en) · [Evidence and limits](../research/notes-study.md)

Select the second slide in the sample. Write a question in **My notes**. Preview both sheets and check that slide 3, a hidden rehearsal slide, is absent. Download Word for editable tables and notes, print to PDF for fixed pages, or save the text as Markdown.

![Add a question, preview both sheets and download Word](../research/notes-demo-en.gif)

- A PPTX yields slide text and speaker notes. To include slide pictures, add a matching one-slide-per-page PDF. A PDF alone provides images for your own notes.
- When too few pages match, check the course and lecture first. Replace the PDF without losing your notes. Image-only scans may also trigger the warning.
- Open **Page mapping** to check repeated, missing and image-only pages. Verify which slides the PDF includes before using the optional order shortcut. Text overlap can be misleading when two slides differ only in their artwork.
- Use the star filter or an original range such as 1,3,5-8 to build a revision set. Hidden slides require individual selection and confirmation. Review potentially private notes before sharing.
- Keep your files and download a private JSON draft before leaving. Reopen the very same files before restoring it. Processing stays in the browser. Inputs are limited to 300 slides and 320 MiB for PPTX, 320 pages and 100 MiB for PDF.
- Only visible speaker body text is extracted. Extra boxes, pictures and equations may be missing. Images in Word are static. Page breaks can vary with fonts. Print at actual size on the selected paper, with browser headers and footers off.
