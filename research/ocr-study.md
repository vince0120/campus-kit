# 扫页找词的两种测试

一次测试问「给定这一段，字抄得怎么样」。另一次问「拿到整页，能不能搜到我想找的词」。前一个数字不能回答后一个问题。

## 测试材料

使用 Linke Ouyang 等人的 [OmniDocBench 论文](https://openaccess.thecvf.com/content/CVPR2025/html/Ouyang_OmniDocBench_Benchmarking_Diverse_PDF_Document_Parsing_with_Comprehensive_Annotations_CVPR_2025_paper.html)（CVPR 2025）对应的[数据集快照](https://huggingface.co/datasets/opendatalab/OmniDocBench/tree/aa1ee96d106dbe53d0ae59474d75c6e6d9b53fec)。下面是一次独立的局部检验，未运行官方整套评估。原图、转写内容、标注和查询字符串均未收入本仓库，示例图片为代码自制。数据仅在本机用于研究，使用者请先阅读数据集的许可和引用要求。

简体中文和英文各含书籍、彩色教材、试卷和从幻灯片生成的 PDF 四种来源。每页只取一段非忽略的正文，原始长度 40 至 580，框宽至少为页宽 13%，高至少为页高 2.4%。过滤带反斜杠、美元符号、尖括号或大括号的内容。取符合条件的最长一段。按固定前缀与图片路径的 SHA-256 排序，各组前 8 页供开发，接下来 8 页作为检查。两批页面没有重叠，但可能来自同一本书。不能推断学校里各类扫描件的分布。

开发阶段曾发现大图直接被拒绝、低分辨率正文缩得过小和双栏被混读。调整了图像上限、按字行高度缩放并提供手动分栏。之后固定识别和搜索参数，在 64 个留出页面运行以下两种任务。默认语言是中英混合，使用 [Tesseract.js-core](https://github.com/naptha/tesseract.js-core) 和 [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast/tree/87416418657359cb625c412a48b6e1d6d41c29bd)，版面为单栏正文。未做人工修改或逐页调参。

1. **框选转写**。向工具指定标注矩形。原文和输出都做 NFKC 归一化并去掉空白，保留大小写和标点。字符错误率 CER 等于所有段落的 Levenshtein 距离之和除以参考字符总数，空输出计整段删除。表中另列每段单算错误率后的中位数。
2. **整页查词**。向引擎提供整张图，不提供文字或矩形提示。取归一化参考正文中间的 8 个字符作搜索词，等全批识别完才运行搜索。使用实际网页的检索规则，忽略大小写和空白，同栏相邻行可拼接，最多跨三行。容错搜索包含精确命中和允许一次增删或替换的命中，纯数字不放宽。只看这页能否找到该词，没有验证定位框一定落在参考段落内。

## 默认设置的留出结果

| 来源 | 页数 | 编辑数 / 参考字符 | CER | 各段 CER 中位数 | 整页精确命中 | 含容错命中 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 全部 | 64 | 784 / 11,163 | 7.02% | 2.06% | 52 | 55 |
| 简体中文 | 32 | 631 / 4,534 | 13.92% | 6.59% | 22 | 25 |
| 英文 | 32 | 153 / 6,629 | 2.31% | 0.87% | 30 | 30 |
| 书籍 | 16 | 47 / 3,082 | 1.52% | 0.93% | 14 | 15 |
| 彩色教材 | 16 | 147 / 2,799 | 5.25% | 2.00% | 12 | 12 |
| 试卷 | 16 | 378 / 2,611 | 14.48% | 4.21% | 14 | 14 |
| 幻灯片 | 16 | 212 / 2,671 | 7.94% | 2.63% | 12 | 14 |

后六行分别按语言或来源重分同一批页面。64 页均被处理，没有排除读不到字的行。试卷上的错误尤其多。请对照原图检查数字和术语。即便放宽匹配，仍有 9 页未命中。查不到不能证明某个知识点没有出现。样本只覆盖可标注为正文的印刷文本，不能外推到手写、公式、图表、整页排版、朗读顺序或文档无障碍质量。

## 两个复核

**明确选择语言。** 开发时，32 个中文段落使用单一简体中文模型的字符错误率从 557 / 4,213 降到 330 / 4,213。因此设置页会建议中文材料先试「简体中文」。第二次检验在同样的 64 个留出页面上，按数据集的页面语言标签分别指定一种语言。模型、缩放、分段和查询词不再调整。这里的前提是使用者能选对主要语言。结果不代表软件能自动分辨语言，也不适合据此推断双语文档的表现。

| 识别语言 | 段落数 | 编辑数 / 字符 | CER | 各段 CER 中位数 | 精确 | 含容错 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 按标签选一种 | 64 | 504 / 11,163 | 4.51% | 1.88% | 53 | 58 |
| 只选简体中文 | 32 | 354 / 4,534 | 7.81% | 3.39% | 23 | 28 |
| 只选英语 | 32 | 150 / 6,629 | 2.26% | 0.70% | 30 | 30 |

**容错搜索的代价。** 给每个词再查另外 31 张同语言页面，共 1,984 个词页组合。两种语言设置的总计相同。精确找到 4 处词页组合，打开容错得到 25 处。某些词确实可能出现在多页，因此不能把这个数字解释为误报率。使用者仍需花时间多核对 21 个页面。这也是默认不开容错的理由。

## 本机复现

准备 Python 3.10+、Node.js、Playwright 与 Chromium。数据集目录含 `OmniDocBench.json` 和 `images/`。脚本校验标注文件摘要，在临时目录离线运行实际识别和搜索模块，只打印汇总。桌面 Chrome 可设置环境变量 `CHANNEL=chrome`。

```sh
python scripts/eval-ocr.py /path/to/OmniDocBench
python scripts/eval-ocr.py /path/to/OmniDocBench --single-language
python scripts/eval-ocr.py /path/to/OmniDocBench --development
node --test tests/ocr.test.cjs
node scripts/offline.cjs
node tests/ocr.browser.cjs
```

默认设置用相同的 64 页先在本地研究目录运行，再通过上述数据目录入口复跑，编辑数及定位计数一致。识别顺序逐页先框选后整页，统计时间不含选文件和装载网页，两次整页中位时间约 1.71 与 1.94 秒。耗时取决于设备和后台负载。桌面浏览器另测了停止与续扫、未读出文字的页、双栏、恶意文件名、英文离线单文件及 320 像素宽屏幕。导出结果用 PDF.js 和 PyMuPDF 读回，另用 Poppler 渲染示例检查图像，最后导入讲义页签搜索校对词。

## What these numbers measure

On 64 held-out pages, the default bilingual setting found a fixed eight-character excerpt on 52 pages, or 55 with one edit allowed. Relaxing the rule added 21 matches on other same-language pages. A term can legitimately recur. No false-positive labels were assigned to those pages.

The 7.02% character error rate uses **known paragraph boxes**. It does not measure page layout. Selecting the annotated language explicitly yielded 4.51% on the same paragraphs. This small study uses a selected subset of [OmniDocBench](https://huggingface.co/datasets/opendatalab/OmniDocBench). The official benchmark has a different protocol. Check quotations, units and numbers by eye. No dataset examples are distributed here.
