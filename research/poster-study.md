# 海报分印的验证记录

[在线试用](https://vince0120.github.io/campus-kit/poster/) · [操作步骤](../guides/poster.md) · [English](#what-the-checks-cover)

## 一毫米会不会多出两张纸

按[纸张标称尺寸](https://www.adobe.com/uk/creativecloud/design/discover/guide-paper-sizes.html)，A2 正好能铺满四张 A4。A1 是 594 × 841 mm，四张竖向 A3 只有 594 × 840 mm。测试关闭了标记、边距和重叠。按 100% 且要求一组同方向的矩形网格时，后一种需要 6 张纸。若限用 4 张，最大比例为 840 / 841，约 99.8811%。实际 PDF 可能有不同的裁切框、页面单位和取整方式，因此始终按读到的页面尺寸排版。

普通分印在每个方向枚举所有可行列数。若总张数上限为 B，列数为 C，最多可以排 floor(B / C) 行。每个轴可覆盖的长度为纸片数乘单片可用长度，再减去相邻重叠的总长度。比较纸张的两个方向，取可行的最大等比缩放，再去掉用不到的整行或整列。成品每边最多 10 米。同一任务使用相同方向、同一纸型、固定重叠，边距和标记在校准前扣除。这个模型不搜索混合方向拼图。

## 接缝与保护框

先向右再向下拼，每张新纸放在前一张上面。只有新放纸片的左边和顶边形成可见接缝。把保护矩形投影到两个轴，合并内部相交的区间。相邻区间的公共端点允许通过。应由用户在框选时留出裁切余量。

对固定缩放，当前起点到下一条接缝的距离至多为可用长度减重叠宽度。选能到达的最远合法位置，遇到禁区便退到左端点，最后一片没有末尾重叠。更早落下的接缝若有可行续排，把它往后移到最远合法位置后，略过已越过的点，余下距离只会更短。因此这个过程给出该轴的最少片数。随后从后往前在合法范围内尽量均分。缩小时保持接缝的归一化坐标，片内可见部分变短，固定重叠仍能容纳。由此可以二分搜索给定张数的最大缩放。

[独立对照脚本](../scripts/eval-poster-seams.cjs)固定随机种子 20261228。对整数尺寸，最远合法位置由相加或禁区边端决定，也在整数格点上。脚本在所有合法格点上求最短路径，检查 **75,000** 组含重叠、相交保护框和不可行输入的单轴问题。最少片数和可行性均一致。另对 **35,000** 组整页随机输入检查张数上限、边距、校准比例、覆盖范围和保护框。26,883 组在原尺寸下超限或无法避开选区，限张数模式均能给出合法排版。这是合成压力测试。回归用例保留了两个边界问题，分别为小数换算抹掉公共端点，以及二分搜索末尾重新均分丢失可行接缝。

## 独立 PDF 渲染

[生成分片](../scripts/eval-poster.cjs)使用同一份导出代码。[Python 验证](../scripts/eval-poster.py)用 PyMuPDF 直接渲染每张分片，再按原页独立取样。脚本同时核对张数预算、缩放、纸型和输出几何。每份公开原稿分到最多 6 张 A4，四边留白依次为 4、6、9、5 mm，每边另留 6 mm 标记区，重叠 8 mm。

选取 12 个 GitHub 仓库里的 22 份不同公开单页 PDF，来源和校验值见下表。其中 12 份选横向纸，10 份选纵向纸。另造 4 页带偏移裁切框的 PDF，依次旋转 0°、90°、180°、270°。后两页用 1.45 倍页面单位，后三页按横向 97.4、纵向 101.7 mm 的试印读数做校准。

下表比较裁切线内侧 1 mm 以外的像素。对每片先求 RGB 通道的平均绝对误差，数值范围 0–255，再对所有分片等权统计。渲染时关闭批注。

| 输入 | 分片数 | 像素/mm | 片均误差 | 中位数 | 最大值 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 公开 PDF | 132 | 3 | 0.200934 | 0.000741 | 4.488558 |
| 公开 PDF | 132 | 12 | 0.016370 | 0.000340 | 0.349232 |
| 自制旋转页 | 24 | 3 | 0.004941 | 0.005753 | 0.013245 |
| 自制旋转页 | 24 | 12 | 0.000911 | 0.000586 | 0.002748 |

低分辨率时有 3 张分片误差超过 3。逐一查看原图和分片后，没有看到内容缺失。裁切后的图片重采样可能影响低分辨率对照。在 12 像素/mm（约 305 dpi）下重新渲染了全部分片，误差均明显低于阈值 3。另核对 940 个图片资源的放置位置，按相同像素尺寸取最近的匹配框，最大边界偏差约 0.000108 mm。这个检查不覆盖渲染器生成的图案，也不能证明同尺寸图片的内容相同。

## 同一个二维码，分印前后还能读吗

用[浏览器脚本](../scripts/eval-poster-qr.cjs)在桌面 1366 px 和手机宽度 320 px 上分别打开同一份自制示例。二维码故意画在海报中线上。自动查找使用 jsQR。另用 [PyMuPDF 和 ZXing-C++](../scripts/eval-poster-qr.py) 对导出文件的每一页做 108、144、216 dpi 的识别，核对完整内容，未打开网址。

| 输出 | 页数 | 六种视口与清晰度组合中的读码位置 |
| --- | ---: | --- |
| 默认均分 | 4 | 单张均未读出 |
| 避开二维码，矢量输出 | 4 | 全部只在第 4 页 B2 读出 |
| 避开二维码，150 dpi 转图 | 4 | 全部只在第 4 页 B2 读出 |
| 单独补印 B2 | 1 | 全部在唯一一页读出 |
| 拼接图 | 1 | 无二维码 |

默认成品宽 368 mm，自动框选后约为 335.8 mm。这个对照只测试一张示例，不能外推真实二维码的检出率。**没有进行实物打印。** 送印前应检查驱动缩放、可印范围和清晰度。实际粘贴时还会有纸张形变和裁切误差。

## 复查方法

使用 Node.js 24、Playwright、Chrome、Python、NumPy 2.1.3、PyMuPDF 1.28.2、zxing-cpp 3.2.2。安装了 Playwright 的 Chromium 时可直接运行，使用本机 Chrome 可设环境变量 CHANNEL 为 chrome。最后一条命令可省略资料目录，只测试自制页面。请只在本人有权处理的 PDF 上运行。

```sh
node --test tests/poster.test.cjs
node scripts/eval-poster-seams.cjs
node scripts/offline.cjs
node tests/poster.browser.cjs
python scripts/eval-poster-qr.py
python scripts/eval-poster.py path/to/local-pdf-directory --fine
```

## What the checks cover

The fixed-orientation grid was checked with 75,000 one-dimensional shortest path comparisons and 35,000 synthetic layouts. Independent rendering covered 132 tiles from 22 public PDFs and 24 tiles from four generated pages. The demo QR could be decoded on the protected tile and its one-page reprint at all three test resolutions and both viewport widths. Physical printers, paper alignment and real-world detection rates remain untested. The source links below pin the precise revisions. No third-party poster files are distributed.

## 公开样本

按文件内容去重，保留原始编号。表内链接指向固定提交，文件名和 SHA-256 用来核对输入。原文档及其版权归各自作者。

| 编号 | 原文件 | SHA-256 |
| --- | --- | --- |
| p00.pdf | [davidshepherd7/simple-latex-poster · poster.pdf](https://github.com/davidshepherd7/simple-latex-poster/blob/9fc79c1abbbf354c1de5f12325baab02bc19d7b4/example/poster.pdf) | `73fb3a44856fc5ef3a55d4c9b5e6785d67f6389c22b46995a44f29aacebae827` |
| p06.pdf | [hria-meco/poster-template · poster.pdf](https://github.com/hria-meco/poster-template/blob/461f9652646bcae3fd23c3d744d2c6e21439ddda/poster.pdf) | `e7671a250f9bde2134c110f36d0e2ef0dc747afb6eb5fcc5c93c7a8bd0f9d1c2` |
| p07.pdf | [hria-meco/poster-template · poster_landscape.pdf](https://github.com/hria-meco/poster-template/blob/461f9652646bcae3fd23c3d744d2c6e21439ddda/poster_landscape.pdf) | `34b0042ff4c94ecb84946367a5086e54ada9402c05e95b18c1e4c5cc05659212` |
| p08.pdf | [TUDelft-DataDrivenControl/DCSC_poster_template · example-generictemplate.pdf](https://github.com/TUDelft-DataDrivenControl/DCSC_poster_template/blob/0ca1bd2328d7b8721c1e08a03ac080806148dd44/example-generictemplate.pdf) | `8ff40e84cc62082c2fdbaab11fb4bca10af768d1b3b398ceb11615e48e257c29` |
| p09.pdf | [TUDelft-DataDrivenControl/DCSC_poster_template · example-windtemplate.pdf](https://github.com/TUDelft-DataDrivenControl/DCSC_poster_template/blob/0ca1bd2328d7b8721c1e08a03ac080806148dd44/example-windtemplate.pdf) | `afabd3dbdf93843ec1bc487286b946a51482cbca8f54dc21f072310aedf5d01b` |
| p14.pdf | [ShuiYidi/sjtu-beamerposter-template · example.pdf](https://github.com/ShuiYidi/sjtu-beamerposter-template/blob/9700fcbb1b3cc02d4f56958afb9e834a0465b132/example.pdf) | `4ac54e616849c0b986097a1fc5dff8eb2253e67c6aa720a5d9e3ebd90ef52a72` |
| p15.pdf | [suraj-srinivas/latex-poster-template · template_poster.pdf](https://github.com/suraj-srinivas/latex-poster-template/blob/cc616391e2b577b837dc215c744a86534f6020a4/template_poster.pdf) | `8990e2d1ef7eda53bcf152c5e181a031d316088cafcc7f67bd275a04f00b02df` |
| p26.pdf | [guanyingc/SDPS-Net_Poster_LaTex · poster_landscape.pdf](https://github.com/guanyingc/SDPS-Net_Poster_LaTex/blob/3abb419fc4b610a2f38eb29af1954b2621d089de/poster_landscape.pdf) | `617e06f14c67d89381fbcccb3c1c55447c66f9ee86392f23047edb379c63562a` |
| p27.pdf | [guanyingc/SDPS-Net_Poster_LaTex · poster_landscape_SDPS-Net.pdf](https://github.com/guanyingc/SDPS-Net_Poster_LaTex/blob/3abb419fc4b610a2f38eb29af1954b2621d089de/poster_landscape_SDPS-Net.pdf) | `2c203b2e026fb18669d9c32f228c686986d4e788d70a026594c9263f54eb2a32` |
| p29.pdf | [dallasLab/UofSC_poster_template · poster.pdf](https://github.com/dallasLab/UofSC_poster_template/blob/a80e07bc16e5be168875704462ddb85999395b6f/poster.pdf) | `344f3c69137b6d8b37e4f37ffd82a3aadcf86ee15eca700e3c818db327ea954d` |
| p30.pdf | [latexstudio/A0-Poster-Template · poster.pdf](https://github.com/latexstudio/A0-Poster-Template/blob/28109bd99e692742ccf3fad1929a833f88984505/poster.pdf) | `58f41e991eb005f1b974ab2c01f6b80a7ce22ba0a3a61cca4872aee4f47fbdb9` |
| p36.pdf | [RylanSchaeffer/Stanford-LaTeX-Poster-Template · Stanford_CS_Poster_Template_Green.pdf](https://github.com/RylanSchaeffer/Stanford-LaTeX-Poster-Template/blob/8879cb4b4808c64e7c96a8ea90e168a20192c77c/demos/Stanford_CS_Poster_Template_Green.pdf) | `f6effa5cc6856a27fdb27c36d03e77d4a38a206bbb01ada950052a268123c26a` |
| p40.pdf | [LanaSina/better_poster_latex · better_poster.pdf](https://github.com/LanaSina/better_poster_latex/blob/39680803f1b6c3a3a009c70ec130c7bcf67a5052/better_poster.pdf) | `80bdcd4670784ca045a0e162cee9ddacc68a8fe739aa78371222ee6df7bb0a1d` |
| p42.pdf | [gbaydin/oxford-poster · oxford_poster.pdf](https://github.com/gbaydin/oxford-poster/blob/11dd39013047acfca8989f5eb222cf11017a1c89/oxford_poster.pdf) | `e1e6bdfd817fc21940e22ba3c82d9c3d1c543b00066a4eb6c9d679650c9b9efb` |
| p61.pdf | [SuperBruceJia/Poster_Template · poster_landscape.pdf](https://github.com/SuperBruceJia/Poster_Template/blob/b66d6fdf5db2c25918c2d54578c78ef9c5af0c20/DeepHDRVideo_Poster_LaTex/poster_landscape.pdf) | `ec1cd84f27020ddbd1a38846c1d517bd9813d239a7abcc371ea357a3a70097fe` |
| p62.pdf | [SuperBruceJia/Poster_Template · NLNet_Poster.pdf](https://github.com/SuperBruceJia/Poster_Template/blob/b66d6fdf5db2c25918c2d54578c78ef9c5af0c20/NLNet_Poster_PowerPoint/NLNet_Poster.pdf) | `0647fa0e780e3efb0de23d8e23dfed6a3aa032144a5bdc29f167c892c2a0cdc1` |
| p63.pdf | [SuperBruceJia/Poster_Template · Poster_10.pdf](https://github.com/SuperBruceJia/Poster_Template/blob/b66d6fdf5db2c25918c2d54578c78ef9c5af0c20/Others/Poster_10.pdf) | `8ac7ddf4f1abc946a80800e4176d7ed56630dfe9506aa8b62bdb459c6a5819e2` |
| p64.pdf | [SuperBruceJia/Poster_Template · Poster_11.pdf](https://github.com/SuperBruceJia/Poster_Template/blob/b66d6fdf5db2c25918c2d54578c78ef9c5af0c20/Others/Poster_11.pdf) | `b476336048322c51f18e263d8c8ee0bed4d0f1f2014ead17624226d5bbb2476f` |
| p65.pdf | [SuperBruceJia/Poster_Template · Poster_14.pdf](https://github.com/SuperBruceJia/Poster_Template/blob/b66d6fdf5db2c25918c2d54578c78ef9c5af0c20/Others/Poster_14.pdf) | `104df0cb564759d93e1513fd978305c9fa6d24e121031cab0cb1b717e7c96c59` |
| p75.pdf | [SuperBruceJia/Poster_Template · poster_landscape.pdf](https://github.com/SuperBruceJia/Poster_Template/blob/b66d6fdf5db2c25918c2d54578c78ef9c5af0c20/PS-FCN_Poster_LaTex/poster_landscape.pdf) | `090b7a2bfff24308f3ba292e5a0ee5fbe1e9b1d016537cc4e8ce479ca236a06f` |
| p76.pdf | [SuperBruceJia/Poster_Template · poster_portrait.pdf](https://github.com/SuperBruceJia/Poster_Template/blob/b66d6fdf5db2c25918c2d54578c78ef9c5af0c20/PS-FCN_Poster_LaTex/poster_portrait.pdf) | `c6d4ee8ab7e602166418e7e334c591ea4538a8bbbb240e877de19b2dd025e269` |
| p93.pdf | [SuperBruceJia/Poster_Template · poster_landscape.pdf](https://github.com/SuperBruceJia/Poster_Template/blob/b66d6fdf5db2c25918c2d54578c78ef9c5af0c20/TOM-Net_Poster_LaTex/poster_landscape.pdf) | `c4196f6e1c0b9f581916226ea05fb5f453b4d78747b6b45eb9af6b576e17c951` |
