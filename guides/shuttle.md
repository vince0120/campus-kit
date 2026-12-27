# 赶校车

[在线使用](https://vince0120.github.io/campus-kit/shuttle/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-shuttle.html) · [全部工具](../README.md)

## 只差一分钟，会晚到多久？

[打开模拟班次](https://vince0120.github.io/campus-kit/shuttle/) · [English demo](https://vince0120.github.io/campus-kit/shuttle/?lang=en) · [课间空档工具单](https://vince0120.github.io/campus-kit/#kit=audit,shuttle,rooms,review)

九点上课，想提前两分钟到。示例里可以 08:06 离开宿舍，走 6 分钟，提前 3 分钟候车。坐 08:15 的 A1 到南门，再换 08:38 的 B2，08:58 到目的地。

![赶校车](../research/shuttle.png)

1. 把「首程晚到站」调为 **4 分钟**。08:31 到南门，走 4 分钟到站台，留 3 分钟候车，刚好能接上。
2. 再推到 **5 分钟**。这时要到 08:39 才准备好，只能改搭 09:05 的 B2，09:25 才到目的地。
3. 点「看 08:05 C3 的原定行程」。改坐直达车要 07:56 出门。即使途中晚了 5 分钟，也能在 08:47 到。
4. 如果人已经在站台，点「没赶上这班」。页面从站台重新计算，去掉从宿舍走来的时间，仍然给上车留时间。点两站间的双箭头，交换上下车站和两端步行时长，另填下课时间查回程。

所有示例都是虚构的。出行请核对学校当前的时刻、乘车资格和预约规定。工具不接入校内系统，不查询实时路况、车辆位置或余座。

## 把自己学校的班车表带进来

点「换成我的表」。只有一条线路时可手填，再进「班次表」添加。也可以选择普通 XLSX、UTF-8 CSV、TSV，或复制下面的示例并粘贴。预览时选这次行程的起点和终点，确认后替换。再设置当天能离开的时间、必须到达的时间，以及步行、候车、换乘和提前到达时间。

```csv
线路,上车站,下车站,运行日,发车时间,车程分钟,停开日期,加开日期
A1,西区宿舍,南门,1-5,07:45 08:00 08:15 08:45,12,2027-03-10,2027-03-13
B2,南门,东校区,1-5,07:58 08:21 08:38 09:05,13,2027-03-10,2027-03-13
C3,西区宿舍,东校区,1-5,07:40 08:05 08:32,30,2027-03-10,
```

| 要处理的情况 | 填法 |
| --- | --- |
| 同一方向多班 | 车程和运行日期一致才合成一行。时刻用空格隔开，填实际上车站时间。返程另写。 |
| 固定间隔 | `08:00-09:00/20` 会生成含首末班的 4 个时刻。间隔不能整除时请逐个列出。 |
| 某班周五停开 | 该班单列，运行日填 `1-4`。1 为周一，7 为周日，`67` 为周末，`*` 为每日。 |
| 调休和加班 | 停开和加开两列可省略。每个日期按 YYYY-MM-DD 填，多个用空格隔开。整行生效，仅加开时运行日填 `-`。不会推测学校假期。 |
| 另一上车点早 10 分钟 | 在「班次表」中点「另加上车点」，填新站名和 `-10`。终点到达时刻保持不变，原站仍可选。只用于同日、整行适用的偏移。新行与原行独立编辑。 |
| 有效学期 | 在「班次表 → 来源和有效期」填日期。超期会停止规划。留空代表不限日期。 |
| 跨午夜 | 例如最早 23:00 出门、次日 00:40 到达，勾选「次日到达」。凌晨的车使用新一天的运行日和例外日期。 |

表头放在前 15 行，前六列必需，次序可以换。选择的工作表要去掉公式并检查数值，留意隐藏行列和合并单元格。每行车程 1–300 分钟，最多 160 行，每行 240 个发车时刻，合计最多 6,000 个。时间为北京时间或其他 UTC+8 地区的当地时间。

## 怎么比较路线

- 每个出发班次只保留到达最早的接法。晚发的快车也会参与比较。先满足提前到达要求，再选最晚能出门的一班。没有满足要求的方案时展示能最早到达的方案并提示差距。
- 只考虑直达或在**同名站点**换一次车。更换站台的步行时间和第二次提前候车时间都要算。同车直通请写成一行。无法查步行路线，也不判断车辆是否等待接驳。
- 晚到只加在第一辆车的到站时间上，不改变发车时间。后续班车按表发车。如果第一班准点都换不上，增加延迟也不会变成可行路线。滑块只用于比较情景，不能估计晚点概率。
- 已经错过首班时，按原定首班发车的时刻人在站台计算，候车为 0 也会排除同一分钟的车。如果实际已经过去更久，请把「最早能走」改为当前时间。仅在当天选项下，第二辆车也必须在当天发车。

## 带走结果

- 「出门提醒」只为满足预留要求的原定路线生成单次日历事件。从出门记到到达，含站点、具体班次和提前提醒。确认导入后在日历里查一次时区和通知。
- 「导出班次表」只含时刻表、日期、来源和例外，检查后再转发给同学。个人存档还包括查询条件，但不记录手动选中的班次。两种 JSON 都能用「换成我的表」打开。页面关闭后不保留输入。
- 课程日期拿不准时先用[课表查漏](audit.md)，有富余时间再用[自习接力](rooms.md)。各工具不会自动读取彼此的数据。

## English

Open [Shuttle Planner](https://vince0120.github.io/campus-kit/shuttle/?lang=en) and slide the first ride delay from 4 to 5 minutes. The transfer at 08:38 becomes unreachable. Switch to the 08:05 direct ride to see the earlier departure from home.

Choose **Use my timetable**. Add rows manually or use XLSX, CSV or TSV with **Route, From, To, Days, Departures, Ride min** and optional **Skip, Add** headers. Use 1–7 for Monday to Sunday, * for daily and dates like 2027-03-12 for exceptions. Times are UTC+8. Plan direct service or a single change at the same stop. Check school updates, boarding rules and seats independently. The slider only tests the first arrival. It never shifts reminders.

Share only the timetable JSON if classmates need the routes. Personal backups include your trip settings. The page keeps no automatic draft.
