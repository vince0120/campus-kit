# 录音补句 · 两份录音能否接上同一句？

[试听 40 秒的例子](https://vince0120.github.io/campus-kit/mend/?listen=1) · [操作与限制](../guides/mend.md) · [完整复现](#复现) · [English summary](#what-the-tests-cover)

有两份获准处理的课堂录音。老师报数时，A 里突然没声，但笔记都记在 A 的时间线上。能不能从 B 借一句，又不动选区以外的时间？

## 问题从哪里来

在[12 月 29 日的周榜快照](trending-2026-12-29-pm.md)中，[anarlog](https://github.com/fastrepl/anarlog)排第 7。它的 [#9250](https://github.com/fastrepl/anarlog/issues/9250) 指出实时文字暂停时不应保证能恢复内容。这个议题针对文字提示，不能当成一例课堂录音丢失报告。[密歇根大学的录课说明](https://caen.engin.umich.edu/services/lecrecording/lecture-capture/improving/)涉及备用麦克风，[UC Davis 的录课检查表](https://iet.ucdavis.edu/faculty-checklist-successful-lecture-recordings)强调麦克风故障可能导致课堂音频缺失。

[Shotcut #1859](https://github.com/mltframework/shotcut/issues/1859)讨论多段素材同步。[Audio-synchro](https://github.com/SebsCubs/Audio-synchro)考虑设备时钟漂移和中途跳时。[SyncSink](https://github.com/JorenSix/SyncSink) 和 [audalign](https://github.com/benfmiller/audalign) 都有现成的同步方案。这里把工作缩小到一次具体操作。用耳朵核对一句，明确选区，按 A 的采样位置替换，保留能回查 B 的记录。无需上传文件或安装工作站软件。

## 在浏览器里做了什么

1. 分别计算 10 ms 一格的电平，每格取各声道 RMS 的最大值，以免相反相位在求和时抵消。按各自的低分位与高分位缩放，减去一部分滑动均值。在较短录音上分区取最多 15 个高变化窗口，每个 3 到 7.4 秒。先在 100 ms 网格做归一化相关，再在最多 7 个峰附近按 10 ms 步长细查。
2. 由不同窗口给出候选时刻。用点对试出直线，再对一致的点重拟合 B = 偏移 + 速率 × A。至少三处、覆盖重叠长度的 45%，自动速率差最多 1.5%。单峰强度和相邻候选的分差都要达标。标准路径支持三处强峰或至少五处可信匹配。若证据不足且两份至少 45 秒，可再考虑较弱但独特的峰，仍须至少五处一致且平均相关不低于 0.47。强点有冲突时不会绕开检查。拟合残差不是时间误差上界。
3. 默认查找 A 电平不高于 −96 dBFS、持续至少 380 ms 的区域。B 需要有足够的活动格，至少 160 ms，并在时间上横跨约 200 ms。至多向两端各放宽 200 ms，受 A 静音边界限制。候选可能是噪声或别人的声音。在 ES2002a 耳麦为 A、无挖空的开发样例上，宽松门槛报了 20 段，改为默认严格门槛后为 0。用户仍可以切换到轻声模式，或完全手选。
4. 主时间不重新计时。按 A 的帧序号回查 B，非整数采样用分相窗化 sinc 插值，下采样时扩大核的支撑区间。选区内做余弦交叉淡化，选区外保留 A 的解码信号。16 位 PCM 输出仍可能改变其他格式的量化和文件头。[浏览器解码](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData)压缩音频会重采样。这里的时长保证指解码后的 A。

## 真实房间里的不同麦克风

采用 [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/) 的 Mix-Headset 和 Array1-01。两条来自同一场会议的真实收音，人工设置截取起点和缺声处。没有给真实说话人贴“录坏了”或“少说一句”的标签。

- 开发先用 ES2002a。第一版另看 ES2008a、IS1000a、TS3003a，互换主备的六组带缺口样例中只对齐三组。针对这些失败增加弱峰一致性检查。这三场因此也归入开发集。用 `--standard` 可关闭补充路径。
- 之后固定 [align.js](../docs/mend/align.js) 并选另外六场，包含三个场地。文件 SHA-256（LF）为 `d703403077316359ea0ffe2e8b5e750786222f3a9ea20924dbaaaade8320ec4f`。每场两种方向有相关性，不能把它们当成独立的 12 场。
- A 取第 10 至 190 秒，B 取第 3 至 183 秒。名义对应关系是 B = A + 7 秒。音频路径延迟、设备处理与声波传播会引入额外差别。表中的端点值是拟合与名义对应关系在第 0、173 秒处较大的绝对差，不能解读为逐样本真值。
- 在 A 的第 40、80、120 秒开始各静音 3 秒。统计建议与该区间相交的总长度，达到 1.5 秒计一次覆盖过半（含恰好一半）。不保证被挖掉的部分恰好有话。无挖空对照保留两路原声。
- 另造两个不该接受的对照。一个从 B 的第 90 秒处删掉 2 秒，另一个换成列表中下一场的对侧麦克风，末场循环到首场。

| 场次 | 耳麦为 A，最大端点差 ms | 阵列为 A，最大端点差 ms | 6 处缺口中覆盖至少一半 |
| --- | ---: | ---: | ---: |
| ES2005a | 13.4 | 7.8 | 6 |
| ES2012a | 4.3 | 3.4 | 6 |
| IS1005a | 9.6 | 9.6 | 6 |
| IS1008a | 0.0 | 0.0 | 6 |
| TS3005a | 18.5 | 19.5 | 6 |
| TS3010a | 13.3 | 11.8 | 3 |

带缺口的 12 组都给出对齐，最大端点差的中位数 9.6 ms。37 条建议合起来碰到了全部 36 个缺口，其中 33 处覆盖至少一半。TS3010a 中三处只有 0.95、1.01、1.38 秒。未挖空的 12 组均无建议。12 个跳时对照和 12 个错配对照均未获自动对齐。这里所有正例都能直接通过标准路径，两种设置没有差别。这组验证不支持声称弱峰规则进一步提升成功率。

用 Chrome 断网打开单文件版本，把上述带缺口的 12 对音频通过文件选择器加载，在测试中逐段点入所有建议，导出 12 个三分钟的 WAV 和对应 CSV。逐一解析导出文件，37 处都有非零采样。选区外共 **33,059,840** 个采样值，逐个与主录音相同。测试用全选仅用于覆盖所有边界，工具不会自动添加。未测可懂度、音色自然程度或语义正确性。

## 已知时钟下的朗读对照

使用 [LibriSpeech test-clean](https://www.openslr.org/12/) 的语音。按固定压缩包内顺序拼接每位朗读者前 100 秒，8 人开发，32 人留出。与[停顿研究](gap-study.md)沿用同一个按人划分。三种合成条件都加入不同增益、延迟回声与独立噪声。此处的 room 只模拟部分房间效果。每条在第 24、76 秒附近找到一处响亮的 100 ms 区间，令 A 缺失其左右各 0.9 秒。在第 47 秒附近模拟 A、B 同时缺失。匹配器只能看到电平和录音长度。

| 条件 | B 偏移 ms | 速率差 ppm | 自动接受 | 较大端点误差的中位 / P95 / 最大 ms | 至少覆盖一半 | 缺口平均覆盖 |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| 提前开始 | +4733 | +650 | 32/32 | 2.256 / 3.586 / 4.118 | 63/64 | 92.86% |
| 较晚开始且提前结束 | −12871 | −1600 | 32/32 | 1.921 / 3.673 / 3.877 | 63/64 | 89.25% |
| 较大噪声和回声 | +9135 | +2100 | 32/32 | 1.832 / 4.445 / 4.805 | 61/64 | 82.28% |

每对取实际重叠首尾误差的较大值。上表用最近秩分位数。算法在 192 个单侧缺口里至少覆盖一半的有 **187 个**，没有建议触及 96 个双侧空缺。在 32 组删去中间 1.7 秒、32 组换成其他说话人的测试里都拒绝自动对齐。二次调整弱峰规则前后重复使用了这组留出数据，输出一致。它不能代替新会议上的测试。

## 复现

Python 3.11+、NumPy、PyAV、Node，浏览器步骤另需 Playwright。见 [语料下载页](https://groups.inf.ed.ac.uk/ami/download/) 和[音频说明](https://groups.inf.ed.ac.uk/ami/corpus/signals.shtml)。把表中六场会议的两种 WAV 放在同一文件夹，文件名如 `ES2005a.Mix-Headset.wav`、`ES2005a.Array1-01.wav`。开发组可以按上方列出的编号另跑。程序只读取文件开头所需部分，无需视频、文本或转写。

```sh
node --test tests/mend.test.cjs
python scripts/eval-mend.py data/test-clean.tar.gz
python scripts/eval-mend.py data/test-clean.tar.gz --holdout
node scripts/eval-mend-ami.cjs data/ami ES2005a ES2012a IS1005a IS1008a TS3005a TS3010a --standard
node scripts/eval-mend-ami.cjs data/ami ES2005a ES2012a IS1005a IS1008a TS3005a TS3010a
node scripts/offline.cjs
node tests/mend.browser.cjs
node scripts/check-mend-ami.cjs data/ami
```

语料归原作者所有。AMI Consortium，Carletta 等，The AMI Meeting Corpus，[CC BY 4.0](https://groups.inf.ed.ac.uk/ami/corpus/license.shtml)。Panayotov、Chen、Povey、Khudanpur，LibriSpeech，[CC BY 4.0](https://www.openslr.org/12/)。仅在本地截取、加工、测试。仓库不收录这些录音，示例复用工具箱自己的单摆朗读。

## What the tests cover

The 12 damaged pairs from six unseen AMI meetings use two actual microphone paths and artificial dropouts. A proposal covered at least half of 33 out of 36 intervals. No automatic map was accepted for the 12 mismatched or 12 edited controls. The standard and extended matchers agreed on those meetings. An offline Chrome run preserved all 33,059,840 16-bit samples outside the chosen edits. Separate simulated device clocks on held-out LibriSpeech speakers yielded at least half coverage on 187 of 192 one-sided holes. These checks concern timing and sample boundaries. They do not assess intelligibility, validate consent or recover anything absent from both files.
