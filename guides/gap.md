# 跳过停顿

[在线使用](https://vince0120.github.io/campus-kit/gap/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-gap.html) · [全部工具](../README.md)

[24 秒听力挑战](https://vince0120.github.io/campus-kit/gap/?listen=1) · [English](#pause-skipper) · [方法与实测](../research/gap-study.md)

课上记下「35.50 秒，周期公式」。回去听录音，想把中间等实验读数的时间剪短，又怕笔记全部对不上。试试输入原声时间 **00:35.50**，再点「定位」。示例里同一句话在精听版的 **00:19.36**。

[![切换原声和精听版，在同一句话之间定位](../research/gap-demo.gif)](https://vince0120.github.io/campus-kit/gap/)

## 先试单摆实验

1. 示例有 40 秒。按播放，听到中间那句轻声提醒了吗？点「听力挑战」试三题。只有示例有这个按钮。分享链接只打开原始示例，成绩和改动留在当前页面。
2. 在第一处停顿点「原声」听完整的间隔，再点「听衔接」比较。局部试听只处理这一处。点「跳过」把它改为保留，精听版从 23.86 秒变成 27.76 秒。点「撤销」回到原方案。
3. 到「笔记」查看两个时间。点原声时间可直接定位。波形始终按原声排列，橙色是跳过的部分。顶部切换版本时保留原声位置。空格可以播放或暂停。
4. 在「时间互查」选择精听版，输入 **00:05.10**。这里是拼接处，对应原声 5.10 和 9.00 秒两端。反过来查原声第 7 秒，会提示此处被跳过，仍可回原声听。

示例专门加入了停顿。另测三段自然普通话讲述，约 40 分钟合计只省了 19.27 秒。连续说话时，直接按字幕或笔记找句子可能更快。

## 放入自己的材料

- 打开有权处理的录音。优先用标准单声道或双声道 PCM WAV，8 至 96 kHz 的常见采样率，最长 3 小时、最大 1.5 GiB。仅处理第一个 data 块，格式头和 data 标记需在文件开头 1 MiB 内。
- MP3、M4A、FLAC 等取决于浏览器，需有明确时长，最多 90 分钟、100 MiB，解码为 24 kHz。长文件相当耗内存，尤其是手机。字幕对齐以本机解码结果为准，请在头尾各听一句。
- 在「字幕和笔记」粘贴或选择与原录音对齐的 UTF-8 SRT / WebVTT。最多 3 万条、300 万字符。超出录音时长会拒绝应用。可以先用[字幕校时](https://vince0120.github.io/campus-kit/sync/)调整。这里不做语音转写。
- 每条笔记用一行，例如 `[00:15.820] 计时方向` 或 `[01:02:03] 例题 4`。最多 2,000 条，每条 300 字，总计 20 万字符。播放时点「记一笔」也可以。
- 点击「应用保护」后，每句字幕连同前后各 0.12 秒、每条笔记前后各 1 秒都留下。即使那段很安静也不会剪。双语字幕要配对练习，可另用[双语对读](https://vince0120.github.io/campus-kit/duo/)。

## 先试听再保存

默认找连续至少 1.4 秒的低音量部分，两端合计留 0.6、0.9 或 1.2 秒，随底噪调整。点击「需核对」可筛选接近阈值的部分，它们默认保留。手动保留跟随原时间段，改设置后只要仍有重叠就会保留。允许跳过的特殊决定要在重算后重新核对。「恢复默认」同时清除手动选择，字幕和笔记仍在。

**安静也可能有人讲话。** 轻声、远处提问、背景音乐、嘈杂教室都可能误判。原声和拼接都要抽听。嘈杂模拟中仍有 8 个词的对齐区间被碰到，详见[测试边界](../research/gap-study.md)。若要让所有人都能听清提问，可降低阈值，增加保留时间，或逐条保留。没把握就保留原录音。

- 「保存编辑记录」下载 JSON，含字幕、笔记、选择、设置和波形校验值。关闭页面后如需继续，先打开同一份原录音，再恢复记录。校验值只能辅助配对，不能证明文件身份。
- 「导出精听版」生成 16 位 PCM WAV。220 MiB 以内可以打包下载。更大的文件单独下载各项，超过 384 MiB 的 WAV 需支持直接写文件的浏览器。请用新文件名，始终保留原件。
- 解压后把 `review.wav` 与 `review.srt` 或 `review.vtt` 一起使用。`review.txt` 是精听笔记。仅在导入相应材料时生成这些文本。
- 打开 `timeline.html` 就能离线互查，选择同一包里的 `review.wav` 后还能跳到精听版对应位置。这里只核对时长。`timeline.csv` 以毫秒记起止位置，左闭右开。两份时间表都不写入姓名、文件名或字幕。
- 录音、字幕、笔记和编辑记录可能包含同学的信息。分享前请确认授权，检查导出的文本和声音。工具不自动上传或保存会话。

![停顿、时间对照和双语字幕](../research/gap.png)

## Pause Skipper

[Open in English](https://vince0120.github.io/campus-kit/gap/?lang=en) · [Take the 24-second listening quiz](https://vince0120.github.io/campus-kit/gap/?lang=en&listen=1)

[![Find the same sentence on two clocks](../research/gap-demo-en.gif)](https://vince0120.github.io/campus-kit/gap/?lang=en)

The demo has added pauses. Three unmodified Mandarin narratives totaling almost 40 minutes saved only 19.27 seconds with the defaults. With continuous speech, finding a note or caption may be faster.

1. Use the pendulum demo. Choose **Original** and **Join** on a pause to compare the full gap with a local preview of just that edit. Keep the first pause to go from 23.86 to 27.76 seconds, then undo. The quiz always uses the default example. Its link shares no answers or files.
2. The waveform uses original time throughout. Look up 35.50 s on the original to find the same line at 19.36 s in the review. A review join at 5.10 s gives both original boundaries, 5.10 and 9.00 s. You can still listen to skipped audio.
3. Load an authorized recording. Prefer ordinary mono or stereo PCM WAV up to 3 h and 1.5 GiB. Browser-supported compressed formats need known duration, up to 90 min and 100 MiB. They decode to 24 kHz in memory. Check sync near both ends. The browser clock can differ from another player.
4. Add aligned UTF-8 SRT or WebVTT and timestamped notes such as `[00:15.820] Direction`. Each cue gets an extra 120 ms on either side and each mark gets one second on either side. No transcription is performed. Keep uncertain pauses and listen for quiet speech. Even automatic settings can lose words.
5. **Save edits** includes text, decisions, settings and a waveform checksum. Reopen the original to restore. This check is approximate. The original is never included. After changing settings, check manual skip choices again.
6. Export 16-bit WAV, retimed captions and notes if present, and a CSV in milliseconds. Extract the ZIP and open **timeline.html** for offline lookup. Optionally load the matching review WAV to seek. Only duration is checked. Download separately above 220 MiB. WAVs above 384 MiB need direct disk saving. Keep the source and check permission before sharing any content.
