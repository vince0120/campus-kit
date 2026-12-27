# 板书接力

[在线使用](https://vince0120.github.io/campus-kit/board/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-board.html) · [全部工具](../README.md)

# 板书接力 · Board Merge

[打开示例](https://vince0120.github.io/campus-kit/board/) · [English demo](https://vince0120.github.io/campus-kit/board/?lang=en) · [离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-board.html)

![用同一块板书的两张自制模拟照片，框出人影，查看来源并切换为白底](../research/board-demo.gif)

## 用示例体验

1. 点「清空遮挡」，观察右侧公式被挡住时的样子。
2. 在照片 A 的人影外侧按下并拖出一个矩形。人影边缘多留一些空间。选「来源」，蓝色区域来自 B。点合成图里的积分符号可查来源。误框时，点一下框内即可移除。
3. 把「笔记外观」换成「黑板转白底」，放大检查负号、分数线、上下标。按需保存原色版本，避免增清时丢掉浅色笔迹。

## 换成自己的照片

请先确认允许拍照和使用。尽量从相近位置拍两三张，在老师擦写前拍完，留出完整四个角。讲台、帘子和反光会移动，板面本身要保持不动。对于斜放的弧面板、滚动电子屏、分段升降的黑板，分开处理通常更稳。

- **校正四角**。第一张照片作为对齐参照，选最清楚的一张放在前面。每张都要用同一组物理角点，例如黑板内沿。按左上、右上、右下、左下依次定位，拖动或选编号后点照片，用方向键微调，按住 Shift 可加快。知道真实宽高比时建议手选。
- **对齐首张**。先确认第一张。其他照片已有大致四角后，可在「校正四角」中尝试根据笔迹微调。预览橙色差异和匹配点偏差，确认有改善再采用。单行横线、重复方格、缺乏纹理或大幅错位时可能无法给出建议。自动对齐会相应调整已有遮挡框，仍需重新核对。
- **框出遮挡**。确认四角后在校正过的板面上标记人影、反光等。每张都要检查，手动改角后重新核对框的位置。按照片顺序逐点取第一张没被框掉的来源。所有照片都排除的区域留白，不能还原没有拍到的笔画。没有标记的遮挡仍会出现在结果里。
- **来源与差异**。来源图展示各照片提供的区域，斜纹表示缺图。差异图对有重叠的可用区域标橙，可能是曝光、错位或擦写，也可能是遗漏的遮挡。没有标橙也不等同于内容正确，特别是在只剩一个来源的区域。
- **导出**。先放大检查笔记和个人信息。PNG 和 A4 图像 PDF 只包含当前板面，来源图导出为同尺寸的纯色 PNG，不含笔记。原图不附在文件中。照片右移、左移会改变优先顺序。添加、移除照片和重置会清空撤销记录，刷新网页会清空全部内容。

![板书接力的并排编辑界面](../research/board.png)

每次最多 6 张静态 JPEG、PNG、WebP。每张最多 24 MiB、3600 万像素，单次导入最多 96 MiB。工作图按比例缩小至长边不超过 3072 像素、单张约 510 万像素以内，全部工作图最多 2200 万像素。此工具不做文字识别。输出为图像，没有可搜索的文字层。

## Quick start in English

[![Example with the same two synthetic classroom photos](../research/board-demo-en.gif)](https://vince0120.github.io/campus-kit/board/?lang=en)

Use **Clear exclusions** in the demo, then drag around the silhouette in photo A. Select **Sources** to see which area came from B. **Chalk to paper** gives a printable monochrome view.

Use only photos you have permission to take and share. Make sure the writing is unchanged. Set the same corners in every photo, clockwise from top left. After confirming the first photo, try **Align to first** for a small correction. Check any orange differences and review all rectangles. Earlier photos take priority. With no usable source, the area stays white. Check for missing marks, faces and personal information before exporting. The app does not invent text, perform OCR or save photos after a reload.
