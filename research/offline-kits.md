# 一份工具单需要下载多少内容？

[使用方法](../guides/offline-kits.md) · [8 款实验工具](https://vince0120.github.io/campus-kit/#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind)

## 设计选择

[Kolibri 的资源管理](https://kolibri.readthedocs.io/en/latest/manage/resources.html)支持挑选内容再导出到外接设备。[#14285](https://github.com/learningequality/kolibri/issues/14285)讨论了应该先下载学生当前要用的内容。[#15254](https://github.com/learningequality/kolibri/issues/15254)记录了请求失败时界面仍显示成功的反馈。课堂里的一个具体问题是，老师把整套工具放在 U 盘里，学生只想带走当天需要的那几款。

CampusKit 允许手工选定顺序。在线版在用户要求时取资源清单。显示清单和输出大小后，点生成才读工具文件。浏览器核对完后给出保存入口。能提供 ZIP 不代表浏览器已将它存到磁盘，最后一步仍由用户确认。整包版可以直接读原始 ZIP 中对应的文件。两条路径都生成一个只列所选工具的目录。

## 16 份预设

v0.63.1，Chrome 390 像素宽，中文目录。每组实际点击生成、保存 ZIP，重新打开成员并与整包对应内容比较。表中源文件为生成工具页面和放入所需许可的项目文件，按路径去重，采用换行统一为 LF 的 UTF-8 字节数。首页、打包器、清单和浏览器缓存未计入。HTTP 压缩与重试会改变网络传输量。成品使用 ZIP STORE，保留每个 HTML 单独运行的能力，所以共用的 PDF 阅读器在成品中可能出现多次。

| 工具单 | 工具数 | 源文件数 | 源文件字节 | 成品 ZIP 字节 |
| --- | ---: | ---: | ---: | ---: |
| 期末复习 | 7 | 48 | 3656643 | 3771423 |
| 开学选课 | 4 | 32 | 293411 | 367633 |
| 小组汇报 | 5 | 41 | 4380103 | 4455658 |
| 社团活动 | 7 | 52 | 3734497 | 3886404 |
| 实验报告 | 8 | 62 | 573001 | 704800 |
| 文献综述 | 4 | 33 | 3545239 | 3664341 |
| 助教上课 | 8 | 70 | 4748686 | 4908054 |
| 双语课堂 | 8 | 78 | 4845390 | 5009786 |
| 课间空档 | 4 | 39 | 440859 | 559419 |
| 听课补记 | 6 | 52 | 5524073 | 12076344 |
| 课后自测 | 4 | 56 | 5264064 | 11802492 |
| 课程项目 | 8 | 66 | 5058196 | 5210010 |
| 论文交稿 | 4 | 41 | 4348700 | 8178347 |
| 模型实验 | 4 | 43 | 593466 | 652535 |
| 宿舍入住 | 4 | 29 | 280722 | 345888 |
| 实习投递 | 5 | 40 | 3966378 | 7272955 |

额外检查了[两件实验工具](https://vince0120.github.io/campus-kit/#kit=motion,swing)的 185,161 字节小包。另把取格、OCR、拼印、简历、卡包、换班、遮挡和装订八款较大的工具放入一份 ZIP，得到 42,391,504 字节。工具数量无法单独预测所需空间。手机内存有限时，请拆成更小的几组。

## 核对与隐私

- [构建脚本](../scripts/offline.cjs)和浏览器共用[同一套组装函数](../docs/kit/pack.js)。清单包括每个输入文件和每个打入整包的 HTML 的长度与 SHA-256 摘要。目标是检测版本混用、传输不完整等情况。它依赖发布站点和整包来源可信，不能独立证明发布者身份。
- [在线读取](../docs/kit/fetch.js)只请求固定的同源静态资源，不跟随重定向。手动重试在当前对话框里复用已校验的文件，没有后台重试队列。文件校验使用 [Web Crypto digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest)，取消使用 [AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController/abort)。工具单用[网址片段](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment)表示。取文件时站点仍可从请求路径看出下载了哪些工具。
- 离线模式只接受原整包使用的未压缩成员，按照清单逐个检查目标文件长度和内容，不执行用户指定的 ZIP 中的脚本，不使用归档中的任意路径写入文件。只有所需文件全部通过检查才组装小包。无关的整包成员不会进入输出，也没有逐个验证它们是否完好。
- [双语目录](../docs/kit/shelf.js)只用固定工具说明。包内工具互相链接到本地副本，包外工具使用公开地址。搜索词、当前 URL 查询参数以及各工具保存的资料均不打包。

## 复现

~~~sh
node scripts/offline.cjs
node --test tests/pack.test.cjs tests/subset.test.cjs
node tests/subset.browser.cjs
node scripts/measure-kits.cjs
node scripts/preview-kit.cjs
~~~

算法测试使用 Node 22+。浏览器检查需要 Playwright 和 Chromium，截图还原的是实际目录、生成结果和从本地 ZIP 读出的目录。用已安装的 Chrome 时可设置环境变量 CHANNEL 为 chrome。全量检查命令见 [README](../README.md)。

[测试用例](../tests/subset.test.cjs)比较了所有预设和全部工具的输入、输出与许可。[浏览器回归](../tests/subset.browser.cjs)在两种语言下检查了网络中断、同长度篡改、取消再试、切换工具单、离线拆分、包内外链接、搜索词隔离和中英文返回。未覆盖每一种手机文件管理器，部分预览器可能会禁用本地脚本。
