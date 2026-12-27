# 字幕校时

[在线使用](https://vince0120.github.io/campus-kit/sync/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-sync.html) · [全部工具](../README.md)

[Try the English demo](https://vince0120.github.io/campus-kit/sync/?lang=en) · [English guide](#caption-sync)

录课字幕从第二十分钟开始总比老师早半句。视频后来还剪掉了课间休息，直接把整份字幕往后推，前面的好字幕也跟着错了。

![字幕原起点、录课时间与两个片段的偏移曲线](../research/sync.png)

## 先用内置示例试一次

1. 无声示例里选中的是第 3 句，原起点为 00:21.000，校准后为 00:22.960。点「试播原版」和「试播校准版」比较起点。
2. 在搜索框输入 #6。第 6 句的原起点是 00:59.000，勾选了「从这句起单独校时」。把目标改为 00:53.000，点「更新校准点」。
3. 回到第 3 句，起点仍然是 00:22.960。再看第 7 句，它只受第 6 和第 9 句控制。点「撤销」就能回到原示例。

## 自己的录课

- 打开 UTF-8 编码的 SRT 或独立 WebVTT，可直接粘贴。选本机录音或视频，用浏览器可以播放的格式。没有媒体也能按时码校对。
- 给一句话定位时，先选中它，再在听到第一个字时暂停，点「用当前时间」，最后点「设校准点」。也可手输秒数或分:秒.毫秒。时间轴旁的按钮每次微调 0.1 秒。
- 整体早 2 秒，只需设一个点。越播越偏时，在同一段的开头、末尾各设一个点。两点间按比例校正每一句的起止时间，两侧沿用最近校准点的偏移。每次都从原始时间计算，反复修改不会累积舍入误差。
- 中间有剪切时，在切换后的第一句选择单独校时。上一段不会跟着新的偏移走。点「校准表」，输入原序号范围跳过被剪掉的句子。跳过不会自动压缩时间，也不会修改视频。
- 开始时间倒退、时长变零、逐字时间挤在一起时，先在「待检查」里修正。重叠、超出媒体长度、相邻校准点间时长变化超过 10% 会提示复核。多人同时说话可能合理重叠，预览最多同时显示三句。

## 带走什么

| 用途 | 保存内容 |
| --- | --- |
| 明天接着改 | 「保存工程」会把原始字幕正文、校准点、跳过的序号和当前选择放到 JSON。再次打开时要重新选择媒体。没有自动保存。 |
| 让同学帮忙 | 复制校准表或下载 TSV。按序号、原起点、目标时间和 pin、cut、skip 操作记录，表格不带正文。先确认是同一份原始字幕，只核对表中列出的序号和原起点。应用表格会替换现有调整，可撤销。 |
| 查看每句的时间变化 | 时间对照 CSV 保存原始和修正毫秒数、片段编号与复核原因，不含正文。 |
| 阅读与回听 | 导出同格式文件可保留原有标记和 WebVTT 逐字时间，SRT 数字序号会重新排列。跨格式转换只保留文字和起止时间。可将结果导入[回听卡](https://vince0120.github.io/campus-kit/replay/)循环听，或[一起打开两款工具](https://vince0120.github.io/campus-kit/#kit=sync,replay)。 |

支持 1 到 30,000 条、300 万字符以内的标准独立字幕，每条正文上限 12,000 字符。字幕块需要空行分隔。流式外部时间映射和语音识别不在支持范围。带有未识别的字幕标记或样式时，保留原件并在目标播放器复核。文件在本机处理，分享工程前检查正文是否含个人信息。

## Caption Sync

1. Open UTF-8 SRT or standalone WebVTT. Add local audio or video if you have it. Pause when the first word starts. Select **Use playhead**, then **Pin cue**. A timecode or seconds also works.
2. One pin shifts a section. Add another to correct progressive drift. Between pins the timing changes linearly. The first and last shifts stay constant outside them.
3. For a cut, pin the first remaining cue with **Start a section here**. Use **Point sheet** to skip lines missing from the recording. Check any overlaps or time reversals before export.
4. Save a JSON project to continue later. This includes the original text but no media. The TSV point sheet and CSV audit contain no caption text. A sheet checks only listed cue numbers and original starts. Use the same source and keep your original file.
5. Native export preserves formatting and WebVTT inline timings. Converting formats keeps only cue text and start/end times. The tool does not transcribe speech, edit media or support streaming timestamp maps.
