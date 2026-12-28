# 随页笔记的提取、配页和打印验证

[打开示例](https://vince0120.github.io/campus-kit/notes/) · [操作指南](../guides/notes.md) · [来源和指纹](notes-sources.json)

有同学在 [Microsoft 问答](https://learn.microsoft.com/en-us/answers/questions/4829786/how-do-i-print-my-powerpoint-presentation-with-not) 问过，怎样把多张幻灯片和对应备注印在同一张纸上。PowerPoint 可以[打印备注页或讲义](https://support.microsoft.com/en-us/powerpoint/training/print-your-powerpoint-slides-handouts-or-notes)，也有[导出到 Word 的方法](https://support.microsoft.com/en-us/powerpoint/edit-or-print-powerpoint-handouts-in-word)。随页笔记针对只有浏览器的场景。它需要解决两个独立问题。

1. 按正确顺序拿到每页真正的讲者备注，避免重复、错位或夹带其他文本。
2. 讲义带配图时，确认另一份 PDF 的第几页对应这张幻灯片。老师可能在导出 PDF 时跳过了隐藏页。

## 1. 先核对备注

| 固定版本 | 文件 | 取样范围 |
| --- | ---: | --- |
| [python-pptx](https://github.com/scanny/python-pptx/tree/278b47b1dedd5b46ee84c286e77cdfb0bf4594be) | 27 PPTX | 库的测试文件，含空演示文稿 |
| [DS101](https://github.com/Ratio1/DS101-2025/tree/5c719eba80633c70a507a1d6825f6f76bb4b0dea) | 8 PPTX | 数据科学课件 |
| [Microsoft Generative AI for Beginners](https://github.com/microsoft/Generative-AI-for-beginners/tree/899f0de456385848e639b37ec639ad6ea097f97a/presentations) | 1 PPTX，1 PDF | 同名的入门课讲义 |
| [MSPSL](https://github.com/MSPSL/computerscience/tree/e04262b8fd9b8d6030e67b5fad9bec976cc667dd) | 58 PPTX | 计算机课程各模块的 Lessons |

这些文件来自公开仓库，属于方便取样。仓库仅保留路径、版本和 SHA-256，不附课件、缩略图、正文或学生资料。验证时用断网的浏览器读取文件，另用 python-pptx 1.0.2 按放映顺序提取。没有用桌面 Office 打开下载的课件。

[浏览器读取器](../docs/notes/read.js)依次沿放映列表、幻灯片关系、[备注页](https://learn.microsoft.com/en-us/office/open-xml/presentation/working-with-notes-slides)找到可见的正文占位符。数字文件名不能保证放映顺序。每页单独去掉首尾空白，连续空白折成一个空格，再比较两边的正文指纹与隐藏状态。比较不覆盖字体、颜色、公式、插图或文本框坐标。

- 94 份 PPTX 有 2 份为零页，浏览器按无幻灯片处理。剩余 92 份共有 1,847 张幻灯片，2 张隐藏，1,166 张有备注。
- 直接和原版 Python 读取器对照，1,844 / 1,847 张正文相同。差异都在 MSPSL 第五模块第七课的第 6、8、24 张。文件用 AlternateContent 包住了 a14 分支和兼容回退分支。直接遍历两支会读重，原版 Python 接口在这些页面取不到正文。
- 浏览器改成只选一种表示方式。验证端在内存中展开这些文件的首个 a14 分支，再调用同一个 Python 接口，1,847 / 1,847 张正文和隐藏状态一致。这是发现差异后重跑的兼容性检查，不能推算新文件的错误率。操作界面对兼容分支仍有提示。

## 2. 再核对 PDF 是哪一页

第一轮同名文件只有一组。两边都是 50 页，PPTX 的第 1 和第 7 张隐藏，原始 PDF 仍包含这两张。以原始文件的等序关系作为参考。这个参照没有人工判读每页图义。

[配页器](../docs/notes/pair.js)先规范大小写和 Unicode 字形，取连续三个字母或数字组成的片段。跨页反复出现的模板文字权重低。用加权 Dice 重叠打分，在整份文件上找一对一分配，每页也可留空。参与分配的权重为相似度扣除 0.28 后的正值。任一侧少于 12 个字母或数字、得分低于 0.69、与任一方向的次选相差不足 0.16，都会留给人核对。按页数推测的位置也需要确认。

原始文件的 50 张里，程序给出 40 组确定配页，其中 2 张隐藏。10 张待核对，涉及重复内容、文字太少和没有可提取文字。下表只计默认选中的 48 张。首行是原件，其余行都在这一份 PDF 的提取结果上做变化。

| PDF 顺序 | 仍有原图 | 按原序号对上 | 去掉隐藏页后按序号对上 | 自动配对正确 | 自动配错 | 有图待核对 | 缺图 | 缺图却自动配图 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 原件 | 48 | 48 | 0 | 38 | 0 | 10 | 0 | 0 |
| 去掉隐藏页 | 48 | 0 | 48 | 38 | 0 | 10 | 0 | 0 |
| 去掉隐藏页后插入一页 | 48 | 0 | 8 | 38 | 0 | 10 | 0 | 0 |
| 去掉隐藏页再删七页 | 41 | 0 | 3 | 32 | 0 | 9 | 7 | 0 |
| 上一行再打乱顺序 | 41 | 1 | 1 | 32 | 0 | 9 | 7 | 0 |
| 原件中再插入一个第 7 页副本 | 48 | 8 | 0 | 38 | 0 | 10 | 0 | 0 |

原件上按序号就能全部配对。实验说明，当无法事先知道导出规则时，文字线索可以减少逐张检查的工作量。扰动行共用同一组内容，不能相加当成独立样本。文字相同但图不同、没有可读文字或 PDF 的文字层过时时，都可能误判。请看图核对。只有总页数、已有确定配对都符合相同顺序，才提供手动按序补齐的选项。

## 3. 追加四门课，检查选错文件的影响

把范围扩大到[另一份固定清单](notes-pairs.json)。按文件名配对，计算物理只取 slides 目录。先取两份文件大小合计不超过 20,000,000 字节的 63 组。另留 3 组较大的文件，制定新规则后再读。这里测的是配图步骤，不重复计算第一节的备注一致数。

| 原件 | 组数 | 默认可见页 | 自动与预期页一致 | 自动与预期页不一致 | 交给人核对 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [计算物理](https://github.com/vlvovch/PHYS6350-ComputationalPhysics/tree/b13205e8f830e3032b700921be2d1ab80a62cde8/slides) | 23 | 477 | 387 | 0 | 90 |
| [软件工程](https://github.com/FurkanGozukara/Software-Engineering-CSE307-2020/tree/8eb29097734fc2a8c8c32b34b15957dbee60453a) | 14 | 767 | 696 | 0 | 71 |
| [操作系统](https://github.com/vincenzo-gulisano/os_material/tree/38d7e02dc0b9246c5340f266485f6f924b879358) | 13 | 604 | 438 | 0 | 166 |
| [网络科学](https://github.com/odu-cs432-websci/public-cova-cci/tree/3c56db7b6623883cb4a765e89945dc72d5a55d3f) | 13 | 766 | 621 | 0 | 145 |
| 合计 | 63 | 2,614 | 2,142 | 0 | 472 |
| 后测的 3 组大文件 | 3 | 204 | 145 | 0 | 59 |

**参考顺序。** 两份文件等长时以相同序号为准。PDF 比 PPTX 短且页数等于可见页数时，以只保留可见页的顺序为准。前 63 组中分别有 54 组和 9 组。这仍是顺序参照，不能证明图像语义完全相同。单按可见页序号就能对上这里的全部 2,614 张，但同一方法在第二节包含隐藏页的 PDF 上对不上任何一张。选「按页序补齐」前应先确定导出方式。

**变换顺序。** 将这 63 组文件各自删去部分可见页并打乱剩余顺序。还有原图的 2,239 张中，按原序号对应 46 张，只按可见页顺序对应 51 张。文字配对自动对应 1,831 张，其余 408 张等待核对。375 张缺图页都没有自动配图。这个结果只检验构造的页序变化。

**故意选错一讲。** 每门课按清单顺序把 PPTX 配给下一讲的 PDF，最后一讲绕回第一讲。单独看每页，63 组中有 33 组仍给出自动配图，共 34 张。课件可以共用封面和模板，即使某几页完全一致，也不能据此认为文件相同。

因此给整份文件加了一次检查。记较短文件的页数为 N。明确文字对应少于 min(2, N) 处，或者少于 N 的四分之一时，提示核实文件，所有配图等人确认。仍可以手选页面、只保留文字，或在核实完整页序后按序补齐。缺少文字层的扫描版也可能触发提示。

在调整规则用的 63 组上重新检查，错讲的 63 组都提示了，自动配图从 34 张降到 0。原件组未触发提示，仍有 2,142 张自动对应。随后单独打开偏微分方程、进程调度、网络归档三组较大文件，共 204 张可见页，结果见表。各换成同课程清单的第一份 PDF，3 组都提示核对，自动配图从 3 张降到 0。后测只有三组。若两份材料大面积重用相同页面，这个检查仍可能失效。

## 4. 导出后实际打开

[浏览器回归](../tests/notes.browser.cjs)制造了放映顺序、关系文件顺序、内部文件名都不同的课件，还放入了页脚、失效的外部引用、无主备注、隐藏备注和两支兼容文本。检查下载的 DOCX，按表格行跟随图片关系，比较嵌入 JPEG 的字节指纹和只传 PDF 的对照。前两张 PDF 调换后，图片顺序应交换，备注和个人笔记仍留在对应行。另测连续核对、改配冲突、草稿恢复、窄屏、离线和无外部请求。

另外只用本站自制的食堂示例，在 Windows 桌面 Word 16 中打开 DOCX 并打印为 PDF，另在 Chrome 打印网页预览。中英文各 6 张普通课件，A4 每页 3 张，均得到 2 页。改为 Letter 每页 2 张，均为 3 页。首轮发现的空白尾页和长标题多余分页已修正。用 96 个汉字的标题再验一次，A4 得到 2 页。长备注测试保留末尾标记和个人笔记，续排时两个排版引擎可以出现不同页数。这些手工抽查依赖本机字体和打印设置。

## 复验

按[清单](notes-sources.json)取指定版本的原件，在本地以“所有者 / 仓库 / 原路径”保存。长路径可在根目录放一份 names.json，以 SHA-256 为键指向相对短路径。安装 python-pptx 1.0.2、Node.js、Playwright 及 Chromium。在仓库根目录运行以下命令，后三条中的路径参数换为清单文件的本地根目录。

```sh
node --test tests/notes.test.cjs
node scripts/offline.cjs
node tests/notes.browser.cjs
python scripts/eval-notes.py /path/to/local/materials
node scripts/eval-note-pairs.cjs /path/to/paired/materials
node scripts/eval-note-pairs.cjs /path/to/paired/materials --large
```

追加课程用第二份清单，同样按“所有者 / 仓库 / 原路径”存放。后测需要保留同门课程的第一份普通 PDF，以复现选错一讲的检查。

[Python 对照](../scripts/eval-notes.py) · [浏览器测量与扰动](../scripts/eval-notes.cjs) · [追加配页与错讲检查](../scripts/eval-note-pairs.cjs) · [Word 生成器](../docs/notes/word.js) · [打印排版](../docs/notes/sheet.js)
