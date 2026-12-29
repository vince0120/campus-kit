# 87.96% 和 95.78%，哪个能代表新同学

[先做一道小测](https://vince0120.github.io/campus-kit/split/?quiz=1) · [用自己的元数据表练习](../guides/split.md) · [Reproduction](#reproduction)

要测模型遇到新同学时能否认出动作，需要把这个人的所有片段留在训练集之外。这次对照中，符合这个条件的是 **87.96%**。同一批测验片段，若在训练时加入同一个人的其他片段，正确率变成 95.78%。两个成绩回答的是不同问题。

## 选题

[第六轮 GitHub Trending](trending-2026-12-29-pm.md) 的周榜第 10 位是 [MLflow](https://github.com/mlflow/mlflow)。[数据集跟踪文档](https://mlflow.org/docs/latest/ml/dataset/)展示了怎样把数据版本、来源和角色关联到一次运行。[MLflow #28244](https://github.com/mlflow/mlflow/issues/28244) 讨论了附带训练前检查结果的做法。对课程项目来说，在训练前先查清楚样本来自哪里，往往只需一张清单。

- 一位做毕业项目的同学在 [Ultralytics #22888](https://github.com/ultralytics/ultralytics/issues/22888) 里记录了对不同划分方式和分数差异的困惑。这是当事人的观察，原因仍待验证。
- [scikit-learn #12076](https://github.com/scikit-learn/scikit-learn/issues/12076) 和 [#24656](https://github.com/scikit-learn/scikit-learn/issues/24656) 都提到分组隔离和类别比例不一定同时满足。[官方分组验证说明](https://scikit-learn.org/stable/modules/cross_validation.html#cross-validation-iterators-for-grouped-data)解释了同一个人的多次记录之间为何可能相关。
- [GroupShuffleSplit](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupShuffleSplit.html) 的份额按组计算。[StratifiedGroupKFold](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.StratifiedGroupKFold.html) 尝试在不拆组的前提下保留类别分布。这里做一次训练与验证的划分，目标按记录数算，并且允许多列关联、手动指定整组、保护现有测试集。没有依赖上述项目运行。

## 两项独立验证

两项都用 UCI HAR 原始训练分区的 7,352 个样本、21 名参与者、6 类动作。没有读官方测试分区的特征与标签。网页的 20 条入门练习是虚构数据，和下面的真实数据实验分开。

### 1. 两次都考同样的 3,645 条记录

[复现实验代码](../scripts/eval-split-har.py)逐人处理。对当前参与者的每个动作随机抽取一半片段，奇数向下取整。固定这些测验片段，比较两套训练样本。

- **未见此人** 只使用其余 20 人的记录。
- **见过此人** 加入当前参与者剩余的记录。每加入一条，就从第一套中移除一条同类别的其他人记录。两边训练样本总数、各类别数量和测验片段完全一致。
- 对每条测验记录，在官方提供的 561 个特征上找平方欧氏距离最小的训练记录，以它的标签作为答案。遇到相同距离按原表先后。没有重新拟合特征、选择超参数或跨参与者汇总后再调阈值。

| 动作 | 测验数 | 未见此人答对 | 见过此人答对 | 错转对 | 对转错 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 走路 | 607 | 552 | 606 | 54 | 0 |
| 上楼 | 529 | 470 | 528 | 58 | 0 |
| 下楼 | 489 | 421 | 482 | 62 | 1 |
| 坐 | 639 | 490 | 561 | 74 | 3 |
| 站 | 681 | 581 | 614 | 40 | 7 |
| 躺 | 700 | 692 | 700 | 8 | 0 |
| 合计 | 3,645 | 3,206 | 3,491 | 296 | 11 |

按片段合计相差 285 条，即 7.82 个百分点。21 人各自的正确条数都上升，仍有 11 条从对变错。改用矩阵点积计算距离排序，六个类别的统计一致。UCI HAR 使用有时间重叠的滑窗，同一人的其他片段也可能含相近的原始信号。该对照同时改变了训练样本构成和时间邻近性，不能把差异全部归因于身份，也不能用它估计其他项目会偏高多少。这里没有把相互相关的片段当成独立受试者做显著性检验。

### 2. 只给样本编号、参与者、类别和划分列，能找到问题吗

[同一脚本](../scripts/eval-split-har.py)另用种子 1229 把训练分区打乱，取 1,470 行放进验证。这个故意构造的练习表用于检验工具，保留官方原文件不变。

| 项目 | 按行抽取 | 按人重排 |
| --- | ---: | ---: |
| 训练行 | 5,882 | 5,877 |
| 验证行 | 1,470 | 1,475 |
| 两边同现的人数 | 21 | 0 |
| 与训练同组的验证行 | 1,470 | 0 |
| 验证集出现的类别数 | 6 | 6 |

验证侧包含 4 名完整参与者，六个类别各有 248、218、196、254、278、281 行。按 20% 目标、优先覆盖、未指定组，2,323 行调整了去向。浏览器检查 2,097,152 种分配，包含全分给同一侧的两种无效情况。[独立的 NumPy 枚举](../scripts/eval-split-exact.py)只取两边非空的 2,097,150 种。该表中每个人都有六类，因此所有非空分法都能覆盖全部类别。最小计数误差为 18.8 行，乘以 100 的整数目标为 1,880，再用调整行数打破平局后只有一个最优分法。桌面和 320 像素宽的浏览器导出通过了[独立复核](../scripts/check-split.py)。

**这两项验证不能混用。** 87.96% 和 95.78% 来自第一项。第二项只看元数据和划分，未对其训练分类器。

## 规则与边界

1. 同一所选列的非空值相等就连接。不同列的相同值互不连接。用并查集得到不可拆分的组，用广度优先搜索展示一条最短连接路径。来源值默认去首尾空白，保留大小写和前导零。统一全半角选项会做 NFKC 和小写转换，可能合并原本不同的编号。
2. 只要组内有原测试行，该组的非测试行全部记为 hold，暂不参加训练与验证。原测试行固定。连续连接可能使待核范围扩大，需核对各列含义。计算时跳过测试类别。每行限一个类别。
3. 两边非空，训练含全部可用类别，指定组不得移动。默认先尽量减少验证缺失的类别数，只考虑尚有两个以上可用来源的类别。再最小化整体及各类验证行数偏差的绝对值之和。最后减少训练与验证之间的移动行数。切到「少改行」时将移动数提到前面。固定测试行、待核行都不计入这些数量。
4. 当可自由分配的组数 m 不超过 21 且 2^m ×（单组最多类别数 + 1）不超过 1,600 万，逐一枚举。相邻两步只改变一个组。更大的问题用四个确定性起点、单组调整和限量交换，页面会标记为启发式。没有找到可用方案时，此模式不能证明无解。
5. [独立小表枚举](../scripts/eval-split.py)生成 1,800 张表、19,680 行、1,579 项指定条件。用两两比较和集合扩张重建分组，对 47,237 种分配分别评估两种优先项。3,600 份评分、成员与约束检查全部通过。653 张表没有可用解，2,721 行与其原测试行关联，进入待核区。
6. 编号不全可能漏掉关联，编号复用也可能误合并。没有识别图像、推断身份或检查时间先后。若目标是未来时段、不同采集地点或不同设备，应另做对应的隔离设计。重排后要重新训练并报告先前看过的测试信息。

## Reproduction

The two exercises use only the official training partition. The first compares identical probes with and without the same subject’s other windows. The second creates a separate row-level split to audit. Accuracy results belong only to the first exercise. Overlapping time windows may also contribute to the gap.

Download the [UCI archive](https://archive.ics.uci.edu/static/public/240/human+activity+recognition+using+smartphones.zip) and keep it outside your repository. Run from the checkout root with Python 3, NumPy, SciPy and a recent Node release. The script reads only named entries and verifies the archive.

```sh
python scripts/eval-split-har.py path/to/download.zip --csv har.csv
```

Open [Split Check](https://vince0120.github.io/campus-kit/split/?lang=en). Import har.csv, use subject as the only grouping column, keep label and split mapped, then select Regroup with 20% coverage priority and no pins. Save the JSON plan as har.json. The following checks do not train a classifier.

```sh
python scripts/check-split.py har.csv har.json
python scripts/eval-split-exact.py har.csv har.json
python scripts/eval-split.py
node --test tests/split.test.cjs
```

The first command also works with a personal UTF-8 metadata file and its exported plan. It checks the source digest, row identities, original test membership, connected groups, pins, training coverage and counts. It does not certify that the selected keys capture every dependency. Do not upload personal records or the resulting ID map.

**Source and license**

Reyes-Ortiz, J., Anguita, D., Ghio, A., Oneto, L., & Parra, X. (2013). [Human Activity Recognition Using Smartphones](https://doi.org/10.24432/C54S4K). UCI Machine Learning Repository. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The exercise reassigns training windows for analysis and reports aggregate counts. No raw sensor windows, subject records or official test predictions are included.
