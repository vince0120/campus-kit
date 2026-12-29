# 双打叫场

[在线使用](https://vince0120.github.io/campus-kit/rally/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-rally.html) · [全部工具](../README.md)

[羽球活动工具单](https://vince0120.github.io/campus-kit/#kit=rally,meet,share,burst) · [English guide](#doubles-queue)

十二个同学占了两块场。1 号场还在打，2 号场刚结束，下一组该叫谁？只需一人拿手机操作，场上的同学不用装软件。

[![双打叫场，两块场地和八名候场球友](../research/rally.png)](https://vince0120.github.io/campus-kit/rally/)

## 试试让 03、04 上场

打开就是虚构的活动示例，计时暂停在 52 分钟。每块场地单独结束，其他场次不用停。

1. 看 2 号场。前四名已经试过所有搭档组合。建议的 01 + 05 对 02 + 06，两组都是新搭档。点「换个搭配」可以查看其他分法，返回后点「确认上场」。
2. 03、04 移到队首。点「+5 分钟」，切到「1 号场」，点「结束本场」。试填 21 比 17，勾选 09 号休息，点「确认下场」。
3. 现在是 03 + 07 对 04 + 08，2 号场刚打了五分钟。点「确认上场」再打开「大字牌」。等 09 号回来，在「休息」里点名字和「归队」。

![从空场、记分到下一组的完整操作](../research/rally-demo.gif)

## 用自己的名单

点「新活动」，选 1–6 块场地，最多 48 人。可以直接按人数填入代号，也可每行粘贴一个不重复的昵称，最长 18 个字符。从表格粘贴两列时，第二列填自评 1–3，留空取 2。打开「优先平衡双方自评之和」才会在选搭档时考虑自评。

| 现场情况 | 怎么做 |
| --- | --- |
| 场馆要求先到先上 | 选「严格排队」。只给前四人分队。 |
| 想多认识几位球友 | 选「多换搭档」。固定前两位，从前六位中再选两人。被越过的人只要继续排队，下次确认开场就会入选。 |
| 中途有人到，有人累了 | 「加人」加入队尾。候场者点名字选「休息或离场」，场上的人等本场结束时再勾选。归队排在末尾。 |
| 打错场号或比分 | 用「撤销」回到那次操作前，重新确认，也可「重做」。计时不会倒退。比分可都留空，填写时两边都要填 0–99 的整数。 |
| 想知道有没有人等太久 | 点名字看个人时间，或到「查看统计」比较最长等候和完场数。计时含正在打和正在等的部分，完场与搭档数只统计已经结束的局。 |

同一场下来的球友都排在原有队伍后面，完场较少的优先，再看谁上场时间短，最后按开场前的队序。轮候保证按**开场次数**算，实际等多久还要看场地什么时候空出来。详见[排队规则与模拟结果](../research/rally-study.md)。

## 场边展示和交接

- 「大字牌」是打开时的快照，场次变了请重新打开。可复制文字或下载 PNG。下一组标为待确认，在真正开场前仍列在候场名单里。
- 大字牌和两类 CSV 默认只用编号识别人，不附昵称。共用屏幕展示前检查内容。个人统计 CSV 的时间单位为秒。
- 活动保留在当前页面，刷新前点「记录与备份」下载 JSON。它含昵称、自评和逐步操作，交接时只发给接手的同学。对方点「导入记录」，核对人数和时间后恢复，计时会暂停，点「继续计时」再开始。
- 可主动选择「在本机保留」，每次操作后保留一份副本。计时器跳动不触发写入。不要在共用设备开启，也别让两台设备同时记录同一场。单次活动上限 7 天、1,200 次操作。离线使用请提前下载 HTML。

## Doubles Queue

[Try the sample](https://vince0120.github.io/campus-kit/rally/?lang=en) · [Doubles night kit](https://vince0120.github.io/campus-kit/?lang=en#kit=rally,meet,share,burst) · [Queue rules and simulation](../research/rally-study.md#what-was-checked)

Court 2 opens while Court 1 is still playing. The first four in line have already tried all three ways of teaming up. Start the suggested game to give 01 and 02 fresh partners. Players 03 and 04 are now first in line.

1. Press **+5 min** in the paused sample. Select **Court 1**, then **Finish game**. Enter 21 and 17, mark 09 for a break and press **End game**.
2. Check the next call, 03 + 07 against 04 + 08. Court 2 keeps playing. Confirm the game and open **Big board**. Reopen it after any change to refresh the snapshot.
3. When 09 returns, tap their name under **Break** and choose **Rejoin**.

![Calling four and recording a score on two independent courts](../research/rally-demo-en.gif)

**New session** starts the clock. Choose 1–6 courts and up to 48 players. Assign numbers or paste unique names, one per line, up to 18 characters each. An optional second column can hold a self-rating of 1–3, separated by a tab. A blank level defaults to 2. Enable level balancing to prioritize similar team totals.

Use **First four** to respect arrival order. **Mix partners** keeps the first two and picks two more from the first six. Anyone passed gets the next start if they stay in line. Actual wait times depend on when courts open. New and returning players join at the back. Scores are optional. Undo and redo keep the elapsed time.

One organizer runs the board locally. Download the standalone HTML before heading to the gym. The board and CSV exports use numbers by default. A JSON backup contains names, levels and actions. Keep it private. Save before refreshing or opt in to one local copy per browser after each action. Restoring pauses the clock until you resume it. Sessions support up to seven days and 1,200 actions.
