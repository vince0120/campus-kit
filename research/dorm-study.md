# 箱子明明比门窄，为什么还进不去？

[试试宿舍挑战](https://vince0120.github.io/campus-kit/dorm/?challenge=1) · [直接摆一间房](https://vince0120.github.io/campus-kit/dorm/) · [English](https://vince0120.github.io/campus-kit/dorm/?lang=en)

## 从宿舍物品清单到移动路线

[GitHub 日榜快照](trending-2026-12-29.md)第 7 位的 [Google OR-Tools](https://github.com/google/or-tools) 引出了带约束的物件摆放问题。[vernacular #1391](https://github.com/drmrd/vernacular/issues/1391) 讨论家具与门扇扫过的区域，[mutinybim #2304](https://github.com/permitzip/mutinybim/issues/2304) 提到已经打开的门板仍会占空间。这是两个项目的设计讨论，不能据此推断问题有多普遍。

[学勤书院学生宿舍介绍](https://diligentia.cuhk.edu.cn/page/958)给出了两类房型的家具数据，并区分床内径和外径。示例选用其中一组床架、书桌、衣柜与椅子的外部平面尺寸，按需要旋转。房间宽深、门、柜前空地、收纳箱、行李、余量与摆放位置均为自拟。示例不对应具体寝室，也不表示学校允许移动任何一件家具。不同学校的布置差异很大，另可对照 [Iowa 的家具说明](https://housing.uiowa.edu/liveoncampus/room-furnishings)和 [South Dakota State 的房型清单](https://www.sdstate.edu/housing-residential-life/room-furniture-dimensions)。

## 自拟双人间

房间 320 × 420 cm。门洞 90 cm，门板厚 4 cm。床 B 左沿 X 为 230 cm，收纳箱最右侧 X 为 180 cm。地上只剩 50 cm。行李箱 54 × 32 cm，外加每侧 2 cm 的余量，所需横向宽度为 58 cm。

| 保持其余条件 | 可通过的最大横向宽度 | 原朝向的 54 cm 箱子 | 箱子中心路线长度 |
| --- | --- | --- | --- |
| 原摆法 | 46 cm | 过不去 | — |
| 收纳箱左移 7 cm | 53 cm | 过不去 | — |
| 收纳箱左移 8 cm | 54 cm | 刚好通过 | 427 cm |
| 收纳箱左移 9 cm | 55 cm | 可以通过 | 425 cm |

另一种选择是在门外转向。此时行李占地为 32 × 54 cm。同一终点下，给定纵深 54 cm 时能容纳的最大横向宽度为 39 cm，路线为 410 cm。改变其中一边会影响另一边的上限，不能只看图上最窄的缝。

## 怎么计算

1. 家具外框为轴对齐矩形。内开门检查门扇转过的四分之一圆与全开门板。矩形进入扇区所在象限后，用到门轴的最近距离检查圆弧。碰到边界未跨入算相切，柜前留空区彼此可以重叠。门开启后行李可暂时经过这些空地。
2. 行李保持固定朝向。把每件家具和打开的门板分别向左右、上下扩展行李半宽和半深，另加每侧余量。房间外墙向内收同样的量。剩余区域就是行李中心能走的地方。门外走廊假定足够宽，先垂直门槛直进，箱子连同留边完全进入后再横移。
3. 收集目标、门口允许区间、外墙和所有扩展矩形的边界坐标。相邻坐标之间若没有障碍边界，区间内的占用状态相同。分别检查端点与区间内部，保留恰能通过的线段与角点。图的起点可在门口平移选择。带方向的最短路优先选择移动距离更短的路线，等长时偏好更少的转弯。
4. 对平行门口的一边做整数二分，另一边、目标与留边不变。能过的尺寸缩小后仍能过。上限为零表示正整数尺寸中没有可行解。布局本身有冲突时先处理冲突。
5. 对当前过不去的情况，依次临时拿掉单件，检查能否恢复通路。只对其中未锁定的物件沿四个轴向每次多试 1 cm，最多 100 cm。整个移动扫过的矩形不能穿越家具、门扇或墙。最终位置还要满足柜前留空。页面给出靠前的几种建议，未覆盖斜移、同时移动多件或需要旋转的情况。

## 独立核对

[参考脚本](../scripts/eval-dorm.py)用另一套坐标。先通过转置或镜像将门统一到下墙，用含余量的箱子左上角表示位置。为房内每个半厘米位置建立布尔数组，按遮挡切除不可用的格点，再以四邻接连通性和 SciPy 稀疏图最短路检查通过性和距离。所有输入为整数厘米，因此轴对齐的关键中心位置都恰好落在半厘米的网格上。网格法只作测试，网页直接处理边界和邻接区间。

- 固定种子产生 640 个小型几何场景，覆盖四壁、两种铰链朝向、内外开门、不同门厚和余量。随机几何用来检验边界条件，不能代表真实房型比例。
- 另测示例、收纳箱左移 1 至 10 cm、行李转向，共 12 个对照。
- 共核对 652 个最大通过尺寸及路线判定。其中 179 个能通过，473 个不能通过。每条可行路线的长度都与独立计算一致，并逐段核对 416 段扫过的区域没有穿过物件或打开的门板。示例 7 cm 和 8 cm 的分界与手算相符。
- [单元测试](../tests/dorm.test.cjs)另测相切、门板、柜前区域、锁定与精确拐点。[浏览器测试](../tests/dorm.browser.cjs)实际发送触屏事件并重新打开 JSON，检查两种语言、方案比较、分享边界及导出文件。

在有 Node、Python、NumPy、SciPy 和 Playwright 的环境运行。独立计算实测 NumPy 2.1.3、SciPy 1.15.3。

```sh
python scripts/eval-dorm.py
node --test tests/dorm.test.cjs
node scripts/offline.cjs
node tests/dorm.browser.cjs
```

这里只检查箱子与矩形障碍物在平面上的几何关系。不会推断搬运人员站位、门外空间、物件倾斜、障碍物高度、结构承重、疏散或无障碍条件。请按现场实际尺寸与管理规定判断。

## English summary

The built-in room is fictional. Selected furniture footprints come from the Diligentia College inventory linked above. The suitcase travels straight through the doorway and then slides along the room axes without turning. It may cross a temporarily empty access zone. The open door leaf stays in the way.

An independent half-centimetre lattice oracle checks 640 seeded geometry cases and 12 move-in variants. The largest permitted dimension and shortest distances agree in all 652 cases. The test also checks the swept footprint along each route segment. This is a 2D planning aid. It does not evaluate human or emergency access.
