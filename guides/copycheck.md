# 拷贝核对

[在线使用](https://vince0120.github.io/campus-kit/copycheck/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-copycheck.html) · [全部工具](../README.md)

[六个文件的练习](https://vince0120.github.io/campus-kit/copycheck/) · [资料交接工具单](https://vince0120.github.io/campus-kit/#kit=copycheck,deck,notice,scrub) · [验证记录](../research/copycheck-study.md) · [English](#copy-check)

## 答辩前拷了六个文件，教室怎么还是旧的？

打开练习，原件 A 和拷贝 B 都有六个文件。点「不会」，打开「同路径变了」的详情。两份答辩安排一样大，A 写着 A305，B 写着 A203。补拷时这个位置已有文件，工具会留给你核对版本。

[![按路径和内容检查两份文件夹，只补原始读数](../research/copycheck-demo.gif)](https://vince0120.github.io/campus-kit/copycheck/)

再看「路径缺失」。三行的处理方式不同。

| 原件 | 发生了什么 | 可以怎么做 |
| --- | --- | --- |
| 实验室/原始读数.csv | 旧目录里有数据，但数值不同 | 勾选原始读数，补一份原件 |
| 副本/单位.txt | A 要两份说明，B 只有一份 | 用到这两处路径时，补第二份 |
| 汇报/提纲.md | 相同内容出现在顶层的提纲.md | 要保留目录结构时再补一份 |

第一组能一一配上的有三份，其中两份连路径也相同。改名、移动或另存都可能造成「在别处配上」。多个副本按路径排序后分配，工具无法还原移动历史。

![拷贝核对的两种计数、筛选和逐文件说明](../research/copycheck.png)

## 机房和宿舍隔得远，怎么核对

1. 在机房打开离线 HTML，选 A 的原始文件夹。点「查清单」预览文件，先看有无未读项。把 JSON 存在所选文件夹之外。
2. 在宿舍导入这份 A 清单，B 选带回的文件夹。要选同一层级。比如 A 选「实验三」，B 选「实验三的备份」，它们里面都有「汇报」和「实验室」子目录。多选文件模式只保留文件名。
3. 从「需要核对」开始，点每条的详情。真实文件只显示大小、相对路径和 SHA-256。教室变化是练习中已知的差异，实际文件请打开原件判断。下载 CSV 可以带走全部记录，包含搜索和筛选暂时藏起的行。
4. 需要补拷时，带回 B 清单，机房那端给 A 选原件，给 B 导入清单。补拷包默认不选任何文件。勾选之后再次读取 A，内容有变就停止。将 ZIP 解压到空目录，检查后再手动合并，最后重扫。

[工具单](https://vince0120.github.io/campus-kit/#kit=copycheck,deck,notice,scrub)还可检查幻灯片的外链媒体、核对前后两版通知、查看照片的位置标签。可以下载整个工具单，提前放进 U 盘。

## 范围和隐私

- 每侧 20,000 个文件以内，清单至多 16 MiB。也支持普通 UTF-8 SHA256SUMS 文本，每行一个 SHA-256、两个空格和以 / 分隔的相对路径，或二进制标记格式。读取失败只能导出 JSON 记录，不能导出完整校验和。
- 浏览器只能核对选择器给出的文件，可能漏掉隐藏项、云端占位文件或无法访问的目录。结果不包括空目录、时间戳、权限或链接关系。请确认两侧确实来自不同位置，且扫描时文件未在变化。清单无法证明文件来源。
- 单个 ZIP 至多 2,000 项、256 MiB，保留相对路径。大小写或规范化后可能重名、特殊路径、超过 10 层或 UTF-8 路径超过 250 字节的项目请手动处理。B 中额外的文件始终保留。
- 无需账号。网页不上传文件。清单和 CSV 的路径可能包含学号、姓名或研究题目。补拷包里有真实内容，分享前先核对范围。若担心清单泄露，请在同一台电脑上使用离线版直接比较。

## Copy Check

[Try the six-file exercise](https://vince0120.github.io/campus-kit/copycheck/?lang=en) · [File handoff kit](https://vince0120.github.io/campus-kit/?lang=en#kit=copycheck,deck,notice,scrub) · [Evidence](../research/copycheck-study.md)

Both folders contain six files. The meeting moved from A203 to A305 without changing the length of the schedule. One outline has moved, a second copy of the units is missing, and the old readings contain different values. Only three copies pair up. Two are in the expected locations.

[![Inspect the changed schedule, find a moved outline, and pack just the readings](../research/copycheck-demo-en.gif)](https://vince0120.github.io/campus-kit/copycheck/?lang=en)

1. Choose the original folder on A and the copy on B. Top folder names can differ. Files mode keeps names only. A successful first import clears both examples.
2. For another computer, select A, choose **View list** and save JSON outside the folder. Load it on A at the other computer and select B there. A plain UTF-8 SHA256SUMS file also works. Check any failed reads before trusting a result.
3. Review changed paths separately. Each destination copy counts once. The CSV contains all rows. Copy Check cannot tell which version to keep.
4. To make a ZIP, A needs the original files. You can take a list of B back to the first computer. Choose only the missing paths you need. The tool reads those files again. Extract into an empty folder, review and rescan after merging.

Limits per side are 20,000 files and 16 MiB per list. A ZIP accepts up to 2,000 files and 256 MiB. Name conflicts and risky paths stay out. Check distinct sources and use trusted, current lists. Only files returned by the picker are checked. Empty folders, permissions, links and timestamps are outside the comparison. Treat names, digests and file exports as private.
