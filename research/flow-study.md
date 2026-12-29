# 复制一份双栏简历时，联系栏里怎么多了学历？

[试两份虚构的 PDF](https://vince0120.github.io/campus-kit/flow/) · [操作指南](../guides/flow.md) · [English summary](#scope)

## 从问题到测试

从[本次 GitHub 日榜](trending-2026-12-29.md)追到 [MinerU #4219](https://github.com/opendatalab/MinerU/issues/4219)，其中提到宽图表会打断双栏论文的阅读顺序。换到求职场景，[Designo #112](https://github.com/cnotv/designo/issues/112) 记录了简历中的词粘连和提取顺序差异。[Resume Matcher #1011](https://github.com/srbhr/Resume-Matcher/issues/1011) 也区分了关键词匹配和能否正确提取文本。

[Marquette 大学](https://www.marquette.edu/career-center/resources/resumes-and-cover-letters.php)建议把简历复制到空文档检查。[Dartmouth 求职中心](https://careerdesign.dartmouth.edu/resources/beat-the-bots-understanding-applicant-tracking-systems/)提醒学生注意多栏布局。简历读序在此基础上增加原页定位和粘贴对照，让学生在本机找到需要重排或手动填写的行。

## 同一张纸，两种顺序

[生成器](../scripts/sample-flow.py)使用虚构经历。在每种语言内，A、B 的字形、字号、位置、色块和内容完全相同。A 依次画同一高度左右两栏，B 先画完左栏再画右栏。每页 2 行页眉、12 行左栏、14 行右栏和 1 行页脚。

| 检查 | A | B |
| --- | --- | --- |
| PDF.js 文件顺序第 4 行 | 教育经历 | 邮箱 |
| 文件顺序换栏 | 23 | 1 |
| 逐行读换栏 | 23 | 23 |
| 按栏整理换栏 | 1 | 1 |

同语言两份文件的字节不同。用 Poppler 90 dpi、PyMuPDF 72 和 144 dpi 各自渲染时，同一渲染器和分辨率下 A 和 B 的像素哈希一致。浏览器测试还比较了示例页面的画布像素。三种读法同样保留 29 行。把 A 的文件顺序粘回按栏视图，29 行唯一匹配，但在「教育经历」处有一次回跳。

**换栏**只数连续正文行在左右两侧之间的切换。**回跳**只看当前读法中的相邻唯一匹配在粘贴结果里是否逆序。两者计量对象不同。若某一栏从头到尾都没提取出来，换栏也可能为零。请始终对照原页。

## 回归集

[引擎](../docs/flow/engine.js)把 PDF.js 的文字变换到预览坐标，按基线聚合，找出多行共同支持的栏间空隙。根据正文上下边界把通栏行与双栏段分开。跨栏标题会结束前一个双栏段。用户可切换列顺序和单栏模式，最后手动移动个别行。这里使用文字层和坐标，未分析 PDF 的逻辑结构树。

| 生成方法 | 核对对象 | 页数 | 文件顺序一致 | 自动布局一致 | 给定栏线一致 |
| --- | --- | ---: | ---: | ---: | ---: |
| ReportLab 六类版式 | 规范化全文 | 144 | 64 | 144 | 144 |
| 浏览器打印五类版式 | 唯一标签顺序 | 50 | 30 | 50 | 50 |

第一组[脚本](../scripts/eval-flow.py)独立生成对齐、错开、跨栏标题、长短栏、单栏、行尾日期六组，每组 24 页。把按行绘制、按栏绘制和打乱绘制的顺序与预设阅读目标分开记录。全页字符串经 NFKC、转小写、忽略空白、软连字符和部分零宽字符后比较。三个提取器的普通输出各有 64 页符合预设顺序，分别用了本项目的 PDF.js 文件视图、pypdf 6.16.2 和 PyMuPDF 1.28.2。PyMuPDF 开启坐标排序后有 48 页一致。这里的顺序要求按样本构造指定，各库的默认目标有所不同。

第二组[脚本](../scripts/print-flow.cjs)用浏览器排版再打印为 PDF，每组 10 页，包含窄栏、行内对齐、DOM 顺序与视觉顺序相反的侧栏、岗位日期和跨栏小节。逐页检查标签多重集合与标签序列。首次试验有 10 页错过了错开基线的侧栏，调整空隙识别后重新测试。该组未衡量标签之间每个字的空格或断词。

两组均用于开发回归，规则曾针对其中的难点调整过，不能据此计算现实简历的识别率。给定栏线使用生成器的版式参数，没有人工逐行改答案。

## 公开模板抽查

只在本机读取上游公开的示例 PDF。文件和提取文字均未收入项目。两份文件本身的文件顺序都只换栏 1 次，不能把它们算作自动修好的案例。

| 文件 | 估计分栏横坐标 | 逐行读换栏 | 按栏整理换栏 | 需要人工检查 |
| --- | --- | ---: | ---: | --- |
| [Linderoth CV 示例](https://github.com/l1nd3r0th/linderothcv/blob/8f5822dc209cdbe654b88920d50e6d0e21a08ec4/example.pdf) | 35.5% | 18 | 1 | 左栏的日期、5 个带特殊字符的片段 |
| [AltaCV 示例](https://github.com/liantze/AltaCV/blob/91373530c55843533a4de12a29d28896f9b14c0d/sample.pdf) 第 1 页 | 59.5% | 41 | 1 | 3 个带特殊字符的片段 |
| 同文件第 2 页 | 58% | 16 | 1 | 图中标签与邻近正文的先后 |

初版在第一份模板上把左栏日期误分到右边。调整对窄栏和日期的处理后把分隔线从 26.5% 移到 35.5%。图标可能来自私用区字体，提取后的字符未必可用。对这些文件做的是逐页观察和交互测试，未设全文金标准。

## 慢网与离线版

首次在线访问若要先下载完整的解析组件，示例也会一起等待。在一次限速明显的实际连接上，约 3.22 MB 的脚本花了 131 秒才下载完。线上版现在先用[生成脚本](../scripts/sample-flow-view.cjs)从同一组虚构简历保存文字坐标和无损预览。按栏整理、路径和粘贴结果仍由本机实时计算。预览缓存约 269 KB，另有可下载的示例 PDF 数据。

页面启动后会在后台准备固定的本站 PDF.js 组件，与选择的文件无关。组件没加载好也可以切换示例、取消等待或重试。用户选择的 PDF 始终交给本机 PDF.js 解析。单文件离线版用内嵌的完整组件处理示例和用户文档，不需要预览缓存。浏览器回归中专门让首次组件下载挂起、失败，再重试成功，断网后重新解析示例原件，检查读序一致。

## 复现

用 Node、Playwright 和 Chromium。如使用已安装的 Chrome，请设置环境变量 CHANNEL 为 chrome。Python 测试环境包含 reportlab 4.4.10、fonttools 4.55.3、pypdf 6.16.2 和 PyMuPDF 1.28.2。

~~~sh
python scripts/sample-flow.py
node scripts/sample-flow-view.cjs
python scripts/eval-flow.py
node scripts/print-flow.cjs
node --test tests/flow.test.cjs
node scripts/offline.cjs
node tests/flow.browser.cjs
~~~

第一条命令用固定版本与哈希的 Noto Sans SC 生成四份示例。也可传入本地字体文件和输出文件夹，额外得到四份 PDF 和两个期望顺序 JSON。用第二个参数指定文件夹不会覆盖项目内置示例。生成器用 [SIL OFL 1.1 授权的 Noto Sans SC](https://github.com/google/fonts/blob/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/notosanssc/OFL.txt)，仅在示例 PDF 中嵌入子集。

重建预览还需 sharp。这个脚本只读取内置示例，用本地 PDF.js 提取文字坐标、渲染两种语言的原页并核对无损编码前后的像素。

## Scope

Both samples have 29 lines. One switches columns 23 times in PDF.js file order while the other switches once. The pair renders identically within each language. A single backward step remains when all 29 lines of A are matched against the column view.

The generated controls measure normalized text order on 144 pages and marker order on 50 browser prints. Both sets informed development. Two public templates were spot-checked for geometry and caveats. These checks do not establish general accuracy, accessibility conformance or compatibility with a particular hiring platform. The tool cannot predict hiring decisions. Always check actual form fields and the original page.
