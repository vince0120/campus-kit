# 划分体检

[在线使用](https://vince0120.github.io/campus-kit/split/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-split.html) · [全部工具](../README.md)

[猜猜两个成绩哪个测的是新同学](https://vince0120.github.io/campus-kit/split/?quiz=1) · [实验与代码](../research/split-study.md) · [模型实验工具单](https://vince0120.github.io/campus-kit/#kit=split,curve,pair,notebook,plot) · [English](#split-check)

## 先用一分钟找一条漏掉的关联

课设想辨认新同学走路、上楼和站立的动作。如果同一位同学的一段视频放进训练集，另一段放进验证集，就很难用这个验证成绩说明模型遇到新人会怎样。

[![从一条缺了参与者编号的验证记录出发，查到它与训练片段的关联。比较两种重排方式并保存](../research/split-demo.gif)](https://vince0120.github.io/campus-kit/split/)

1. 练习表有 20 条记录。训练 14 条，验证 4 条，测试 2 条。点 **B03** 看原表第 7 行。它没有参与者编号，但和 B02 来自同一原片 b2。B02 和训练记录 B01 又都属于 P02。这三条需要一起移动。
2. 点 **按来源组重排**。原测试行保持不变，只重排余下 18 行。目标是其中 20% 做验证，完整的来源组一次要移动 3 条，所以这次分到 3 条，占 16.7%。
3. 在 **覆盖与比例** 和 **少改行** 之间切换。调整 5 行可以让每一类都在验证集里出现。调整 3 行也能消除跨组重合，但验证集里就没有「走路」。
4. 点 **换个例子**，再试「原片误入测试集」。原测试行全部保留，4 条与它们直接或间接相关的记录进入待核。它们不参加训练和评估。若编号被不同数据源重复使用，先补上来源前缀重新查。

![选中 G02 查看间接关联，左侧编号可以点开](../research/split.png)

## 导入自己的清单

点「导入清单」。可直接粘贴带表头的表格，也可选择 UTF-8 CSV、TSV 或分号分隔文件。每行一个样本，最多 12 MiB、5 万条记录、128 列和 160 万个单元格。不要填姓名、学号或实际媒体内容。

| id | subject | clip | label | split |
| --- | --- | --- | --- | --- |
| B01 | P02 | b1 | stairs | train |
| B02 | P02 | b2 | stand | val |
| B03 |  | b2 | stand | val |
| T01 | P07 | t1 |  | test |

只展示部分行。完整的练习文件可以在「换个例子」里下载。

- **唯一编号** 用样本编号或不重复的文件路径。缺少这一列时选「使用数据行号」，保留原表顺序。相同文件名可能来自不同目录，先区分。
- **原划分** 选 train、val、test 所在列。开发集 dev 计入验证，holdout 计入测试。没有原划分时请自己确认没有指定的测试集。不能把已留出的测试行混回去。
- **单一类别** 有类别时每行填一类，最多 120 类。测试行标签允许为空，也不参与平衡。回归任务可跳过类别列。多标签样本不能靠逗号拼接后当一类来平衡。
- **关联字段** 勾选 1 到 4 列。要测新人选参与者，要测新视频选原片，几列一起选时，同列里的任一相同值就能连线。每行至少有一个真实编号。缺失请留空，「未知」等占位文字会把不相干的行连在一起。类别、设备型号之类的公共属性不适合当编号。
- **检查条件** 点「检查关联依据」看各列的空白数与重合数。关联值会去掉首尾空格，默认保留前导零和大小写。勾选统一格式后还会进行 NFKC 规范化和小写转换。编号不完整、同物异名、采集时序和相似图片仍要另查。

## 固定整组与核对导出

「查每一行」支持按编号或来源搜索。点一条记录可让它的整组固定到训练或验证。训练要覆盖所有可用类别。只来自一个独立来源的动作只能留在训练侧。如果需要验证这个动作，得再采集一个独立来源。较大问题会标明启发式搜索，未找到方案时还不能断定无解。

「方案文件」提供下面几份记录。工具不移动原文件。换划分后请重新训练并说明之前看过哪些测试信息。

| 文件 | 用途 |
| --- | --- |
| 方案 JSON | 机器读取。保留准确编号、组号、原去向、新去向、手动指定条件和原表校验值。重新打开原表，选择相同列和归一化方式，再选「用原表复核已有 JSON」，核对通过后可恢复 |
| 行表 CSV | 人工查看。防止公式样式的内容被表格软件执行，会添加安全前缀。前导零等仍可能被表格软件改变，编程接入用 JSON |
| 原表跨集合记录 | 只列出原划分中有跨集合关联的组，可逐行回查 |
| 数字摘要 | 不含样本编号、来源值和类别名，适合写入课程报告。分享前仍需确认小组授权 |

JSON 和两份 CSV 包含样本编号。保存到本机，别提交到公开仓库。原始清单不在 JSON 里，自己另存一份。可选用 Python 复核，命令见[独立脚本](../scripts/check-split.py)。

## Split Check

[Try the quiz](https://vince0120.github.io/campus-kit/split/?lang=en&quiz=1) · [Model training kit](https://vince0120.github.io/campus-kit/?lang=en#kit=split,curve,pair,notebook,plot) · [Reproduce the experiments](../research/split-study.md#reproduction)

[![Trace B03 through its clip and subject, regroup rows, compare coverage and save the plan](../research/split-demo-en.gif)](https://vince0120.github.io/campus-kit/split/?lang=en)

**Can this score tell us how the model performs on new people?** Inspect B03 in the sample. It has no subject ID, yet it shares clip b2 with B02. B02 shares subject P02 with training row B01. All three should travel together for this task.

Choose **Regroup**. At a target of 20%, three validation records fit a complete group. The two test rows stay fixed. Prioritizing coverage changes five assignments and preserves all three activities on both sides. Fewer moves changes three assignments and leaves walking out of validation.

1. Paste a table with headers or import UTF-8 CSV or TSV. Use one unique sample ID per row. Keep the original split column if one exists. Map train, val and test. Use one optional class per row. Test labels are ignored.
2. Select one to four grouping keys. For new people, use subject IDs. For new recordings, use clip IDs. Equal nonempty values in the same column link rows, including indirect paths. Use blanks for missing keys and at least one key per row. Add a source prefix if IDs restart in another dataset.
3. Check which rows connect to test. They go to hold unless already in test. Exclude hold from training and evaluation. Open Rows to pin whole groups. The target percentage applies only to train and validation.
4. Use Files to save JSON and keep the original table. Reload the same table and column selection, then verify the JSON to restore the plan. Records include IDs. The Markdown summary omits IDs and class names. Use JSON for exact IDs because spreadsheet programs can reinterpret CSV fields.
5. Review missing keys and dependencies outside the metadata. A heuristic search can miss better proposals. Training from a clean start is essential after changing a split. Disclose prior test access.
