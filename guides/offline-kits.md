# 把一节课用到的工具带走

[在线选工具](https://vince0120.github.io/campus-kit/) · [试试实验报告工具单](https://vince0120.github.io/campus-kit/#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind) · [English](#take-a-kit-offline)

一台教室电脑没有网络，或者只想给同组同学发这次实验要用的两款工具，可以提前准备一份小 ZIP。解压后从目录点开工具，各款 HTML 也能单独运行。无需启动服务器。

[![打开实验报告工具单，生成 ZIP，解压后从本地目录开始](../research/offline-kit.png)](https://vince0120.github.io/campus-kit/#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind)

## 先选一份

| 要做什么 | 工具数 | 中文 ZIP 约多大 |
| --- | ---: | ---: |
| [标视频轨迹、核对单摆周期](https://vince0120.github.io/campus-kit/#kit=motion,swing) | 2 | 186 KB |
| [搬进宿舍](https://vince0120.github.io/campus-kit/#kit=dorm,rota,share,shuttle) | 4 | 346 KB |
| [写实验报告](https://vince0120.github.io/campus-kit/#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind) | 8 | 705 KB |
| [复习迎考](https://vince0120.github.io/campus-kit/#kit=changes,grade,review,folio,replay,bubble,due) | 7 | 3.77 MB |
| [投递实习](https://vince0120.github.io/campus-kit/#kit=flow,scrub,bind,apply,pitch) | 5 | 7.27 MB |

大小按 v0.63.1 的 ZIP 文件计算。网页会显示当前选择的大小。含 PDF 阅读器、识别模型或求解器的工具通常占用更多空间。

1. 打开上表的一份工具单，点「下载所选 ZIP」。也可从首页点「配工具单」，按需要选 1–8 款工具，调整顺序后点「打包所选」。目录里的搜索词只用于查找，打包以列表里列出的工具为准。
2. 看清工具名和大小，点「生成离线包」。浏览器会从本站读取所需的网页文件和许可，校验后在本机组装。网络中断时，保留对话框点「重试」可以复用已校验的文件。
3. 出现「保存 ZIP」后再点一次，确认浏览器的下载记录。解压**整个文件夹**，用现代浏览器打开 index.html。目录右上角可切换语言。点工具左上角的 CampusKit 可回到这份目录。上课前断网试打开一次。

## 手里已经有整包

从 [Releases](https://github.com/vince0120/campus-kit/releases/latest) 下载的 CampusKit-offline.zip 从 v0.63.1 起支持离线拆包。请保留原 ZIP。

1. 打开从该整包解压的 index.html，点「配工具单」选工具，再点「打包所选」。
2. 点「选择整包并提取」，选刚才的原 ZIP。浏览器只读取本地文件，逐个核对所选工具和许可。最后点「保存 ZIP」。
3. 如果提示版本不同，请检查是否混用了两个版本的文件。不要把解压目录重新压缩后当作原包。只拿到小包的同学可以点底部的「调整在线工具单」联网改选。

## 带走了什么

- 包含双语目录、所选工具、使用说明和对应许可。包中没有你的搜索词、作业、简历、课表、其他输入或使用进度。要带走这些资料，请在各工具中另行导出。
- 包外工具、邀请链接、GitHub 和在线调整工具单仍需要网络。多款工具之间的文件需要自行导出再导入。
- 手机的文件预览器可能不会运行网页脚本。请先解压，再选浏览器打开。设备限制本地网页时，请换允许打开本地 HTML 的电脑。自行从源码打开 docs/index.html 时，可以使用本地静态服务器的 localhost 地址来测试打包。

[实现与测试数据](../research/offline-kits.md) · [完整工具目录](../README.md)

## Take a kit offline

[Lab report kit](https://vince0120.github.io/campus-kit/?lang=en#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind) · [Just two pendulum tools](https://vince0120.github.io/campus-kit/?lang=en#kit=motion,swing) · [Build your own](https://vince0120.github.io/campus-kit/?lang=en)

[![Choose a kit, save the prepared ZIP and open its local index](../research/offline-kit-en.png)](https://vince0120.github.io/campus-kit/?lang=en#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind)

1. Open a kit and select **Get this kit ↓**, or use **Build a kit** on the home page. Pick one to eight tools, put them in order and choose **Pack selected**. The list in the dialog determines the contents, even if a search has hidden some cards.
2. Check the size, choose **Prepare ZIP** and wait for verification. Use **Retry** in the same dialog to reuse files after an interruption. Choose **Save ZIP** when ready and check your downloads.
3. Extract everything into a single folder. Open index.html in a browser. Choose CampusKit at the top of any tool to return. Test it with the network disconnected before class.

The full CampusKit-offline.zip from v0.63.1 onward can also build smaller kits without a network. Open its extracted index.html, select your tools and use **Choose full ZIP**. Select the same original archive. Recompressed folders and other versions may fail verification.

The kit includes a bilingual index, standalone tools and licenses. Tools labeled **Chinese UI** open in Chinese. Save your own data separately. External tools, shared web links and GitHub need a connection. If a phone shows only a preview, try a browser with support for local HTML files.
