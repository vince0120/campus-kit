# 单摆周期

[在线使用](https://vince0120.github.io/campus-kit/swing/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-swing.html) · [全部工具](../README.md)

[English instructions](#swing-check) · [实验报告工具单](https://vince0120.github.io/campus-kit/#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind)

## 0.90 秒时，摆球回到原处了吗？

先看摆球，再看两条曲线。点 **0.90 s**，球从最左边到了最右边。点 **1.80 s**，它才回到左边。把播放光标拖到中间，看看第二次经过最低点时两条线往哪走。

[![单摆往返一次，保留方向的角速度重复一次，去掉方向后的曲线重复两次](../research/swing-demo.gif)](https://vince0120.github.io/campus-kit/swing/)

**同一只摆，两种重复间隔。** 这里 A 是带正负号的角速度，B 取它的绝对值。往左或往右经过最低点时，B 都会出现峰。把相邻两个峰的时间差填进报告，周期就少了一半。这是模拟的例子，不能把所有手机记录都直接乘二。

## 带自己的数据来

1. 导入一份 UTF-8 的 CSV、TSV 或 TXT，也可以直接粘贴表格。手机导出的 ZIP 请先解压。先核对时间列和单位，支持秒、毫秒、微秒和纳秒。时间必须严格递增。
2. 在 A 里选保留方向的角度、角速度或水平位移。B 可以选另一轴、模长、A 的绝对值或关闭。自动推荐的列要对照原表确认。点「按这些列计时」。
3. 看每轮时长图。点可疑的一轮，打开「计时线」。灰线保留原始读数，彩色实线是平滑结果，紫色虚线是局部均值。相邻两次沿同一方向穿过虚线，中间相隔多久？
4. 点「看原始行」，按表头算第 1 行的行号回到原表。每端各两行，夹住的是插值时刻，原始读数可能都在零的同一侧。发现误取点可以「剔除此轮」，也能恢复。
5. 按「选取时段」拖动两端，或用「找稳定段」查看建议。确定后才重算。换列、方向、时段会清除手动标记。保留整段和选段两次结果，在报告里写清选段依据。

**有视频时**，先在[轨迹尺](../guides/motion.md)标出摆球位置，导出 CSV 再在这里打开。默认遇到未勾选点会断开。用「示例 → 轨迹尺的横纵坐标」试一遍。画面坐标轴对齐时，模拟横坐标每 2.40 秒重复一次，高度每 1.20 秒就重复一次。

## 有几轮值得写进报告？

- 「有中断和额外脉冲的记录」在 11.4–14.1 秒缺数据。A 有 21 个候选间隔，自动搁置两段短间隔，保留 19 段。缺口两侧分开计时。B 的长短交替提醒值得复查。
- 大字显示保留间隔的中位数。频率是它的倒数。均值和样本标准差可用于描述这批数据，标准差不能直接代替整个实验的不确定度。[实验不确定度](../guides/uncertainty.md)
- 导出 CSV 核对每轮的行号、时刻和去留，TXT 记录分析范围与汇总，SVG 保存眼下的曲线和已开启的计时线。它们省去文件名和原始列名，仍可能包含实验数据，请检查后再分享。

![单摆周期双曲线与原始记录检查界面](../research/swing.png)

### 适用范围

目标是重复间隔约 0.2–12 秒、每轮至少约 10 个采样点的信号。尽量保留至少 6 轮。漂移、扭转、多个运动叠加和采样太慢都可能误导结果。工具只检查波形，无法识别真实摆长或判断哪个轴一定对应完整往返。表格上限为 16 MiB、16 万行数据、48 列、180 万格。数据只在当前页处理，关页前请导出。

[公开记录的对照结果和方法](../research/swing-study.md) · [听 24 秒单摆实验讲解](https://vince0120.github.io/campus-kit/gap/?listen=1)

## Swing Check

[Try it in English](https://vince0120.github.io/campus-kit/swing/?lang=en) · [Lab report kit](https://vince0120.github.io/campus-kit/?lang=en#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind)

When the clock reads **0.90 s**, the bob has only reached the other end. It returns after **1.80 s**. Angular velocity A keeps the direction. Its magnitude B peaks on both passes. A peak-to-peak interval on B would halve the period in this simulation.

[![The same swing with and without direction](../research/swing-demo-en.gif)](https://vince0120.github.io/campus-kit/swing/?lang=en)

1. Drop a UTF-8 CSV, TSV or text file, or paste a table. Confirm the strictly increasing time column and units. Pick a signed reading as A. Compare with another column, the absolute value of A, or turn off B.
2. Select an interval and switch on **Timing lines**. The smoothed trace crosses the dashed local mean twice in the same direction at the two ends of the interval. **Source rows** shows the original pair bracketing each crossing. The header counts as row one.
3. Inspect gaps and alternating durations. Compare the full record with **Find a steady stretch**. Apply a range only after checking it. Changing columns, range or direction resets manual exclusions.
4. Export a summary, interval CSV or SVG. The main readout is the median of retained intervals. A regular waveform alone cannot identify a physical period. Document your channel, selection and any exclusions.

Aim for at least six cycles at ten or more samples per cycle, with intervals around 0.2–12 s. Local processing, up to 16 MiB and 160,000 data rows. [Method and reproducible checks](../research/swing-study.md#reproducing-the-comparisons)
