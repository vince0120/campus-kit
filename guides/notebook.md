# 重跑包

[在线使用](https://vince0120.github.io/campus-kit/notebook/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-notebook.html) · [全部工具](../README.md)

**自己电脑上跑过一次，交给别人能从第一行重新跑吗？**

点 **补齐示例文件 → 生成重跑包 → 确认生成 → 下载 ZIP**。示例把本机的 waits.csv 改到 data/waits.csv，保留 notes/stop.txt。解压后用 Python 3 在笔记本目录启动新内核，运行全部单元。五天等车时间为 4、12、7、8、9 分钟，结果应为 North Gate，平均 8 分钟，最长 12 分钟。数据均为虚构。

![重跑包识别校车示例中的两个依赖和乱序记录](../research/notebook.png)

## 自己的笔记本

1. 选择或拖入可信的 Python .ipynb。单元编号按文件先后，从 1 开始，包含 Markdown。运行编号指上次保存时的执行顺序。跳号可能是重跑、删过单元或共用了内核。空白、回退和已保存的报错值得复查，单凭这些记录不能判定作业能否运行。
2. 点 **对照** 看读取调用、原路径和压缩包内的位置。路径可能包含用户名等私人信息，默认不展示真实作业的完整原路径。网页不运行 Python，不读取路径指向的磁盘或网址，也不渲染保存的富文本输出。
3. 选择有权分享的原始数据。多选仅匹配唯一同名文件，可逐行指定扩展名相容的文件。核对文件内容，同名不能证明是同一份数据。未选择、未匹配和仅作提示的依赖不会进包。
4. 在 ZIP 预览核对路径。相对目录尽量原样保留。例如原稿用 ../data/x.csv，就把原稿放在 work/ 内，将 data/ 放在它的上一级。不会把 .. 写成 ZIP 条目。绝对盘符等本机路径只在能直接定位读取参数时，才在副本中换成 data/ 下的相对路径。不同来源的同名文件用 data-2 等目录区分。动态路径、通配导入、路径碰撞或可能由代码自己生成的文件请单独核查。未处理完会显示 **草稿**。
5. 默认清空副本中代码单元的输出和运行编号，可取消。只清这两个字段。代码、注释、文档属性、组件状态、Markdown 及其附件仍可能含私密数据。清空旧结果不等于清除隐私。按课程要求决定是否需要另外提交保留结果的版本。
6. 确认后生成并下载 ZIP。解压到空目录，**进入笔记本所在的子目录**，按课程要求配置依赖，重启内核运行全部，核对输出再保存。可单独导出重跑清单发给同学，里面不含文件名、路径、代码和输出。原件不变，刷新或切换文件会清空当前选择。

## 支持范围

- 只检查 nbformat 4 的 Python 笔记本，最大 16 MiB、1,000 个单元。代码单元每个最多 12 万字符，所有单元源码合计 140 万字符。文件结构、语法树复杂度、引用数量也有上限。附件一次最多 120 个、合计 128 MiB。
- 识别常见的 open、io.open、pathlib.Path 读取、pandas 表格读取、NumPy load / loadtxt / genfromtxt、PIL、OpenCV、Matplotlib 图像读取和 Data 8 的 Table.read_table 等。支持简单别名、常量、部分字符串拼接、Path 和 os.path.join。输入文件类型见 [paths.js](../docs/notebook/paths.js)。最多保留向上 6 层的目录结构，ZIP 路径合计最多 10 段。
- 不会安装 Python 包或确定包版本，不能替代实际重跑。静态读取可能漏掉自定义函数、反射、作用域变化、下载脚本、复杂分支、动态拼接、部分魔法指令及其他依赖。对于中文文件名、大小写和系统路径的差异，请在接收端解压检查。未被识别的本地模块和 Markdown 外链图片需自行补充。
- 只选择可信且允许分享的文件。复制前另查附件中是否含个人数据。不要运行来历不明的笔记本。

## English

[Try Notebook Pack](https://vince0120.github.io/campus-kit/notebook/?lang=en). Choose **Add sample inputs → Build ZIP**. Review the file list, then choose **Confirm and build → Download ZIP**. Extract and run from the notebook folder in a fresh Python kernel. Expect a mean of 8 minutes and a maximum of 12.

Review every file and proposed edit. Parent paths are preserved by nesting the notebook. Only selected inputs are included. The default clears outputs and execution counters in the copy, leaving metadata, widgets, attachments and source in place. Review private data and follow the course requirements for saved results. These static checks never execute the code and may miss dependencies. Always test the extracted notebook yourself.
