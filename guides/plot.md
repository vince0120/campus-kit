# 图上取数

[在线使用](https://vince0120.github.io/campus-kit/plot/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-plot.html) · [全部工具](../README.md)

[Try Plot Reader in English](https://vince0120.github.io/campus-kit/plot/?lang=en) · [调研和验证](../research/README.md)

![在斜拍坐标系中读出信号示例的第二个点和两端数值](../research/plot.png)

## 先试两次

1. 选中示例的 2 号点。横轴 4 s，纵轴 74 mV。下界 67，上界 79，负向差 7，正向差 5。图中没有给出误差棒的统计定义，保留「图注未说明」。
2. 打开「取色」。示例默认取橙色 B 线。检查蓝点，再勾选「略过首尾两列」。在图像左右边界，曲线的笔画可能被截短。点「加入这些点」会一起加入 39 行。撤销一次可移除整批。

## 打开你的图

支持粘贴、拖入和选择静态 PNG、JPEG 或 WebP。每张不超过 24 MiB、3,600 万像素，单边不超过 12,288 像素。按图片方向显示，大图等比缩至长边 4,096 像素、总像素 800 万以内。处理后每边至少 32 像素。透明像素按白底处理。

- **标定**。按左上、右上、右下、左下选择四个网格交点，确保它们在原图上构成同一个坐标矩形。可选内部网格，不要求坐标从 0 开始。分别填左、右、下、上四个刻度原值。两轴都可反向，正数轴可选对数。辅助线为分成十份的参考线。按住鼠标或手指有放大镜，方向键移动一个工作像素，Shift 加方向键移动十个。
- **验点**。找另一个清楚的交点，填已知数值，再点图。查看实心标记和预测圆圈之间的像素间距。红色提醒线为 2 像素，适不适用取决于图的分辨率。验点不参与拟合。
- **取点**。先填系列名，再点中心，随后选上端或下端。只看到一端就只记录这一端。末端投到穿过中心的同一条纵线上，点击偏离该线时可看吸附距离。重新标定会根据已有点击重算。反向轴上端可能对应更小的数。
- **取色**。逐列扫描颜色。容差表示每个 RGB 通道允许的差，线宽按该列的像素长度判断。只取一个连续窄色段的中点，跳过没有匹配、多段、过宽和被上下边界截断的列。对数轴沿对数刻度等距。同色图例或交叉线仍可能被当作曲线，请核对每个蓝点。取样点用于近似曲线，不代表原作者的观测点。
- **适用范围**。适合平面直角坐标图。曲页、径向畸变、断轴、极坐标、堆叠图内隐基线和横向误差棒需要其他处理。一个图最多 1,000 个点，8 个验点。

## 两个人独立读图

两人分别从**相同的原图文件**开始，约好系列名，独立标定和读数。各自保留一份导出的 JSON。A 点击「双人核对」并选择 B 的记录。工具会先核对原图文件指纹和工作尺寸，两个记录不会互相覆盖。

- 仅同系列、互相都只有一个候选的点配对。匹配半径按工作像素计，默认 6，可选 1 至 80。歧义和未配对项会分别列出。点击 A 的编号返回原图查看。
- 「点击距离」直接比较中心位置。「标定偏差」把 B 的读数投到 A 网格后，与 B 原来的点击位置比较。后者有方向性。无有效投影时提示超范围。
- 差异 CSV 以 B 减 A。检查单位、刻度、误差棒定义和遗漏端点后再解释，不自动合并或取均值。两人可能读错同一个刻度，仅凭数值一致也无法证明正确。

## 保存与复现

「导出数据」里可记出处、图号、单位和全图统一的误差棒含义。CSV 中上下界是绝对坐标，正负差是到中心的距离。空端点留空。以截图工作区左上为原点记录像素位置。固定标定，将中心点击在每轴 ±1 工作像素的方框内移动，取仍在网格内的读数极值。这个范围只描述点选灵敏度，不包含校准误差，也不能当成置信区间。

刷新前保存 JSON。文件包含文字、图片指纹、标定、验点和点位，不含图片像素。恢复时请先打开完全相同的原图，再点「载入记录」。更改文件编码或元数据会改变指纹。标注 PNG 会包含完整画面。请遵守原图的使用许可，写明来源与取数方式，有可用的原始数据时优先使用。

## English quick start

Open a single flat plot. Pick four known grid corners clockwise from the upper left and enter actual tick values. Check a different intersection before measuring. On **Points**, pick a center and either or both vertical bar tips. **Trace** proposes samples along a single colored curve. Inspect the marks and consider skipping the outer columns. The displayed 1 px range measures sensitivity to point placement with fixed calibration.

Use **Export** to save source notes, CSV, a marked PNG or a record without the original pixels. Reopen the exact same source file before loading a record. For independent extraction, compare your partner’s JSON via **Compare**. Only mutually unique nearby points in the same series are paired. Click distance and calibration disagreement are separate. Differences are B minus A. Keep both readings, check units and resolve disagreements by inspecting the source.
