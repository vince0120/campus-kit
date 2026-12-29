# 通知对版

[在线使用](https://vince0120.github.io/campus-kit/notice/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-notice.html) · [全部工具](../README.md)

[哪份作业提前交？](https://vince0120.github.io/campus-kit/notice/) · [两条签到要求](https://vince0120.github.io/campus-kit/notice/?example=fair) · [课程变更工具单](https://vince0120.github.io/campus-kit/#kit=notice,due,changes,delta,audit) · [验证记录](../research/notice-study.md) · [English](#notice-diff)

## 两版里都有 6 月 10 日和 12 日

海报和报告互换了截止日。只扫一眼日期，两个数字都还在。试试点「原型报告」，看原版第 3 行和新版第 2 行。报告从 12 日提前到 10 日，海报推迟了两天。

[![对照作业名、记下一步，再找出同名附件的差异](../research/notice-demo.gif)](https://vince0120.github.io/campus-kit/notice/)

- 在报告那一条点「记下一步」，写下「6 月 10 日 18 点前交原型报告」，保存并标为已核对。「清单与保存」默认只带走自己写过且核对过的提醒。
- 把筛选切到「链接」。提交模板的名称没改，地址却从 v1 换成了 v2。两条网址都是练习用的。工具不会打开它们。
- 点「核对附件」再选「试试同名文件」。两份练习文件都叫签到表.txt，大小相同。逐字节比较能发现差异。这个例子中变的是教室。真实文件要另行打开查看，排版和元数据变化也会改变字节。

![通知对版对照旧版和新版，分别标出日期、教室和链接变化](../research/notice.png)

## 今天只收到一份怎么办

1. 点「对比我的通知」。将正文贴入原版，选择「存这版 TXT」。尽量保留每组的标题和完整要求。
2. 收到更新时，在两侧分别打开保存的 TXT 和新正文。也可以打开 UTF-8 Markdown 或 HTML。复制网页时，如剪贴板包含普通链接，默认把目标地址放在链接文字后。若只复制到纯文本，请另贴地址。
3. 选择「开始对比」。原表示较早一版，新表示较晚一版。L3 是输入的第 3 行，开启按句拆分后 L3.2 表示这行的第 2 个片段。只在内容确实按句号等分隔时开启。英文缩写、缩进和表格可能需要重新分行。
4. 先查「变化」，再看「待核对」。主题筛选表示一行提到了什么。例如一条含时间和地点的安排可能只换了教室。修改处会划掉旧文字并给新文字加下划线。
5. 若又收到第三版，先存核对记录。在「查看两版原文」选择「沿用新版」，再贴第三版。开始新的对比会替换上一轮的核对进度。

## 遇到两行一样的内容

打开[社团值班练习](https://vince0120.github.io/campus-kit/notice/?example=fair)。上午班和下午班原来都去 305 签到，后来只有上午班改到 302。点「上下文」看紧随其后的班次。选择其他行可重新配对，选「无对应行」可以拆开一对。受影响的标记和提醒会清除，当前页面可撤销最近的 8 次配对调整。

## 交给同学前

| 想留下什么 | 选哪一项 |
| --- | --- |
| 自己的待办 | 已核对的行动提醒。要放进日历，可把确认过的中文提醒逐行粘贴到[通知钉](https://vince0120.github.io/campus-kit/due/)，再核对年月日和时刻 |
| 最新要求 | 新版中已核对的修改行和新增行。移除项和纯移位不会写入 |
| 给组员复核的依据 | 两版原文与提醒。先检查预览，尤其是链接里的个人参数、姓名和联系方式 |
| 自己下次继续 | 「存核对记录 JSON」包括两版全文、配对、标记和提醒。下次从「对比我的通知」打开。附件和比较结果不写入 |

处理只在本机进行。每版最多 12 万个 UTF-16 代码单元和 900 个非空段落。输入文件最多 2,000,000 字节。空行、行首尾空白和等价的 Unicode 组合形式不作为修改。文本切分和配对可能有歧义，特别是重复条款、整段改写和换过顺序的小标题。

网页中的图片、脚本、动态内容和部分控件无法从输入还原。相对路径的含义取决于原页面。比较附件时选择两份已经下载的文件，等长文件每份最多 256 MiB。没有一份旧副本时无法从当前网页倒推出旧版。哪一份通知有效，请向发布方核实。

## Notice Diff

[Try the deadline puzzle](https://vince0120.github.io/campus-kit/notice/?lang=en) · [Check repeated instructions](https://vince0120.github.io/campus-kit/notice/?lang=en&example=fair) · [Reproduction](../research/notice-study.md#reproduction)

[![Follow a deadline by assignment name, save one action and compare attachments](../research/notice-demo-en.gif)](https://vince0120.github.io/campus-kit/notice/?lang=en)

Both versions mention June 10 and 12. The report is now due two days earlier. Choose **Report** and compare old L3 with new L2. Under **Link**, the template keeps its name while its URL changes.

1. Paste two versions or open UTF-8 TXT, Markdown or HTML. If you have only one copy, save a TXT for later. For a third version, **Start from later text** moves the current update into the earlier slot.
2. Open **Context** to read nearby lines. Repeated instructions can match the wrong section. Change the pair or choose **No match**. Topics describe the row, so check which part was actually edited.
3. Mark rows reviewed. **Checklist & save** offers your own actions, changed or added text, or both sides with your notes. Review the preview for private links and contact details. Save the full JSON privately to resume.
4. Pick two local attachments under **Check files**. The tool compares bytes, including equal-size copies up to 256 MiB each. File names alone say little. A byte change can also come from metadata. Open the documents and confirm what is binding.

No network requests to the original school site are needed. Rich paste can include a link target. Plain text may omit it. The tool has no access to a missing earlier version or a page hidden behind a login.
