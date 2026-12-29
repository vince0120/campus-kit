# 答疑候场

[在线使用](https://vince0120.github.io/campus-kit/hours/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-hours.html) · [全部工具](../README.md)

**已经等了 10 分钟，还能去楼下取个东西吗？** 点 2 号右边的「暂离」，试 15 分钟。先看看两种预计时间，再决定要不要留号。没有登记就关掉窗口，原队列不变。

[看题目与数据来源](../research/hours-study.md) · [打开课后答疑工具单](https://vince0120.github.io/campus-kit/#kit=hours,links,folio,board) · [English](#office-hours)

[![2 号试算暂离 15 分钟，两位同学确认合讲，助教单独投屏号码](../research/hours-demo.gif)](https://vince0120.github.io/campus-kit/hours/)

## 剩 24 分钟，4 人能问完吗

演练停在 14:36，15:00 结束。2 号和 3 号都想问递归，1 号已问完一次又排在后面，4 号暂离、预计 14:45 回来。试下面两步时都从开场例子开始，可在「记录」里重置演练。

1. **试试 2 号暂离。** 加 15 分钟是 14:51。常规每轮 8 分钟，3 号先上，1 号接着问，2 号回来后能在 14:52 开始。若每轮花 12 分钟，最后一轮要在 14:48 开始，2 号赶不上。色条每格 1 分钟，分别重算未来 1 到 60 分钟回队的情况。也可以直接填 1 至 720 的整数。点右上角关闭，仅试算。
2. **试试两人合讲。** 没人新增暂离时，点「试算两个人一起听」再「逐号看」。按常规用时，1 号从排不上变为 14:44 开始。较慢时，获益的变成 4 号。比较页的横线代表该方案没有排到时间。点「保持原样」可放弃更改。

| 每轮用时 | 分开问 | 两人同意合讲 |
| --- | --- | --- |
| 8 分钟 | 14:36 叫 2，14:44 叫 3，14:52 叫 4 | 14:36 叫 2 和 3，14:44 叫 1，14:52 叫 4 |
| 12 分钟 | 14:36 叫 2，14:48 叫 3 | 14:36 叫 2 和 3，14:48 叫 4 |

![候场队列和结束前可安排的轮次](../research/hours.png)

## 到现场怎么用

- **先说清规则。** 由一位同学或助教管理一台设备。点「新开一场」，填整场时长和实际到场的助教桌数。演练时用 +1、+5 推进，现场跟随设备时钟，按整分钟显示。时间旁的 +1 表示次日。
- **取号。** 告诉同学自己的号码。只需题号，愿意单独问的同学可以不填。默认单独讲，合讲需设置人数、匹配非空标签、可叫队首连续且每个人都同意。点「叫号」后还需再确认一遍。个人作业、成绩或思路不宜公开时可点号码取消合讲。
- **临时有事。** 暂离后不叫号，不累积现场等候时间。预计回来时间可以留空。到点还没确认的人单列「待确认」。本人到场后再点「已回来」，保留原先取号顺序。已开始的轮次照常进行。
- **有人追问。** 先点「完成」，再从「结束」里选「再排」，保留号码，重新计时并重新选择是否合讲。首次优先把尚未问过的人放前面，可能延长追问的等待。新一轮谁先上，可以先点「比较」。
- **叫错号。** 点该桌「撤回」恢复顺序。点「撤销」只退一步，时间照走，已经发过的号码不会重用。暂停取号仍可继续答疑，暂停桌位仍须手动结束正在进行的一轮。
- **下课前。** 只有按常规时长能放下一整轮时才可叫号。获准延时后点「延长」。预估以当前等候和暂离号码为分母，假设无人新来、预计回来者准时确认、每轮时长固定。实际情况可能改变。

## 只把号码投给大家

「号码投屏」打开独立窗口，确认只共享该窗口。若被拦截可用「本屏预览」，退出时会露出助教页面。等待区显示前 12 个现场号码及其余人数。浅色号码请准备，正式叫号后看上面的桌牌。页面长时间没更新时以助教处为准。

数据留在当前标签页，关闭或刷新前请在「记录」里保存。CSV 不含题目，按次记录等候、暂离、桌号和合讲人数，时间从开场计分钟。等候中位数只统计已完成人次。私有 JSON 备份含历史标签，恢复时会替换本场，计时仍按原来的开场时刻。请自己保管，别传进班群。单场最多 4 桌、200 个不同号码、3,000 步。

## Office Hours

[Try the sample in English](https://vince0120.github.io/campus-kit/hours/?lang=en) · [Office hours kit](https://vince0120.github.io/campus-kit/?lang=en#kit=hours,links,folio,board) · [Test notes](../research/hours-study.md#verification)

[![Check a 15-minute break, compare a shared turn and project numbers](../research/hours-demo-en.gif)](https://vince0120.github.io/campus-kit/hours/?lang=en)

**Can #02 leave for 15 minutes?** Select Away and +15. They would return at 14:51. With 8-minute turns, #02 can start at 14:52. With 12-minute turns the last start is 14:48. Each strip checks the next 60 possible return minutes. Close to try another plan without changing the queue.

**Could everyone get help by 15:00?** Try a shared turn. At 8 minutes, helping #02 and #03 together makes room for #01 to ask again. At 12 minutes, #04 gains a place instead and #01 still misses out. The display assumes on-time returns and no new tickets. Use Compare to see who moves when staffing or priority changes.

1. One operator manages up to four desks on a single device. Start a new session when ready. Practice advances manually. Live sessions follow this device’s clock in whole minutes.
2. Give each student one number. Avoid names and solutions. Grouping needs a matching topic, consecutive eligible tickets, consent from everyone and confirmation before the call. Each group takes one projected turn.
3. Away tickets keep their order. Confirm with Back when they return. A missing or overdue estimate stays pending. Time away is excluded from the recorded wait.
4. Call and finish each turn manually. Recall cancels a call. Rejoin from Past for a fresh wait and a new consent choice. First visits can delay follow-ups. Undo keeps the clock and issued numbers moving forward.
5. Share just the ticket window. Local preview returns to the operator screen when closed. The display shows desks, up to 12 waiting numbers, overflow and away counts. It never shows question labels.
6. Save records before refreshing or closing. CSV times are minutes since opening and exclude topic text. The median counts completed visits only. Private JSON contains earlier edits. Restoring replaces the current queue and preserves the original clock. Limits are 200 tickets and 3,000 actions per session.
