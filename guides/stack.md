# 口袋卡包

[在线使用](https://vince0120.github.io/campus-kit/stack/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-stack.html) · [全部工具](../README.md)

把现有题库、表格配图或遮挡练习装进一个 Anki 卡包。直接打开就有 6 道大学物理题，先点「看答案」，再试着跳过两道题。牌组名旁会更新卡片和图片数量。

![口袋卡包的波长示例、题目列表与导出操作](../research/stack.png)

[English instructions](#flashcard-pack) · [中英文演示](#翻面和导出) · [Anki 导入和 Excel 配图验证](../research/stack-study.md)

## 从表格开始

点「导入表格」，选择 XLSX、UTF-8 CSV、TSV 或粘贴单元格。也能读[回听卡](replay.md)导出的 Anki TSV。可以先粘贴以下三行试试。

```csv
题号,题面,答案,标签,出处
W01,频率是 5 Hz，周期是多少？,0.2 s,物理 波动,讲义第 4 页
W02,波长 2 m，频率 5 Hz，波速是多少？,10 m/s,物理 波动,讲义第 5 页
```

1. 选工作表和表头行。没有表头就直接选题面、答案两列。预览会显示首题文字。题号、出处、标签和两列配图可留空。
2. 图片在 Excel 单元格里或浮在题目上时，选择对应的文字列或图片列。浮动图片按左上角匹配，可能跨行。点图放大，必要时在编辑页打开图库，用单元格地址重新选图。
3. 图片在电脑上时，给表格加「题图」或「答案图」列，只写文件名，如 `wave.png`。在下一步多选这些文件。大小写不区分，同名会提示手选。网址不会被下载。
4. 逐题核对公式保存值、配图和未识别的内容。核对完点「已核对本题」。补齐缺图、空白或重复题号，也可取消勾选「装入卡包」。用筛选结果批量跳过或重新选中。跳过不会改原表。
5. 填入专用牌组名，点「导出 .apkg」。在 Anki 桌面版选择「文件 → 导入」并打开卡包。已有重要卡片时，建议先备份或在临时配置中试导。[Anki 导入选项](https://docs.ankiweb.net/importing/packaged-decks.html)

## 翻面和导出

![先认波长再看振幅，核对答案并打包](../research/stack-demo.gif)

**下次更新同一套题**时保持牌组名、题号完全一致。改答案、改题面或调换表格行序时，工具给对应笔记生成相同标识。没填题号时用题面文字识别，图片题没有题面文字时必填题号。不同题库请用不同牌组名。

是否替换已有内容取决于 Anki 的导入选项和修改时间。新旧版本同一秒生成时，「较新时更新」可能跳过。改名或换题号会产生新的标识。源表删行或跳过不会删掉已有的 Anki 卡片。工具只创建新增卡包，不读取你的 Anki 收藏或复习记录。

**下次继续编辑**用「存取草稿」。下载的 ZIP 保留未完成的题、跳过的卡、未匹配的文件名、已配上的图片和题号。下次原样打开 ZIP，无需解压。请自己保管草稿。网页不自动存档，工具不读取已有的 Anki 卡包。

## 用遮挡题复习

在[遮住再想](mask.md)选择「保存与打印」，保存遮挡 JSON。到口袋卡包选择「导入遮挡题」，同时选择当时的原 PDF 或原照片。文件内容必须完全一致。正面标记当前题，背面只揭开这一题，其他参与练习的答案继续遮住。跳过的颜色不会被遮住。每面都包含整页图像，分享前检查姓名、批注区域和其他可见资料。

## 边界

- 单批最多 2,000 张卡，选中内容合计 240 万个文本字符。普通 XLSX 文件不超过 24 MiB，单个压缩条目解开不超过 14 MiB，最多 120 列。长编号建议先存成文本。
- 读取可见工作表、显式可见行列和已缓存值。不会运行宏、重算公式或自动填充合并单元格。日期和数字按读取结果显示，请对照原表。标准内嵌本机图片和普通单元格锚点可读，外链图、复杂裁剪、WPS 特殊图片公式、图表和分组形状可能需要手动截图补图。
- 每面最多一张 JPEG、PNG 或静态 WebP。本机图片单张最多 14 MiB、3,600 万像素，重绘为白底 JPEG，最长边 1,600 像素。遮挡题一次最多 120 道，原 PDF 最多 48 MiB、240 页，整页图最长边 2,000 像素。图库上限 1,900 张、80 MiB。
- 纯文本题面，支持多行。不执行单元格中的 HTML，音频、原生挖空模板、分层牌组与复习计划不随包导出。已验证 [Anki 26.11](https://pypi.org/project/anki/26.11/) 的桌面导入后端，其他版本和移动客户端未逐一测试。

## Flashcard Pack

[Open the English demo](https://vince0120.github.io/campus-kit/stack/?lang=en). Flip the wave diagram, skip a card and save the remaining deck.

![Check wavelength and amplitude, flip cards and download a deck](../research/stack-demo-en.gif)

1. Import an XLSX, UTF-8 CSV, TSV or pasted cells. Map **Front** and **Back**. Optional columns are **ID**, **Source**, **Tags**, **FrontImage** and **BackImage**. For loose files, put the filenames in the image columns and select matching local pictures.
2. Check floating pictures by their top left cell, static Excel in-cell pictures and cached formula results. Fix missing media and duplicate IDs or skip affected rows. Text is literal. Cropped pictures and links can require a manually supplied screenshot.
3. For covered diagrams, choose **Recall Sheet** and supply the exact original file and its saved masks JSON. Both sides include the whole page. Review visible material before sharing.
4. Use a distinct deck name and stable IDs. Without an ID the prompt is used. Save the .apkg and choose **File → Import** in Anki Desktop. Back up before updating. Changes to the deck name or key may create duplicates. Import options and timestamps control updates. Omitting a row does not remove an existing Anki note.
5. Save a separate local draft ZIP to continue editing. Keep drafts private. They include skipped cards and incomplete work. Only included cards and referenced pictures go into the Anki package. No autosave.

Up to 2,000 cards or 120 masked prompts per batch. Images are rasterized and stored locally. The browser does not require an Anki account. [Tests, samples and limits](../research/stack-study.md)
