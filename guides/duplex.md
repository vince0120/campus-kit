# 配页核对

[在线使用](https://vince0120.github.io/campus-kit/duplex/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-duplex.html) · [全部工具](../README.md)

[English guide](#duplex-check) · [纸质作业工具单](https://vince0120.github.io/campus-kit/#kit=bind,duplex,gutter,collect) · [验证记录](../research/duplex-study.md)

## 用七张扫描件找出缺的一面

一份单摆实验写了四张纸。单面扫描仪先扫正面，再把纸翻过来扫背面。正面的页脚是 1、3、5、7，背面只有 2、6、8。缺的第 4 面正好写着周期计算。

[![找回第 4 面，再试一份总页数正确、却重扫了第 6 面的作业](../research/duplex-demo.gif)](https://vince0120.github.io/campus-kit/duplex/)

点「4」再点「补扫第 4 面」。第 2 张纸背面会多出 R1。沿着「合并后的页序」检查 1 到 8，点开第 4 页放大。点「再试一次漏扫和重复」看看为什么只看总页数还不够。

## 换成自己的作业

1. **数原纸。** 先数几张纸，再看扫描件。两摞各有七面也可能一起漏了第八张。按「导入扫描件」，选正反分开、全部正面接全部背面或已交错。已交错按奇偶位置拆开，若中途已错位，先按正反面整理源文件。
2. **核对方向。** 先扫最后一张纸的背面时勾选反转。反转改变次序，转 180° 只改变朝向。A1、B1 始终是各摞最早扫到的那面。点缩略图还能移动单页。
3. **找出缺口。** 点「对页码」，切换页眉、页脚或局部放大。按屏幕上的顺序填纸号，不确定的填问号。也可以切到面号，正面用奇数，背面用偶数。比如背面显示 2、6、8，填入纸号 `1 3 4` 或面号 `2 6 8`。PDF 文字层的页码只供参考，手写数字和图片需要自己读。
4. **补回或保留空位。** 点虚线格，选择一张照片或单页 PDF。核实原纸确实空白后，可留一页白纸或略过。固定模板可能要求保留空白，按课程的说明处理。如果扫描了空白背面，打开它选「占位但不导出」，后面的配对不变。
5. **对比可疑页。** 点开一面，挑另一面比较。点「看差异」再放大，画面会移到标红最密的区域。扫描歪斜、亮度和噪点也会标红，浅色铅笔可能看不出来。确认是多扫的副本，才点「暂放一旁」。放在一旁会空出位置，可恢复或撤销。
6. **保存并检查。** 逐张检查原件，勾选最后核对，点击生成。程序重新打开结果，核对张数对应的输出页数、画面尺寸和缩略图。分别保存 PDF 和页序 CSV，再用阅读器放大检查字迹。关闭标签页后，配页记录不会自动恢复。

![两摞自制的实验记录和按原纸配对的表格](../research/duplex.png)

## 一面纸、一次扫描、一个输出页码

第 2 张纸的背面是第 4 面。补进来的第一个单页文件编号为 R1。如果略过第 2 面，R1 就在输出 PDF 的第 3 页。CSV 里的 `face` 和 `output_page` 分别回答这两个问题。

| 决定 | 占原纸的位置 | 输出到 PDF |
| --- | --- | --- |
| 保留扫描件或补扫件 | 是 | 是 |
| 暂放一旁 | 否 | 否 |
| 已扫空白，勾选不导出 | 是 | 否 |
| 未扫空白，保留空白页 | 是 | 是 |
| 未扫空白，确认略过 | 是 | 否 |

**边界。** 扫描件按所选文件先后读取。最多 120 张原纸，含补扫最多 264 面。单份普通 PDF 至多 55 MiB，单张静态 JPEG、PNG 或 WebP 至多 30 MiB 和 3200 万像素，输入合计 90 MiB，输出至多 140 MiB。手机内存有限时请分批。图片在白底上转为 JPEG，长边至多 3300 像素，放到约 297 毫米长边。

所有页面在本机处理。PDF 页内文字和图形会复制，交互链接、书签和表单功能不保留。请保留原件，避开带签名、加密、批注、表单或可选图层的文件。文件可能保留隐藏内容，不能用来脱敏。CSV 只使用来源编号和选入顺序，不写文件名或页内文字。两摞都有漏扫、同一页被扫两次、填错纸张数时，只有原纸能解决的疑问仍要自己核实。

## Duplex Check

[Open the example](https://vince0120.github.io/campus-kit/duplex/?lang=en) · [Paper homework kit](https://vince0120.github.io/campus-kit/?lang=en#kit=bind,duplex,gutter,collect) · [Evidence](../research/duplex-study.md#independent-checks)

Four sheets, seven scans. The fronts say 1, 3, 5 and 7. The backs say 2, 6 and 8. Choose **4**, add the missing side, then open **R1**. Try the second example. Eight scans can hide a duplicate and a missing answer.

[![Find a missing side, inspect the replacement, and compare two near-identical scans](../research/duplex-demo-en.gif)](https://vince0120.github.io/campus-kit/duplex/?lang=en)

1. Count the physical sheets. Choose separate stacks, fronts followed by backs, or a file that already alternates correctly. Interleaved mode splits by position, so a skipped side can swap every later front and back.
2. Reverse the backs if they were fed last sheet first. Turning a stack changes orientation only. The scan numbers keep their original identities.
3. Open **Page numbers** and inspect each margin. For faces 2, 6 and 8 on the backs, enter sheet numbers `1 3 4`. Use `?` for an unknown. Only existing PDF text can supply a hint. Check photos and handwriting yourself.
4. Tap a dashed slot to anchor a scan or insert a photo or single-page PDF. Check the original before inserting or omitting a blank. Your course may require all template pages.
5. Compare any two scans. **Differences** marks changed preview pixels in red. Zoom to inspect a dense area. Noise and shifts also show up. Faint marks can disappear. Set aside a confirmed extra scan to free a position. Omitting a verified blank scan leaves its position occupied.
6. Inspect the output strip, confirm the order and download the PDF and CSV separately. Reopen the PDF at full size. The CSV maps each physical face to an output page, including omissions, rescans and rotations. It omits names and extracted text. The last 32 edits can be undone in this tab.

**Limits.** Up to 120 sheets and 264 source scans. Each plain PDF can be up to 55 MiB. Still JPEG, PNG and WebP files can be up to 30 MiB and 32 MP each. Inputs total up to 90 MiB and output up to 140 MiB. Images are encoded on white as JPEG, up to 3300 px on the long side at about 297 mm. Work in smaller batches on low-memory devices.

Processing stays on the device. Keep your originals. PDF text and page graphics are copied. Links and bookmarks are dropped. Avoid protected files, signatures, forms, markup and optional layers. Hidden material may remain. A verified thumbnail cannot tell you what stayed on the desk.
