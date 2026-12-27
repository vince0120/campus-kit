# 面试排期

[在线使用](https://vince0120.github.io/campus-kit/slots/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-slots.html) · [全部工具](../README.md)

# 面试排期 · Interview Planner

[直接试排](https://vince0120.github.io/campus-kit/slots/) · [English demo](https://vince0120.github.io/campus-kit/slots/?lang=en) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-slots.html)

![示例有 13 个面试名额和 12 位报名者，仍有一人没排上。右边可预览不同场次加座后的调整。](../research/slots.png)

## 总名额够了，为什么还要加座？

有 12 个人和 13 个名额。Q07 只能来 A 场，空位却在 D 和 F 场。

- 点 A 场试排，加一个名额能直接安排 Q07。
- 如果 A 室不能增加人数，点 C 场试排。Q03 从 B 到 C，Q02 从 A 到 B，Q07 就能进 A。
- 撤销后点 Q02，确认其 A 场预约。现在 Q02 不可调动，给 B 或 C 加座已经帮不上 Q07。

面板展示一条可行路径。试排时会重新考虑所有未锁定的预约，预览里的最终调整可能与路径示意不同。加座前请先确认场地和面试人员能接待。

## 组织者怎样用

1. 点「新建 / 示例 → 新建排期」，填开始时间、时长、间隔、地点和人数，点「加入下表」。多个房间可用不同代号前缀分批添加。也可以从表格直接粘贴。相同地点或同一个面试组不允许有同时开放的重叠场次。面试组可留空，留空时自行核对面试人员冲突。
2. 邀请同学选时。复制链接私发给报名者，或把邀请码交给已下载 HTML 的同学。对方在「新建 / 示例」中粘贴邀请码，填约定的代号，选首选和其他能到的场次，生成回执码并单独发回。完全没有合适时段时请直接联系组织者。邀请只包含开放场次的代号、时间和地点。
3. 在「收回执」中每行粘贴一条。回执会带上勾选的时间和地点，防止同一代号换成另一场后误收。相同代号的新意向会覆盖旧意向，应用前核实发送者。邀请和回执可以被复制、编辑，不能验证身份。
4. 若已收过问卷，直接用「导入名单」。三列依次为代号、首选和其他可去的场次。同一格可用空格分开。也可以复制矩阵表头，用 1 标首选、2 标可去、0 或空白标不行。这一步替换完整名单，单独新增一人请用「加一人」。
5. 核对推荐的预约后，点代号复制个人通知或生成个人日历。日历默认 UTC+08:00，可按面试当天当地时差调整。对方确认后锁定。已谈妥的其他时间可用「指定场次」。如果会让其他同学回到待安排，应用前需另行确认。
6. 用「存档」保存进度，再次打开可恢复。刷新或关闭页面会清空本次内容。存档含报名意向，建议留给组织者。CSV 只列已安排的代号、场次、起止时间、地点和面试组。表格软件请把含前导零的代号按文本导入。

### 可粘贴的场次表示例

```tsv
场次	日期	开始	结束	地点	名额	面试组
S01	2027-03-13	18:00	18:20	活动室 1	2	G1
S02	2027-03-13	18:25	18:45	活动室 1	2	G1
S03	2027-03-13	18:00	18:20	活动室 2	3	G2
```

### 可粘贴的报名矩阵

```tsv
ID	S01	S02	S03
Q01	1	0	0
Q02	1	2	0
Q03	1	0	0
Q04	0	1	2
```

## 排期原则

每人最多排一场，面试组的当班时间需提前确定。已确认的预约不动。其余人先尽量多排入，随后尽量保留已有安排、满足更多首选，最后减小各场人数平方和。希望把首选排在保留旧安排之前，可用「重排」取消保留选项。排序编号只打破同分，不保证每人等概率。请事先说明规则，逐一跟进未安排者。这里只安排时间，不做选拔。

一次最多 400 人、80 场、每场 200 席、24,000 个选择关系。每人可选多场。名额为 0 的场次暂停，改期时保留原场次，另开新场收集意向。每项普通改动可撤销，最多保留十步。新建排期和恢复存档会清除撤销记录。

## English quick start

Try **Preview +1 in C**. Two movable appointments make space for Q07 in A. Confirm Q02 in A first and only an extra seat in A helps. This is a local scheduling tool for one interview per person, with rooms and interview panels prepared in advance.

Choose **New / demo** to create slots. Paste a matrix in **Roster** (1 preferred, 2 available, 0 unavailable) or send **Invite** to applicants. Recipients return a code privately. Paste one per line under **Replies**. Verify the sender and use aliases. Select an ID to confirm a time or download a calendar file. Check the UTC offset for the interview date. **Replan** can prioritize preferences over keeping old assignments. **Backup** saves private data. Keep a copy before reloading.
