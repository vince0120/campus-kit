# 装订预检

[在线使用](https://vince0120.github.io/campus-kit/gutter/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-gutter.html) · [全部工具](../README.md)

[English](#binding-proof) · [论文交稿工具单](https://vince0120.github.io/campus-kit/#kit=cite,xref,delta,gutter) · [测量方法和复现记录](../research/gutter-study.md)

**双面打印后字靠近书脊，先看看封面的背面。** 有时只要多留一面空白，后面几页就能换回正确的装订边，不用把整本报告都缩小。

[![补回封面背面、调整宽表、试印一张](../research/gutter-demo.gif)](https://vince0120.github.io/campus-kit/gutter/)

## 用校园树荫报告试一次

1. 打开后是 9 页教学示例。默认双面左订，内侧至少 25 mm，外侧、顶部和底部至少 12 mm。留白不足的边有橙色斜纹。点原页 2 看右侧，内容离纸边约 14.7 mm。**这是反面，书脊在右边。**
2. 点「试着补白」。原页 2 现在是第 2 张纸的正面，书脊在左边。原先有 8 页留白不足，现在只有 1 页。原稿已有的数字不会重排。
3. 点「去看问题页」。原页 8 是一张宽表，左右都超线。点「试调留白」，只把这一页缩到约 89.2%。浅绿区域标出装订边。可点「放大本页」再用加减号检查小字。
4. 点「试印本张」。翻书时眼前是原页 7 和 8，试印第 5 张纸取的是原页 8 和 9。**摊开的相邻两页和一张纸的正反面是两种不同的组合。**
5. 点「生成并复查」，再点「下载 PDF」。印一张确认后，回到工具生成整份 10 面副本。新增的空白面没有标签和辅助线。

![装订预检的双面书本预览](../research/gutter.png)

## 带自己的报告来

选择或拖入一份有权处理的未加密 PDF。最多 360 页、80 MiB，单页可见边长 6 至 1,600 mm。输出上限 160 MiB。请先保留源文件。刷新会清空页面里的资料，下载的副本需要自己保管。

- **纸张与装订。** 选择 A4、A5、ISO B5、Letter 或 Legal 竖版。双面左订时正面看左边，反面看右边。双面右订相反。单面模式固定左订，暂不补白。横向原页可以让页首朝左、朝右或保持原方向。封面展开图和大幅附图先核对是否该另印。
- **留白。** 用毫米填写装订边、外侧、顶部和底部的目标，按所在院系和印厂要求设置。默认值只为演示。不同打印机能印到的范围不同。
- **另起正面。** 选「选原页」，按文件里的实际顺序填 2, 5, 11 等页码。封面要单印就选「封面单独一张」。工具从头重算，只在需要时插入一面。原稿已有的空白页照常保留。点「撤回上一步」可恢复前一次排版。
- **何时补白。** 居中时，工具会试着让每个反面改从正面开始，直到下一个已指定的起点为止。明显改善的页数减去新出现问题的页数至少为 2 时才给建议。只有你知道那里是不是合适的章节起点。不会自动插入。
- **逐页核对。** 选原页可跳到跨页图。左右方向键或滑动翻页。筛选「接近边界」查看靠近留白线的页面，「疑似空白」查看没有检测到明显内容的页面。导出 CSV 包括印刷面、纸张号、朝向、留白目标、调前调后的估计值、缩放比、越线方向和补白位置。表中不写文件名或正文。

## 三种摆放方式

| 方式 | 怎么放 | 需要留意 |
|---|---|---|
| 原页居中 | 小于纸张时不放大，大于纸张时等比缩入纸内 | 适合先查页序，仍可能有内容越过留白线 |
| 尽量保留字号 | 留白不足时先挪位，放不下再缩小。检测不到内容时退回整页留边 | 白边可能出纸面，极浅的线条和背景可能丢失 |
| 整页留边 | 把整个可见页面连同白边一起放进目标区 | 可能把本就留足边距的正文缩得过小 |

读数来自 PDF.js 渲染后的像素，页码、页眉、扫描黑边、水印和底图都会计入。离线缺字、超大图片、浅色细线、特殊颜色和透明效果都可能影响读数。工具不能判定学校的排版规范。扫描件、图纸和重要正文宜先比对整页版。

## 交稿和试印

- 导出的是另存的印刷副本。它保留底稿文字和图形，不保留文档导航、链接、交互表单和批注。需要把手写批注一起打印时，先在原软件把它们合并到页面中。带有数字签名、动态表单或可切换图层的文档请在原软件另行准备印刷稿。页面可见框外的资源仍可能存在，不可用作脱敏。
- 导出后会用 PDF.js 重新打开副本，检查尺寸、空白面和可见内容的边界。这无法逐字确认文本、字体、颜色、线宽或图像内容，印刷前仍要看样张。印刷用补白可能不符合电子交稿要求，保留单独的电子版。
- 在打印对话框里选相同纸型、实际大小、每面一页。双面用长边翻转，关闭跳过空白页和拼版。先试一张，确认字够大、没有裁掉、背面方向正确，再印整份。[Acrobat 的缩放说明](https://helpx.adobe.com/acrobat/desktop/print-documents/set-up-and-print-pdfs/page-size.html)解释了不同设置的影响。

## Binding Proof

[Open the English demo](https://vince0120.github.io/campus-kit/gutter/?lang=en) · [Thesis hand-in kit](https://vince0120.github.io/campus-kit/?lang=en#kit=cite,xref,delta,gutter) · [Reproduction](../research/gutter-study.md#reproduction)

[![Fix a missing verso and fit one wide table](../research/gutter-demo-en.gif)](https://vince0120.github.io/campus-kit/gutter/?lang=en)

1. Select **Try a blank**. Page 2 moves to a front. Seven pages gain the room they need at the spine.
2. Select **Inspect** and **Try a fit**. Only the wide table on page 8 needs reduction. Use **Enlarge** to read the small type.
3. Select **Proof sheet**. The open book shows pages 7 and 8. The physical sheet contains 8 and 9. Build and check the PDF, download it and print one sheet before printing the full file.
4. For your own PDF, set paper, binding and four margins. Enter chapter starts by position in the source PDF. Existing pages stay in order. Printed numbers stay unchanged. Switch to **Fit whole page** when keeping faint details matters. **Keep type large** may push part of the original frame off the sheet.
5. Use actual size, one page per side, long-edge duplex and keep blank pages. Confirm requirements with your print shop. Keep the electronic submission separate.

Local processing for unencrypted PDFs of up to 80 MiB and 360 pages. Marks are estimated from rendered pixels. Review any warnings about light artwork, missing content or annotations. Navigation, links, annotations and fields are omitted. Hidden resources may remain. This is a print aid and cannot verify institutional compliance or remove sensitive information.
