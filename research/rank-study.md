# 项目选题中，平均顺位相同就够了吗？

[在线试算](https://vince0120.github.io/campus-kit/rank/) · [操作指南](../guides/rank.md) · [Reproduction](#reproduction)

在 2014–15 学年的 51 份志愿里，两种分法都能让每个人拿到填过的题。按平均顺位优先，已分到的最差顺位为第 6。把最差顺位改善到第 5，要付出多大的代价？把所有人的顺位加起来，从 101 升到 111，平均值从 1.98 升到 2.18。同一位同学的结果也可能随同分取舍而改变。

## 八个学年分开算

使用格拉斯哥大学计算机科学学院的 [Project Bidding Data](https://preflib.github.io/PrefLib-Jekyll/dataset/00038)。每题一席，涉及同一导师的题目还要共用导师的上限。每个学年独立求解。表内每个三元组依次为 **顺位总和 / 最差顺位 / 第一志愿人数**，均只看分到题目的人。两种规则都先最大化分到的人数。最右两列是另做的截短试验，列出候补人数。

| 学年 | 人 | 题 | 已填项数 | 平均优先 | 末位优先 | 只留前二 | 只留第一 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2007–08 | 35 | 61 | 175 | 57 / 3 / 18 | 57 / 3 / 18 | 4 | 15 |
| 2008–09 | 37 | 56 | 185 | 54 / 3 / 23 | 54 / 3 / 23 | 3 | 10 |
| 2009–10 | 32 | 102 | 160 | 48 / 4 / 20 | 48 / 3 / 19 | 3 | 9 |
| 2010–11 | 34 | 63 | 170 | 50 / 3 / 23 | 50 / 3 / 23 | 4 | 9 |
| 2011–12 | 31 | 103 | 155 | 44 / 3 / 20 | 44 / 3 / 20 | 2 | 9 |
| 2012–13 | 38 | 133 | 190 | 58 / 4 / 23 | 59 / 3 / 22 | 4 | 12 |
| 2013–14 | 51 | 155 | 255 | 111 / 5 / 21 | 111 / 5 / 21 | 12 | 22 |
| 2014–15 | 51 | 147 | 304 | 101 / 6 / 25 | 111 / 5 / 24 | 10 | 19 |

- 按原始志愿，八届的 309 人都有解。2009–10 学年，两种规则的顺位总和同为 48，最差顺位仍可以改善。第一志愿人数只是此处所选解的统计量。顺位相同的情况下，其他解可能不同。
- 每人只留前两题时，共 42 人候补。只保留第一题时，共 105 人候补。截短只是在原表上删边，无法推断学生接到新的填报说明之后会选什么。
- 对 16 个有候补的对照逐个尝试把一项上限增加一席。只留前两题的 1,014 次试验中有 74 次可以多安排一人。只留第一题的 1,014 次试验中有 50 次有效。每次从同一原表开始，**不能把这些改善数加起来**。
- 以上是本工具在固定模型下重新计算的结果。校方当年的实际分配、学生是否满意以及是否符合具体课程的优先权规定均未知。

## 原始数据

数据由 David Manlove 提供给 PrefLib。读取[固定版本的 16 个文件](https://github.com/PrefLib/PrefLib-Data/tree/03f5a88df70668ea0ab30062562fd57bf721d360/datasets/00038%20-%20project)，仓库只发布程序和汇总结果。

1. 用 .soi 中的严格不完整顺序，按重复次数展开。项目编号通过表头的 ALTERNATIVE NAME 映射到从 0 起算的项目名，再与 .dat 的导师名额表对应。不把没填的题当成同意调剂。
2. 前两个学年没有导师上限。先核对 .dat 为一题一名、一对一的占位记录，再移除该层。保留它会错误地阻止单独增加题目的名额。之后六个学年保留导师层，包括上限为零的记录。
3. 单独限制每张票最多 2 项、最多 1 项，其他数据不变。重新按文件顺序给学生编号，复现编号固定为 2026。公开数据无并列志愿和空白答卷，另用合成输入检查。

**Data credit and required citation**

- Augustine Kwanashie, Robert W. Irving, David F. Manlove, and Colin T.S. Sng. [Profile-based optimal matchings in the Student/Project Allocation problem](https://arxiv.org/abs/1403.0751). International Workshop on Combinatorial Algorithms, IWOCA 2014.
- Nicholas Mattei and Toby Walsh. [PrefLib: A Library for Preferences](https://preflib.github.io/PrefLib-Jekyll/). ADT 2013.

这里分别优化顺位总和与最大顺位，和论文中按各档人数逐级比较的目标有所不同。

## 为什么可以给一个人看同等方案

[实现](../docs/rank/engine.js)只在浏览器内运行。普通分配可以从 [OR-Tools 的最小费用流示例](https://developers.google.com/optimization/flow/assignment_min_cost_flow)入手，剩余网络和割的概念见 [MIT 课程笔记](https://courses.csail.mit.edu/6.854/17/Notes/n7-flow.html)。

- **先安排尽可能多的人。** 从源点出发，每个填报者容量为 1，只能走到自己填过的题。题目按容量流向导师或终点，导师再按上限连到终点。所有容量均为整数。空白答卷不进入候补。每轮沿费用最低的增广路径送入一人，直到无路可走。用势和优先队列求最短路。
- **再比较顺位。** 相同人数下，最小平均顺位等价于最小总顺位。要优先改善最差顺位，可以限制最大允许顺位，二分查找仍能容纳相同人数的最小上界，用 Dinic 算法检查可行性。之后只在允许的边上最小化顺位总和。并列占一档。
- **把同分取舍放在最后。** 设 n 为人数，S 为 4096n + 1。每条志愿边的费用为顺位乘 (2n + 1)S，再加改动分乘 S 和 0 到 4095 的同分权重。试算中原题不变计 0，改题计 1，由候补转为有题计 2。此和与实际改变的人数只差新旧分配人数之差，给定总人数后是常量。没有旧名单时改动分为 0。按代号固定顺序，用复现编号初始化 xorshift32，取高 12 位。所有同分权重之和小于 S，全部次要代价也小于一个顺位的费用。编号不提供等概率抽签保证。
- **解释每个替代去向。** 固定人数和规则后，忽略改动分和同分权重，按顺位费用在剩余网络中重新计算势。最优流之间的差可分为环。最优性保证每条剩余边的约化费用非负，费用相同就只能用零费用环。若一条未用的志愿边约化费用为零，且两端在零费用边的同一强连通分量中，它能进入某个同等方案。沿回程路径构造完整方案，再核对人数、容量、顺位和。对转入候补，使用对应入口的反向边。不同人的替代方案要分别看。
- **找出名额限制。** 使用全部原始志愿构成的最大流。剩余网络里从源点可达的填报者有 L 人，从可达侧跨出去的题目和导师上限合计 K。由最小割，候补人数恰为 L − K。一项容量增加 1 可多安排一人的充要条件是边的起点从源点可达，终点仍能通往汇点。若题目和导师都满，有时须同时调整两项。也可询问可达侧的一名学生是否愿意增加一个能通往汇点的题目。本人同意后才能采用，不能由此推断偏好。

## Reproduction

Use a recent Node.js (22 or later) and Python 3.11 or 3.12 in a fresh environment. Run these commands from the repository root with Python assertions enabled.

~~~sh
node --test tests/rank.test.cjs
python -m pip install ortools==9.15.6755
python scripts/eval-rank.py ../preflib-38 --fetch --full
python scripts/eval-rank.py ../preflib-38 --full
~~~

The first Python run downloads missing files from the pinned source and checks the combined SHA-256 in year order, .dat before .soi. The second works offline. Omit --full for a faster check of the main objectives and returned assignments.

The [Node driver](../scripts/eval-rank.cjs) invokes the shipped solver and constructs **670** alternative assignments, one for each individual change offered across both policies and all 24 cases. The solver rechecks each whole assignment. The [Python program](../scripts/eval-rank.py) independently encodes one Boolean per listed choice and one wait option per voter. It uses CP-SAT with one worker, fixes the minimum wait count, then computes the two objective values. It requires a proven optimum for each minimization. A timeout or unknown answer fails the run.

| Choices retained | Cases | Waiting | Alternative assignments | CP checks of one outcome | CP tests of one higher cap | Helpful changes |
|---|---:|---:|---:|---:|---:|---:|
| All | 8 | 0 | 126 | 3,806 | 0 | 0 |
| First two | 8 | 42 | 218 | 1,854 | 1,014 | 74 |
| First only | 8 | 105 | 326 | 1,236 | 1,014 | 50 |

All **6,896** individual feasibility checks and **2,028** isolated capacity tests agreed. Each individual check fixes a single listed choice or wait state under the same optimal targets. The checks share the file reader and use an independent optimization model. They do not validate a school's policy. See also [exhaustive small instances](../tests/rank.test.cjs) for ties, simultaneous capacity edits, voluntary additions and minimum disruption, and [browser checks](../tests/rank.browser.cjs) for imports, privacy and offline use.
