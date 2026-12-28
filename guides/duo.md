# 双语对读

[在线使用](https://vince0120.github.io/campus-kit/duo/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-duo.html) · [全部工具](../README.md)

一节课的英文字幕有 15 条，中文只有 13 条。勉强按行拼接，第二句话就有可能错位。双语对读按时间或句长把已有的两份字幕分组。每条原句只使用一次，找不到搭档的原句单独留下。

![测树高示例，英文第 1 至 2 条对应中文第 1 条](../research/duo.png)

[English instructions](#parallel-captions) · [35 节数学课的配对验证](../research/duo-study.md) · [操作演示](#听写和复习)

## 从示例开始

1. 看右边第一组的两条绿色短线和一条紫色长线。它们表示组内每句的起止位置。点右箭头换到第二组，这里正好相反。
2. 选「遮住 A」，根据中文试写英文。点「揭晓并核对」，绿色标出漏写的词，划线标出多写的词。键盘左右键可以在筛选结果中前后切换。
3. 点「待核对」，会看到一条只有英文的板书提示。确实没有另一种语言时，点「确认本组」即可保留单边句。点「定位当前句」回到完整目录。

## 换成自己的课

选「打开两份字幕」，选择文件或直接粘贴两段 UTF-8 的 SRT、WebVTT。两种格式可以混用。同一份课程资料的两种语言最合适。A 为播放时间基准，B 为另一种语言。请先准备好现成字幕，本工具不生成译文，也不会把声音转成文字。

- 两份录制版本相同，优先选「按时间配对」。如果 B 总是晚 2 秒，在「调整配对」里把 B 平移量填为 -2。估计值只供参考，出现负时间时不会生效。
- 开头对得上，后面逐渐跑偏，可以找两处有把握的对应原句，在「调整配对」里用**原句序号**加锚点。一个锚点平移整轨，多个锚点按相邻区间拉伸，区间外沿用最近偏移。平移量会叠加在锚点之后。校时不会强制绑定这两条。
- 时长相差大，但讲述顺序相同、两边都有完整标点，可以试「按句长配对」。它看断句、相对字数和数字，忽略时间。遇到不同剪辑或跳段时容易串行，请逐段核对。
- 时间、标点都不合适时，先用[字幕校时](sync.md)处理单轨。原文件没变，重新配对会保留文字修改、结束时间和星标，重置手动分组与确认，可撤销。

## 改一处错位

点「合并下一组」，再「拆开」。例如当前共有 A 三条、B 两条，想让 A 前两条对应 B 第一条，在第一组分别留 2 和 1。允许一边为 0。两组各至少一条。目录中的「跨条」指双语组中至少一边用了多条原句。

「校对原句」可以改错字、补空句、修改结束时间。填写原始时间轴上的秒数或 00:03.520。若原结束早于或等于开始，会展示原值及建议值。请复核再点「保存并确认本组」。空句必须补全。单边、数字不一致、时差大、时段重叠或过长的提示是复查线索，系统无法判断语义对错。

## 听写和复习

![遮住英文、检查默写、标记并导出一张闪卡](../research/duo-demo.gif)

- 可以添加有权使用的本地音视频。点「播放本句」，在句末暂停或循环，支持变速。实际支持格式取决于浏览器。时间以 A 为准，只有 B 时用校正后的时间。切换句组会清空默写。
- 默写按英文词、单个汉字等比较，忽略大小写、标点和空格差异。两边都遮住时，先写 A，再写 B。只用于对照字面，不评判同义表达。
- 星标后可只导出重点。Markdown 保留原句序号和时间。SRT、VTT 把组内文字合为纯文本，按起始时间排序。原样式、定位和逐字时间不保留，单边句可能与相邻区间重叠。
- 「练习纸和答案」将第二栏留空，另起一页印答案。单边句完整保留。选择打印机或保存为 PDF。每次最多 600 组。
- 闪卡 TSV 只输出双语句组，把文件导入[口袋卡包](stack.md)，每节课单独命名牌组，再导出 Anki。题号由 A 的原句范围和方向决定。换课、重新分组或增删原句后请核对题号，避免覆盖旧卡。以公式符号开头的字段会加单引号。
- 每轨最多 6,000 条、260 万字符，单条正文最多 4,000 个字符。时间按开始顺序排列，条目间留空行。不支持流媒体时间表。手动合并每轨最多 24 条，锚点最多 20 个。一次导出最多 2,000 张卡片。

## 保存和隐私

在浏览器本地处理，不用账号。离开前下载 JSON 草稿，包含两份原字幕、修改、分组、星标和位置。音视频和默写内容不在其中。下次打开草稿后再次选择本地音视频即可。草稿和导出材料包含课程文字，分享前请确认授权。

## Parallel Captions

[Try in English](https://vince0120.github.io/campus-kit/duo/?lang=en) · [Flashcard Pack](https://vince0120.github.io/campus-kit/stack/?lang=en)

![Check a sentence and save a starred pair as a flashcard](../research/duo-demo-en.gif)

Open two existing UTF-8 SRT or WebVTT tracks of the same lecture, up to 6,000 cues each. A sets playback times. A positive shift delays B. Add two or more matched cue starts to correct drift. Length matching ignores times and is best tried on punctuated tracks of different durations. Both methods can misalign sentences. No translation or transcription is generated.

Join two adjacent groups and split again to fix a boundary. Check proposed end times and fill missing text before export. Hide a side and add a local recording for dictation. A worksheet puts answers on separate pages. Only two-sided groups become TSV cards. Use a distinct deck name for each lecture when importing the TSV into Flashcard Pack.

Save a private JSON draft before leaving. It includes the two source tracks, edits and progress. Attach the local recording again after opening a draft.
