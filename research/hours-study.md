# 值班还剩 24 分钟，到底谁来得及问

[动手试一次](https://vince0120.github.io/campus-kit/hours/) · [操作说明](../guides/hours.md) · [算法](../docs/hours/line.js) · [Verification](#verification)

## 问题来自哪里

[第六轮 GitHub Trending](trending-2026-12-29-pm.md) 日榜第 7 的 [OR-Tools](https://github.com/google/or-tools) 让我们回头看答疑室的时间分配。给参加面试的人预先约时间可以用 [面试排期](../guides/slots.md)。现场答疑时，学生已经排了一会儿，有人要赶下一节课，还有人听完后想再问一次。谁能在结束前拿到完整的一轮，会随着实际回队和每轮用时变化。

| 公开记录 | 具体问题 | 在这块候场板上的取舍 |
| --- | --- | --- |
| [illinois/queue #327](https://github.com/illinois/queue/issues/327) | 等了很久，轮到自己时却去上课了，助教还要逐一读备注 | 助教同意后手动登记暂离，保留原顺序，等候计时暂停。这里没有最低等待门槛 |
| [mterwill #91](https://github.com/mterwill/office-hours-help-queue/issues/91) | 希望能看等候进度和预计时间 | 分别输入常规、较慢的轮次用时，展示每位能否在结束前完成 |
| [mterwill #109](https://github.com/mterwill/office-hours-help-queue/issues/109) | 想按本场受助次数决定优先级 | 只区分尚未得到答疑和已得到答疑两档，允许比较后切回取号顺序 |
| [sandboxnu #416](https://github.com/sandboxnu/office-hours/issues/416) 和 [#747](https://github.com/sandboxnu/office-hours/issues/747) | 哪些问题适合合讲，学生能否选择 | 默认单独讲，标签匹配还要双方同意。助教叫号前再次确认，允许单独退出 |

这些记录描述了具体场景，不能据此判断它们在所有学校多常见，或相关项目今天是否仍有同样的问题。[华盛顿大学 CSE 341 的秋季课程说明](https://sites.google.com/cs.washington.edu/cse341autumn2024/course-information/office-hours)提到临近截止日期的紧张程度。[斯坦福 CS103 冬季课程存档](https://web.stanford.edu/class/archive/cs/cs103/cs103.1254/office_hours)描述了同类问题集中讨论的做法。演练里的 8 和 12 分钟是两个假设，现场请按课程要求调整。

## 两种用时下，谁多问到了这一轮

演练里 2 号和 3 号最早到场且愿意合讲。4 号的取号时间早于 1 号重新排队的时间，但要到 14:45 才预计回来。14:36 到 15:00，一张桌。

| 规则 | 14:36 开始 | 第二轮 | 第三轮 | 谁还没问到 |
| --- | --- | --- | --- | --- |
| 8 分钟，单独讲 | 2 | 14:44 叫 3 | 14:52 叫 4 | 1 |
| 8 分钟，自愿合讲 | 2 和 3 | 14:44 叫 1 | 14:52 叫 4 | 全部排上 |
| 12 分钟，单独讲 | 2 | 14:48 叫 3 | 无 | 1、4 |
| 12 分钟，自愿合讲 | 2 和 3 | 14:48 叫 4 | 无 | 1 |

决定性的一分钟是 14:44 到 14:45。常规用时下，4 号还没回来，1 号已经可以开始。较慢用时下，第二轮开始时 4 号已按假设回到现场，恢复原顺序。现实中如果 4 号没到，操作员会看到「待确认」，实际叫号就会跳过他。

### 试算步骤

1. 只取等候和暂离的号码。按规则排序，暂离且未报预计时间或已经到点仍未确认者单列。剩余暂离者在预计时间进入候选。
2. 开放桌位在当前时间或本轮预计结束后可以接人。暂停桌位不再接人。本轮已超时暂按再讲一分钟估算，实际必须手动点完成。
3. 跳到有桌、有候选的最早时刻。若多个桌位一起空闲，按桌号从小到大取人。现场可手选叫号桌位。剩余时间少于整轮就停止该方案。
4. 只看此刻有资格的队首和相邻号码。人数受上限限制。题目先做 Unicode NFKC、整理空白、转小写再比，要求非空、同一优先级且逐人同意。合讲占一轮，每位单独记一次。
5. 两套用时各算一遍。修改时长只影响之后开始的轮次。每分钟的暂离试算分别把选中号码的预计时间改掉，再重新排整条队。输入大于 60 分钟时单独算该分钟。预测均不改动队列。
6. 只有明确操作才进入记录。按照动作时间和取号顺序重放私有备份。撤销时保留时钟和最大已发号码。确认回来后，已经开始的轮次不会被打断。

实现只依赖浏览器。它没有调用优化器或预测模型。预测基于眼前队列，默认期间无人新增、合讲与单人用时相同、每人按预计时间回来。首次优先可能让追问者始终排不到。若同学的题目不同、合讲更慢、第二位助教不在场，先更新条件再比较。这里没有证明效率最优或存在统一的公平顺序。

## Verification

Run from the repository root with Python 3 and a recent Node release.

```sh
python scripts/eval-hours.py
node --test tests/hours.test.cjs
node scripts/offline.cjs
node tests/hours.browser.cjs
```

The [Python reference](../scripts/eval-hours.py) walks each minute, counts down occupied desks and rebuilds the available line at every free desk. The JavaScript implementation skips ahead to the next usable event. They share a policy specification and synthetic inputs, with separate scheduling code. Generation uses seed 12029. No attendance records are included.

| Item | Count |
| --- | ---: |
| Synthetic queue snapshots | 2,304 |
| Forecasts across two durations | 4,608 |
| Turns checked for time, desk and exact ticket order | 24,142 |
| Of those, shared turns | 2,756 |
| Scheduled ticket appearances | 27,547 |
| Unknown returns | 12,292 |
| Known but unplaced | 32,315 |
| Nonempty test lines in the first 192 snapshots | 187 |
| Single-ticket return checks, 187 × 60 × 2 | 22,440 |
| Of those, returns with a turn | 7,254 |

All entry sequences and membership comparisons matched. The return check picks one waiting or away ticket from each eligible snapshot, tries every delay from 1 to 60 minutes and compares its exact start minute or absence. The counts describe generated cases. They cannot measure real waiting-time error, learning outcomes or satisfaction.

[State tests](../tests/hours.test.cjs) cover consent, visits, order, elapsed time, undo, backup replay and exports. [Browser checks](../tests/hours.browser.cjs) include a separate projection with a detached opener, a simulated stale-display warning, a live session crossing midnight, a malformed backup, an offline English page 320 pixels wide and a blocked popup. The CSV omits topics, yet times and ticket numbers can identify people in a small group. Treat all records as private.
