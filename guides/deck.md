# 换机检查

[在线使用](https://vince0120.github.io/campus-kit/deck/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-deck.html) · [全部工具](../README.md)

**今晚在自己电脑上能放，明天只拷走 PPTX，视频还在吗？**

打开示例，第一页的举卡演示引用了一段外部视频。点 **补上示例视频 → 预览**，看纸卡从 A 转向 B。返回后点 **生成修复副本 → 下载 PPTX 副本**。原来两条引用指向同一个视频，新副本只放一份。用 PowerPoint 打开副本，在第一页播放右侧的卡片。第二页设为隐藏，用来演示换机前也要检查未放映的内容。

![换机检查示例报告](../research/deck.png)

## 带自己的 PPTX 上台

1. 拖入可信的普通 PPTX 或点击 **选择 PPTX**。页码按演示稿顺序排列，包括隐藏页。表中标题取自标题框或本页前一段文字。没有具体标题时请按页码核对。
2. 看 **随稿素材**。本机引用可能是绝对路径、相对路径或共享盘地址。它提示可能还要带文件，不能说明当前路径一定失效。展开详情才能看到完整地址，里面可能有用户名或访问参数，请勿随意截图。
3. 用 **选原文件** 指定有权使用的素材，或 **批量选素材** 匹配同名文件。不同路径下的同名素材、同时选入两个同名文件，都要手动确认。批量选择只按名称预选，务必检查内容。在原软件处理图表、其他应用对象、网页、带缓存的外链图片及特殊链接。
4. 点 **生成修复副本**。复查通过后再点 **下载 PPTX 副本**。未选的链接仍在，原文件不变。可以返回原件重新选，或再打开新副本继续补。缺失的包内文件不能凭空恢复。
5. 把副本和原媒体备份带到现场，断网试播。核对公式、字体替换、换行、音量、播放起点、隐藏页和动画。另带静态 PDF 备用。试过再逐页打勾，用 **试播清单** 复制或下载不含文件名、路径、标题和备注原文的文本。
6. 如果要和组员一起排练，可以另用 [答辩彩排](../guides/pitch.md) 计时，或者分享 [小组汇报工具单](https://vince0120.github.io/campus-kit/#kit=meet,survey,cite,pitch,deck)。

## 结果的边界

- 按页面关系和目标文件是否存在核对。内嵌素材的计数包含图片、视频封面等，同一个包内路径只计一次。未直接调用的关系也可能是旧引用。页面之外的外链另列，复杂对象、模板和嵌套文档仍需人工检查。
- 常规幻灯片可补入 MP4、M4A、MP3、WAV、JPG/JPEG 和 PNG。检查扩展名、文件头、关系以及新写入的字节，不转码、不运行宏、不探测磁盘和网址。不会逐帧验证现有内容或检查设备解码能力。带签名、加密和启用宏的文稿不支持。
- 字体列表分为页面明确指定与相关版式、母版、主题中的候选。包内字体部件不代表每个字形都存在。没有检测到备注、批注或隐藏页也不能保证已经适合公开。[共享前检查个人信息](https://support.microsoft.com/en-us/powerpoint/training/remove-personal-information-from-your-presentation)。
- 只在当前页面处理。刷新、重新选稿会清空勾选和素材。试播清单单独生成，**修复副本会保留原稿的属性、备注和未修改对象**。只处理可信文件，本工具不能判断文件是否安全。
- 单份输入和输出各最多 320 MiB、300 页和 9,000 个包条目，常规单卷 ZIP，XML 单个 8 MiB、读取合计 64 MiB。单个素材最多 160 MiB，一批 120 项。浏览器需支持原始 deflate 解压，较大文件建议用电脑。

## English

[Open Deck Check in English](https://vince0120.github.io/campus-kit/deck/?lang=en). Choose **Add sample video → Preview** to watch a card turn from A to B. Return, choose **Make a copy**, then **Download copy**. Slide 2 is intentionally hidden.

Use **Open PPTX** for your own slides. Match linked files, preview them, and take a new copy to the room. A check of the references and newly embedded bytes cannot guarantee playback. Rehearse on the target computer with the original media and a PDF backup. The text checklist omits filenames, addresses and document content. The PowerPoint copy retains its original notes, metadata and unmodified objects. Work only with trusted files.
