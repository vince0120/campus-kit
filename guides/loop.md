# 解题接龙

[在线使用](https://vince0120.github.io/campus-kit/loop/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-loop.html) · [全部工具](../README.md)

[从校园早八开始](https://vince0120.github.io/campus-kit/loop/) · [实验室八问](https://vince0120.github.io/campus-kit/loop/?v=1&set=lab&round=1&start=1) · [下载课堂接龙工具单](https://vince0120.github.io/campus-kit/#kit=loop,links,vote,bubble) · [English](#loop-cards)

早八连上两节课，每节 45 分钟，中间休息 10 分钟。你算出的下课时间，在哪张卡上？选中那张卡，接着算下一题。每站只去一次，回到起点就完成了。

[![解题接龙，校园早八第一题](../research/loop.png)](https://vince0120.github.io/campus-kit/loop/)

## 自己试，或邀同学接着玩

1. 在「换一局」中选题组、起点和轮次。同样的题组与轮次对应同一条路线。站号不变，换轮次会重新安排各站的卡顶。固定 01 为首站后，一共只有 $(n-1)!$ 条不同走法，题少时不同轮次可能重复。
2. 点选答案。选错可以再试，也可以翻开答案。选错或翻过答案的题会记入复习单。完成后点「遮住选项再练一次」，先口算，再翻开核对。忘记的题可以挪到队尾。首答分数保持不变。
3. 「邀请同学来一局」可以复制开局链接或保存带码 PNG。对方从你选的起点重新开始。只分享内置练习，不含你的得分、错题或所处位置。离线版能生成邀请图，扫码打开在线页需要联网。

[![从题目到记录条，再检查分成两个圈的卡片](../research/loop-demo.gif)](https://vince0120.github.io/campus-kit/loop/)

## 把课堂练习做成一圈题

在表格里写 3–24 行，第一列题目，第二列答案，第三列写解析或留空。选中数据行，不要表头，复制到「自己出题」。每行一题，列间用 Tab。也可以直接复制下面三行。

```text
2 的三次方是几？	8	2 × 2 × 2
6 与 9 的最大公因数是几？	3	6 和 9 都能被 3 整除
半径为 5 的圆，直径是多少？	10	2 × 5
```

- 标题、题目、答案和解析最多分别为 42、180、36、220 个字符。不要在单元格里换行。工具会整理空白，拒绝重复题目和重复答案。若有 1/2、0.5、50% 这样的不同写法，先检查学生是否能唯一作答。请自行确认单位、精度、同义词和题意。
- 「检查新题」之后点「使用新题组」。保存 JSON 可在另一台设备的「自己出题 → 打开 JSON」中继续，原路线也一起保存。只改题目或用轮次重排后，请重印配套材料。下载的 JSON 含答案和解析，练习题请勿用作保密试卷。
- 「打印题卡」可选 A4 或 Letter。学生题卡每页四站，大题卡一站一页。单面打印、按边框剪开，上方答案条与下方题目留在一起。学生看本站下方的题，找卡顶标着正确答案的下一站。内置题卡的码可单独开启一局线上练习，纸上接龙用不到手机。自编题卡不印二维码。
- 小组记录条可以设 1–48 组，按组数填写。每组按条上的起点走，依次填站号，最后填起点。教师答案单独下载，只有带班同学或老师保管。PDF 为栅格图，先检查打印效果和数学符号。
- 到「核对小组路线」粘贴站号，工具会找到第一处偏离。所有站都去过、还差一步回到起点时也会提示。

## 每个答案都有，怎么还会漏站？

打开校园早八第一轮，选「检查答案条 → 试试贴错两条」。把 01 和 02 的卡顶互换，六站会分成两个小圈。可以还原原版，或者按建议用尽量少的交换接成一圈。若采用的走法变了，先遮住旧二维码，按新路线重印教师答案。详见[分圈检查、独立枚举和 PDF 读回记录](../research/loop-study.md)。

## Loop Cards

[Play Campus mornings](https://vince0120.github.io/campus-kit/loop/?lang=en) · [Eight lab stops](https://vince0120.github.io/campus-kit/loop/?lang=en&v=1&set=lab&round=1&start=1) · [Classroom loop kit](https://vince0120.github.io/campus-kit/?lang=en#kit=loop,links,vote,bubble)

Pick a starting stop, solve the question and follow the answer to the next stop. Visit every stop and return to your start. Wrong guesses and reveals make a short review list. Hide the choices, recall the answer and check it. An invitation link or PNG starts a fresh copy of a built-in game. It includes no score or student data.

[![Solve a question, print the cards and detect two short loops](../research/loop-demo-en.gif)](https://vince0120.github.io/campus-kit/loop/?lang=en)

Choose **Make a set** and paste 3–24 tab-separated rows without a header. Each row has a question, an answer and an optional explanation. Make sure answers are unambiguous. Save JSON locally to retain the key. Load it later via **Open JSON**. No QR codes are made for custom content.

For paper play, print four cards per page or one large stop at a time. Keep each top strip attached to its question. Print the route slips separately for up to 48 groups. Start where your slip tells you. Record each stop including the return. Keep the teacher key separate. Check raster PDF pages for missing symbols before printing. The game works with no phones.

Use **Check a group route** to find the first deviation. If the cards form several smaller loops, enter the top strips in stop order. Restore the original strips or join the loops with the suggested swaps. If the resulting route differs, cover old codes and print the new key. [How we checked this](../research/loop-study.md#reproduction)
