# 海报分印

[在线使用](https://vince0120.github.io/campus-kit/poster/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-poster.html) · [全部工具](../README.md)

社团今晚要贴海报，打印店只剩 A4 纸。先试一下示例。右下角的二维码正好跨了两张纸，点「避开接缝 → 找二维码」就能看到新位置。

[English instructions](#poster-tiles) · [分印和扫码验证](../research/poster-study.md)

![海报从四张分片到避开二维码，再选中 B2 补印](../research/poster-demo.gif)

## 先看要几张纸

- **限张数**会在所选纸型、方向和边距内尽量印大。示例用 4 张 A4，可以拼出 368 × 520.5 mm。保护二维码后约为 335.8 × 474.9 mm。多用纸或少框些位置，都可以再比较。
- **原尺寸**保留 PDF 页面尺寸。图片按 300 ppi 估算。想要一个明确的展板宽度，可以改用**自定尺寸**，输入宽、高或放大百分比中的一项。
- 纸型可选 A4、A3、A5、Letter、Legal、Tabloid，或自定义两边。可以单独设定四边的不可打印区域。裁切线和编号另占每边 6 mm。换纸或转向后要重新校准。
- A2 的 420 × 594 mm 恰好等于两行两列 A4 的外框。前提是无边距、无重叠、关闭标记，打印机也要支持无边距。A1 的长边为 841 mm，两张 A3 只有 840 mm。限四张可看见需要缩小多少。[纸张尺寸对照](https://www.adobe.com/uk/creativecloud/design/discover/guide-paper-sizes.html)

![分成 A1、A2、B1、B2 四片的自制观星活动海报](../research/poster.png)

## 给二维码、图表和标题留位置

在「避开接缝」拖框，或按百分比输入距左、距顶、宽和高。**多留一点空白**，避免裁切误差。自动查找一次最多尝试 4 个二维码，只在预览里查位置，不跳转。小码、斜码和低对比度可能漏检。请核对黄框。示例里的二维码只指向工具页面，打开自己的文件时不会加码。

白线是拼好后看得见的接缝，橙色是会被压住的重叠区。原尺寸排不下时，改用限张数。长标题如果宽过单张可印区域，可以只框住关键字，或允许海报缩小。每张纸的裁切尺寸可能不同。

## 试印、拼接、补印

1. 点「试印校准」下载 100 mm 方框。打印导出的 PDF 要用[实际大小](https://helpx.adobe.com/acrobat/desktop/print-documents/set-up-and-print-pdfs/page-size.html)或 100%，单面。关闭自动缩放、每张多页和海报模式。
2. 量方框两边线条中心之间的距离，分别填入横、纵实测值。工具会锁定纸张方向并按轴补偿。测量偏差大时先检查驱动。补偿无法恢复被裁掉的内容。
3. 在「导出分片 PDF」里另存拼接图。打开导出的文件放大核对，先试印带二维码的那张，实际扫码后再印其他页。
4. 先把编号写到背面。黑色短线用于裁边，蓝色短线表示重叠区。按 A1、A2……从左往右拼，右片压左片。拼下一行时，下行压上行。对齐重复图案后再粘贴。
5. 补印时沿用原文件和相同的参数。在「查看单张」选 B2，点「只补印这张」。也可点分片切换多张。改动排版会重新全选。

## 文件和隐私

本机处理。一次选一页，PDF 最多 64 MiB、500 页。静态 PNG、JPEG 和 WebP 最多 30 MiB、2400 万像素，最长边 12288 像素。每张海报最多 12 个保护框、100 张纸，单边成品不超过 10 米。拼接图、校准页另存，不计入张数。

矢量模式会嵌入整张 PDF 页面，图片模式也会包含完整图像。**单张分片仍可能提取出画面之外的内容。** 涉及隐私时请先处理原件。PDF 可选逐片转图，按 150、240 或 300 dpi 输出可见区域，文字不能再选择。批注、表单和链接不保留。遇到复杂 PDF 要核对字体、透明效果和线条。加密 PDF 请先自行另存无密码版本。

## Poster Tiles

[Open in English](https://vince0120.github.io/campus-kit/poster/?lang=en) · [Test notes](../research/poster-study.md)

![Keep the QR code on B2 and reprint just that sheet](../research/poster-demo-en.gif)

1. Try the built-in A2 poster. **Sheet limit** finds the largest size that fits. **Actual** keeps a PDF’s physical size. Use **Custom** for a particular width, height or scale. Images initially assume 300 ppi.
2. Enter the printer’s margins. Marks use another 6 mm per edge. Test a single sheet at **actual size, 100%, one-sided**. Disable any fit, poster or multiple-page modes. Measure both sides of the reference square between line centers. Recheck after changing orientation or paper.
3. Choose **Avoid seams**. Draw boxes around important details with a little extra room. QR detection is local and can miss small codes. Check the yellow boxes and compare the new dimensions. The sample shrinks from 368 mm to about 335.8 mm wide on four A4 sheets.
4. Download the map separately. Write each ID on the back. Trim at black marks and use the blue ticks to check the overlap. Work across each row from the top left. Right pieces go over left pieces, lower rows over upper rows. Test the printed QR before attaching. For a replacement, use **Inspect sheet → Reprint only this** without changing the layout.
5. A vector tile contains the entire embedded PDF page. Image tiles also embed the complete picture. Cropping does not remove private content. A PDF can instead be rendered one tile at a time. Check the exported pages for detail and missing effects. Forms, annotations and links are omitted.

One source page at a time, up to 64 MiB and 500 PDF pages or a 30 MiB still image up to 24 MP. Maximum 12 boxes, 100 sheets and 10 m per side. The sample QR is never added to your file.
