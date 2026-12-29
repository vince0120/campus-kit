# 宿舍试摆

[在线使用](https://vince0120.github.io/campus-kit/dorm/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-dorm.html) · [全部工具](../README.md)

**门宽 90 厘米，54 厘米宽的行李箱卡在哪里？** [先猜要挪多少](https://vince0120.github.io/campus-kit/dorm/?challenge=1)，或[直接试摆](https://vince0120.github.io/campus-kit/dorm/)。

[![行李通过床与收纳箱之间的窄口，比较两种走法](../research/dorm-demo.gif)](https://vince0120.github.io/campus-kit/dorm/)

## 试两种走法

- 保持行李朝向。选「收纳箱 · 往左挪 8 cm」，先点「试走」。在窄口暂停，箱子两侧各留 2 厘米。采纳后可用「与初始摆法对照」查看前后的区别。
- 还原示例。选「进门前把箱子转 90°」。现在 32 厘米的一边平行于门口，行李可以保持这个朝向一路平移到床边，不用挪家具。

## 给自己的房间试摆

1. 先点「新建房间」。量净宽、净深、门洞、门板厚度和门的位置。横墙从左量，竖墙从上量。可选内开、外开和门轴位置。输入整数厘米。
2. 添加床架、书桌和衣柜。用物件的外沿尺寸。上床下桌的占地有重叠时，按合起来的落地外框来表示。固定的物品请锁定。可放最多 26 件物品。
3. 留空区可用来表示开柜、拉抽屉所需的前方空间。蓝色斜纹之间可以重叠，但其他物件不能压上去。内开门用虚线弧显示，实线门板表示打开后的占地。
4. 从房间左上角开始量 X 和 Y，向右和向下为正。拖动物件或用方向键微调，按住 Shift 每次挪 10 厘米。若拖到冲突位置，松手会回到原处。家具按左上角定位，行李终点按中心定位。
5. 点「修改尺寸」，填行李轮廓与希望每侧保留的空间。再点「点选终点」。查看路程、转弯和最大可通过尺寸。小屏幕上点平面图下的提示可跳到结果。
6. 「保存方案」里的 JSON 可下次打开继续编辑。PNG 和 SVG 适合拿给室友讨论，路线 CSV 记录每个转弯的坐标与累计距离。图片包含摆放和可见名称，分享前请检查。分享挑战只发送公开示例的网址。

[完整截图](../research/dorm.png) · [宿舍入住工具单](https://vince0120.github.io/campus-kit/#kit=dorm,meter,rota,share,shuttle) · [尺寸来源与计算验证](../research/dorm-study.md)

## 结果怎么理解

- 只考虑一个矩形房间、一扇门和与墙平行的矩形物件。箱子沿垂直门槛的方向直进，完全进门后可横移或纵移，不在屋内旋转。宽度上限只改变平行门口的那一边。
- 柜前空地可以临时经过。物件边界相切视为刚好容纳。实际环境建议手动填入测量余量。
- 挪动建议只检查一件未锁定物品沿单个方向直移，每厘米试一次，最多 100 厘米。没有建议时仍可以手动比较其他摆法。
- 示例房间是虚构的。请现场复量并遵守宿舍管理规定。工具不评估人的站位、门外空间、搬运与疏散安全。

## Dorm Layout

[Try the move-in challenge](https://vince0120.github.io/campus-kit/dorm/?lang=en&challenge=1) · [Room editor](https://vince0120.github.io/campus-kit/dorm/?lang=en) · [Offline HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-dorm.html) · [Move-in kit](https://vince0120.github.io/campus-kit/?lang=en#kit=dorm,meter,rota,share,shuttle)

A suitcase fits through the doorway but gets stuck by the bed. Try shifting the trunk 8 cm left. Scrub through the path, apply the change and compare layouts. Then undo and turn the suitcase before entering instead.

![Trace both luggage routes in the example room](../research/dorm-demo-en.gif)

- Enter the room, opening and door swing in whole cm. Add items using their outer footprint. Lock fixed items. Reserve space in front of drawers.
- X runs right and Y down from the top left. Furniture uses its upper-left corner. The luggage target is its centre. Drag an unlocked item, use arrow keys, or enter exact coordinates.
- The bag enters straight, then slides along the room axes without turning. The width limit changes only the side parallel to the doorway. Suggestions try straight shifts of one unlocked item up to 100 cm. Check other arrangements manually.
- Save JSON to resume. Download a PNG, SVG or route CSV to compare options. Labels can contain private information. Share only the public challenge if you want to leave your layout out.

The room is fictional. This 2D geometric check does not assess outside space, manual handling, human access or evacuation. Follow your residence rules. [Reference data and checks](../research/dorm-study.md)
