# 讨论换组

[在线使用](https://vince0120.github.io/campus-kit/mix/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-mix.html) · [全部工具](../README.md)

[试试 32 人、10 轮](https://vince0120.github.io/campus-kit/mix/#class=32-8-10) · [English demo](https://vince0120.github.io/campus-kit/mix/?lang=en#class=32-8-10)

同一门课连续上五周，每周四人一组。如果班里有 16 人，正好可以让每两人遇到一次。默认示例已经排好，点任意代号就能查看这位同学的五轮路线和 15 位搭档。

![讨论换组](../research/mix.png)

## 一堂课怎么用

1. **课前排组**。点「录入名单」，每行粘贴一个不重复的短代号，或按人数自动编号。填组数与轮数。可以添加需要分开的同学和已知缺席，不需要写原因。4 至 120 人，最多 16 轮，每组 2 至 10 人。各组人数最多相差一人，缺席较多时会自动少排几组，尽量保留原组号。少于两人会提示无法安排。
2. **核对搭档**。看右边的图，横纵轴都按输入顺序。轻触交叉格看两人在哪几轮同组。「逐人核对」可按搭档最少或重复最多排序。全程缺席的人保留在表中，右侧搭档数范围只统计到课过的人。
3. **上课公布**。点「投屏」仅展示当轮到场代号与组号。左右方向键切换轮次，组数较多时用 Page Up / Page Down 翻页。也可复制这一轮的文字发给同学。完成一轮就点「完成本轮」，之后重抽保留前面所有已锁定分组。
4. **临时变动**。某人请假或回来时点「到课调整」。先看还要谁换组、会多几次重复，再确认。只改选中的轮次。例如 32 人分 8 组时少一人，原组变成三人，其他人都能留在原组。若最小改动会违反分开要求，可以另选「尝试只重排本轮」。手动换组时依次点两组的同学，确认前能看到重复次数的变化。
5. **带走结果**。「打印 / 导出」的个人卡只含本人的代号和各轮组号。选 A4 纵向，100% 缩放，无边距，关闭页眉页脚，每页 10 人。CSV 是全班组号表，空白表示缺席。需要以后继续调整，保存私人 JSON，下次读取。**JSON 含完整名单、缺席和分开要求，请勿公开分享**。网页不保存名单，刷新前请先下载。示例分享链接只打开固定的 32 人样例。

## 怎样读“最少”

A 与 B 同组三次，计一对新搭档和两次重复。第一目标是让全班总重复次数尽量少。相同分数下依次减少高频重遇、减少重复集中在个别人身上的情况、让不同人数的组带来的搭档机会更均衡。算法只看代号、出勤和分开要求，不判断成绩、性格或其他个人特征。

已完成的轮次先固定。剩余的搭档机会数减掉尚未见面且能同时到场的可选搭档对数，给出一项下限。还会按每个人至少需要几位搭档，以及两轮分组的交叉格中至少有多少人会重复碰面，计算另外两项下限。三个下限可能在数同一次重复，因此取最大值，再加已经发生的重复。只有达到下限或穷举证实才标注总重复最少。若提示「尚未证实最优」，可继续搜索。重抽允许变差，继续减少重复只接受改进。

## 32 人为何能排 10 轮

每轮新增三个搭档，十轮会遇见 30 人。第十一轮会需要 33 个新搭档，总共只有 31 人可选。十轮是上限。这个例子属于 [Social Golfer 问题](https://www.csplib.org/Problems/prob010/)。参考 [Ed Pegg Jr. 介绍的互补分组思路](https://www.mathpuzzle.com/MAA/54-Golf%20Tournaments/mathgames_08_14_07.html)，这里从 16 个座位的五轮排法出发，再生成一份没有共同三人组的重标号排法。每个座位分成两个副本，成对的组使用互补副本。同一对基础座位的两次相遇，一次选同侧副本，一次选异侧副本。这样每两人至多碰面一次。程序会重新计数，不能把这个结论直接套到有其他限制的班级。

[座位布局生成器](../scripts/mix-designs.cjs) · [求解器](../docs/mix/scheduler.js) · [独立复核](../scripts/eval-mix.py) · [调研记录](../research/README.md)

## English quick start

Use **Set up groups** to paste one unique alias per line. Pick the number of groups and rounds, then add any keep-apart pairs or planned absences. Use **By person** to inspect partners. Choose a name for an individual route, or two names in different groups to preview a swap. **Mark done** locks the completed prefix. **Attendance** changes just one round and previews who else would move. Arrow keys switch rounds in **Present**. Page Up and Page Down switch group pages.

Print individual slips on A4 portrait, 100% scale, no margins or headers. CSV contains every alias and route. The editable JSON includes private attendance and separation rules. Keep it private. Save before refreshing. A repeat means a meeting after the first for the same pair. Only exhaustive search or a matching lower bound certifies the minimum repeat count.
