# 考表找改动

[在线使用](https://vince0120.github.io/campus-kit/changes/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-changes.html) · [全部工具](../README.md)

# 考表找改动 · Exam Changes

[在线比较](https://vince0120.github.io/campus-kit/changes/) · [English demo](https://vince0120.github.io/campus-kit/changes/?lang=en) · [离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-changes.html)

![按课程和班级对齐新旧考表，标出日期、时间及考场的变化](../research/changes.png)

## 用一分钟找到哪一组换了机房

1. 打开示例，「高等数学 A」01 班从东区 A203 调到 C305。点「详情」可以看到原表第 3 行和新表第 4 行。
2. 数据结构 02 班分了两组。只看课程号和教学班无法判断哪一行对应哪一行。点「核对列设置」，把「分组」从「核对变化」改成「配对依据」。
3. 应用后能看到 A 组从机房 301 调到 306。点「未变」可以查 B 组。也可重新载入示例，在「待核对」中手选原表第 6 行和新表第 8 行，预览后确认配对。

## 换成自己的两张表

- 选原表和新表，分别打开未加密的 XLSX 或 UTF-8 CSV / TSV，也能粘贴带列名的单元格。第一份自己的数据会同时清除两份示例。刷新网页会清空当前数据。
- 预览时确认工作表和表头。表头可从前 100 个非空行中选择。标题、分页小计、尾注和多层表头需要自行裁掉，建议直接粘贴一个连续区域。每行代表一场考试或一个分组。
- 含纵向合并单元格时，可让下面的非空行沿用首行值。预览用黄色标记。隐藏行列也会读取，请仔细检查所选范围。
- 两份表列名不同时可以手选对应列。配对依据要尽量稳定，如课程号和教学班。待比较的时间、教室通常不适合作配对依据。如果配对依据本身改名，同一场可能会显示为一条移除和一条新增。
- 重复或空白标识不自动配对。手动核对时，只有确定某一行新增或移除才选「无对应行」。其他记录继续保留，手动选择可撤销。换表、交换或重新应用列设置会清除手动选择。
- 导出包含当前搜索和筛选的所有页。待核对组按来源逐行分列，命中其中一行会导出整组。只比较、导出启用的列。分享前请移除姓名等个人信息，并在表格软件中把编号列按文本导入。

## 读取范围

支持普通 UTF-8 XML、STORE 或 Deflate 压缩的 XLSX。工作簿上限 24 MiB，单个选用 XML 最多 14 MiB。每张表最多 10,000 个非空行（含表头）、120 列、21 万格、400 万字符。旧版 XLS、加密文档或不支持本地解压的浏览器，请复制必要区域粘贴。

常用日期、时间和全零编号格式会转为文本，不能完整还原 Excel 自定义显示格式。公式只读最后一次保存的缓存结果，缺失缓存或单元格错误会提示复核。必要时先重算并保存。默认只去除首尾空白，区分大小写、前导零和日期写法，可另选全角英文、数字、标点和连续空白的统一处理。

以最新教务通知为准，尤其要复核未匹配的场次和临时变动。

## Quick start in English

Open **Map columns**. Set **Group** to **Match key** to separate the two Data Structures groups. Only group A moves from Lab 301 to Lab 306. **Details** includes both source row numbers.

For your own files, select one worksheet per side or paste tables with column names. Confirm the header and check merged labels. Match on stable IDs, then compare dates, times and rooms. Key changes may appear as separate additions and removals. Duplicate keys need review. Hidden cells and cached formula values are included. Verify the official schedule before relying on the result. Filtered CSV exports include every page and entire matching review groups. Reloading clears the session.
