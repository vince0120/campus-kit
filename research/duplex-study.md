# 配页核对 · 纸张、扫描件与输出页码

[在线示例](https://vince0120.github.io/campus-kit/duplex/) · [使用说明](../guides/duplex.md) · [Independent checks](#independent-checks)

## 交错合并容易出错的地方

[12 月 29 日下午的 GitHub 榜单](trending-2026-12-29-pm.md)中，[MinerU](https://github.com/opendatalab/MinerU) 关注文档解析。课堂里还有一道更早的检查。把答题纸交给老师或解析器之前，能否确认每张纸的两面都在合适的位置？

[Stirling-PDF #414](https://github.com/Stirling-Tools/Stirling-PDF/issues/414) 记录了先扫正面再反向扫背面的操作。[NAPS2 #313](https://github.com/cyanfish/naps2/issues/313) 说明先剔除空白、再交错有时会让后续页面错位。[NAPS2 #303](https://github.com/cyanfish/naps2/issues/303) 讨论了保留页码信息、预览、反转和撤销。这里沿用问题描述，未对这些项目的现行版本做缺陷判定。

两种课程要求解释了为什么不能统一删掉空白页。

- [Tufts COMP 160 的暑期班说明](https://www.eecs.tufts.edu/~aloupis/comp160/summer/info.html)要求页序正确、页面朝上，没解出的题不交空白页。
- [佛罗里达大学的 Gradescope 指南](https://elearning.ufl.edu/supported-services/gradescope/)建议按固定模板提交时连备用空白页一起交，以便和题目对齐。

[扫描阈值的说明](https://www.naps2.com/doc/profile-settings)也提到了把有内容的页面当空白漏掉的风险。这里用「少墨」提醒检查笔迹，没有根据墨量自动跳页的路径。

## 如何知道还缺哪一面

导入时先区分正反两摞，或用用户指定的切点拆开成两摞。每面有一个来源编号，反转或移动后编号不变。已经交错的文件按位置拆分，前提是交错关系仍然正确。若中间少了一面，后续奇偶归属可能全错，需要人工拆分。

把原纸数记为 n，先从一摞的位置中扣掉确认的空白和补扫面。把已经定位的扫描件作为分隔点。在相邻分隔点之间，有 r 个可用位置、m 张顺序已确定的扫描件，共有 C(r, m) 种配法。第 i 张扫描件在该段可用位置中的序位只能从 i 到 i+r−m。逐段相乘，再将两摞相乘，用 BigInt 保存整数。前后定位冲突或空间不足的操作会被拒绝。界面把百万以上的大数显示成「超过 99 万种」。

例如有 4 张纸，4 个正面，背面只剩 3 个。缺口可能出现在 4 个位置。核实前两个背面分别属于第 1 和第 3 张后，剩下 1 种配法，第 2 张的背面仍待确认。此时导出继续锁定。补扫、明确保留空白或确认略过之后才能导出。若各摞都少了同一张，默认纸张数会偏小。程序需要使用者清点原纸。

**一次独立枚举。** [Python 参考程序](../scripts/eval-duplex.py)先生成每个位置的所有状态，包括未占、保留空白、普通扫描件和已定位扫描件。按使用者能看到的条件归组后，逐个比较 [JavaScript 实现](../docs/duplex/pair.js)的可行数量、每张扫描件的候选位置和每个位置是否可能为空。1 到 7 张纸共 21,844 种完整安排，归为 13,124 个不同输入，86,874 个位置的比较均通过。程序按单摞穷举，两摞组合、补扫、旋转、撤销和输入冲突另有[单元测试](../tests/duplex.test.cjs)。

## 相似页只作提示

将长边为 270 像素的缩略图分为 24 × 24 格，以墨量差的绝对值之和除以双方墨量之和。再把格子相对笔迹重心放置，边缘留出空间。两张图的重心在每个方向偏移不超过页面的 3% 时，取两种比较中差异较小的结果。宽高比的对数差超过 0.04 或任意一面少墨时不作相似判断。分数不高于 0.095 才提示，分数没有概率意义。每张扫描件只列一个较早的近邻。比较基于读入时的方向，手动转向后可自行选两面对照。

[合成检查](../scripts/eval-duplex-ink.cjs)使用 192 × 270 的灰度表格，每组 128 对，数值是图形生成条件下的提示数。最初只按纸张边缘分格，向下偏移 1 像素只提示 2 对，偏移 3 像素没有提示。新增重心分格后得到下表。相同的开发样例也用于评估修订，不代表外部准确率。

| 两面之间的变化 | 相似提示 | 右侧少墨提示 |
| --- | ---: | ---: |
| 完全一样 | 128 | 0 |
| 整体变浅 10 灰度级 | 128 | 0 |
| 横移 1 像素 | 128 | 0 |
| 下移 1 像素 | 128 | 0 |
| 下移 3 像素 | 128 | 0 |
| 横移 2、上移 3 像素并变浅 10 级 | 80 | 0 |
| 下移 12 像素 | 0 | 0 |
| 换一份内容不同的表 | 0 | 0 |
| 同一张表上勾选位置相差 10 像素 | 128 | 0 |
| 两面空白 | 0 | 128 |
| 白纸上只有一个小勾，位置不同 | 0 | 128 |
| 白纸上只有一个浅色小勾，位置不同 | 0 | 128 |

勾选位置改变也会提示相似。只写了一个勾的纸也可能被提示少墨。打开任意一面，选另一面，点「看差异」。预览按四边缩放对齐，任一 RGB 通道差大于 22 的像素标红。放大后移到变化密集的格子。这个视图**不会**更改导出内容。歪斜和亮度变化会标出大量无关像素，细线也可能被重采样抹掉。最终要看原纸。

## 用公开课习题复核整条流程

样本来自 MIT OpenCourseWare [8.01SC Classical Mechanics，2016 秋季，课程资源](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/download/)，取 Problem Set 1 至 12 的题目文件。以下只记录链接、文件摘要前 12 位和测量结果。仓库和安装包均不包含这些课程文件。示例中的单摆报告为项目独立绘制，未使用课程页面。

| 习题 | 页数 | 模拟漏扫的面号 | 源文件 SHA-256 前缀 |
| --- | ---: | ---: | --- |
| [1](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset1_new.pdf) | 6 | 4 | d5db64e4446c |
| [2](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset2.pdf) | 8 | 6 | f356c0f3d040 |
| [3](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset3.pdf) | 7 | 4 | 3fb428589a54 |
| [4](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset4.pdf) | 7 | 4 | 4fd5698230d4 |
| [5](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset5.pdf) | 6 | 4 | 82773a534c59 |
| [6](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset6.pdf) | 6 | 4 | daf317a293a5 |
| [7](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset7.pdf) | 4 | 4 | 37dc4a98a8c5 |
| [8](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset8.pdf) | 7 | 4 | 5b163e831293 |
| [9](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset9.pdf) | 7 | 4 | f4f610932724 |
| [10](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset10.pdf) | 7 | 4 | a08cb8837507 |
| [11](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset11.pdf) | 6 | 4 | 83b076e290a0 |
| [12](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/MIT8_01F16_pset12.pdf) | 6 | 4 | 8e8c8b933f81 |

共 77 页。先取奇数页，偶数页按相反顺序排，抽出第 2 × floor(页数 / 4) + 2 面作为单独补扫件。再把原页用 PyMuPDF 按 1.8 倍渲染到 JPEG，质量 93，生成只有图片的第二套输入。遇到奇数页时，明确标记末张未印刷的背面略过。浏览器按已知缺口插入单页文件，导出 PDF 和 CSV。

| 检查 | 原始页面 | 模拟图片扫描 |
| --- | ---: | ---: |
| 离线导入、补扫、导出 | 12/12 | 12/12 |
| 每个输出位置的来源编号、文件内页码和页面尺寸 | 77/77 | 77/77 |
| 与各自的输入页以 1.5 倍渲染，RGB 像素完全一致 | 77/77 | 77/77 |
| 与原始课程 PDF 的各页文字和渲染均一致 | 77/77 | 输入已转为图片，不作比较 |
| 初始两摞上显示的页码提示 | 0 | 0 |

测试脚本事先知道漏扫位置。测试衡量的是人工指定位置后的合并和输出保真，未测量自动识别漏扫的能力。两组均未使用 OCR。验证使用 PyMuPDF 在同一环境重开渲染，关闭注释渲染。原题每份有两个链接，输出不保留链接。像素一致不等同于文件字节相同或保留全部交互功能。

工具自身会用 PDF.js 重开输出，对比页数、尺寸和缩略图。普通页的每通道平均绝对误差除以 255 后须不超过 0.055，补白页需不含可检测的墨迹。[页面组装](../docs/duplex/press.js)和[浏览器复查](../docs/duplex/io.js)是两步。隐藏数据可能仍在页面资源中，请勿把配页工具当作隐私清理工具。

## Independent checks

The public course sample exercises known-gap repair. The 12 native and 12 simulated scan cases were run offline at widths of 1366 and 390 pixels respectively. All 154 output pages matched the correct input page at a 1.5× render. All 77 native pages also matched the original document text and pixels. Raster pages are compared to the encoded page images supplied to the tool. Hyperlinks were intentionally discarded. None of the initial scans showed a margin number hint. The harness supplied the gap and any final blank-side decision explicitly.

The synthetic form experiment above includes false positives and missed pairs. The two pages with different ticks on the same form triggered a similarity warning in all 128 cases. A 12-pixel shift produced no warning in 128 cases. Always inspect the paper. Changes to the red overlay have no effect on the PDF.

### Reproduction

Run from the repository root with Python, PyMuPDF, Node, Playwright and a Chromium browser. This run used Python 3.13.5, PyMuPDF 1.28.2 and Playwright 1.62.1 with Chrome. Set the CHANNEL environment variable to chrome for that browser or use Playwright Chromium. Save ordinary non-sensitive PDFs locally. Substitute their paths in the last command in problem set order. The scripts do not download course files.

```sh
node scripts/offline.cjs
node --test tests/duplex.test.cjs
node tests/duplex.browser.cjs
python scripts/eval-duplex.py
node scripts/eval-duplex-ink.cjs
python scripts/check-duplex-set.py pset1.pdf pset2.pdf
```

[check-duplex-set.py](../scripts/check-duplex-set.py) prepares new files in a temporary directory and verifies them independently. [duplex-roundtrip.cjs](../scripts/duplex-roundtrip.cjs) operates the exported HTML through Playwright. The benchmark accepts 4 to 120 pages per PDF, subject to the tool’s input limits. Use test material you have permission to process. It prints a short file digest and aggregate counts. [Browser regression cases](../tests/duplex.browser.cjs) also cover an unavailable PDF library, cancellation, a 320 px phone, forms, duplicate scans, a small pen stroke, a photo repair, rotated output and privacy of the page map.
