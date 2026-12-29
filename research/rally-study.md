# 两块场地不同步，怎样换搭档又少插队？

[试排一场](https://vince0120.github.io/campus-kit/rally/) · [操作与动图](../guides/rally.md) · [English summary](#what-was-checked)

## 先看现实中的队伍

[12 月 29 日的 GitHub Trending 周榜记录](trending-2026-12-29-night.md)里，[google/or-tools](https://github.com/google/or-tools) 位列第 17。它的[体育排程示例](https://github.com/google/or-tools/blob/stable/examples/contrib/sports_schedule_sat.py)展示了怎样把赛程限制写成约束。大学社团有个不同的条件，下一块空场在什么时候出现，要等上一局打完才知道。

- [华盛顿大学羽毛球社](https://students.washington.edu/bmtclub/)让球友在轮换板上登记候场。[Middlebury 的开放练习](https://www.middlebury.edu/events/index.php/event/midd-badminton-club-open-practice)提到把公用球拍交给上一轮没打或等候的同学。
- [Badminque #12](https://github.com/kidomarcostelo/badminque/issues/12)列出了各场结束时间不同、搭档重复和现场网络不稳的问题。这里把它当需求线索，没有采用其中的效果估计。
- 已有 [CBC Board System](https://github.com/l2lam/CBC-Board-System) 和 [QueueC](https://github.com/jovenpaoloangeles/QueueC) 等社团管理工具。双打叫场选择让一个组织者用一台设备，现场只决定下一场。它可以保存成单个 HTML，不依赖 OR-Tools、后端或参赛者账号。

## 谁可以先上

**严格排队**固定前四人，只有三种分队方法。**多换搭档**固定前两人，从第 3 至第 6 位选两人，最多有 6 × 3 = 18 种方案。队伍只有四五人时按实际人数枚举。上场只在确认时生效，次序按确认先后计算。

[分队代码](../docs/rally/pairs.js)依次比较下列值，出现差异时选更小的。也可以在界面里查看其他合法分队。

1. 如果打开自评平衡，先比较双方两名球友自评之和的绝对差。默认关闭。
2. 两队中历史搭档次数较高的一队的次数，随后是两队次数之和。历史只算已结束的比赛。
3. 四名球友在候场队列里的名次之和减去 10。严格取前四时恰为零。
4. 四组跨队对手中历史交手次数的最大值，随后是总和。
5. 仍相同就按所选位置及第一人的搭档位置确定顺序。同一份记录可以重放。

### 刚被越过的人，下一场排第几？

一名仍在候场的球友原来排第 r 位。如果 r 大于 6，这次上场的人都在他前面，他向前移动四位。如果 r 不超过 6，他要么上场，要么在这次确认后进入前两位，因为前六名里最多只剩下两人。休息归队、首次报到和打完回来的人都加在队尾。下次确认必须包含前两名，所以同一个人连续候场时至多被越过一次。

从现在开始数，严格排队至多要等到第 `ceil(r / 4)` 次开场，多换搭档至多等到第 `ceil((r + 2) / 4)` 次。假定规则不变，当事人不离队，持续有足够人数开场，已确认的开场不撤销。这里计算的是**开场次数**。等多少分钟还取决于场地是否空出和组织者何时叫人。

## 什么时候该选严格排队？

用同一批**合成**场地时刻表比较四种方法。每种方法 512 次模拟活动，合计 12,235 场、24,470 对搭档。下表中每次再次组成曾经搭档过的两人就记一次重复。

| 方法 | 重复搭档次数 | 发生后移的开场数 | 后移人次 | 等候中位数 / P95 / 最长，分钟 | 场次极差均值¹ | 两队自评总分差² |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 前四人依次两两组队 | 17,620 | 0 | 0 | 4 / 14 / 32 | 1.152 | 1.266 |
| 严格排队，只调搭档 | 7,330 | 0 | 0 | 4 / 14 / 32 | 1.152 | 1.512 |
| 多换搭档 | 242 | 1,929 | 3,101 | 4 / 15 / 35 | 1.287 | 1.533 |
| 多换搭档，先平衡自评 | 2,315 | 8,015 | 11,044 | 3 / 15 / 45 | 1.521 | 0.080 |

¹ 每次活动中，最多和最少完场数之差，再对活动求平均。² 取绝对值再对所有场次求平均。自评是按到场顺序循环分配的 1、2、3，不能预测胜负。

如果球馆要求先到先上，严格排队可以在不改变上场次序的情况下减少重复搭档。多换搭档进一步减少了这批模拟中的重复，但部分球友等得更久。优先平衡自评的代价也看得见，最长一次等了 45 分钟。不要把这组数字当成真实社团的表现或等待承诺。

## 复现与边界

从仓库根目录运行，Python 和 Node 计算脚本都只用标准库。

```sh
python scripts/rally-cross.py
node scripts/rally-sim.cjs
node --test tests/rally.test.cjs
```

- [独立枚举](../scripts/rally-cross.py)用 Python 排列四名球友，消除队内和两队互换的对称项。固定随机种子 271828，覆盖 4–11 人、两种叫场规则、自评开关和随机历史矩阵，共 4,096 组输入。与 JavaScript 逐项比较了 36,864 个候选的位置与顺序。这是程序之间的一致性检查。
- [时刻表模拟](../scripts/rally-sim.cjs)用 1–4 块场地，每块场地容纳 4 人，总人数额外增加 2、4、5 或 8 人，各 32 个种子。每场时长 8–16 分钟，保留两小时内能结束的整场。相同时间先处理完场，再确认新场，同类事件按场号排序。所有人零时到齐，中途无人休息。等候样本从入队到开场，包括零分钟，未轮到的最后一段等候未计入。每种方法有 48,940 段等候。
- 同一场打完的人排在已有队伍末尾，完场数少的先回，仍相同则先回上场时间少的人，再按开场前队序。换同伴会改变未来完场时刻或主动休息意愿的情形没有建模。
- [单元测试](../tests/rally.test.cjs)另覆盖休息、迟到、规则切换、撤销与时间分配。[浏览器测试](../tests/rally.browser.cjs)检查窄屏触控、离线使用、备份导入与隐私默认项。

## What was checked

Doubles Queue fills one open court at a time. First four keeps the queue intact. Mix partners always takes the first two and picks two more from the first six. Anyone passed moves into the first two slots and plays on the next confirmed start if they keep waiting. This limits the number of calls. A long game can still mean a long wait.

A Python enumeration matched the full order of 36,864 JavaScript options across 4,096 inputs. In 512 synthetic sessions per policy, First four repeated a pair 7,330 times out of 24,470 pairings. Mix partners repeated 242, with a 95th percentile wait of 15 minutes versus 14. Prioritizing self-ratings raised repeat pairings to 2,315 and the longest wait to 45 minutes. The inputs use fixed court times and no breaks. A final wait with no start is omitted. These are simulations only.

[Try it in English](https://vince0120.github.io/campus-kit/rally/?lang=en) · [Walkthrough](../guides/rally.md#doubles-queue)
