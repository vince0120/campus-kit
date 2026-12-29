# 两条线都停在 83，怎样看出哪条少了两个点？

[亲手查一遍](https://vince0120.github.io/campus-kit/lines/) · [如何导入自己的表](../guides/lines.md) · [Reproduction](#reproduction)

定陵和顺义在 23 点都测得 83。把两条线接到同一个图例色块上，很难沿着它们找到 19 点。切到同刻度分图，定陵中间断了两小时，顺义还留着 57、70 两个实测值。这三次读数可以在[示例](../docs/lines/example.js)和 UCI 原表中逐个找到。

## 从实验追踪到课程报告

[第六轮 GitHub Trending](trending-2026-12-29-pm.md) 的周榜第 10 位是 [MLflow](https://github.com/mlflow/mlflow)。[按轮次比较多次实验](https://github.com/mlflow/mlflow/issues/7060)和[区分自动分配的颜色](https://github.com/mlflow/mlflow/issues/12992)是两个真实的历史需求。后者已讨论过配色改进。这里关注另一个时刻，图表已经离开跟踪界面，出现在单栏论文、一页汇报或一张黑白复印件上。

- [Matplotlib #9460](https://github.com/matplotlib/matplotlib/issues/9460) 中的读者分享了自己难以区分两种默认颜色的经历。[亚利桑那大学的作图建议](https://accessibility.arizona.edu/documents-media/data-visualizations)提到直接标注、线型和符号。因此每条线在末尾重复自己的画法。也可以分图，读者不必在多条曲线之间找颜色。
- [matplotlib-label-lines](https://github.com/cphyc/matplotlib-label-lines) 能在线上放字，[ggrepel](https://ggrepel.slowkow.com/articles/examples.html) 展示了沿边缘排列标签的方法。[adjustText #182](https://github.com/Phlya/adjustText/issues/182) 提到移动文字后原有顺序和引线交叉的问题。曲线直标限制了几何形状，只在右边留一列标签，便于核对顺序和所需高度。
- 参考 W3C 关于[颜色](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)、[非文字对比度](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)和[复杂图](https://www.w3.org/WAI/tutorials/images/complex/)的说明。12 色原始笔画对白底的对比度最低约 5.76∶1，只检查原色与白底。细线抗锯齿、标记重叠、投影和相邻颜色仍需实看。图文版附有分组数值表。图的主要结论由作者填写。没有做读者实验或无障碍认证。

## 哪些地方可以移动

1. [读取](../docs/lines/data.js)时按曲线和横坐标查重。明确空值使线段中断。长表省略一行可能表示采样间隔更长，此时不推测该处应该有值。界面区分「缺测」和「未列」。没有任何实测值的组保留在数据表里。
2. [建图](../docs/lines/shape.js)时以全部已选记录的横轴范围为准。在右边界有实测值才画引线。提前结束的系列用符号和末次实测位置标记，图中的 @ 120 指第 120 步。没有推算曲线在终点的高度。
3. [排字](../docs/lines/layout.js)时在最终数据点的高度上从上到下稳定排序。每个标签先按本机字宽换行。保留完整标签高度和间隔，令 bᵢ 是从顶部紧挨排放时第 i 个中心的位置。每个实际中心写成 bᵢ + uᵢ。这样不重叠约束就变成 uᵢ 单调不降，且都在同一段剩余空间内。
4. 使用[相邻违序合并法](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.isotonic_regression.html)求解该一维最小二乘问题。以各目标高度减 bᵢ 作为初值，相邻两块违序就按标签个数合并求均值，最后限制到公共区间。引线起止端各位于一条竖直线上，两端次序一致。末值相同的引线共用起点。图内曲线仍然可以相交，符号也可能重合。
5. 标签需要更多空间时增加画布高度。汇报版优先让六个短标题的分图占两行三列，统一两轴范围、合并横轴名称、减少过密的刻度文字。空间不足会长高并提示。不会为凑满 16∶9 而删除观测。

## 每天一图，连续四年

数据取自 Song Chen (2017), [Beijing Multi-Site Air Quality](https://doi.org/10.24432/C5RK5G), UCI Machine Learning Repository，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。取 2013-03-01 至 2017-02-28 的 PM₂.₅ 小时记录。示例节选 2016-02-29 的六站，合并为宽表，将 NA 表示为空格位，中文界面译写站名。脚本用原归档比对内置示例全部 144 个位置。

全部 12 站按天组成 1,461 张表。共 420,768 个站点时刻，412,029 个有实测值，8,739 个空缺。每种版宽分别检查下列项目。

- 按原始空值独立切开，得到 20,041 段。17,467 个有记录的站点日内共 2,574 处内部断点。逐点反算横轴和纵轴，和原值差的绝对值均低于 10⁻⁷。
- 65 个站点日整天无值，211 个站点日有值但 23 点无值。每个后者均未画到右边界的引线。右边界读数相同的组合共 2,671 对，同一端点可能涉及多对。
- 以下为 Windows 下 Chrome 159.0.8154.108 的实际 SVG 测量。标题为日期，横轴 Hour，纵轴 PM2.5，站名沿用英文，显示末值。每行都用完整四年数据。

| 版宽 | 实际标注数 | 原位标签框冲突对 | 排版后文字重叠对 | 右侧引线交叉 | 文字越界 | 自动加高天数 | 最高画布 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 170 mm | 17,467 | 41,036 | 0 | 0 | 0 | 1,460 | 900 × 854 |
| 85 mm | 17,467 | 41,725 | 0 | 0 | 0 | 1,461 | 540 × 1,072 |

「原位」是假设把每一组完整的多行标签框放在末值高度时的纵向相交对数。排版后再用浏览器检查右侧文字行的实际矩形，两个方向都超过 0.1 CSS 像素记为相交。越界检查包括图上全部文字，容差 0.25 像素。两列检查的对象有区别。引线共端点不算交叉。Node 下的简化字宽模型还会给出另一套框计数，不能混用。

**代价是高度。** 单栏最挤的一天按 85 mm 放入文档约有 169 mm 高。台下能看到几条线、审稿人能否读懂结论，仍需按实际尺寸查看。字多时先缩短名称，或者分成两张图并保留可比的坐标范围。

## Reproduction

The six-site example preserves two missing hours and a tie. Daily tables cover all twelve stations. The checks measure endpoint annotations, line segments and coordinates. They do not establish readability for every person, font, dataset or printer.

1. Get the [original UCI archive](https://archive.ics.uci.edu/dataset/501/beijing+multi+site+air+quality+data) as `beijing.zip` outside the checkout. Keep the nested ZIP intact. The input SHA-256 is `b04da438b2f331ac0ffd45aebdfec0d20d2367feb5f6948c4b1f7ce1191e33c4`.
2. Use Python 3.10+ and a recent Node.js. For browser checks install Playwright and Chromium as described in [the test harness](../tests/browser.cjs). Set the environment variable `CHANNEL` to `chrome` for installed Chrome.
3. Run from the repository root. Omit `--browser` to check data and geometry without Playwright. Results that depend on installed fonts can vary.

```sh
node --test tests/lines.test.cjs
python scripts/eval-lines-layout.py
python scripts/eval-lines-air.py ../beijing.zip --browser
node scripts/offline.cjs
node tests/lines.browser.cjs
```

- [Independent layout check](../scripts/eval-lines-layout.py) enumerates 3,905 small inputs with heights 2 or 3, one to five annotations, targets from 0, 3, 8, 15 and 19, unit separation, and bounds 0 to 19. Enumerating 55,555 contiguous partitions with rational arithmetic gives the same centers and squared loss within 10⁻⁷.
- [Archive reader](../scripts/eval-lines-air.py) feeds the [coordinate check](../scripts/eval-lines-air.cjs) and [rendered SVG check](../scripts/check-lines-air.cjs). No station archive is shipped with the application.
- [Browser tests](../tests/lines.browser.cjs) also exercise metric selection, offline imports, project recovery, table navigation and actual downloads. On this setup, the 1,004 × 835 narrow chart and 2,646 × 1,488 slide PNGs together contain 4,775,588 opaque pixels. All three channels agreed at every pixel in black ink mode. The six-panel example fits a 1,120 × 630 SVG with 58 text nodes in English. Large panels or long headings may require more height.
