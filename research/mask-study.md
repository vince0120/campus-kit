# 从 PDF 批注到自测题

[试用遮住再想](https://vince0120.github.io/campus-kit/mask/) · [English demo](https://vince0120.github.io/campus-kit/mask/?lang=en) · [使用指南](../guides/mask.md)

需要分开验证三件事。标准高亮有没有被读到，位置对不对，以及答案换掉之后未揭晓的画面会不会也跟着变。

## 实现和边界

[PDF.js 6.5.438 的批注代码](https://github.com/mozilla/pdf.js/blob/v6.5.438/src/core/annotation.js)将高亮的四角坐标保存在 QuadPoints 中。[读取时](../docs/mask/sheets.js)按批注类型筛选，仅处理带有效坐标的标准高亮。用显示页的变换矩阵把四个点投到已裁切和旋转的页面上。每个框取外接矩形，四边落在像素之间时向外取整。倾斜文字旁的提示有可能被一起盖住。

同一条高亮默认算一题。分行的空白不补成大矩形。不同题在扩框后有相交面积时合并，包括间接相交。仅接触一条边不会合并。测试对 600 组生成布局分别执行扫描合并和逐对图遍历，得到相同的分组。选中的答案在揭晓前都绘成不透明像素。练习界面和放大图均只显示合成后的画布。原文件仍在本机内存，进入编辑可见，不能用作保密或脱敏工具。

## 外部兼容样本

使用 [Mozilla 的测试清单](https://github.com/mozilla/pdf.js/blob/v6.5.438/test/test_manifest.json) 里文件名含 highlight 或 quadpoint 的五份 PDF。文件不随本项目分发。用 PyMuPDF 单独枚举批注，再用浏览器离线读取同一文件。下表的区域数量为每条标准高亮包含的四边形数之和。

| Mozilla 原文件 | 标准高亮 | 导入题数 | 区域 | 观察 |
|:--|--:|--:|--:|:--|
| [annotation-highlight.pdf](https://github.com/mozilla/pdf.js/blob/v6.5.438/test/pdfs/annotation-highlight.pdf) | 1 | 1 | 1 | 带外观流 |
| [annotation-highlight-without-appearance.pdf](https://github.com/mozilla/pdf.js/blob/v6.5.438/test/pdfs/annotation-highlight-without-appearance.pdf) | 1 | 1 | 1 | 不带外观流 |
| [quadpoints.pdf](https://github.com/mozilla/pdf.js/blob/v6.5.438/test/pdfs/quadpoints.pdf) | 1 | 1 | 2 | 下划线、波浪线、删除线未入题 |
| [highlight.pdf](https://github.com/mozilla/pdf.js/blob/v6.5.438/test/pdfs/highlight.pdf) | 1 | 1 | 1 | 一条 Ink 笔迹未入题 |
| [highlights.pdf](https://github.com/mozilla/pdf.js/blob/v6.5.438/test/pdfs/highlights.pdf) | 6 | 6 | 141 | 最大一条含 106 个区域，两条 Ink 笔迹未入题 |
| 合计 | 10 | 10 | 146 | 其余 6 条批注均未入题 |

这些是格式兼容样本。没有评估 OCR、手写荧光笔或对知识点重要性的判断。多行区域可以在编辑中拆开。一次放大的局部图最多 24 片且受像素预算限制，原页仍会一次揭开同一题的全部框。

## 坐标和遮挡检验

[生成脚本](../scripts/eval-mask.py)用 PyMuPDF 1.28.2 生成两份讲义。分别组合 3 种页面大小、2 种裁边和 4 个旋转角度，得到 24 对页面。每份共 48 条高亮、72 个框，另放入便签和下划线。两份只在要挡住的区域内改变字形和底色。将其交给[断网的 Chromium](../scripts/render-mask.cjs)完成导入、保存位置、导出练习卷与答案。

- 两份全部框的四边与 PyMuPDF 的旋转后坐标比较。最大差值为对应页边的 4.73 × 10⁻⁸ 以内。
- 回读 96 页输出。每页恰有一个栅格图像，无原 PDF 批注、附件或链接。除另绘制的页头外，原答案也没有作为可搜索的文本层写入。
- 比较解码后的逐页图像，空白练习卷有 24 / 24 对相同。对照的答案卷有 24 / 24 对不同。比较对象是页面图像，PDF 的内部时间等元数据可能不同。
- [浏览器回归](../tests/mask.browser.cjs)再分别替换当前答案与邻题答案。揭晓前画布的像素摘要相同，揭晓后只改变邻题答案不会影响当前画面。另检查仅重练错题、触摸画框、合并拆分、跨页和错文件拒绝。

这组测试不保证一份任意讲义不会给出额外提示。作者可能把答案重复写在页眉、旁注或别处，也可能只画了部分词。未选中的高亮内容会照常显示。开始练习或把纸页给同学前请先检查。

## 本地复现

安装 Node、Playwright 和可用的 Chromium。用系统 Chrome 时设置环境变量 `CHANNEL=chrome`。在 Python 环境安装 PyMuPDF。运行以下命令只会处理生成的样本。

```sh
node scripts/offline.cjs
node --test tests/mask.test.cjs
node tests/mask.browser.cjs
python scripts/eval-mask.py
```

[两页神经科学示意图](../docs/mask/sample.js)为程序从零绘制，标签、答案和高亮分别排版，写成 PDF 后交给同一个导入流程。结构名参考 [NINDS 神经元概述](https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-life-and-death-neuron)，化学突触说明参考 [NCBI Bookshelf](https://www.ncbi.nlm.nih.gov/books/NBK526047/)。图不按实际比例绘制。

## English summary

Across five public PDF.js fixtures the app imported all ten standard highlights, covering 146 rectangles. In paired synthetic documents the 24 masked page rasters matched their counterparts pixel for pixel while all 24 answer pairs differed. These checks exercise standard annotations, crop and rotation handling, and deliberately changed pixels inside known rectangles. They do not measure whether a student covered every clue on a page. Inspect the selected colors and mask boundaries before use.
