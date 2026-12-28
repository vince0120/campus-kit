# 课表取格的识别边界

[试用](https://vince0120.github.io/campus-kit/grid/) · [操作指南](../guides/grid.md) · [目录调研](README.md)

一张图到日历有四件容易混淆的事。先要找到每个课块，再判断星期和节次，还要把课名、教室和钟点读对。最后，同一个钟点要落到正确校区的真实日期上。下面分开报告。所有图片在浏览器本机跑，公开截图仅用于开发核查，仓库不包含它们的副本。

## 八张公开示例

这些界面展示的是 **四种课程安排**。有换色和换主题的重复，全部参与过开发。对每一张分别核对星期、第一节和最后一节，三个字段都对才记 1。每个目标只匹配一次。这里没有评价整门课的标题准确率，长课名断行、教师名和楼名都有误读。

| 来源 | 截图 | 三个位置字段正确 / 目标 | 教室编号首选 / 计入备选 / 可比 | 前八节钟点正确 / 比较数 |
| --- | ---: | ---: | ---: | ---: |
| [晴课表](https://github.com/cakeni/CourseSchedule/tree/ae1432dbc57807f66480141332db37acd9e861e9/docs/screenshots/2026-09-refresh) | 2 | 18 / 18 | 15 / 16 / 16 | 16 / 16 |
| [课序](https://github.com/lcymxm/classflow/blob/30c466a5c456b7dde01cfc42a3178f83e87de7a6/docs/screenshot-week.png) | 1 | 10 / 10 | 6 / 6 / 10 | 0 / 8 |
| [清笺课表](https://github.com/HertaSta/QingJian-CourseTable/tree/67e46087cbd2bfa0f3b98bacb7da4c1ca067982d/%E9%A2%84%E8%A7%88%E5%9B%BE) | 5 | 55 / 55 | 52 / 55 / 55 | 37 / 40 |
| 总计 | 8 | 83 / 83 | 73 / 77 / 81 | 53 / 64 |

- 八张图共提出 83 个课块。只比较字母和数字组成的教室编号，大小写、空白和中文建筑名不计。两张图里的体育馆没有编号。备选一列取首选或备选中任一命中，实际仍需人检查。比如一张图里浅色的 A101 会多读出一个 l。保留原始位置，在相同区域用英文单行模式复查，识别结果供人选择。
- 钟点评测取每张图的前 8 节。每节开始和结束都对才算对。默认框选到有课的最后一节，读出完整时间对 54 组，其中 53 组正确。一处把 11:15 读成 14:15，触发时长与相邻重叠检查，一共标出 3 组。另有 8 组因桌面全屏截图的数字过小而缺失，2 组在最后一堂课之后。没有警告也需要核对，换一张图可能产生看起来合理的错时。
- 对照图分别为 `schedule-light.png`、`schedule-dark.png`、`screenshot-week.png` 和 `shot_01`、`shot_21`、`shot_22`、`shot_23`、`shot_24` 开头的五张 PNG。把相应版本的原图放进同一目录，用 [脚本](../scripts/eval-grid-cards.cjs) 按 SHA-256 匹配输入。脚本不下载文件，也不输出课名或原始识别行。

## 模拟版面与午休留白

[生成器与评测](../scripts/eval-grid-layout.cjs) 固定随机种子。每组 60 种安排，5 或 7 天、10 或 12 节，周一可能没课，部分早晨没有课。每门持续 1 至 3 节，宽度 416、732 或 1152 像素，浅色和深色背景。相同安排分别生成原图、JPEG、带午休留白、留白加 JPEG。JPEG 用浏览器质量参数 0.76，留白在第 4 节后，高度为一节的 0.84 倍。四种条件共用课表，不能按四倍独立样本理解。

定位用矩形交并比至少 0.55、按交并比递减逐一匹配。等高校准先用第一门匹配到的课提供真实星期和节次，按等高网格推算其他课。工具的自动列使用完全相同的候选框，在左边缘找有规律的文字行，按它们的纵向位置计数，无需提供第一门的真实答案。在这几批图上，所有提出的框都能匹配，自动列的数量也等于其匹配数量。整图正确要求没有额外框、没有遗漏、每门星期及起止节次都正确。

| 用途和种子起点 | 条件 | 课块总数 | 等高且给出一门真值 | 工具自动 | 整图正确 / 60 |
| --- | --- | ---: | ---: | ---: | ---: |
| 开发 12100 | 原图 | 835 | 832 | 834 | 59 |
| | JPEG | 835 | 749 | 807 | 49 |
| | 午休 | 835 | 291 | 834 | 59 |
| | 午休和 JPEG | 835 | 280 | 805 | 48 |
| 复测 52000 | 原图 | 804 | 794 | 804 | 60 |
| | JPEG | 804 | 713 | 776 | 47 |
| | 午休 | 804 | 275 | 804 | 60 |
| | 午休和 JPEG | 804 | 272 | 777 | 46 |
| 最后独立抽样 73100 | 原图 | 826 | 822 | 826 | 60 |
| | JPEG | 826 | 761 | 816 | 52 |
| | 午休 | 826 | 282 | 826 | 60 |
| | 午休和 JPEG | 826 | 279 | 815 | 51 |

第二组跑过后，公开示例里的一排星期标题被收成了课程。收紧第二轮候选的宽度限制后，第二组 JPEG 条件从 777 个降为 776 个，表中全部为修改后的版本。第三组是在这次修改后才跑的，仍使用同一个版面生成器。这组数字反映同类规则画面的表现，不覆盖任意学校课表。

缺少左栏、时间标签截断、多行字间距不稳、上下午节高不同、单色课块连在一起、课外列表或表头不从周一开始，都可能出错。工具无法判断周一这一格实际是否周一，也不知道左栏第一个数字一定是第 1 节。可以用一门课校准原点，用下午第一门课单独校准下半张图，再逐门检查。手动录入会保留在当前页，刷新前请导出。

## 日期和日历

[独立脚本](../scripts/eval-grid.py) 从应用的排课和日历函数产生文件，使用 Python 的 icalendar 和 zoneinfo 独立计算日期和时刻。12 个时区各选冬、夏两个起始周，26 周的课程组合含单双周、零散教学周和独立钟点。比较 24 份日历的 2,808 次课，标题、地点、起止时刻和提前 15 分钟提醒全部一致。另查文件行折叠、每份日历的 UID 唯一性。实际浏览器下载、停调课、冲突拦截、夏令时空缺与重复时段另见[单元测试](../tests/grid.test.cjs)和[浏览器测试](../tests/grid.browser.cjs)。

### 复现

Node.js、Playwright 和 Chromium 用于版面和浏览器测试。另备 Python 3.10+、icalendar 和系统时区库或 tzdata。实际测量用 Chrome，字体栅格化、浏览器 JPEG 编码和模型版本可能改变结果。示例动图另需 sharp。

```sh
node scripts/eval-grid-layout.cjs
node scripts/eval-grid-layout.cjs --held-out
node scripts/eval-grid-layout.cjs --confirm
node scripts/eval-grid-cards.cjs path/to/reference-images
python scripts/eval-grid.py
node --test tests/grid.test.cjs
node scripts/offline.cjs
node tests/grid.browser.cjs
node scripts/preview-grid.cjs
```

## Evaluation notes

The eight public screenshots cover only four underlying schedules. All were used in development. The 83 matches measure weekday and period boundaries. Of 81 comparable room codes, 73 match the first suggestion and 77 match either suggestion. Only 53 of 64 clock pairs are correct, with all eight missing on the small desktop example. Course titles are unscored. Keep a copy of the timetable handy. The synthetic tests vary the layout and image compression. The separate calendar check compares 2,808 class occurrences across 12 time zones.
