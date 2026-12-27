# 实验不确定度

[在线使用](https://vince0120.github.io/campus-kit/uncertainty/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-uncertainty.html) · [全部工具](../README.md)

[English demo](https://vince0120.github.io/campus-kit/uncertainty/?lang=en#example=ruler) · [实验报告工具单](https://vince0120.github.io/campus-kit/#kit=motion,uncertainty,pair,cite,bind)

## 先看一把尺子

用同一把尺读起点和终点，再算距离。如果整把尺的零点都偏移 0.20 mm，两个位置会同时移动，距离不变。两次独立读数的波动仍然存在。打开[同尺测距](https://vince0120.github.io/campus-kit/uncertainty/#example=ruler)，把共享来源 Zero 的第二格从 0.20 改为 0，再试试 −0.20，比较同向、单边、反向三种情况。

![同尺测距的方差贡献图](../research/uncertainty-ruler.svg)

示例中 Zero 指对零点修正仍存在的不确定度。已知偏差应先修正。假设同一影响以相同大小和方向改变两个位置，灵敏度分别为 −1 和 +1，它们对距离的净影响为 0。

## 输入自己的数据

1. 点「粘贴表格」，粘贴 Excel 数据或打开 UTF-8 CSV、TSV。第一行写变量名，可以在方括号里写单位。只接受数字，使用小数点，不要混入千位分隔符、空白格、日期或注释。支持最多 10 个输入，每列 1000 次读数。
2. 如果各列同轮测得，保留试次顺序并勾选配对。只有一部分列需要配对时，导入后在各行设置同一个组。每组至少两列，两次以上试验，长度一致。不同组按不相关处理。不成对的输入可在编辑器中分别填写不同长度的数据。
3. 每个变量在设置里可以加一个独立分量。可填已知标准不确定度、均匀分布半宽 a、数显步长 Δ 或带包含因子的扩展不确定度。分别使用 u、a/√3、Δ/√12 和 U/k。数显步长假定均匀舍入。这些分量作用于均值，不额外除以 √n。请避免与读数散布重复计入。
4. 添加共享来源时，假设该来源增加一个标准差，分别填写各变量改变多少。减小填负数，没有影响填 0，单位随输入。每行表示一个来源，最多 6 行，行间视为独立。
5. 每个结果用自己的表达式引用输入，最多 6 个结果。区分大小写，乘号要写出来。支持四则、整数次幂、pi、sqrt、abs、sin、cos、tan、exp、ln、log、log10。可写 mm、g/cm^3、m/s^2、mA、Ω、deg。输出单位留空时用 SI，公式与单位量纲不匹配会提示。只检查量纲，不能判断量的物理含义。
6. 在结果卡片切换输出。底部「查看推导」给出各块的代入值。可导出文字、CSV 和所选结果的 SVG。保存的 JSON 副本包含原始读数、公式和设置，可重新打开。刷新前请保存。分享原始例题的链接不含自己的改动。

可直接粘贴一个小例子。将公式改为 `pi*(d/2)^2*h`，结果单位填 `cm^3`。

```csv
d[mm],h[mm]
24.6,52.1
24.7,52.0
24.5,52.2
```

## 怎么读图

- 每列使用算术均值。单个数无法估计重复性，未提供其他分量时按常量处理。假设试次独立，配对列允许同轮相关。
- 结果的 ± 项是合成标准不确定度 u，显示两位有效数字。另列 U = k u。请按课程要求选择 k，[k = 2 需要额外条件才能解释为约 95% 覆盖](https://physics.nist.gov/cuu/Uncertainty/coverage.html)。
- 同组观测作为一个方差块，每个共享来源也合成一次。占比是各块方差除以总方差。去掉输入之间的相关性可用作对照，不能自动断定哪个假设正确。「重复次数翻倍」只将重复测量的均值协方差减半，其余项不变，是规划试算。
- [一阶失效例题](https://vince0120.github.io/campus-kit/uncertainty/#example=curve)展示 x 在零附近变化时 x² 的局部斜率为零。此时一阶 u 为零，不能据此断言输出恒定。曲率告警是启发式检查。遇到大相对波动、明显非线性、接近奇点或警告，请重新检查模型和课程方法。
- [单摆测 g](https://vince0120.github.io/campus-kit/uncertainty/#example=pendulum)中的 t 是 N 次完整振动的总时长，N 按准确计数处理。[圆柱密度](https://vince0120.github.io/campus-kit/uncertainty/#example=density)演示同一游标卡尺的共同影响。[电路例题](https://vince0120.github.io/campus-kit/uncertainty/#example=gum)用 [JCGM 100:2008 表 H.2](https://www.bipm.org/documents/20126/2071204/JCGM_100_2008_E.pdf/cb0ef43f-baa5-11cf-3f85-4dcd86f77bd6#page=98)的五轮读数。见[算法复核](../research/README.md#26--实验不确定度)。
- 这是教学工具。请勿直接用于检定、认证或需要专业不确定度评定的场合。分享前检查来源名称和汇总，单次读数的均值仍为原读数。

![实验不确定度](../research/uncertainty.png)
