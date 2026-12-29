# 标定反算

[在线使用](https://vince0120.github.io/campus-kit/calibrate/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-calibrate.html) · [全部工具](../README.md)

## 236 mV 对应多大位移？

一次位移实验在 0、2、4、6、8、10 mm 各测 3 次。给定新的 235、238、235 mV，先用 18 次标定读数拟合电压随位移的变化，再用 236 mV 反求位移。模拟例子给出约 **5.025 mm**，单次 95% 区间约 **4.962 至 5.088 mm**。点「查看反算步骤」还能对照只测一次时区间有多宽。

[试试高 R² 陷阱](https://vince0120.github.io/campus-kit/calibrate/#curve) · [对比往返行程](https://vince0120.github.io/campus-kit/calibrate/#sweeps) · [实验报告工具单](https://vince0120.github.io/campus-kit/#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind)

![标定反算](../research/calibrate.png)

## 换成自己的表

1. 打开「导入与编辑」→「导入标定数据」。可粘贴逗号或制表符分隔的文本，也可读取 UTF-8 CSV、TSV、TXT 或普通 XLSX。工作簿只选一张表。若有题头，选择从哪一行开始。
2. 将已知标准值指定为 x，仪器示值指定为 y。重复测量可以同一行并排列出，也可以每行一个读数。默认每个读数等权。方向、通道或批次填在可选的 series 列，逐组拟合。忽略分组列会合并各行，请核对列选择。改单位标签不会自动换算。
3. 检查表头、原行号、隐藏区域与空值。公式只读缓存。若有缓存缺失或单元格报错，请粘贴核实过的值。空读数可在确认后跳过，一行至少需要一个读数。合并单元格不向下填充。来自[图上取数](plot.md)的坐标含像素误差，作探索用。
4. 点「输入读数」试一组，或导入整个待测表。**相同编号按同一样本合并**。同一样本的多次读数须来自一致条件。独立核查值 ref 可省略，不参与拟合。导入新的标定默认清除模拟样本。切换标定组会把所选直线用于整张待测表。
5. 检查同点均值、残差和逐行核对表。点击图表或拖动滑块看各标准值。短横线表示同一点重复测量的平均残差。若有两条行程，页面比较相同 x 的平均 y，借此检查滞后。差值按第二组减第一组计算。缺少对应值的点另计，不插值。

可直接粘贴这两段试一试。示例数据均为模拟值。

~~~csv
x,y1,y2,y3
0,28,23,26
2,106,111,108
4,194,193,191
6,279,275,276
8,361,363,358
10,444,448,445
~~~

~~~csv
id,y1,y2,y3,ref
A,235,238,235,
B,317,322,319,7
~~~

## 怎样解读

- 带截距的普通最小二乘回归拟合 y = a + bx。把独立样本的 m 次读数均值代回去，解出 x。标准点被当作已知。把坐标交换后再回归会改变误差假设。
- 假设读数误差独立、正态且方差一致，测量条件稳定。区间来自新样本均值的逐点 t 预测带反演。m 较大时新读数自身的噪声减小，标定线仍有误差。区间分别针对一次新样本，不承诺全表同时覆盖，也不含参考标准、漂移或其他系统因素。需要另查误差来源时可用[实验不确定度](uncertainty.md)整理。
- 当 k 个不同标准值覆盖 n 次读数且 k ≥ 3、n > k 时，可用组内重复波动作为纯误差，检验均值偏离直线的程度。p < 0.05 会暂停报告区间。较大的 p 值不保证线性成立。没有独立重复或仅有两档标准值时，仍要结合实验设计判断。单次区间的名义覆盖率依赖模型和采样过程，不能直接套用于筛选后的数据。
- 若斜率无法与零区分，反算集合可能无界。无可分辨的残差或纯误差时，请检查是否取整或只留了计算值。点估计超出标定范围时只作排查，跨出端点的区间则完整展示并提示。任何一行都不会被当作离群值自动删除。
- 每张表至多 12,000 次读数，最多 12 个标定组、500 个样本和 50 列。文本文件限 4 MiB，普通工作簿限 24 MiB、每张工作表 10,000 行，解压后另有限额。请使用点号小数。极小数值和极大基线请先换单位或减去已知固定量。

## 保存与分享

反算 CSV 含当前组的全部样本和核查结果，标定 CSV 含每组读数、原行列、残差和杠杆值。Markdown 总结当前曲线与同点比较。SVG 和打印版使用当前样本。编辑展开表后单元格地址对应新表。JSON 存档包含数值和编号，可重新计算。页面关闭后不会自动保存，请自行保管导出文件。复制工具网址不会分享读数。

## Calibration Lab

[Open the English demo](https://vince0120.github.io/campus-kit/calibrate/?lang=en) · [High R² trap](https://vince0120.github.io/campus-kit/calibrate/?lang=en#curve) · [Compare sweeps](https://vince0120.github.io/campus-kit/calibrate/?lang=en#sweeps)

Paste either example above. Import known x and observed y first. Multiple y columns and repeated rows both work. Use series to fit sweeps separately. Add new readings by ID. A known x in ref is only used to check the estimate. Select a matching series before interpreting results.

The tool inverts the pointwise t prediction band for a mean of m fresh readings. It assumes known standards, a stable linear relationship and independent normal errors with equal variance. Each interval applies to a single new sample. Inspect the residuals and the lack-of-fit test before drawing conclusions. Extrapolation and unreliable inversions are flagged. Use for coursework only. Save the JSON to resume locally.
