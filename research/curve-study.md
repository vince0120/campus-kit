# 恢复训练后，哪一段日志仍属于当前实验？

[中文示例](https://vince0120.github.io/campus-kit/curve/) · [English example](https://vince0120.github.io/campus-kit/curve/?lang=en) · [使用指南](../guides/curve.md)

## 来源与适用范围

[GitHub 周榜](trending-2026-12-29.md)上的 MLflow 引出了一个课程实验问题。[MLflow #11982](https://github.com/mlflow/mlflow/issues/11982) 涉及同一步数下不同时间的数值比较，[TensorBoard #6782](https://github.com/tensorflow/tensorboard/issues/6782) 涉及重启前后日志的显示，[PyTorch #42379](https://github.com/pytorch/pytorch/issues/42379) 涉及分目录标量的重启清理。这些是用户当时记录的情形。这里做独立的实验记录核对，不判断原项目当前版本是否仍有相同问题。

工具只接续用户确认属于同一次训练的标量日志。文件选择顺序、系统时间、步数回退均不足以证明实际的权重继承关系。不同种子、超参数、验证集或独立模型要分开分析。恢复后的学习率等训练状态是否正确也要另查，可参考 [Transformers #34053](https://github.com/huggingface/transformers/issues/34053)。

## 有真实指标的可复现实例

示例取自 [UCI Optical Recognition of Handwritten Digits](https://doi.org/10.24432/C50P49)，作者 E. Alpaydin 与 C. Kaynak，1998，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。通过 [scikit-learn load_digits](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.load_digits.html) 读取。这里报告的是派生的汇总指标。没有打包原始图片。中断和时间是模拟的，优化和评估实际执行。

[生成脚本](../scripts/learn-curve.py) 对 1,797 个样本固定洗牌。取 1,437 个训练，360 个验证。像素除以 16，再加常数项。用 65 × 10 权重做多分类逻辑回归，学习率 0.22，批大小 64。每 5 步写入全训练集交叉熵，每 20 步再计算验证交叉熵和准确率。三个阶段使用固定但不同的抽样序列。

| 片段 | 初始权重 | 本地步数 | 保留记录 | 说明 |
| --- | --- | --- | --- | --- |
| A | 零初始化 | 0–360 | 39 / 111 | 实际恢复点是 120，A 的第 340 步 95.83% 位于被替换的尾段 |
| B | A 的第 120 步 | 120–180 | 18 / 21 | 120 步已由 A 记录。180 步是保留分支的 95.28% |
| C | B 的第 180 步 | 0–60 | 18 / 21 | 加 180 后去掉重复的起点。第 240 步准确率 95.00% |

保留 49 个训练损失、13 个验证损失和 13 个验证准确率。另有 72 条来自旧尾段、6 条为重复的检查点起始记录。保留的最高验证准确率与最终准确率不是同一个数。没有把这批验证结果当成独立测试性能。

## 读取和接续

- [TFRecord 格式](https://www.tensorflow.org/tutorials/load_data/tfrecord)包含长度和内容校验。两者均通过才解析[事件](https://github.com/tensorflow/tensorboard/blob/master/tensorboard/compat/proto/event.proto)和[摘要](https://github.com/tensorflow/tensorboard/blob/master/tensorboard/compat/proto/summary.proto)。从未写完的尾部抢救前面的完整记录时，先显示剩余字节数。损坏的校验会阻止该次导入。
- 只取 simple_value、受支持的零维数值张量、步数、时间与 SessionLog.START。向量即使只有一个元素也不当成标量。非有限数值不进入曲线。超出 JS 安全整数范围的整型张量、复杂类型或插件内容跳过。当前不读取压缩的事件流。
- [PyTorch SummaryWriter](https://docs.pytorch.org/docs/stable/utils/tensorboard.html) 中的 purge_step 对应从 T 起替换。[TensorBoard EventAccumulator](https://github.com/tensorflow/tensorboard/blob/master/tensorboard/backend/event_processing/event_accumulator.py) 用于比较有 START 的单次实验。无标记的随机倒序不应盲目清除，页面只会提出分段建议。
- 兼容 [TrainerState](https://huggingface.co/docs/transformers/main_classes/callback#transformers.TrainerState) 的顶层 log_history 与[本地 MLflow 文件存储](https://github.com/mlflow/mlflow/blob/master/mlflow/store/tracking/file_store.py)的三列历史格式。默认键 value 必须由用户核实。没有连接任何服务。
- 步数加偏移后，从后向前维护后来各次切换对旧记录施加的共同上界。再逐段去掉新日志的重复前缀。剩余记录按指标和对齐步数检查相同值、冲突及人工选择。每条原记录在 audit.csv 都有位置。
- 曲线不平滑。密集区同一像素列内取首、末、最低与最高点，极多的断线段改画点。图可能简化，CSV 保留全分辨率。只有前缀与之前保留的检查点在同一步同值时，才会借这个起点画出下一段连线。

## 实测与复现

[独立文件对照脚本](../scripts/eval-curve.py) 创建临时目录并在退出时移除，使用上游写入器和读取器。脚本通过 [Node 驱动](../scripts/eval-curve.cjs) 调用与页面相同的解析器，逐条核对指标名、步数、值和时间。测试使用 Python 3.13、tensorboard 2.22.0、tensorboardX 2.6.5、mlflow-skinny 3.19.0 与 NumPy 2.5.5。

| 对照 | 检查结果 |
| --- | --- |
| 9 种重启序列、26 份事件日志 | 分文件和按序拼成单文件各跑一遍，18 次均与官方读取器一致。各序列按一次统计为 670 条原始、347 条保留 |
| 28 个打包或原始字节数值张量 | 与已知输入一致。另跳过 6 个向量、非数值、类型不符、空或过大整数样本 |
| 9 份拼接流各 4 种截断和 4 种破损 | 36 份保留完整前缀并提示，36 份校验失败停止 |
| MLflow 本地 API 写入再读回 180 条 | 60 组同一步不同值，保留先写或后写各逐条核对。未选择前无法导出 |
| 500 次随机多段组合 | 与依次截尾并追加的独立算法逐项核对记录 ID、步数、指标、值 |
| 20 万条合成记录 | 桌面 Chrome 断网测试，CSV 重读行数 200,000，两个单点极值保留。大文件建议使用电脑 |

在单独的 Python 环境和已安装 Node 的目录执行。第一行会重新生成仓库示例。测试文件不需学生日志。

```sh
python scripts/learn-curve.py
python scripts/eval-curve.py
node --test tests/curve.test.cjs
node scripts/offline.cjs
node tests/curve.browser.cjs
```

生成指标另需 scikit-learn，实测版本 1.7.2。浏览器检查使用 Playwright，与仓库[开发说明](../README.md)相同。可直接查看[算法与导出测试](../tests/curve.test.cjs)和[浏览器步骤](../tests/curve.browser.cjs)。

## English summary

The teaching example uses aggregate metrics from a deterministic digit classifier. The interruptions and wall clocks are simulated. The branch resumed from step 120, then used a fresh local counter at 180. It ends at 240. Inspecting every input together would place the peak at 340, outside that branch.

The reference comparison covers uncompressed numeric scalar events and explicit START markers, including sparse validation. It checks the legacy three-field MLflow metric format and tests conflicts explicitly. Users must verify checkpoint lineage and metric identity. A log entry cannot prove that a checkpoint is still available.
