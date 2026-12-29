# 录音补句

[在线使用](https://vince0120.github.io/campus-kit/mend/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-mend.html) · [全部工具](../README.md)

[听一道单摆题](https://vince0120.github.io/campus-kit/mend/?listen=1) · [数据与复现](../research/mend-study.md) · [听课补记工具单](https://vince0120.github.io/campus-kit/#kit=board,folio,delta,mend,gap,sync,cue,replay) · [English](#lecture-patch)

## 十个周期，计时器读了几秒？

一边是手机里的主录音 A，另一边是同时开着的备份 B。两台设备起录时间不同，走得也不完全一样。示例来自同一段单摆朗读，故意在 A 上留下两处缺口。

[![试听主录音和备份，选一句加入成品，时长仍为 40 秒](../research/mend-demo.gif)](https://vince0120.github.io/campus-kit/mend/?listen=1)

1. 点 **主录音**，再点 **备份**。选区附近会多带一点前后文。试着回答十个周期用了几秒。页面不会自行播放，动图没有声音。
2. 选区在 A 的 24.720 至 28.120 秒。点 **补后试听**。如果接得自然，点 **加入成品**。待试听中的另一段仍会保留 A。
3. 点 **导出成品**。选完整 WAV，示例仍是 40 秒。时间对照 CSV 会列出每次用到 A、B 的哪段。只想确认这一句，也可以导出选区 WAV，里面包含当前草稿的调整。

![录音补句的两条电平轨道、选区和候选列表](../research/mend.png)

## 换成自己的课

只打开两份有权使用、确实来自同一场课的录音。处理发生在设备上，无需授予麦克风权限。保留原文件，分享前再核对说话人和许可。

- A 决定时间线。绿色为 A，橙色为 B。两条电平轨按各自范围缩放，不能靠高度判断实际音量。金色短线标出可能有声音的缺口。这些声音也可能是桌椅和旁边同学。先听再决定。
- **核对时间** 会列出匹配点和残差。若开头能对上、结尾对不上，分别在两边找到同一句开头，再在靠后处加第二对。时间可填秒数、分:秒或时:分:秒，支持三位小数。点小波形移动标记。一个标记只平移，两对标记还能调速。中途剪过时只在核对过的小范围内使用。
- 默认只找接近数字静音的地方。开启 **含轻声** 后误报可能增加。没有候选时，可直接拖选波形或填入 A 的起止时间。每段 0.1 到 60 秒，最多 400 段，不能重叠。
- 展开 **微调和音量**。正的微调值从 B 稍晚处取音。备份为双声道时可以取左或右。增益按全段电平估算，请试听。两端默认各淡化 35 毫秒，淡化也发生在选段内部。
- **成品** 中可编辑或移除已选片段。撤销最多保留 40 次列表或时间关系的改动。切换到新一对原音、刷新或关页之前，点 **保存或恢复方案** 下载 JSON。它不含原声或文件名，仍有剪辑位置和电平轮廓摘要。恢复时按原顺序选 A、B。浏览器解码差异可能导致核对失败。
- 完整 WAV 使用 A 解码后的采样率和声道数，输出 16 位，不复制封面和标签。A 是 16 位 PCM 时，选区外采样保持相同。压缩格式、其他位深和超范围浮点不会保证字节一致。若提示削波，调低 B 的增益再导出。

优先用单声道或双声道 PCM WAV，每份最长 3 小时、最大 1.5 GiB，常见 8 至 96 kHz 采样率。浏览器支持时还可打开 MP3、M4A、AAC、OGG、Opus、FLAC、WebM，每份不超过 100 MiB、90 分钟，解码为 24 kHz。这类文件要在内存里展开，两份长录音建议先在本地转成 PCM WAV。完整输出超过 256 MiB 时需支持直接写盘的浏览器并选用新文件名。设备内存仍可能限制可用长度。

两边都没录到的内容无法补回。先修补再用[跳过停顿](gap.md)，避免提前改变时间线。如果手里只有字幕和一份录音，用[字幕校时](sync.md)核对字幕位置即可。

## Lecture Patch

[Try the listening quiz](https://vince0120.github.io/campus-kit/mend/?lang=en&listen=1) · [Evidence and limitations](../research/mend-study.md#what-the-tests-cover) · [Lecture notes kit](https://vince0120.github.io/campus-kit/?lang=en#kit=board,folio,delta,mend,gap,sync,cue,replay)

[![Compare a missing sentence on two tracks, preview a patch and keep the duration](../research/mend-demo-en.gif)](https://vince0120.github.io/campus-kit/mend/?lang=en&listen=1)

1. In the example, compare Main and Backup. How many seconds did ten cycles take? The GIF is silent. Playback starts only when you choose a track.
2. Open two recordings of the same class that you have permission to edit. Keep both originals. A sets the clock. B supplies sound. Compare shared sounds near both ends. One manual pair sets the offset. Two pairs can correct a constant rate difference. A pause or cut needs a new local alignment.
3. Gold ticks indicate possible gaps. Soft mode is less selective. Tap or drag on the tracks or type times in seconds or mm:ss. Choose 0.1 to 60 seconds. Positive trim reads later in B. Each fade defaults to 35 ms inside the range. Compare Main, Backup and Preview before saving. Only saved patches go into the full WAV.
4. Export 16-bit WAV and an edit list. The full file has the exact frame count of decoded A. A selection WAV includes the current draft. Plan JSON contains timing and level digests without source names or audio. Keep the originals. Reload them in order to reopen your plan. The browser forgets the session when closed.
5. Prefer mono or stereo PCM WAV up to 3 h and 1.5 GiB each. Browser-decoded tracks up to 90 min and 100 MiB each use memory and resample to 24 kHz. Full output above 256 MiB requires direct disk saving. A match can be noise. Words missing from both files cannot be recovered.
