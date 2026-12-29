# 后排试读 · Projection geometry and slide checks

[在线练习](https://vince0120.github.io/campus-kit/backrow/) · [操作演示](../guides/backrow.md) · [GitHub Trending 取样](trending-2026-12-29-night.md)

## 什么问题可以在去教室之前发现

[课程项目的一条记录](https://github.com/lukasSchweiger/data-to-service/issues/5) 提到 23 张课件要逐页检查，坐标轴、图注、表格和页脚都可能成为小字。[reveal.js #1605](https://github.com/hakimel/reveal.js/issues/1605) 报告了默认主题在部分场地字号偏小的问题。[MIT AeroAstro Communication Lab](https://mitcommlab.mit.edu/aeroastro/commkit/slide-design/) 提醒报告人从后排考虑图和字的大小，[Virginia Tech](https://cpe.vt.edu/lifelonglearning/instructional-resources/teach-like-a-pro/being-seen.html) 建议到场试读。由此选择两个可复核目标，按给定尺寸还原水平视角，以及为容易漏看的区域准备局部放大页。

## 从场地尺寸到屏幕尺寸

假设正中观看，投影和桌面屏幕都正对观看者，输入宽度为实际激活的投影矩形，页面等比例放入，不做拉伸或裁剪。投影宽度 W、座位距离 D、设备距离 d 使用相同长度单位。两边水平半视角的正切都是宽度除以两倍距离，因此设备上对应的预览宽度为 W × d / D。

例如投影宽 3 米、最后一排 12 米、眼睛离电脑 50 厘米，预览所需宽度是 12.5 厘米。用户若将 120 个 CSS 像素校准为 30 毫米，预览就应为 500 个 CSS 像素。用标尺计的是 CSS 像素，无需再乘设备像素比。未做实物校准时按每英寸 96 CSS 像素估计。容器放不下时会报告实际缩放比例。大屏试读可按标尺尺寸滑动查看，上限为 8,192 个 CSS 像素。环境光、散焦、压缩、偏轴、视力和设备像素密度都会影响读图结果。

对每页采用 [PDF.js](https://mozilla.github.io/pdf.js/examples/) 视口矩阵处理右角旋转和裁切。横排文字在页面中的名义字号高度 e 来自文本矩阵的纵向基向量，经视口变换后取长度。在投影分辨率为 X × Y、页面宽高为 w、h 时，整页缩放系数 k = min(X/w, Y/h)。输出三个互补读数。

| 读数 | 计算 | 能回答的问题 |
| --- | --- | --- |
| 占画面高度的百分比 | 100 × e × k / Y | 落在自己划定的试读线以下吗 |
| 投影像素 | e × k | 投影输出给了文字多少像素 |
| 幕布名义字高，毫米 | 1000 × W × e × k / X，W 用米 | 等比例放映后约占多高 |

三者都描述字号，字形本身可能更矮。更换座位只影响视角和相应预览。保持宽度不变，把宽屏课件投在 4∶3 区域时，上下黑边会降低高度占比，物理字高可能不变。试读线初值 3% 是演示参数，可调，不应当作阅读或无障碍合格线。

## 三份公开课件

以下资料仅用于本机测量。脚本不分发课件，输出中没有原文、图片或截取的示例。校车练习由项目自行绘制，班次和站点均为虚构。

| 文件 | 页数 | SHA-256 |
| --- | ---: | --- |
| [CS231n 2026 Lecture 2](https://cs231n.stanford.edu/slides/2026/lecture_2.pdf) | 79 | `3465fd23b71a298f9d900af1164fb1cae856da537645f33a0c419b1cb7d70f05` |
| [CS224N 2024 Lecture 1](https://web.stanford.edu/class/archive/cs/cs224n/cs224n.1244/slides/cs224n-2024-lecture01-wordvecs1-public.pdf) | 35 | `27a142dbe2bf850cbe453d64324c6ee90517eaa1a74b2d82d8227539751d14ce` |
| [CS224N Spring 2024 Lecture 18](https://web.stanford.edu/class/archive/cs/cs224n/cs224n.1246/slides/cs224n-spr2024-lecture18-nlp-linguistics-philosophy.pdf) | 65 | `ac4ef1f15cdd9e2a96c2b7c5c9e837a0ef28048983d19bec32146d02795e69d9` |

在本地离线单页中运行 Chrome 159.0.8154.108。保持 3 米画面宽度和 3% 试读线。记录至少含一段低于试读线的页数，以及对应的 PDF 文字段数。一个句子可能由多个文字段组成。图片中的文字不参与计数。

| 文件 | 可测页 | 可测段 | 1920 × 1080 候选页 / 段 | 1024 × 768 候选页 / 段 | 宽屏单独放大后达到试读线的段 |
| --- | ---: | ---: | ---: | ---: | ---: |
| CS231n 02 | 79 | 1,277 | 22 / 202 | 41 / 424 | 201 |
| CS224N 01 | 34 | 784 | 29 / 113 | 32 / 334 | 113 |
| CS224N 18 | 59 | 724 | 45 / 148 | 48 / 220 | 147 |
| 合计 | 172 | 2,785 | 96 / 463 | 121 / 978 | 461 |

宽屏条件下对每段候选分别生成一个选框。优先保留该段的估计边界、周边空间和画面比例，自动建议最多放大 5 倍。在相应投影矩形里重算高度后，463 段中有 461 段达到试读线。CS231n 第 15 页和第三份课件第 56 页各有一段仍低于试读线。数字只衡量逐段放大后能达到的几何尺寸，未验证实际阅读准确率，也不代表一张放大页能解决整份课件的所有问题。为了保留上下文，坐标轴、单位和图例常需手动一起框选。

## 独立核验和导出

- 用 PyMuPDF 1.28.2 对比每页最小字号与画面尺寸。172 页的最小名义字号差均小于 0.01 磅，其余 7 页两边均无可测文字。179 页宽屏候选标记一致。该对照没有检验 PDF 文字层与可见像素逐字对应。
- 分别以 1,366、390、320 像素宽度在断网浏览器中打开三份课件。两种分辨率下的 CSV 候选总数均与上表一致。依次抽取第 15、3、56 页，导出三次，每次都能重新打开两页的讲解 PDF。
- 四张合成测试页设置非零裁剪原点，并分别旋转 0、90、180、270 度。红色标签旁有一个框外绿色块。重新读取 8 页讲解稿后，四张概览均保留绿色块，四张放大页均含红色标签且没有绿色块。图片页只做人工框选。
- 放大页由原页直接绘制到选区，输出的讲解 PDF 使用 JPEG 页面。整页带框图可能包含敏感内容，导出前逐页检查。数据上限、竖排或不可解析的文字、不可见文字层都可能影响筛选。

## Reproduce

Use Node, Playwright, Chromium and optionally Python with PyMuPDF. Run the commands from the repository root. Place the three PDFs in a separate folder under the short names used below. With BACKROW_STATS set, the check writes numeric JSON records named by file digest. Use a fresh output directory for each run.

```sh
node --test tests/backrow.test.cjs
node scripts/offline.cjs
node tests/backrow.browser.cjs
node scripts/check-backrow-rotations.cjs
BACKROW_STATS=../slide-metrics node scripts/check-backrow.cjs ../cs231n-02.pdf ../cs224n-01.pdf ../cs224n-18.pdf
python scripts/eval-backrow.py ../slide-metrics ../cs231n-02.pdf ../cs224n-01.pdf ../cs224n-18.pdf
```

The screen comparison measures nominal ems and projected pixels, not reading ability. The default 3% is an adjustable sorting aid. Calibrate against a physical ruler and verify the slides from the actual back row.
