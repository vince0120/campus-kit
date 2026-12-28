# 课表取格

[在线使用](https://vince0120.github.io/campus-kit/grid/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-grid.html) · [全部工具](../README.md)

只有班群里发的一张周课表，也可以导入手机日历。先拿页面里的示例试试，截图里是 3 月 15 日那一周，共九次课。把第二门线性代数的教室核成 A103，核完其余课程，再读左边的上下课时间。最后可以给这九次课加上提前 15 分钟的提醒。

[English demo and instructions](#timetable-lens) · [识别效果和限制](../research/grid-study.md)

![从课块里核对教室号、读取作息、检查九次课并导出 ICS](../research/grid-demo.gif)

## 先把框和原图对上

1. 选一张清楚的周视图，横向每天一列，纵向一行一节。保留星期、左侧节次、课程和周末。用 PNG 原图效果通常更好。拖进网页也行。
2. 点击一门带编号的课，对照右边放大的小图核对课名和教室。数字 1 和字母 l 容易混淆。若出现另一种读法，先比对原图。点「看识别行」可以选一行作课名、教室，或补到课名末尾。
3. 先挑一门清楚的课看星期和起止节次。左侧有规律的标记能帮忙数节次，第一行默认算第 1 节。截掉了上午或部分星期，就用「校准」填这一门的真实星期和节次，看下方的变动预览。选中的课会重置为待核，其他已核的课默认保留。
4. 午休后整体错位，选下午第一门课，校准时勾「只校准这一行及下方的课」。已核过但实际有误的课需要另勾更新或单独修改。手画的新框也会按所在区域估计节次。
5. 隐藏编号看有没有漏课。可以框选补一门、手动添加、复制一格分开填单双周，或略过多余的框。检查网格之外的课。异步网课的开放期限不能直接当作上课时段。

如果已经有 Excel 或 CSV，直接用[课表查漏](audit.md)对照学校课表与已有日历。这里的输入限一张图片，不能自动读取教务系统。

## 核对学校作息

- 默认只导出截图所在周。选这周的周一，核对学校时区和每一节的时间。示例时间可能和你学校不一样。
- 看到上下课时间栏，可用「识别作息栏」，橙色框应对准每节的起止时间。工具识别到节间大块留白时会跳过去。手动改边界或行数时按等高分行，可上午、下午分两次，分别填开始节次。缺少一端请手填。每次只替换选中节次，其他节次保留原值。
- 没有钟点栏，可点「按课长生成」。例如上午四节，从 08:15 开始，每节 45 分钟，休息 10 分钟。下午四节从 14:05 开始。把以下两行粘进去。

```text
08:15 4 45 10
14:05 4 45 10
```

实验课有独立时间时勾「单独填钟点」，例如 `13:30-16:30`。时间跟随学校作息的课程，之后改节次表就会一起更新。单独指定时间的课仍用自己填写的时间。

## 把一次周课表扩展到学期

只在掌握完整开课周次后切到「整学期」。切换后需要重新核对课程。填第一周周一与教学周数，按实际情况选第一周是否算双周。用「批填周次」统一填写，单独的课程再改。比如 `1-8(单),10` 在第一周算单周时包括第 1、3、5、7、10 周。仅凭某一周的截图，无法还原另一周才上的选修课。

停调课以原始日期匹配，只执行一次。举例，3 月 15 日的光学实验改到 3 月 20 日第 1 至 2 节，换到 A 601。3 月 17 日全天停课。两端日期都要在所选的这一周或学期里。

```text
2027-03-15 | 2027-03-20 | 光学实验 | 1-2 | A 601
2027-03-17 | 休
```

未写课名的规则会作用于当天所有课。同一天多门同名课也可能一起移动。预览里查看每一项停调课、实际星期、课次总数和重叠。未核课程、无效规则、没有匹配的调课会阻止导出。确实需要的重叠要手动确认。

## 导出与隐私

**ICS** 覆盖全部选择的周，含停调课。文件按所选学校时区逐次计算，外地设备可按当地时间显示。夏令时切换带来的不存在或重复时刻会阻止生成。建议新建独立的课程日历，先试一周，避免重复导入。检查日历应用自己的提醒设置。[Google 日历导入步骤](https://support.google.com/calendar/answer/37118?hl=zh-Hans) · [Mac 日历导入步骤](https://support.apple.com/zh-cn/guide/calendar/icl1023/mac)

**规则 CSV** 保存调课前的课名、星期、节次或钟点、周次与教室。给课表查漏使用时，另外设置第一周、单双周规则、学校作息和停调课。单周模式按第 1 周记。CSV 不包含截图、核对进度或完整学期配置。

图片在浏览器本机处理。支持单张 JPEG、PNG 或静态 WebP，最多 24 MiB、6400 万像素、单边 12288 像素，解码后会缩小大图。最多 84 条，学期最多 32 周。可切换简体中文、英文、中英混合或只找课块。课名和教室会写入导出文件，请确认内容后再分享。刷新或关闭页面前保存结果。

![课表取格打开内置示例后的侧栏和原图](../research/grid.png)

## Timetable Lens

[Open in English](https://vince0120.github.io/campus-kit/grid/?lang=en) · [Test results](../research/grid-study.md#evaluation-notes)

![Check a room, compare start and end times, then save a calendar](../research/grid-demo-en.gif)

1. Open one clear timetable screenshot with days in columns. Verify the suggested weekday and periods. Use **Align** on a known class. If lunch shifts the later rows, realign from the first afternoon class only. Add missing boxes by hand.
2. Check the original image for each title and room number. Split a shared cell into separate classes if their weeks differ. Include off-grid classes manually.
3. Pick the Monday of the pictured week. Check the campus time zone and bell schedule. Read pairs of times from the image, generate them from period lengths, or enter them by hand. Some classes can use their own times.
4. Start with **One week**. Use **Whole term** only with known teaching weeks, such as `1-8(odd),10`. Review moves, cancellations and overlaps. Save an ICS file for a new calendar. The rules CSV omits dates, changes and reminders.

The tool reads printed Chinese or English locally. It can miss plain cells, tiny text and cropped days. One JPEG, PNG or still WebP up to 24 MiB and 64 MP. Save before closing. Files include the class names and rooms you accepted.
