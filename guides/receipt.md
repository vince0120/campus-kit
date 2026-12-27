# 报销对票

[在线使用](https://vince0120.github.io/campus-kit/receipt/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-receipt.html) · [全部工具](../README.md)

[English demo](https://vince0120.github.io/campus-kit/receipt/?lang=en) · [English guide](#receipt-match)

社团办一场放映会。宣传品一起付了 120 元，店家分开开了 80 元和 40 元两张票。两位同学又各付了 29.90 元。如果只按金额排个序，哪一张票属于哪一位？

![已确认一组、候选一组，两笔同额待复核和一笔缺票](../research/receipt.png)

## 先试一次

1. 点「确认第 2 组」，把 120 元和两张宣传品发票放在一起。确认后这三条记录会一起移到下方。
2. 茶歇和文具都是 29.90 元。点选 P4 和 I11，核对校北店的摘要后再确认。假如两张票的日期或商家查不清，就留在「待核对」里。
3. 文具对好后，支付列表还剩瓶装水 18 元。完整核对清单会保留它。只下载已确认材料时，这条不会混入。
4. 点底部的「拆组」就能重新选择。项目内可以撤销和重做，也可以上下调整已确认组在材料包里的顺序。

## 换成自己的活动

点「开始自己的」建空白项目。逐条添加支付和发票，或分两次用「批量导入」粘贴带表头的表格。支持 CSV 和制表符，编号列可省略。请用同一种货币（人民币元）。

```csv
摘要,金额,编号
海报印刷,36.80,P-01
签到贴纸,21.20,P-02
```

```csv
摘要,金额,编号
图文店合开,58.00,I-01
```

金额以分为单位计算，不足一分的输入会提示修改。退款可用负数，请手动勾选相关支付及发票。同一侧编号不能重复，可以自定内部编号。用表格软件打开清单时，将编号列按文本导入以保留长编号和前导零。

## 怎样看候选

- 自动搜索只看正金额，尝试一对一、一对二、一对三及反向组合。先最大化对上金额，再最大化覆盖的记录数。已确认的记录不再参加搜索。
- **优先核对**表示该组合在上述范围内的所有最优方案中都出现。**有多解**表示只在部分最优方案中出现。**其他等额**可以单独对上，但会减少这一批的覆盖。商家、日期和用途都需要你核实。
- **仅比金额**表示相关的一组记录超过 18 条、候选超过 100 组或计算超过 65,000 个搜索状态。整批候选超过 6,000 时，点一条记录只列出最多 80 个局部候选。
- 如果一张合开票对应四笔或更多支付，或者需要多笔对多张，清空选择后直接多选两边的记录。两侧各有至少一条、总额相等才能确认。总额恰好一致也不能保证材料归属正确。

## 原件与清单

- 点铅笔加附件，或在已确认的组里点具体记录。支付侧可分别选订单、支付证明。发票侧可附发票。合并证明只附一次，重复文件会提示。已确认的金额要先拆组才能修改。
- PDF 首页如果有明确的合计或发票号码，工具会给出待复核的提示。只有点「填入空白项」才会写入，不替换已有字段。扫描件和照片需要人工填写。复杂排版、无文字层、非人民币和多张票合在一份文件里都可能无法正确读取。
- 「保存进度」下载的 JSON 包含摘要、编号、金额和附件校验值。原件由你自己保留。重开 JSON 后，点「重连附件」一次选择本机原件，按内容重新关联，同名文件可区分，改名也能找回。重新压缩过的文件请手动替换。
- 完整 CSV 包含未确认记录，默认不带编号。ZIP 只打包已确认的记录，含一份组内清单。每组按发票、订单、支付证明排序。原文件内容不改，文件名按组序和行号生成。
- 支付和发票是同一笔支出的两侧，请分别统计。每个项目最多 120 条记录，每行 8 份附件，单件不超过 20 MB，合计不超过 200 MB。支持 PDF、JPEG、PNG 和 WebP。

资料在本机处理，关页前请保存。分享前检查附件、文件元数据和下载的清单。这个工具只整理材料，不验真、不代交、不判断报销资格。按本校及本次活动的要求准备材料。

## Receipt Match

Start with a blank event. Import two CSV or TSV tables with **item**, **amount** and optionally **reference**. Use CNY. Click a suggestion or choose rows on both sides. Match amounts first, then verify dates, vendors and original documents yourself.

Suggestions compare positive amounts one-to-one or one-to-many, up to three on the larger side. Larger matches, many-to-many cases and negative refunds can be handled manually. Confirmed groups are locked until unlinked.

Save the JSON project and keep the original files separately. Reconnect them by content after reopening. Export the review CSV for outstanding rows or pack confirmed originals in order. Sensitive data in the original files is unchanged. Check your school’s requirements.
