# 课件定位

[在线使用](https://vince0120.github.io/campus-kit/cue/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-cue.html) · [全部工具](../README.md)

**一页课件讲了两次，哪一次老师圈了波峰？**

点第 2 页的 **00:24** 再按播放。第 2 页在 00:05 出现过一次，中间隔着第 3 页和一段板书。第 5 页没有对应画面。内置示例是自制的 36 秒无声录屏，字幕用来解释画面。

[![从讲义找到两次讲解，板书单列](../research/cue-demo.gif)](https://vince0120.github.io/campus-kit/cue/)

## 用自己的文件

1. 选择原版 PDF 和本地录屏。字幕可选。全屏放映一般直接开始。有固定聊天栏时，在预览里拖框圈出课件。也可按左边距、上边距、宽度、高度的百分比精调。选中「按 PDF 主比例居中去黑边」时，程序按最常见的课件宽高比取选区中部。课件铺满选区又被拉伸时请取消。
2. 若有固定讲师画中画，选择忽略对应角落。对应比较区四分之一宽、三分之一高的内容会在两边同时排除。橙色预览画在居中裁切前。小窗在移动、课件在滚动或机位倾斜时，匹配可靠性会下降。
3. 默认每 4 秒取一次样。短页面较多可改成 1 或 2 秒。检测到不同画面标签时才加密探测。**短于间隔的板书、回翻或闪屏可能完全漏掉。** 表中起点取第一次观测到新标签的时刻。点「核对」可看左右两次观测之间的范围。
4. 搜 `#2` 看第 2 页，或搜 PDF 正文、字幕或备注。课件缩略图能放大，时间按钮能定位。播放顺序中也有未匹配片段，可以按字幕搜到。没有 OCR，纯图片页可按画面定位，无法直接搜索画面里的字。可按需要调倍速、循环本段。
5. 录屏与课件若有版本差异，可先用[课件找改动](delta.md)检查。尤其留意只加了一根线、换了色、换了数字的版本。

## 校正时间和页码

| 页面显示 | 如何核实 |
|---|---|
| 画面匹配 | 根据视觉相似度建议的页码。打开「核对片段」，点某个细节，同时放大两边。 |
| 待确认 | 区分不清或拆分后缺少依据。比对几个候选，或直接填正确页码。相似度是排序分数，不表示正确概率。 |
| 未匹配 | 可能是板书、实验、动画、空白或画面被遮挡。在现场演示处可以选「标为课件外」并补一条备注。 |
| 暂无定位 | 这一页还没有指向它的片段。短暂翻过、扫描出错和同版重复页都可能造成这种情况。 |

在播放器拖到需要调整的位置，打开时间轴相应行的「核对」。展开「纠正切换时刻」后可以移动该段起点、拆开当前段或合并下一段。移动起点同时改变上一段终点。合并沿用前一段判断，拆出的后半段需要复查。可撤销最近 24 次片段修改。

![按页跳转和播放顺序](../research/cue.png)

## 保存和继续学习

- **WebVTT 章节**按播放顺序保留页码与备注。配合[回听卡](replay.md)，把这份 VTT 当作时间提纲，再选原录屏。这里不做语音转写，已有字幕错位时可先用[字幕校时](sync.md)。
- **TSV 与 Markdown**分别按时间、按 PDF 页码组织。默认不放字幕原文。跨段字幕按其与录屏重叠区间的中点归入一段。导出始终包含手填备注，请先检查分享范围。
- **JSON 存档**保留页码、候选、备注、时间、选区和源文件分块校验值，不包含原录屏、PDF 或字幕。刷新即清空。恢复需选同一份 PDF 和视频，有字幕请另外选。若只想练习，可在示例的导出框中下载这两份示例源文件。
- **容量**限 1–240 页、48 MiB PDF，缩略图合计最多 80 MiB。视频 1 秒至 8 小时，最多 6 GiB 和 3400 万像素。支持浏览器能播放且能定位的 MP4、WebM 等本地文件。建议桌面端处理长录屏。抽样上限 5,402 帧，另有最多 1,800 次细查。最多保留 2,400 段。可导入 3 MB 内 UTF-8 SRT、VTT 或每行以 [分:秒] 开头的 TXT。
- 仅处理有权使用的材料。页面不上传任何课件、字幕或视频。校内课程请遵守相应使用规定。

## Slide Finder

[English demo](https://vince0120.github.io/campus-kit/cue/?lang=en) · Click **00:24** on slide 2 and play. Watch the circled peak after the board scene. This sample is silent.

[![Review a return to slide 2](../research/cue-demo-en.gif)](https://vince0120.github.io/campus-kit/cue/?lang=en)

Select a local PDF and a recording. Crop out sidebars, mask a stationary webcam, and choose a sampling interval shorter than the visits you care about. Matching uses the images. Optional timed captions support search. Review candidate pages, zoom both views, split a segment or move its start. Times are estimates. Similar slides, missing pages, scrolling and quick cuts can fool the matcher.

Export WebVTT chapters, a TSV timeline, or Markdown notes grouped by page. Caption text is opt-in. Keep the private JSON and original video and PDF for resuming. Reattach subtitles separately.
