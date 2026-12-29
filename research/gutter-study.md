# 双面打印时，先补白还是先缩小？

[打开示例](https://vince0120.github.io/campus-kit/gutter/) · [操作指南](../guides/gutter.md) · [Reproduction](#reproduction)

封面后的第 2 页按正面设计，实际印到封底，就会让后面的装订边错位。在 [thuthesis #543](https://github.com/tuna/thuthesis/issues/543) 和 [#545](https://github.com/tuna/thuthesis/issues/545) 两条已关闭讨论中，作者和用户已经考虑过封面、授权页、正文与左右留白的关系。[fduthesis #87](https://github.com/stone-zeng/fduthesis/issues/87) 还举过电子提交遇到空白页的例子。这些历史讨论提供了使用场景，不能用来推断某个学校今天的要求。

[约克大学的硬拷贝建议](https://www.york.ac.uk/research/graduate-school/progression/thesis/format/hardcopy-guidance/)和[西澳大学 UniPrint 的图解](https://www.uwa.edu.au/uniprint/guides/preparing-your-thesis-for-print)都说明内侧取决于纸张的正反面。[PDF Arranger](https://github.com/pdfarranger/pdfarranger/wiki/User-Manual)可以选奇偶页、改纸型和加页边距。这里想先回答一个更具体的问题。改动一处，后面有几页会改善，几页会更糟？

## 一个已知答案的例子

[示例报告](../docs/gutter/demo.js)用虚构的校园观察数据写成。第 1 页是封面，后面八页按正文首面在右设计。另在原页 8 故意放一张太宽的表。

| 条件 | 总面数 | 用纸张数 | 达不到留白目标的原页 | 进一步缩小的页 |
|---|---:|---:|---|---|
| 直接居中 | 9 | 5 | 2 至 9 | 无 |
| 原页 2 另起正面 | 10 | 5 | 8 | 无 |
| 保留补白，按内容摆放 | 10 | 5 | 无 | 8，约为原大的 89.2% |

先补一面，纸张数不变。最终摊开时原页 7 和 8 相邻。印原页 8 所在的第 5 张纸时，正反面是原页 8 和 9。浏览器测试单独下载了这张纸、封面所在纸和整份副本，再逐面提取文字核对。

## 11 份公开文件

选取四个仓库中发布的模板样例或说明文档。[吉林大学学位论文模板 JLUThesis2020](https://github.com/maxuewei2/JLUThesis2020/tree/520a2d2693870c095c57c8549b4224726c14c34a)有单面、双面、删空白页和单独展开封面等多种输出。[非官方山东大学论文模板](https://github.com/GrooveSino/unofficial-sdu-thesis/tree/8c442b2fcf556d6967da836274803cbf57e10e8d)提供 Typst 示例。另取 [sysu-thesis](https://github.com/sysu-thesis/sysu-thesis/tree/e7622ca0133de891d0433979f5e180a8a4a64825) 和 [BIT-thesis](https://github.com/BIT-thesis/LaTeX-template/tree/b4605edd4f3fb93f698e9eb9e6d8e94ac7ff189b) 的样例与使用手册。精确文件名、固定提交和 SHA-256 见[样本清单](../scripts/gutter-sources.json)。仓库不附这些 PDF。

每个文件单独以 A4 竖排、双面左订、横页页首朝左试印，内侧 25 mm，其余 12 mm。这里选择一组示例参数来比较放置方法。文件作者可能采用完全不同的要求。展开封面按同一纸型试验只是为了测试尺寸处理。

| 样本编号 | 原页数 | 未检出内容 | 居中时不足 | 假定封面单独一张后不足 | 按内容摆放时缩小 |
|---|---:|---:|---:|---:|---:|
| jl-one | 25 | 0 | 1 | 1 | 1 |
| jl-two | 38 | 2 | 1 | 1 | 3 |
| jl-tight | 25 | 0 | 1 | 1 | 1 |
| jl-phd | 38 | 2 | 1 | 2 | 3 |
| jl-cover | 1 | 0 | 0 | 不适用 | 0 |
| sd | 14 | 0 | 0 | 0 | 0 |
| sysu | 23 | 0 | 3 | 2 | 0 |
| bit-guide | 48 | 0 | 4 | 3 | 1 |
| bit-grad | 20 | 0 | 0 | 0 | 0 |
| bit-phd | 19 | 0 | 0 | 0 | 0 |
| bit-master | 19 | 0 | 0 | 0 | 0 |
| **合计** | **270** | **4** | **11** | **10** | **9** |

- 中间两列是分开的条件。把原页 2 设为正面，在两份文件各减少 1 页不足，在另一份增加 1 页。后续两种缩放试验使用默认起点。11 份文件都没有达到工具主动建议补白的门槛。
- 先把大于纸面的页面等比缩到纸内，不放大小页。相对这个基准，按内容摆放额外调整 15 页，其中 6 页仅移动，9 页缩小。缩小数包含未检出内容而按整页留边处理的 4 页。7 页的部分原边框移出了纸面。按整页留边则进一步缩小 270 页，保留全部可见框。
- 一个容易误判的例子在 sysu 的原页 20。反面的右侧约 24.86 mm，低于目标约 0.14 mm。这个差值小于渲染器之间观察到的最大差异。需要看试印件。
- 这些样本来自相关模板，无法推算一般论文的出错率。没有在实体打印机上测量走纸、对位与裁切误差。

## 如何检测和复核

1. 按 [PDF.js 的可见框、旋转角和页面单位](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html)绘制白底，忽略批注。常规页面每毫米约 4.5 像素，长边限制为 2,180 像素。把任一颜色通道比白色低至少 8 级的像素计入。保留孤立小点，页眉、底图、页码和扫描边也算。四个极值给出可见内容的估计范围。与留白线的距离不超过 0.5 mm 或摆放后两个采样间隔中的较大值时标为「接近边界」。
2. 按原页顺序排纸，不删原页。设为另起正面的页若本应印在反面，先补一个空白面。试验另加一个起点时，后续正反面只会改变到下一个已指定起点之前。倒序扫描这个区间的收益，分开计数消除和新增的越线。明显越线得到改善的页数减去所有新增越线数达到 2 才主动提示。用 550 组不同起点逐一重排，核对每个候选的变化。
3. 按内容摆放只移动越线页，必要时等比缩小。向内再留 0.8 mm 或 1.5 个基准采样间隔中的较大值。选符合目标、离居中位置最近的平移。极淡的线或渲染缺失的内容仍可能被截掉。整页模式使用完整可见框，未检出内容的原页也采用整页模式。
4. 用 [pdf-lib](https://pdf-lib.js.org/docs/api/classes/pdfdocument)把页面底稿作为 Form XObject 放在新纸上。输出重新由 PDF.js 打开，检查尺寸、留白和标记位置。不会写入原文件。链接与批注不迁移，框外资源可能仍在。请保留原稿并核对电子提交版本。

## Reproduction

The [Node evaluation](../scripts/eval-gutter.cjs) reads fixed versions of the public examples and uses the browser code offline. The [independent check](../scripts/eval-gutter.py) renders the original and saved pages with MuPDF at six pixels per mm. The test environment used Node.js 24.24.0, Playwright 1.62.1, Chrome 159, Python 3.13.5, PyMuPDF 1.28.2 and NumPy 2.1.3. Use a new output directory outside this repository.

~~~sh
npm install --no-save playwright@1.62.1
npx playwright install chromium
python -m pip install pymupdf==1.28.2 numpy==2.1.3
node --test tests/gutter.test.cjs
node scripts/eval-gutter.cjs ../binding-check --fetch
python scripts/eval-gutter.py ../binding-check/proofs public
python scripts/eval-gutter.py ../binding-check/proofs marks
~~~

Set CHANNEL to chrome for an installed Chrome. To run only the generated controls, replace --fetch with --marks-only and skip the public Python invocation. The script refuses to overwrite an existing proofs folder. To reuse downloads, copy the verified PDFs into a fresh input directory and omit --fetch. The generated PDFs are technical test outputs. Use each template according to its own terms.

**Public sample.** For each input page, take the largest absolute difference of the four detected edge positions. Two empty pages score zero and a blank mismatch fails. The median across 270 pages was 0.146 mm, the 95th percentile was 0.250 mm and the maximum was 0.339 mm. There were no blank mismatches. Both placement modes preserved extracted text after stripping whitespace on all 266 text-bearing pages. All 540 rendered output pages stayed within 0.5 mm of the required minimum margins. Text extraction and edge bounds cannot guarantee identical glyphs or undamaged interior artwork.

**Synthetic controls.** Four page shapes, three UserUnit values, four page rotations and two sets of offsets give 96 marked pages. Six existing blanks bring the total to 102. Each marked page has a non-zero origin, a smaller crop box, four colored fiducials, a label and a magenta mark outside the crop. All 384 expected color samples per mode were present. The outside marker stayed hidden. Blank status, paper dimensions and extracted text matched in both outputs. The maximum measured edge difference was 0.167 mm. Additional [browser tests](../tests/gutter.browser.cjs) cover manual starts, sheet selection, annotations, invalid input, cancellation and small offline screens.
