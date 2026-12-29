# 仓库查链

[在线使用](https://vince0120.github.io/campus-kit/shelf/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-shelf.html) · [全部工具](../README.md)

[试查食堂调研项目](https://vince0120.github.io/campus-kit/shelf/) · [项目提交工具单](https://vince0120.github.io/campus-kit/#kit=shelf,notebook,deck,copycheck) · [English guide](#readme-check)

你把课程项目打包发给同学。对方解压一看，说明里的图没了。你在自己电脑上又试了一次，明明看得见。

[![仓库查链，预览截图与文件名的差别](../research/shelf.png)](https://vince0120.github.io/campus-kit/shelf/)

## 六处问题，有四处可以直接改

打开工具就能试。食堂等候调查、图片和文件清单都是虚构的。先看原文，拿不准时可以先跳过。

| 行 | 看到的问题 | 可以怎么做 |
| --- | --- | --- |
| 3 | 午间等候时间 | 对照图中「第 2 周」，把 `lunch.PNG` 改成 `Lunch.png`。点「采用修改」。 |
| 5 | 观察记录 | 文件名有空格。原文件不动，把 Markdown 地址中的空格写成 `%20`。 |
| 6 | 如何记录 | 跳转的章节已经改名。选择「记录方法」。 |
| 7 | 第二周数据 | 两个文件都叫 `daily.csv`。报告写的是第二周，选择 `data/week2/daily.csv`。 |
| 11 | 入口示意图 | 缺少 `assets/map.png`。要找回那张图，不能拿等候时间图代替。 |
| 12 | 调查问卷 | 本地有文件，模拟 Git 清单中没有。先核对是否应该公开问卷和其中的内容。 |

点「预览与导出」，再次检查后会看到 **6 → 2**。前四处修改只进了副本。原文行号仍保留在记录里。要撤回某一处，点「返回此处 → 撤销这处」。

[![选择第二周的文件，核对四处修改](../research/shelf-demo.gif)](https://vince0120.github.io/campus-kit/shelf/)

## 换成自己的项目

1. 选择「打开项目」。可选整个文件夹，或直接选准备上交的 ZIP。图片和附件要和文档一起选。选择文件夹时浏览器可能询问是否允许网页读取所选文件。文件只在本页处理。
2. 选根目录和一份 Markdown。GitHub 下载的 ZIP 通常会多包一层。相对地址从文档所在目录算，`/images/a.png` 从所选根目录算。
3. 可选，在仓库根目录运行 `git -c core.quotepath=false ls-files`，粘贴输出。它反映当前 Git 索引，与工作目录、最后提交和远端分支都可能不同。[Git 清单说明](https://git-scm.com/docs/git-ls-files)
4. 查「待查」里的地址，再扫一眼「找到」和「未查」。小型 PNG、JPEG 可以点开核对。重名时要看实际内容和目录，工具不会自动决定哪份数据正确。引用式图片若共用一个定义，修改会影响所有使用它的地方。
5. 预览后下载 `README.fixed.md`。保留备份，在原目录核对，再按需要恢复原名。核对记录默认只带行号和状态，勾选完整地址可能暴露文件名或私人链接。切换文档、刷新前先下载需要的结果。

**想检查上次提交的版本**　可在仓库根目录执行下方命令，把 ZIP 打到项目外。选择一个尚不存在的输出名，防止覆盖旧文件。归档按 Git 的导出规则生成，子模块、LFS 和导出忽略规则请另外核对。[Git 归档说明](https://git-scm.com/docs/git-archive)

```sh
git archive --format=zip -o ../course-review.zip HEAD
```

「打开项目」里还有可下载的示例 ZIP。它包含问卷文件，不含模拟的 Git 清单，重新导入它会显示 5 项待查。示例首页的第六项来自清单比对。

## 范围

- 普通 UTF-8 文件名、UTF-8 Markdown。最多 9,000 项。ZIP 限单卷、无密码、Store 或 Deflate，最大 320 MiB。符号链接、特殊文件、部分特殊路径和 ZIP64 不支持。忽略常见依赖、版本历史和缓存目录。
- 一次查一份 Markdown，每份 256 KiB 以内，每行最多 8,192 个字符，最多 900 个地址、2,000 个锚点。跨文件核对章节最多读 36 份文档、共 4 MiB。图片预览每张 6 MiB 以内、长边不超过 4096 像素。
- 识别常见 Markdown 图片和链接、引用定义、部分 HTML 属性、重复标题和自定义锚点。外部地址不访问。PDF 内部位置、复杂模板、特殊字符转义、Wiki 写法或非常规 HTML 需要人工核对。文件存在不代表内容正确。
- [真实项目、测试数据与复现命令](../research/shelf-study.md) · [提交之前再检查笔记本](notebook.md) · [检查 PPT 外链](deck.md)

## README Check

[Try the sample](https://vince0120.github.io/campus-kit/shelf/?lang=en) · [Project submission kit](https://vince0120.github.io/campus-kit/?lang=en#kit=shelf,notebook,deck,copycheck)

The fictional lunch project has six issues. Match the case of `assets/Lunch.png`, encode the space in the notes path, choose the **Method** heading and use the second week of data. Review the edited copy. Two tasks remain. Supply the missing map and decide whether the survey belongs in Git.

[![Choose the correct data and save a reviewed copy](../research/shelf-demo-en.gif)](https://vince0120.github.io/campus-kit/shelf/?lang=en)

1. Open a folder or the ZIP you plan to submit. Confirm the repository root. Choose one Markdown file to check. The sample ZIP contains the survey file but no mock Git list, so reopening it yields five issues.
2. Optionally run `git -c core.quotepath=false ls-files` from the project root and paste the output. This checks the index. It cannot confirm what was pushed. Alternatively, open an archive of the commit you intend to submit.
3. Compare paths, image previews and section names. Shared definitions affect every reference. Manually choose between same-name files. No external destination is visited.
4. Review and save a separate Markdown copy. Keep the original and check the copy in the same folder. Save before switching documents or refreshing. The short log excludes paths and links. Keep expanded reports private.

Use UTF-8, up to 9,000 entries and a single-volume unencrypted ZIP (Store or Deflate, up to 320 MiB). No symlinks. Each document may contain up to 256 KiB, 8,192 characters per line, 900 destinations and 2,000 anchors. Section checks can read up to 36 Markdown documents and 4 MiB in total. Small PNG and JPEG previews are optional. Unusual markup, templates and custom escapes can be missed. Review file contents, permissions and any external links yourself. [Validation notes](../research/shelf-study.md)
