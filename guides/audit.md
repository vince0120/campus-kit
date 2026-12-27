# 课表查漏

[在线使用](https://vince0120.github.io/campus-kit/audit/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-audit.html) · [全部工具](../README.md)

[Open the English demo](https://vince0120.github.io/campus-kit/audit/?lang=en)

学校安排了 28 次课，手机日历里也有 28 次。漏掉的那次高数去哪了？

打开示例，点「仅课表」。第 1 到 4 周的单周上高数，另加第 6 周，展开后是 1、3、6。日历漏了第 6 周的 4 月 5 日，又把 3 月 17 日的算法设计记了两次。总数碰巧相同。其余三处差异是调课、改时间和换教室。

![课表查漏](../research/audit.png)

## 对照自己的课表

1. 选择「导入课表」。可以直接打开 XLSX、UTF-8 CSV、TSV，或者从表格软件把表头和内容一起复制过来。周视图或明细表都可在「从 Excel 粘贴或下载模板」中试填。若你已经有一份正确的课程日历，可以直接选择 ICS 作为左侧依据。
2. 核对所选工作表和表头。每次读取一张表、只处理表头之后的行。旧版 XLS 请先另存为 XLSX。公式只读取文件里现成的值，隐藏行也可能包含课程。把其他说明性行、合并区域和表尾备注逐项检查。
3. 选第 1 周周一、教学周数和校历的单双周起点。默认日期与节次仅供参考。**用节次的学校务必展开节次时刻表逐行校对**。只用具体时刻的课不依赖此表。两边均以 UTC+8 处理，覆盖 1 到 32 周。
4. 导出你已在使用的课程日历，选择解压后的单个 .ics 文件。例如 [Google 日历导出说明](https://support.google.com/calendar/answer/37111?hl=zh-Hans)。没有现成日历也能先看展开日期，检查课表内部的重叠。
5. 如果有待核对的原格，请逐个修订，或在确认只是备注时忽略。原始格号保留，随时可以恢复。点击「学期设置」可预览调课、重新核对。变更输入会清空已勾选的补录项。

## 表格示例

明细表可用 08:00-09:40 代替 1-2，也可用「开始时间」「结束时间」两列。周次栏中的每个逗号段分别判断单双周。示例中的 1-4(单),6 可以换成 1,3,6。若用 CSV，把含逗号的字段用双引号包起来。

| 课程名称 | 星期 | 节次 | 上课周次 | 教室 |
|---|---|---|---|---|
| 高等数学 | 周一 | 1-2 | 1-4(单),6 | A 305 |
| 大学英语 | 周二 | 3-4 | 1-8 | B 207 |

周视图第一列填节次，其他列名写周一至周日。格内用 `课名|周次|教室`。同一格内有多门课时，用分号分开，例如 `英语|单周|A103;听力|双周|A104`。竖向合并可根据连续的节次推算起止时刻，跨列合并或多种时间说法留给你核对。遇到不认识的学校模板，可以先转成明细表。

## 调课怎么填

下面每一行分别表示停课、把整天的课移到周六，以及只把当日的 Lab 调到同一天的第 3–4 节并换到 A301。

```text
2027-03-04 | 休
2027-03-16 | 2027-03-20
2027-03-29 | 2027-03-29 | Lab | 3-4 | A301
```

调课按原始日期独立处理，目标日的其他课保留。指定课名时会移动该日所有同名课。若同一门课下午也有课，请先分开命名。日历与课表用的课名不同，可以在「同一门课的不同名称」中填 `MATH 101 | 高等数学`。左边为日历，右边为课表，整学期有效。

## 从发现遗漏到补录

- 差异首先按时间、课名和教室核对，保留重复次数。再按同一时段同课名、调课前原时段、同一天同课名和同一时段依次找候选。各步只有双方都剩下唯一候选才会合并。配到一起的每对只占一行。一次差异归入课表一侧所在周，只有日历的记录按日历周归类。
- 课名和地点按 Unicode NFKC、大小写和连续空白规范化后比较。「仅日历」可能是个人活动。日期、时间或教室变化请先回原日历核实，工具不会删除旧日程。
- 只有已核实的「仅课表」条目才应手动加入补录清单。原表没读全、日历为空或解析不完整时禁止补录，存在时段冲突的课也不能加入。补录清单中的记录需要你再次确认后下载。ICS 每次课一个事件，不带签到、提醒、参会人、源日历 UID 或重复规则。**请勿重复导入**。完整课表适合新建的空白日历，也可交给[凑个空](meet.md)或[复习倒排](review.md)核对空闲时间。
- 支持常见日、周重复，含例外日期、额外日期及单次改期。按 UTC+8 处理浮动时间，解析 UTC 及常见东八区标记。全天、跨日、复杂规则和其他时区请回原日历核对。已取消事件不计入。每侧最多展开 3,500 次。单表最多 1,100 行，600 个来源，每个最多 16 条课。
- 关闭或刷新后数据清空。CSV 含已展开的课程和个人日历条目。表格 JSON 会保存提取出的原格文字、文件名、修订和学期设置，可能包括姓名、选课编号和地点。它不保存两份 ICS，重新打开时请另选日历。请把文件留在自己设备上。

## English

Both calendars in the demo contain 28 classes. Calculus is missing on April 5, while Algorithms appears twice on March 17. Select **Missing** and inspect the highlighted weeks. A qualifier on weeks 1–4 leaves week 6 intact.

Use an XLSX sheet, a pasted list, a weekly grid or another ICS as your reference. In lists use Course, Day, Periods or Time, Weeks, Room. Check the Monday of week 1 and every bell time. All times use **fixed UTC+8**. Choose an exported course calendar on the right. Inspect unsupported rows in Source and verify exceptions against the official timetable.

Add verified gaps individually. Export a full timetable only to an empty calendar. Nothing is deleted or updated on your device. Files stay local. Sheet backups include extracted text, corrections and settings. Reattach calendar files after restoring.
