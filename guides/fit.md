# 送印试摆

[在线使用](https://vince0120.github.io/campus-kit/fit/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-fit.html) · [全部工具](../README.md)

**246 毫米长的模型，能放进宽 220 毫米的平台吗？**

[![立体视图两端越界，点击俯视和试摆到 45°，两轴都在虚线内](../research/fit-demo.gif)](https://vince0120.github.io/campus-kit/fit/)

打开示例，点「俯视」和「试摆到 45°」。平台长宽各 220 mm，四周各留 5 mm，可用区域是 210 × 210 mm。九槽理线梳原长 246 mm。斜放后外包尺寸约 200.8 × 200.8 × 9 mm，模型本身没缩小。X 和 Y 各剩 9.2 mm，居中时每侧在虚线内还剩约 4.6 mm。

## 换成你的课程模型

1. 选择或拖入一个 STL。文件留在浏览器里，不用账号。支持标准逐行 ASCII 和无附加尾部数据的二进制 STL，最多 24 MiB、16 万个三角面。多个零件一起移动。
2. 核对模型的原单位。STL 没有单位字段。若知道原始姿态下最长外包尺寸的实际长度，用「按已知长度换算」输入毫米数。比如原始尺寸为 12 × 4 × 2，实际最长边为 120 mm，确认后会变成 120 × 40 × 20 mm。
3. 填入设备可用宽、深、限高及四周留边。示例使用矩形区域，不含夹具、禁印区、支撑和裙边。圆形及异形平台需要另查。
4. 拖动和方向键只改变视角。换底面可选六个朝向，也可以按「点选底面」再点外侧平面。若平面两边都有模型，页面会提示另选。用滑杆、精确角度或「试摆」实际转动模型。
5. 核对余量，另存二进制 STL。下载前必须确认单位。副本保留面片次序，按毫米数值写坐标，水平居中，最低点放到 Z = 0，重算法向。不会保留颜色、分组、头信息。副本在写出后会回读，复核顶点和边的统计。原件不变。
6. 用实验室的切片软件重新确认实际尺寸、方向、支撑、壁厚、耗材和时间。可以下载「送印清单」随身核对。清单省去文件名和三维数据，包含尺寸等信息，分享前请检查。

![送印试摆](../research/fit.png)

## 怎样读网格检查

换到「少一个面的小盒」示例。开口周围有 4 条边各自只有一个相邻三角面。高亮线段会透过网格显示，最多 10,000 条。这里按坐标完全相同的顶点认定共边，缝隙不会自动焊合。每条边相邻面数、绕向、重叠三角面、退化三角面和按共边计算的连通片分别报告。几何体积只用于未标出这些异常的单片封闭模型，不能直接换算为实际耗材。

推荐角度在**当前底面**下尽量降低长、宽中较紧张的那一项相对占用，高度单独检查。没有自动选择支撑最少的姿态，也没有检查所有接触、自相交或模型强度。极多重叠面会触发有提示的抽样预览，暂停点选。尺寸与导出仍处理所有顶点。显示「尺寸可放下」只说明外包尺寸通过了你输入的限制。

[实现与验证](../research/README.md) · [独立校验脚本](../scripts/eval-fit.py) · [演示录制脚本](../scripts/preview-fit.cjs)

## Bed Fit

[Open in English](https://vince0120.github.io/campus-kit/fit/?lang=en) · [Offline HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-fit.html)

[![Turn the 246 mm cable comb by 45 degrees and check the remaining clearance on each axis](../research/fit-demo-en.gif)](https://vince0120.github.io/campus-kit/fit/?lang=en)

Choose **Top view** and **Try 45°**. The original 246 mm part fits a usable 210 × 210 mm square at full scale. Drag to orbit. Use the slider or edit the angle to rotate the part itself.

For your own STL, verify the source unit and replace the example bed limits. The four margins are equal. Choose an axis or tap a flat supporting face. The suggested turn minimizes the larger fraction of width or depth used on this base. Check height separately. Try the open box to see four boundary edges. A sampled preview keeps the complete geometry for calculations and export.

A saved binary copy uses mm values and is centered horizontally with its lowest point at zero. Colors and groups are dropped. This tool does not repair meshes, generate machine instructions or guarantee printability. Inspect the result, supports, material and time in your lab’s slicer.
