# 换班试排

[在线使用](https://vince0120.github.io/campus-kit/swap/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-swap.html) · [全部工具](../README.md)

S01 的微积分在周二 8 点，物理实验在 10 点。TA 想把这两门的时间对调。单独换哪门都会撞课，还得同时找到微积分和实验课的搭档。

![换班试排，三人轮换微积分，另两人互换实验班](../research/swap.png)

[English instructions](#section-swap) · [真实课时、模拟志愿的验证记录](../research/swap-study.md)

## 用一分钟看懂示例

1. 先看绿色的微积分。S01 去 B，S02 去 C，S03 去 A。再看橙色的物理实验，S01 要与 S04 对换。两门课都涉及 S01，所以四个人需要一起确认。
2. 点击「排除 2 个撞课志愿」。S05 的第一志愿撞了本人忙时，S07 的第一志愿则让两门课重叠。即使第一志愿被排除，第二志愿仍计作第二志愿。
3. 切换「只两人互换」，能换班的人数从 6 变成 4。先选「保留当前」，继续用原方案。
4. 在名单里选 S04，点「试试退出」。S02 还能去 C，但搭档会改变。预览列出受影响的人。应用才会替换当前方案。
5. 选 S07 的「试这个」能测试给定志愿的代价。指定仅对该次试排有效。可随时「重新自由试排」。

![查看协商单、限制为两人互换、核对班额](../research/swap-demo.gif)

## 换成自己的志愿

点「填写志愿」→「清空重填」，先写课程顺序，如 `微积分,物理实验`。同一位置只放同一种课的不同班。讲课、习题课和实验课如可分别换班，就分开列。

- **手机**可用「分格填写」，每门课一个格子。只填代号，别填姓名、学号、邮箱或手机号。代号和班号区分大小写。
- **电脑**可从表格复制，也能读取 UTF-8 CSV 或 TSV。用文本格式保留班号开头的 0。直接粘贴下表也可以。
- 1 至 4 门课，1 至 160 人，每人最多 4 个志愿。每个志愿都要写出完整组合。按原课程顺序用 `/` 分隔，未选用 `-`，所有组合中位置相同。保留原班始终可选。

```csv
代号,原组合,志愿1,志愿2
S01,A/1,B/2
S02,B/-,C/-
S03,C/-,A/-
S04,-/2,-/1
```

### 什么时候查撞课

不填时间时只核对班额和志愿。填了「班级课时」就要列出所有涉及的班号，多次上课分行写。周一是 1，周日是 7。周次限 1 至 60，留空代表每周，支持 `1-16单`、`1-16双` 和 `1-6 8-16`。

```csv
课程,班号,星期,开始,结束,周次
微积分,A,2,08:00,09:50,1-16
微积分,B,2,10:00,11:50,1-16
微积分,C,3,08:00,09:50,1-16
物理实验,1,2,10:00,11:50,3-14
物理实验,2,2,08:00,09:50,3-14
```

固定课、兼职等可填在「个人忙时」里，只写时间。例如加入 `S02,3,08:30,10:00,5-9` 后，S02 不能去 C。每个组合显示首个冲突，原班有冲突会警示但仍允许保留。前后两节刚好相接不算冲突。跨校区路程、节假日调课、资格和选课期限须自行核对。

## 试排之后

- 「只两人互换」要求每门课都有反向交换。一个人两门课可以有不同搭档。允许多人轮换时可由三人以上首尾相接。按每门课每个班分别核对人数，退出者仍占原班名额。
- 先尽量让更多人换成，再依次最大化第一、第二、第三志愿人数。平手时优先维持旧方案。「试另一方案」在这些目标相同的条件下尽量改变搭配。组的划分可能不唯一。
- 复杂情况会限时搜索。只有「已证最优」表示已确定上述排序的最优值。「人数已达上限」时仍可能改善志愿顺序。「暂未找到」不能说明无解。可延长至 25 秒再试。
- 「协商单」只含一组的代号和拟换情况，手动复制给相关同学即可。确认本人同意后才点「记录同意」。组员、整组换法或规则变化会清除受影响的记录。修改原表重算会恢复全部参与者并清空答复。
- 全班 CSV 和打印版含全部代号。JSON 草稿还含志愿、忙时和退出名单，请妥善保管。读取草稿会重查可行性，要求重新确认，不沿用最优结论。页面不自动保存，刷新前请另存。
- 工具不会联系同学、锁定名额或提交选课。先核对学校是否允许相应的操作。有些学校只允许通过指定系统提出换班申请，请以教务规则和最终课表为准。

## Section Swap

[Try the English version](https://vince0120.github.io/campus-kit/swap/?lang=en) · [Study and verification](../research/swap-study.md)

In the example S01 needs both the calculus section and the physics lab to change. Either move alone creates a clash. See the linked group of four, then try **Pairs only**. Six participants can move with rotations and four with pairs alone.

![Compare rotations with pairs and check section totals](../research/swap-demo-en.gif)

1. Open **Enter requests** and choose **Start blank**. Enter one to four activity names in order. Use **Fill by section** or paste a table. Each row has a short code, current sections and up to four complete ranked choices. For example, `S01,A/1,B/2` links two swaps. Use `-` for an activity the person does not take. Each position must refer to the same activity throughout.
2. Meeting times are optional. If used, list every section with activity, section, weekday (Monday is 1), start, end and optional weeks. Use 24-hour times and ranges such as `1-16odd` or `1-6 8-16`. Busy times use code, day, start, end and optional weeks. Check unlisted meetings and travel separately.
3. The solver keeps every section’s headcount fixed. It maximizes moves, then first, second and third choices in order. Pairs require a reverse move in each activity. A participant can have different partners across activities. A time limit can leave the result unproven.
4. Select a code to test a choice or preview a withdrawal. Review changes before applying. Copy a group note only to those involved. Record agreement after asking each person. Changed groups need fresh responses.
5. Save a private JSON draft before reloading. Responses stay on the page and must be checked again after importing. CSV and print contain the whole roster. No registration request is sent and no seat is reserved. Check your university’s process before acting.
