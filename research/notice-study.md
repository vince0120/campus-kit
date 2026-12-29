# 两版都有 10 日和 12 日，为什么还是会晚交？

[试读两版](https://vince0120.github.io/campus-kit/notice/) · [操作指南](../guides/notice.md) · [Reproduction](#reproduction)

原版里，10 日交海报，12 日交报告。新版互换了这两项。把日期装进一个集合，两版完全相同。按任务名称对齐，报告实际上少了两天。这是网页内置的虚构练习。下面的检查使用另外下载的公开课程修订。

## 从消息去重到逐项核对

[第六轮 GitHub Trending](trending-2026-12-29-pm.md) 的周榜首位是 [Horizon](https://github.com/Thysrael/Horizon)。已关闭的 [#180](https://github.com/Thysrael/Horizon/issues/180) 描述过一类信息损失，仅保留标题、标签和短摘要可能漏掉关联同一事件的细节。学生收到课程平台、班群和学院转发的几份通知时，还要留意同一事项里的小改动。

- [西北民族大学的报名延期](https://www.xbmu.edu.cn/xwcb/info/1021/28361.htm)是另发补充通知的例子。[西安交大教务处的停开课程通知](https://dean.xjtu.edu.cn/info/1093/9282.htm)和[深圳技术大学的征稿通知](https://utl.sztu.edu.cn/autostudio/info/1005/1203.htm)都提示过附件更新。页面上的这类提示本身不能证明前后两份文件名或下载地址是否相同。
- [changedetection.io](https://github.com/dgtlmoon/changedetection.io)可以持续观察网页变化。[diff-match-patch](https://github.com/google/diff-match-patch) 和 [Python difflib](https://docs.python.org/3/library/difflib.html)提供通用文本比较方法。通知对版处理手上已有的两个版本，可在断网时对照、调整行的配对和整理自己的行动清单。
- [Data 8 的一次作业修订](https://github.com/data-8/fa24/commit/ea4a19eefd1a8befd16b6f9a7e2b217c7c873b64)把一行作业从第 21 行移到第 12 行，还把日期从 12/11 改为 12/8。[另一份周通知](https://github.com/data-8/fa26/commit/24f9177b0b2058de9c5421609b7e6bd96ecfefee)中的项目和作业也调整了先后位置。这类材料可以直接取前后两个提交来验证。

## 对齐规则和局限

1. [输入](../docs/notice/read.js)保留原始行号，略过空行和两端空白，用 NFC 键找相同文字。可选按句拆分。网页富文本只取分块文字、可用的图片说明和普通链接的字面目标。[剪贴板](https://developer.mozilla.org/en-US/docs/Web/API/ClipboardEvent/clipboardData)若不提供 HTML，文字本身通常无法还原隐藏的链接。页面不抓取网址。
2. [配对](../docs/notice/align.js)先保留一致的行。完全相同的提醒出现次数不同时，从较长的一侧按顺序选出足够的副本，尽量减少对应行相对位置的距离和。前后文可能改变含义，重复内容涉及的修改仍会提示复核。
3. 对剩余行提取英文词、汉字和相邻词对，常见特征降权，常见日期和时刻用低权重占位。两行的匹配分是 900 倍加权 Dice 相似度加上最多 100 的相对位置分，取整后超过 435 的部分作为非负权重。数字属于启发式参数。两边剩余行各不超 112 行时，用方阵补零求最大总权重的[线性分配](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.linear_sum_assignment.html)。更多行只配对彼此首选的正权重候选。未配对的内容分别显示为新增或移除。
4. 按原版顺序列出配对行的新版序号，取一条最长递增子序列，标出其余位置。长度相同时优先保留相同文字多、位置偏移小的那一种。原先按所有逆序对标记会把前述作业跨过的七行也算进去。现在这组修订只留下该作业的一条改动。哪一行被移动可能有多种解释。
5. [差异显示](../docs/notice/text.js)按原词和日期比较，保留相同的首尾。中段用最长公共子序列，超出预算时整段标为改动。左右两侧仍能分别还原各自的文字。主题按整行内容标记，带时间的行可能只换了地点。两版都只有日期而没有任务名时尤其容易配错。
6. [附件比较](../docs/notice/files.js)先看长度，等长时每次读取 512 KiB，遇到第一个不同字节就停止。没有尝试解析文档。结果能说明两份本地副本是否一致。元数据、压缩和编辑内容都可能造成差异。无法由此推断正确版本或变更原因。

## 15 组公开修订

来源为加州大学伯克利分校 [Data 8](https://data8.org/) 和 [Data 100](https://ds100.org/) 的公开课站。以 `due date` 和 `deadline` 分别检索 data-8 和 DS-100 组织的课程提交，从本轮查看的结果中取只修改一个 Markdown 文件的 15 组。每组固定提交及其第一父提交。包括 6 组 Data 8 和 9 组 Data 100。[清单](../scripts/notice-cases.json)记录版本、路径、两份文件的 SHA-256 和参照行号。仓库没有收录这 30 份原文。

检查的是源码。Markdown 标识、模板和注释也参与对比。课程站实际渲染后可能不同。各学期存在相似模板。样本按相关提交信息检索，配对清单在开发中对照过实现，属于回归样本。

| 检查 | 本轮结果 |
| --- | ---: |
| 原版、新版非空行，独立核对每行出现一次 | 734、726 |
| 按 Python 多重集差统计，原版独有、新版独有 | 37、29 |
| 应用显示的修改、单独移除、单独新增 | 29、8、0 |
| 修改行的前后片段能还原两边文字 | 29 / 29 |
| 按清单对齐的修改行 | 29 / 29 |
| 同时标有位置变动的修改行 | 2 |
| 带时间线索的修改行 | 28 |

原版独有的 37 行由 29 个旧值和 8 行移除组成。新版独有的 29 行都对应修改后的文字。用 Chrome 断网打开 390 像素宽的单文件版，再从文件选择器载入这 15 对文件，页面的各组改动数与参照一致。「带时间线索」不代表日期真的变了，也不构成日期识别准确率。

## 附件与独立小例子

- 用两个公开版本 [v0.68.0](https://github.com/vince0120/campus-kit/releases/tag/v0.68.0) 和 [v0.69.0](https://github.com/vince0120/campus-kit/releases/tag/v0.69.0) 检查 68 对同名离线 HTML。67 对字节相同，1 对大小不同，和独立长度及摘要检查一致。在一份 1,105,323 字节的本地测试副本上，分别改变第 1、524,288、524,289 和最后一个字节，四次都定位到正确的首个差异位置。
- 真实修订没有单独新增行，内置练习补充了新增要求、同名链接、同名同大小附件和重复签到条款。另测富文本导入，剥离脚本、外部图片和框架，链接仅按文字对照。测试中未访问对应外站。
- [独立枚举](../scripts/eval-notice-match.cjs)使用固定种子。2,000 组小型权重矩阵共枚举 270,720 种部分配对。1 至 7 行的 5,913 种排列共检查 695,482 个子序列。4,000 组重复行共枚举 44,912 个候选子集。各项计算目标一致。它们检验算法对指定目标的求解，无法评价自然语言含义是否匹配。

## Reproduction

Use Python 3.10+, recent Node.js, and the [browser test prerequisites](../tests/browser.cjs). Run from the repository root. The download flag retrieves pinned Markdown files directly from public GitHub repositories and verifies each digest. Use a new directory and omit the flag for later offline runs. The web app itself never retrieves these fixtures.

```sh
node --test tests/notice.test.cjs
node scripts/eval-notice-match.cjs
python scripts/eval-notice.py ../notice-fixtures --download
node scripts/offline.cjs
node tests/notice.browser.cjs
node scripts/check-notice.cjs ../notice-fixtures
```

For the optional attachment exercise, place the HTML files extracted from each release in separate directories. Pass both directories as the second and third arguments to the browser replay.

```sh
node scripts/check-notice.cjs ../notice-fixtures ../v0.68.0 ../v0.69.0
```

[Python](../scripts/eval-notice.py) checks multiplicities against a separate counter. [Node](../scripts/eval-notice.cjs) checks both sides of each token diff. [The browser replay](../scripts/check-notice.cjs) opens the offline page and uses file inputs. The review identifies changes to inspect. An identical label or URL cannot establish that a remote attachment is unchanged.
