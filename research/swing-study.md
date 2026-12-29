# 两次峰值之间，摆球走了多远？

[单摆周期](../guides/swing.md) · [动手判断](https://vince0120.github.io/campus-kit/swing/) · [复现步骤](#reproducing-the-comparisons)

## 从热门项目到一道实验题

[12 月 29 日 GitHub 日榜](trending-2026-12-29.md)的 [NVIDIA Warp](https://github.com/NVIDIA/warp)擅长物理仿真。它提供了可视化的灵感。这里的摆球直接按小角度解绘制，无需额外模拟器。[Cosmos Notebook 的传感器提案](https://github.com/harveymarshall/cosmos-notebook/issues/50)和[物理课程数据集讨论](https://github.com/taspinar/physics-by-construction/issues/437)都提到把测量、曲线与实验解释放在一起。两条讨论只能说明有人提出过需求。

[phyphox 的单摆实验](https://phyphox.org/wiki/index.php?title=Experiment%3A_Pendulum)用陀螺仪和自相关估计周期，也提示了晃动问题。它的[陀螺仪导出配置](https://github.com/phyphox/phyphox-experiments/blob/497eb863a3c469146d885a657b4690b89b0391a8/gyroscope.phyphox)包含各轴与模长。[华盛顿大学的实验](https://faculty.washington.edu/chx/teaching/fbintro/control-in-practice/lab04-pendulum/)已能让学生在浏览器中检查角速度、衰减与摆幅。这里补充一道适合对着原始记录讲解的题。两列给出不同时长时，能否指出差异出现在哪一轮，又能否找回原表里的四行读数？

在小角度示例中，θ(t) = −0.38 cos(2πt / 1.8)。A 取带符号的角速度 ω，B 取 |ω|。半个周期后 ω 反号，B 已经重复。换成 ω² 也有类似现象，见 [Frequency doubling in a pendulum](https://www.researchgate.net/publication/346333812_Frequency_doubling_in_a_pendulum)。手机的合加速度还可能带有重力、安装偏角和多个轴的影响。观察到两倍关系只提示检查方向，不能据此自动改写某一列的周期。

## 一轮怎样确定

1. [读表并分段](../docs/swing/ingest.js)。严格递增的时间换算为秒，首个时刻的绝对值超过 10 万秒时先减去它。相邻间隔超过整表采样间隔中位数的 3.5 倍，或某列缺读数时断开。默认遇到轨迹尺未选点也会断开。时间缺失会报出行号。各连续段独立处理。
2. [先估计时间尺度](../docs/swing/meter.js)。每段至少 40 个点。按经过的时间积分取均值，等间隔重新分箱。箱数取原始点数、时长除以采样间隔中位数后取整、max(8192, ⌈55 × 时长秒数⌉) 的最小值。对减去中位数后的箱均值，仅在这一步按绝对值的第 90 百分位乘 1.75 限幅。去线性趋势，加 Hann 窗，补零到至少 4 倍长，FFT 后对峰附近做二次插值。目标周期 P 约 0.2–12 秒，要求至少 3 轮、每轮约 10 个采样点。峰左右各 1.6 / 时长的频带功率至少占 20%。同类多轴的推荐会参考最长连续段的频带集中程度。
3. 回到原时间戳，按时间做宽度 0.12P 的局部平均，减去宽度 P 的移动均值。以 0.3 倍局部均方根和 0.05 倍全段绝对值中位数中较大者作为滞回阈值。越过两侧阈值才确认过线。在所选方向的相邻两次过线之间计时，以线性插值确定两端，保留夹住它们的原始行号。两端距连续段边界不到 0.06P 的过线不计。
4. 间隔不足 8 个采样步或超出 0.72P–1.28P 会被搁置。一个连续段至少保留 3 轮和 60% 的候选，样本标准差除以均值不超过 0.14，才纳入汇总。因此 CSV 列出的是通过整段检查的各段内候选。汇总时再检查轮数和相对离散度。主值是中位数，频率取它的倒数。手动剔除可以撤回。
5. 两列计入时段的交集达到较长一列累计计入时间的 65% 后，才按 1/2、1、2 三种比值各自上下 6% 比较。至少 8 轮时比较首尾各约三分之一的中位数，相对变化达到 6% 就提示。连续 8 轮或更多时，若奇偶中位数相差至少两者均值的 3.5%，且相邻变化方向至少 80% 符合交替模式，也会提示。
6. 「找稳定段」从当前轴全程找连续至少 5 轮、各自偏离参考周期不超过 9% 的最长序列，前后各多留最多 0.4P。确认后对两列重新计时。边界移动会改变可用轮数。主动挑出稳定段可能掩盖真实的运动变化，请保留全程结果。

这些阈值是实现选择。扭摆、多频叠加、传感器饱和、采样混叠或不同轴测到不同运动，都可能产生看似稳定的错误答案。

## 公开数据对照

每条记录先算 100 × |所报间隔 / 对照值 − 1|，再在能够汇总的记录之间取中位数和最大值。下表的百分数描述两种测量方法之间的差距。对照值自身也有采样和方法误差。

| 记录及 A 列 | 有汇总 | 绝对相对差中位数 | 最大值 | 两列关系 |
| --- | ---: | ---: | ---: | --- |
| 阻尼摆，清洗后角度 | 45 / 45 | 0.1145% | 0.6065% | 45 组接近相同 |
| 同批，清洗后角速度 | 45 / 45 | 0.1272% | 0.5698% | 45 组接近相同 |
| 同批，原始角度 | 45 / 45 | 0.1564% | 0.6178% | 45 组接近相同 |
| 手机，整个记录 | 12 / 15 | 0.4299% | 9.9466% | 8 组接近两倍，4 组不足以比较 |
| 同批，原作者的时窗 | 15 / 15 | 0.4516% | 3.3786% | 13 组接近两倍，1 组其他，1 组不足以比较 |
| 同批，工具建议时窗 | 15 / 15 | 0.4403% | 4.0720% | 13 组接近两倍，1 组其他，1 组不足以比较 |

**45 次阻尼摆实验。** [EnzeXu/Damped_Pendulum_Dataset](https://github.com/EnzeXu/Damped_Pendulum_Dataset/tree/cbf82673641ecd65e902ad5c38a048387649a2a0) 的 5 种摆长、3 种条件各有 3 次重复。按清洗文件里的 is_peak 标记，分别算正侧相邻极值的时间差和负侧相邻极值的时间差，合在一起求中位数，作为同一实验的对照。原始和清洗版本来自相同的实验。数据出处为 Enze Xu, Toon Tran, Hongjue Zhao, Yuchen Wang, Mengdi Huai, Huajie Shao, [Identifying Invariant Physical Dynamics Across Multiple Environments](https://openreview.net/forum?id=xvQYvYEGhj), TMLR 2026。

**15 次手机实验。** [gracedo1/pendulum-acceleration-analysis](https://github.com/gracedo1/pendulum-acceleration-analysis/tree/1bd816fbde2c1f52aefd6496c22618b6ea995e56) 的 y 轴线性加速度与合加速度。用 results/trial_results.csv 的 T_exp_s 对照 A 列。整段与两种选段使用同一批文件。整段的百分数漏掉了 3 份未能汇总的数据，不能据中位数更小就说整段更准。

- angle30_trial2 约 170 秒。作者用第 10–75 秒，报告 2.2352 秒。整段测得 2.0128 秒，前后变化约 −13.4%。按作者时段重算为 2.2542 秒，建议时段约 10.93–89.92 秒，给出 2.2265 秒。
- cardboard20_trial1 的建议时段为本组偏差最大的例子。2.1449 秒与原作者的 2.061 秒相差约 4.07%。稳定区间仍可能与实验作者的选择不同。

## Reproducing the comparisons

The six rows reuse **60 distinct recordings**. The first three compare against same-side peak spacings from 45 damped pendulum trials. The last three compare y-axis intervals against the authors' reported values for 15 phone recordings. Three full-length records failed the stability rule. These are method comparisons on existing measurements. The public files are not bundled.

Run the following from the repository root with Node.js, Python, NumPy and SciPy. The comparison used Node 24, NumPy 2.1.3 and SciPy 1.15.3. Omit the last argument to use synthetic checks alone.

~~~sh
node --test tests/swing.test.cjs
python scripts/eval-swing.py
git clone https://github.com/EnzeXu/Damped_Pendulum_Dataset.git ../swing-data/xu
git -C ../swing-data/xu checkout --detach cbf82673641ecd65e902ad5c38a048387649a2a0
git clone https://github.com/gracedo1/pendulum-acceleration-analysis.git ../swing-data/phone
git -C ../swing-data/phone checkout --detach 1bd816fbde2c1f52aefd6496c22618b6ea995e56
python scripts/eval-swing.py ../swing-data
~~~

[Python controls](../scripts/eval-swing.py) call the [actual JavaScript measurements](../scripts/eval-swing.cjs) through a local process. Seeds 1117 and 67204 each generate five groups of 24 cases with irregular sampling and noise, plus 32 nonlinear pendulums. The latter integrate the equation of motion with DOP853 at initial angles 5°, 20°, 45° and 75° and compare ω and ω² with the [finite-amplitude solution](https://sites.science.oregonstate.edu/~gibsonn/Teaching/MTH323-010W19/Supplements/nonlin-pendulum.pdf#page=3). The parameter for [SciPy ellipk](https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.ellipk.html) is m = sin²(θ₀/2), giving T = 4√(L/g) K(m).

All 304 generated pairs returned the expected ratio. The largest absolute relative differences were 0.6963% for A and 0.2593% for B. None of 240 controls with noise alone, ramps, steps, two cycles or flat signals yielded a stable A result. These controlled cases cannot measure general performance on arbitrary sensors. See the [browser checks](../tests/swing.browser.cjs) for the offline interface, crossed-out points, touch selection and file exports.
