# 续跑曲线

[在线使用](https://vince0120.github.io/campus-kit/curve/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-curve.html) · [全部工具](../README.md)

点 [第 340 步的 95.83%](https://vince0120.github.io/campus-kit/curve/)，再点「看原记录」。这个分数是在第一次训练中得到的，恢复训练时包含它的尾段已被替换。最后采用的分支最高为 **95.28%**，出现在第 180 步。第 240 步结束时是 95.00%。

![从旧分支的高分找到对应记录，比较保留值](../research/curve-demo.gif)

## 亲手接一次

1. 点击「从头拼一遍」。初次训练到第 360 步，但只有第 120 步的检查点用在第二段。
2. 打开 B，选择「保留 T 后续跑」，填 T 为 120，偏移为 0，点击应用。原先 120 步之后的所有指标都会移到旧尾段。
3. C 从 B 的第 180 步继续，本地计数器又从 0 开始。用同一接法，偏移和 T 都填 180。现在 3 个指标合计保留 75 条。若想重新对照，可以撤销。
4. 点选绿色最高值和橙色原始最高值来回查看。图中 80–360 步是放大的区间，点「看全程」回到第 0 步。上方数值始终按全程计算，图下的记录可用方向键或手指查看。

## 读自己的日志

先保留一份原始日志。点击「导入日志」，可多选、拖入或粘贴文本。只处理同一实验，先后顺序按训练事实手动核对。对比不同种子的最终结果请用[实验对照台](https://vince0120.github.io/campus-kit/pair/)。

| 来源 | 读取范围 |
| --- | --- |
| TensorBoard 事件文件 | 原始 TFRecord，简单数值和支持的零维数值张量。识别 SessionLog.START。跳过图片、直方图、向量和不支持的摘要 |
| CSV 或 TSV | 宽表如 `step,loss,acc`，长表如 `step,tag,value,wall_time`。TensorBoard 导出的 `Wall time,Step,Value` 也能读。时间默认秒，毫秒用 `timestamp_ms` |
| JSON 或 JSONL | Trainer 的 `trainer_state.json` 中的 `log_history`，记录数组或每行一条记录。每条要有 step 或 global_step，只用顶层数字指标 |
| MLflow 旧版本地文件存储 | 选择 metrics 下的三列单指标文件，每行依次为毫秒时间戳、指标值、步数。多指标请给各段的 value 分别改名。额外的数据集或模型字段不支持 |

可复制下面这段日志试试。第 10 步的 loss 有两个取值。两条都留下原始记录，只有你选中的值进入结果。

```csv
step,loss,accuracy
0,2.1,0.2
10,1.3,0.6
10,1.2,
20,0.8,0.7
```

## 决定怎么接

| 选择 | 先前各段 | 新段 |
| --- | --- | --- |
| 并列合入 | 全留 | 全部加入。适合同一次训练分开写的不同指标 |
| 从 T 开始替换 | 保留小于 T 的记录 | 从 T 起算。使用 TensorBoard START 时，T 填标记加偏移 |
| 保留 T 后续跑 | 保留至 T，含 T | 只用大于 T 的记录。适合重新带上早期历史的日志 |
| 忽略这段 | 不变 | 只留在核对表中 |

先加偏移再比 T，替换对所有指标都生效。即使重启后的验证还没跑，也不会沿用已替换的旧验证高分。只有同一指标的步数倒退才会建议额外分段，乱序写入可以改用并列合入。漏掉的重启可按原记录号手动拆分。

同一步同一指标数值完全相同时保留一条。不同值可逐组选，或按片段和记录顺序取先、取后。不会按时间戳猜顺序或做平均。冲突数显示未解决组数和总组数。修改接法会重置单独挑选。

## 带到组会上

- 保留值 CSV 用原单位和全部步数。SVG 使用当前视图。密集的图按像素保留端点和极值，不平滑。显示精度有限，点记录看原值。
- ZIP 还包含逐条去留表和方案 JSON。表中 A-3 代表文件 A 的第 3 个标量，原记录号另列。原始极值统计所有启用片段的有限值。并列极值以较早步为准。分数不能证明那个检查点文件还在。
- 下次按同一顺序载入原始日志，点「恢复方案」。每份原文件均须匹配，追加写入过的日志也需重新核对。
- 日志在本机处理。关页会丢失未导出的设置。导出省略文件名，仍可能包含敏感的指标名、时间、数值和文件摘要。分享前请检查。

最多 12 个文件、72 段、180 种指标、20 万条标量，合计 96 MiB。每个事件文件最多 64 MiB，UTF-8 文本最多 24 MiB。建议在电脑上处理大型文件。尾部未写完时检查提示，文件校验失败需重新复制。不读取模型权重、压缩日志、数据库或远程跟踪服务。

[完整静态截图](../research/curve.png) · [模型实验工具单](https://vince0120.github.io/campus-kit/#kit=curve,pair,notebook,plot) · [实验、来源与验证](../research/curve-study.md)

## Training Curves

[Try in English](https://vince0120.github.io/campus-kit/curve/?lang=en) · [Offline HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-curve.html) · [Model training kit](https://vince0120.github.io/campus-kit/?lang=en#kit=curve,pair,notebook,plot)

The 95.83% validation peak belongs to a superseded branch. Select the orange score, then inspect the source record. The retained run peaked at 95.28% and ended at 95.00%.

![Trace a peak back to the original training segment](../research/curve-demo-en.gif)

1. Choose logs from one experiment. Order the segments and check markers against your run notes. Keep independent seeds separate. Rename generic single-metric columns before combining different metrics.
2. Add any step offset first. **Replace from T** keeps old steps below T and new steps at or above T. **Resume after T** keeps old steps through T and only later new steps. Both affect all metrics. **Combine** adds observations without clearing old tails.
3. Try the built-in example. Resume after 120 for B. For C, shift by 180 and resume after 180. Resolve any unequal overlaps. First and last follow segment and record order.
4. Export the full-range, original-unit CSV or the current SVG. The ZIP adds an audit and a recipe bound to the exact input files in order. Inspect labels, times and data before sharing. No weights are needed.

The example uses training metrics derived from [UCI Optical Recognition of Handwritten Digits](https://doi.org/10.24432/C50P49) by E. Alpaydin and C. Kaynak (1998), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Simulated times and interruptions. [Reproducible checks](../research/curve-study.md)
