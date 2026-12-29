# 曲线直标

[在线使用](https://vince0120.github.io/campus-kit/lines/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-lines.html) · [全部工具](../README.md)

[六站读图题](https://vince0120.github.io/campus-kit/lines/) · [提前停止的训练](https://vince0120.github.io/campus-kit/lines/?example=lab) · [模型实验工具单](https://vince0120.github.io/campus-kit/#kit=split,curve,lines,pair,notebook,plot) · [数据与复现](../research/lines-study.md) · [English](#line-labels)

## 谁有两个小时没有读数？

定陵和顺义最后都读到 83。试着勾上「黑白打印」，再点「同刻度分图」。哪一条线在 19 点和 20 点断开了？

[![把彩色图切换成黑白分图，拖到 19 点核对两站读数](../research/lines-demo.gif)](https://vince0120.github.io/campus-kit/lines/)

1. 点站名或图右侧的标签，可以单独突出这条线。点图内任一位置查最近的横坐标。也可以拖动滑块，或用方向键逐步查数。
2. 定陵这两小时都是缺测。顺义分别是 57 和 70。回到 23 点，两个标记落在同一点。末尾的引线分开了，实测位置保持不变。
3. 试试[另一道题](https://vince0120.github.io/campus-kit/lines/?example=lab)。方法 C 写着 93%，旁边还有 `@ 120`。第 160 步已经没有这次实验的记录，不能把 93% 当成第 160 步的分数。

![曲线直标的读数、图表检查和导出入口](../research/lines.png)

## 从自己的表出图

在「导入数据」中粘贴带表头的数据或打开 UTF-8 CSV、TSV、分号表格。点「选择列」，确认横轴、分组和要保留的系列。下面这张宽表可以直接试。

```csv
step,对照组,方法 B,方法 C
0,61%,63%,65%
20,72%,,74%
40,80%,81%,84%
60,84%,84%,
```

- **同一时刻多列**适合实验读数。方法 B 在第 20 步的格子为空，所以图上要断开。方法 C 最后一次读数是第 40 步的 84%。
- **每个点一行**适合 `step,tag,value`。行内空值、NA、N/A、NaN、null 或短横线会断开曲线。没列出某个横坐标时，只知道这组没提供那一行。若要显示漏测，请补一行且保持数值为空。
- **比较多次实验**可以同时选 2 至 12 份表，合计最多 12 MiB。先用[续跑曲线](https://vince0120.github.io/campus-kit/curve/)分别理清重启前后的记录并保存保留值 CSV，再选择共有指标。给每次实验起一个简短的名字。文件名不会自动进入图表。请确认每个文件的步数含义、指标单位和比例一致。

横轴支持数字或 YYYY-MM-DD，至少两个位置，同一曲线同一位置只能有一条记录。每图限 12 组、30,000 个位置记录，含空值。单张表最多 12 MiB、50,000 行数据、128 列和 160 万格。百分号保持一致。整组缺测时会提示，导出的表中仍保留该组。

## 怎样交给老师和同学

| 目的 | 做法 |
| --- | --- |
| 实验报告 | 按实际插图宽度选 85 或 170 mm。勾「黑白打印」检查线型。导出 SVG 可保留矢量文字。换电脑要核对字体和换行 |
| 课程汇报 | 选「汇报」和「同刻度分图」。六站示例可排成一页 16∶9。标签太长时画布会增高，可以缩短名称。PNG 按建议宽度每英寸 300 像素换算，插入后请手动设宽 |
| 和同学核对 | 「编辑文字」写明单位、来源和主要发现。导出「图文版 HTML」附上说明和逐组数据表。分享前检查是否包含敏感信息 |
| 过几天改图 | 导出「工程 JSON」，下次从「导入数据」打开。CSV 只保留所选组的长表。以公式符号开头的名称可能加保护前缀，准确恢复请用工程 |

处理在浏览器本地完成。临时高亮和读数光标不会写进图，导出会保留全部选中系列。要去掉某组，请在数据选择时取消勾选。长图可能无法导出 PNG，可用 SVG。图文版描述会列出首末值，作者仍要补充关键变化。

示例来自 Song Chen (2017), [Beijing Multi-Site Air Quality](https://doi.org/10.24432/C5RK5G), UCI，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。节选 2016-02-29 六个站点的 PM₂.₅，整理成宽表、译写站名并保留缺测。第二个训练例子为模拟数据。

## Line Labels

[Try six stations](https://vince0120.github.io/campus-kit/lines/?lang=en) · [Try four runs](https://vince0120.github.io/campus-kit/lines/?lang=en&example=lab) · [Study and scripts](../research/lines-study.md#reproduction)

[![Switch to black ink and read both stations at hour 19](../research/lines-demo-en.gif)](https://vince0120.github.io/campus-kit/lines/?lang=en)

Dingling and Shunyi both finish at 83. Switch to **Black ink** and **Panels**. At hours 19 and 20, Dingling has two missing readings. Shunyi has 57 and 70. Click a name to follow one series or use the arrow keys on the slider. In the second example, Method C ends at step 120. Its 93% has no corresponding observation at step 160.

1. Import a UTF-8 table or paste a header and rows. Map one column per line or one row per observation. Numeric x values and YYYY-MM-DD dates work. Mark missing values with a blank or NA. Omitted rows in long format have no inferred meaning.
2. To compare runs, pick 2–12 files with a common step heading and choose one metric. Check units, step definitions and scale. Use short aliases. Source file names stay out of the figure. Select up to 12 groups and 30,000 records, including explicit blanks.
3. Set the width and review the actual print size. Panels share x and y ranges. Labels move vertically and longer text can increase figure height. Markers can coincide and traces can cross. Check crowded figures in panels.
4. Save a vector SVG, a PNG sized for 300 pixels per inch at the indicated width, a local HTML page with a takeaway and tables, the selected CSV data or a reusable JSON project. Every selected group is included in the data exports. Highlights are temporary. Review any personal information before sharing.

The observed data are a six-station excerpt from [Song Chen, UCI, 2017](https://doi.org/10.24432/C5RK5G), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), reshaped with gaps intact. The training example is fictional.
