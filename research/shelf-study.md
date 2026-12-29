# 一份 README，换台电脑后图片还在吗

[仓库查链](https://vince0120.github.io/campus-kit/shelf/) · [例子与使用方法](../guides/shelf.md) · [English](#what-was-checked)

## 问题从哪里来

[七轮 Trending 记录](trending-2026-12-29-night.md)中，月榜的 [DemoLab](https://github.com/google-gemini/demolab) 和 [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) 都用文档组织项目材料。[awesome-design-md #377](https://github.com/VoltAgent/awesome-design-md/issues/377) 说的是外部地址失效，检查互联网连接超出了这款工具的范围。课堂项目里还有一类问题，在提交包内就能验证。

- [一门机器学习课的期末反馈](https://github.com/MMeer/ml_class_stroke/issues/16)提到 README 图表失效。我们实际下载了该仓库的一份固定版本，查看[第 91 行附近](https://github.com/MMeer/ml_class_stroke/blob/45fcea89b966256f38cd7109018aab85e475e012/README.md#L91)，发现第 91、104、108、146 行的 4 张图片都不在该版本的 ZIP 里。
- [Capstone 项目的同伴互评](https://github.com/Alhajideen/Capstone-II/issues/23)也有标志图片失效的反馈。[TUM 课程仓库的检查记录](https://github.com/GDG-TUM/AI-ML-Track-GDG-on-Campus-TUM/issues/28)说明了另一点，检查器要知道从哪里解析根目录路径。按 [GitHub 的说明](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#relative-links)，以 `/` 起头的路径从仓库根目录算。
- 需要持续检查站点、外链或命令行批处理时，可以参考 [lychee](https://github.com/lycheeverse/lychee)。本页适合打开一个交作业用的 ZIP 或文件夹，核对图片内容、文件名和标题，再带走改过的一份文档。

## 对照 GitHub 的渲染结果

固定每个仓库的公开提交，使用 [Contents API](https://docs.github.com/en/rest/repos/contents) 分别获取文档字节与 GitHub 的 HTML 输出。根据[文件树](https://docs.github.com/en/rest/git/trees)核对 Markdown 的 Git 对象标识。采集脚本在浏览器工具之外独立运行。

- 地址按出现次数计数，包含普通链接、图片、邮箱和外部地址。比较类型与地址组成的多重集。对照端剔除 GitHub 自动包在图片外面的链接和标题跳转按钮，外部图片取原地址。两边用同一套 URI 解码。共用定义用原文使用次数展开。应用操作界面则把一个定义放在同一条记录中。
- 锚点比较非空标题标识和识别出的自定义标识。对照端读取 GitHub 的标题跳转地址及去掉命名空间前缀的自定义标识。用 [Lezer Markdown](https://github.com/lezer-parser/markdown) 保留源码字符范围，用 [github-slugger](https://github.com/Flet/github-slugger) 产生标题编号。
- A 批用于开发。对照过程中修正了 HTML 标题、链接文字里含有邮箱等情况。随后保留同一个解析器，再取 B 批。A 的 958 处地址、164 个非空锚点，B 的 525 处地址、62 个非空锚点，逐份比较都没有多出或缺失。表中末列是当时 HTML 响应的 SHA-256 前 12 位。渲染器、图片代理 URL 和上游服务可能变化。
- “本地”列仅表示按解析器进入本地路径分支，既包括缺图，也包括跳转到本篇标题。外部地址没有联网探测。路径是否存在和读出的地址是否一致是两个问题。

| 固定来源 | 批次 | 地址 | 本地 | 非空锚点 | HTML 摘要 |
| --- | --- | ---: | ---: | ---: | --- |
| [GDG-TUM/AI-ML-Track-GDG-on-Campus-TUM](https://github.com/GDG-TUM/AI-ML-Track-GDG-on-Campus-TUM/blob/45a5d5afcd578826746e5c5c2294df0a55a8864a/README.md) | A | 120 | 94 | 33 | `5078d6252fdd` |
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md/blob/990a5dcc995de6690a4af28ad65c2cad0b2eb475/README.md) | A | 153 | 3 | 20 | `8d8371d877db` |
| [vince0120/campus-kit](https://github.com/vince0120/campus-kit/blob/8635dcecacca1870731af0ac22023be9d18292d5/README.md) | A | 349 | 119 | 5 | `ea3afaac5e28` |
| [d2l-ai/d2l-zh](https://github.com/d2l-ai/d2l-zh/blob/e6b18ccea71451a55fcd861d7b96fddf2587b09a/README.md) | A | 17 | 5 | 8 | `f2e4b82c51aa` |
| [google-gemini/demolab](https://github.com/google-gemini/demolab/blob/19edd061dae1c4d792928177b7b8a16f0de8e7b6/README.md) | A | 11 | 5 | 14 | `8425cd55f8e3` |
| [microsoft/ML-For-Beginners](https://github.com/microsoft/ML-For-Beginners/blob/8bc5d13acf7062099b8fdc9330bbe41253fdf132/README.md) | A | 209 | 126 | 19 | `69e410a7100a` |
| [MMeer/ml_class_stroke](https://github.com/MMeer/ml_class_stroke/blob/45fcea89b966256f38cd7109018aab85e475e012/README.md) | A | 13 | 4 | 39 | `90b301aac8a1` |
| [infiniflow/ragflow](https://github.com/infiniflow/ragflow/blob/c98cedfb4a6c6b026bbd84983b1708ea74566770/README.md) | A | 86 | 31 | 26 | `753c46cf542d` |
| [microsoft/AI-For-Beginners](https://github.com/microsoft/AI-For-Beginners/blob/46ee499a1a394a39e0dede586361d477fa982d25/README.md) | B | 264 | 136 | 23 | `9add46b6ea61` |
| [datawhalechina/happy-llm](https://github.com/datawhalechina/happy-llm/blob/efdccc9909acedb83467cd3a1b09c72cb6743e2f/README.md) | B | 91 | 36 | 14 | `c6073d6cb504` |
| [rasbt/LLMs-from-scratch](https://github.com/rasbt/LLMs-from-scratch/blob/58dea300d2a341f5d4e292a440d60204ada45e83/README.md) | B | 143 | 94 | 10 | `c9fe3530ff54` |
| [jupyter/notebook](https://github.com/jupyter/notebook/blob/895e75b9d4cb49537854fe266eeab8662183fdf4/README.md) | B | 27 | 3 | 15 | `a8f253726b4f` |
| 合计 | | 1,483 | 656 | 226 | |

## 在已知文件上制造错误

从上述 HTML 中取出确实存在的文件路径。去掉查询、片段和重复项，要求含有可切换大小写的英文字母，且换过大小写后没有同路径文件。把这些地址写入一份位于子目录的测试文档，独立使用 Node 的 POSIX 路径规则核对下载稿。

| 输入 | 构造数 | 本次结果 |
| --- | ---: | --- |
| 正常相对路径 | 481 | 481 处可定位 |
| 切换首个英文字母的大小写 | 481 | 481 处标出差异，采用建议后回到原文件 |
| 从清单移除文件名唯一的目标 | 194 | 194 处缺失 |
| 将这批文件移至另一个目录 | 194 | 194 处给出同名候选，采用后指向移动后的位置 |

这是从已知路径构造的回归样本。移位组刻意只选文件名唯一的路径，重名的例子在食堂示例和单元测试里单独验证。大仓库这里只读文件名清单，表中结果不代表这些仓库都适合直接导入浏览器。例如两套微软课程超出 9,000 项，RAGFlow 该版含符号链接。

## 断网导入四个真实 ZIP

用对应提交的 GitHub ZIP，离线启动 320 像素宽的 Chrome 手机布局。逐份选择 README，对照浏览器与 Node 读取到的状态计数。测试记录网络请求，确认文档中的目标没有被访问。

| ZIP | 文件数 | 找到 | 待查 | 未查或部分未查 |
| --- | ---: | ---: | ---: | ---: |
| GDG-TUM 课程 | 117 | 94 | 0 | 26 |
| awesome-design-md | 224 | 3 | 0 | 150 |
| DemoLab | 22 | 5 | 0 | 6 |
| ml_class_stroke | 28 | 0 | 4 | 9 |

对最后一行再逐条检查。四个行号都与源文档一致，页面没有给缺失的图片提供一键替换。文件路径能定位也可能选错了同名文件，仍要人工确认上下文和提交版本。

## 复现

在仓库根目录使用 Node 22+、Python 3.10+。最后一步需要 Playwright 和 Chromium。已安装 Chrome 时可用环境变量 `CHANNEL=chrome`。准备一个**仓库外**的空目录。前两条命令从 GitHub 下载公开文件，其余离线运行。若遇到 GitHub 公共 API 限额，保留缓存并在限额恢复后继续。请勿把采集内容提交进项目。

```sh
python scripts/shelf-corpus.py ../readme-sample
python scripts/shelf-zips.py ../readme-sample
node scripts/shelf-eval.cjs ../readme-sample
node scripts/shelf-paths.cjs ../readme-sample
node scripts/offline.cjs
node --test tests/shelf.test.cjs
node tests/shelf.browser.cjs
node scripts/shelf-archives.cjs ../readme-sample
```

[解析与保留原文](../docs/shelf/parse.js) · [路径规则](../docs/shelf/paths.js) · [下载前重新检查](../docs/shelf/check.js) · [依赖版本与许可](../docs/shelf/vendor/LICENSES.txt)

## What was checked

We compared link and image destinations and nonempty heading or custom IDs against GitHub-rendered HTML. The first eight repositories informed development. Four more were fetched later. The 12 comparisons matched at the occurrence level, using the normalization above. The path tests use controlled changes to known files. Only four small repositories were imported as full ZIPs in a mobile-width browser. Missing files and links beyond the project still need human review. These checks do not predict accuracy on arbitrary Markdown.
