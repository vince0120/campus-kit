# 宿舍电账

[在线使用](https://vince0120.github.io/campus-kit/meter/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-meter.html) · [全部工具](../README.md)

[English guide](#dorm-power) · [换宿示例](https://vince0120.github.io/campus-kit/meter/) · [宿舍入住工具单](https://vince0120.github.io/campus-kit/#kit=dorm,meter,rota,share,shuttle)

## 小乔只住了四晚，应该补多少钱？

四位室友前后住了十晚。小乔在 9 月 5 日离开，小苗同日搬进来。两块电表本期共充了 120 元，期初 30 元，期末还剩 60 元。

[![试算小乔的四晚电费，查看明细，再增加一晚](../research/meter-demo.gif)](https://vince0120.github.io/campus-kit/meter/)

先点一个答案，然后打开「查 2 元差在哪」。只看头尾，90 元消耗分到 30 人夜，小乔的四晚是 12 元。补上换宿时的读数就能看见，前三人合计只用掉 30 元。按约定三个人各摊 10 元，小乔刚好在期初留了 10 元，**这期不用补钱**。

## 用自己的账

1. 点「新建」，填第一晚和离开日。9 月 1 日住进来、5 日离开，算 4 晚。每人一行填昵称。根据学校的计费方式选一块表或照明、空调两块表。
2. 填期初付费余额和各人当时的份额。可以手填，也可勾选出资人后点「平分」。还不知道期末余额就留空，先保存账本。
3. 点姓名调整一段入住日期。中途回家可选「这段时间不在」。点单个格子切换一晚。原室友离开后保留记录，用「管理室友」加新人。
4. 点「记充值」，登记每笔已到账的钱和实际垫付者。点「抄表」补中间读数。**每个读数都取当天开始、当天第一笔充值前的余额**。橙线标出至少一块表有抄表的日期，点色条查看各表自己的分段。
5. 在「编辑余额」填期末金额。若留到下一期，勾选接手这笔钱的人。学校统一退款时，先选「待退款」，到账后选实际收到全款的室友。
6. 点姓名看个人收支，点「对比两种分法」核对约定。室友之间已经收到的钱记在「已转记录」，未到账的不要点确认。结清后可把每人接手的余额带入下期。

### 从表格粘贴

点「抄表 → 粘贴多条」，复制日期与余额两列。点「记充值 → 看流水 → 粘贴多条」，复制日期、昵称与金额三列。都不带表头，支持制表符或逗号。举例用 2026 年 9 月的空账本，先录两笔充值，再补中间读数。

~~~text
2026-09-01,小夏,60
2026-09-02,阿林,20
~~~

~~~text
2026-09-03,66.50
2026-09-05,53.00
~~~

昵称应与账本一致。读数只能放在首尾之间。重复抄表日或同人同日同额充值会标出行号，整批暂不追加。若确有第二笔相同充值，单独录入再核实。提交后可整批撤销。

## 怎么对账

| 遇到的情况 | 账本怎么处理 |
| --- | --- |
| 每段按人夜分 | 每人每晚算一份。两人同住一晚、一人独住一晚，该室友占两份，共三份。 |
| 每段逐晚均分 | 先均分给有人住的夜晚，再由当晚的人平分。同一个例子中，住两晚的人承担四分之三。 |
| 某段人都不在 | 整段有消耗却无人入住时暂停结算。部分空宿时只分给有人住的夜晚，并提示核对。 |
| 余额突然升高 | 检查未记录的充值、补贴和抄表时点。不把升高的部分当成负电费。 |
| 同学先垫付又收了退款 | 按实际到账人扣减待收款。退到个人账户的金额不再计入下期。 |
| 只显示剩余度数 | 只在能分清付费电量且已知统一电价时用换算框，结果保留到分。先查清赠电、分档和更新时间。 |

**待收净额**等于期初份额加本人充值，减去消耗分摊、接手余额和已收退款，再加已转出、减已转入。负数表示还需补。入住时长只是分摊依据，无法测量各人实际用电量。室友需先约定分法。

### 保存和分享

支持 2–12 人、1–366 晚、每表最多 500 笔充值和每期最多 500 笔已转记录。可撤销最近 40 次编辑。页面不自动保存，关闭前请下载 JSON 并检查文件。「恢复」重新载入备份。备份包含昵称、入住日期和金额，请留在自己手中。

导出对账单默认把姓名和表名换成编号。TXT 是摘要，CSV 增加分段、充值、分摊与转账。两者仍含日期和金额。给别人之前先核对。网页不连接校园账户、不查询余额、不收付款。普通聚餐可用[分分清](share.md)。

[完整截图](../research/meter.png) · [学校示例、公式与独立验证](../research/meter-study.md)

## Dorm Power

[Try the sample](https://vince0120.github.io/campus-kit/meter/?lang=en) · [Offline HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-meter.html) · [Move-in kit](https://vince0120.github.io/campus-kit/?lang=en#kit=dorm,meter,rota,share,shuttle)

[![Follow June’s four nights through two prepaid meters](../research/meter-demo-en.gif)](https://vince0120.github.io/campus-kit/meter/?lang=en)

June moved out on September 5. Without the readings that morning, her share of the ten-night bill looks like ¥12. With them, the first three roommates used ¥30. June’s ¥10 opening credit covers her ¥10 share.

1. Start a new book. Use CNY paid credit, one or two meters and 2–12 roommates. The end date is exclusive. Tap names to edit date ranges and cells to change individual nights.
2. Assign the opening credit to its funders. Record each posted top-up. A reading belongs **before all top-ups on its date**. Paste rows without headers using date and balance, or date, payer and top-up amount. Use year-month-day dates.
3. Choose whether someone keeps the closing credit or has already received the full refund. A pending refund prevents settlement. Verify free allowances, delayed readings and changing rates with your school first.
4. Compare person-nights with equal shares per occupied night. Both estimate an agreed split of shared costs. No method measures an individual's consumption. An interval with a charge and no occupants needs review.
5. Review receipts. Record transfers between roommates only after receipt. Once settled, carry retained credit into the next book. Refunds stay in the old one.

No school login, network requests for bills or payments. Save your private JSON before closing. TXT and CSV use IDs by default but still include dates and amounts. The CSV field net_receivable_yuan is positive for money owed to you.
