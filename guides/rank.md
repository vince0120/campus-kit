# 选题试分

[在线使用](https://vince0120.github.io/campus-kit/rank/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-rank.html) · [全部工具](../README.md)

[English](#topic-match) · [课程项目工具单](https://vince0120.github.io/campus-kit/#kit=rank,meet,notebook,cite,xref,pitch,deck,peer) · [数据、算法与核对结果](../research/rank-study.md)

**两道题各有两个名额，四个人选，怎么还会有一个人候补？** 先看「名额使用」。A 和 B 共用一位导师，导师最多带三人。给 B 单独加一席，还是有一人分不到。

[![两种选题方案、候补者的同等选项与导师增加一席后的名单](../research/rank-demo.gif)](https://vince0120.github.io/campus-kit/rank/)

## 用城市观察课试一遍

1. 班上 11 人，10 人填写了志愿，S11 还没填。最多能分到 9 人。点「已填候补」会看到 S03。点 S03 再试着让这位同学分到 A，看看谁会变成候补。预览不会改名单。
2. **平均顺位优先** 让 8 人拿到第一志愿，1 人拿到第三志愿。**末位优先** 让 6 人拿到第一志愿，3 人拿到第二志愿。两张卡可以切换。「两种分法相差 3 人」能看具体变化。
3. 点「看依据」。S01 至 S04 只填过 A、B，这两题合计最多三席。点「共享组 LAB 试加 1 席」，S03 拿到 A，S04 改到 B。其他人的结果保持不变。点「返回原方案」撤回试算。
4. 导师没法多带人？点「不加名额呢？」。可以征询这四位同学中是否有人愿意多填 C、D、E、F 之一。某些选项现在已满，也可能通过连带调换腾出位置。需要本人同意后再录入新志愿。

## 把班级表格带进来

点「录入志愿」和「清空三表」。分别粘贴三张表，也可下载示例 CSV 修改。每张表按以下顺序排列，第一行可用示例表头。没有共享限制时第三张表留空。

**题目**　每题一个代号。名额为 0 表示本轮暂停。

~~~csv
题号,题目,名额,共享组
A,河流水质,2,LAB
B,降雨地图,2,LAB
C,校园树木,1,
~~~

**志愿**　每人一行，首列填不具名代号。志愿从左到右排列，并列用等号连接。S03 把 A 和 B 并列第一，C 是第二。S04 没填志愿。保留名单中的空白答卷有助于区分未填和候补。

~~~csv
学生代号,志愿1,志愿2
S01,A,B
S02,B,
S03,A=B,C
S04,,
~~~

**共享上限**　同一导师、实验室或同一套设备可以覆盖多个题目。一个题目至多属于一个共享组，组上限和题目名额同时生效。

~~~csv
共享组,共享上限
LAB,2
~~~

- 可粘贴制表符分隔的数据或用英文逗号分列的 CSV。也可读取 UTF-8 文本和普通 XLSX。多工作表文件要分别选择对应表，点「读入此表」。遇到公式、隐藏、合并等情况，先核对可见范围并粘贴为值。
- 使用 S01、T02 这样的短代号，保留前导零时请将单元格存为文本。大小写需一致。不要使用真实学号、姓名或联系方式。输入最多 400 人、250 个题目、250 个共享组、每人 24 档，全班共 9,000 项志愿。
- 每个志愿必须是已有题号。同一人不能重复填同一题，也不要在两档之间空一列。题目暂停时保留原来的志愿序号。名额和上限为 0 至 999 的整数。
- 选「调整名额」可以一起调整多项，结果始终与最初输入比较。「两种分法相差」在同一套名额下比较规则，「看变化」在同一规则下比较名额的前后变化。

![试排结果与导师名额](../research/rank.png)

## 公布前先说明规则

两种分法都优先安排尽可能多的填报者。只有填过的题目才会被分配，每人至多一题。**平均数和最末顺位都只计算已分到的人**。未填、候补另外列出。请一并查看这两项，尤其是在填报人数超过可用名额时。

- 平均顺位优先在最大人数下最小化顺位之和。末位优先先让最差的已分配顺位尽量小，然后再降低顺位之和。顺位 1 代表第一志愿。
- 同等方案展示的是某个人在满足同一目标值时可以得到的其他结果，每种都有一组可实现的变化。这些选项不一定能同时实现。平均顺位相同时，最末顺位仍可能改变。
- 如果在试算名额，先满足选定规则，再尽量少改动原先名单。之后用事先约定的复现编号生成同分权重。输入顺序无关，固定数据、版本和编号可以复算。同分权重不保证人人等概率。请在收集志愿前约定规则与编号。
- 本工具只处理学生单向志愿。学校若有成绩、优先级、团队捆绑、导师选择、最低开班人数等条件，还需另行审核。不会向学生发送消息或写入教务系统。

## 导出和隐私

「下载汇总页」生成无脚本的单页 HTML，可离线查看或打印。只含人数、顺位、规则和复现编号，不列题名、代号、个人志愿。小班场景下汇总信息也可能让人猜到个别选择，发布前请核对。

「保存明细 ZIP」包含个人志愿、两种方案的名单、同等选项、输入表、汇总页和 JSON 备份。试算时另附变化表。只交给有权限的负责人。页面刷新会清空输入。要继续工作，解压后在「录入志愿」中用「恢复 JSON」读入 plan.json。恢复会重新计算。试算时 CSV 给出试算后的上限，JSON 同时保存原表和调整量。

## Topic Match

[Open the English demo](https://vince0120.github.io/campus-kit/rank/?lang=en) · [Course project kit](https://vince0120.github.io/campus-kit/?lang=en#kit=rank,meet,notebook,cite,xref,pitch,deck,peer) · [Reproduce the checks](../research/rank-study.md#reproduction)

A and B each advertise two seats. Four students chose only these topics. Their shared supervisor can take three students. Increasing B alone leaves someone waiting. Raise the LAB limit by one instead. S03 gets A and S04 moves to B.

[![Compare two objectives, inspect a waitlist alternative and test a shared limit](../research/rank-demo-en.gif)](https://vince0120.github.io/campus-kit/rank/?lang=en)

1. Choose **Enter choices**. Clear the three demo tables or download the example CSV files. Paste cells or load UTF-8 CSV, TSV or an ordinary XLSX worksheet per tab. Use aliases and store numeric IDs as text.
2. Topics take a code, title, seat count and optional pool code. Each ballot starts with a student ID followed by choices in rank order. A=B in one cell and C in the next means A and B tie for first and C ranks second. Keep nonresponses as ID-only rows. Pools take a code and a shared upper bound.
3. Compare both rules. Maximize the number placed on submitted choices first. **Lowest average** then minimizes the rank sum. **Best worst rank** first minimizes the worst rank among placed students, then the sum. Nonresponses and waiting students are separate. Review both counts.
4. Select a student for an attainable alternative. Each alternative is independent. Select **Test limits** for a capacity trial. This minimizes disruption after satisfying the placement objectives. Agree on a seed for residual ties in advance. It allows reproduction, without guaranteeing equal odds.
5. Export an aggregate HTML summary or a private ZIP. A class summary omits IDs, titles and ballots. Small groups may still be identifiable. The organizer can restore plan.json from the ZIP. Nothing is sent to students.

Supports up to 400 students, 250 topics, 250 pools, 24 ranks per ballot and 9,000 listed choices. This is a planning aid for one-sided preferences. Institutional priorities, team requirements, supervisor rankings and minimum class sizes are outside the model.
