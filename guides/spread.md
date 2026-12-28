# 分开读

[在线使用](https://vince0120.github.io/campus-kit/spread/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-spread.html) · [全部工具](../README.md)

两页合扫的课本在手机上要反复左右拖。先试试这份自制的地形学笔记。**4 张扫描图会变成 6 页**，封面和全景图各占一整页，中间两张各拆成两页。

[![手动对比正中线和书脊建议线，单页查看等高线与剖面图，再保留整幅全景图](../research/spread-demo.gif)](https://vince0120.github.io/campus-kit/spread/)

## 先看第 2 张

1. 点「正中间」，观察虚线右侧的一小条纸。点「建议位置」让竖线贴回书脊。可以拖动绿色手柄，或聚焦后按左右方向键微调，按住 Shift 每次移动一个百分点。
2. 打开「单页阅读」，先看地图，再翻一页找路线的最高点。原倍数可左右划动，放大后可平移。输入页码能直接跳转。换成「右页在前」只会交换每一对里的左右页。
3. 返回，点「查看 1 张待确认页」。第 4 张是横向长图，选「保留整张」。在页码表点任意一行可以跳回对应原件。

![分开读的扫描预览和页码对照入口](../research/spread.png)

## 换成自己的 PDF

- 使用有权处理的文件。打开或拖入一份 PDF，最多 **48 MiB、240 张**。页面内容在当前浏览器处理。关闭前请导出，原文件保持不变。
- 发现横倒页面，先转正。旋转会重新判断这一张，并重置它的裁边和手动分割。可以撤销。竖页通常整张保留，横页会看书脊阴影、纸张边缘和白缝。无法判断的图暂时保留整张。**双栏文章也可能被拆开，请逐页核对建议。**
- 深色桌面上拍摄的书本有时会提供「试用纸张边界」。确认后才会裁边，四边按整张的宽高百分比填写。担心书口页码被切掉，可以点「整张范围」恢复。左、右单页选项按画面上的实际左右划分。
- 「批量设置」使用**原件**页码，例如 `2-6,8`。批量拆分会套用当前分割线，可选择同时复制四边。若使用「恢复每张的自动建议」，会分别重置分割方式和位置，裁边默认不动。
- 「页码表」的 CSV 从 1 开始记页码。原件第 2 张的右页会记作 `source=2, part=right`。角度记录你追加的顺时针旋转，位置和宽高以旋正后左上角为原点，单位为磅。

## 选择输出方式

| | 保留的内容 | 要注意的地方 |
| --- | --- | --- |
| 原内容版 | 尽量保留矢量图和已有文字层 | 只限制可见范围，另一半可能仍能被搜索、复制或恢复 |
| 图像版 | 可见区域绘成 JPEG，长边最多 2900 像素，最高 185 dpi | 文字层消失，清晰度和文件大小会改变，预览缺少的内容也可能丢失 |

文件生成后会重开核对页数和尺寸。**这一步不能检查切到文字的情况。** 请用常用阅读器检查，保留原件。单张内嵌图像超过 3200 万像素时可能不显示，缺字、空白页或图层异常都要对照原件。若出现空白警告，先核对列出的原页，别直接勾选。两种导出都不适合做脱敏。批注、表单、可点链接和原书目录不会迁移。不支持有打开密码的文件、OCR、校正弯曲书脊或自动还原内外页装订次序。

## Spread Reader

[Try the English sample](https://vince0120.github.io/campus-kit/spread/?lang=en) · [Watch the walkthrough](../research/spread-demo-en.gif)

On sheet 2, compare **Middle** with **Suggested**. Move the divider if needed. Open **Read** and swipe from the contour map to its elevation profile. Keep sheet 4 as one panorama. The result has six pages. Right-first swaps each pair only. Batch changes use original sheet numbers.

Open a local PDF up to 48 MiB and 240 sheets. Large embedded images, fonts or layers may fail to render. Check every proposed split and blank sheet against your source. Original mode can retain clipped text or the opposite page. Image mode saves visible pixels as JPEG without searchable text. Neither mode is for redaction. Annotations, forms and bookmarks are not carried over. No OCR or curved-page correction. Save before closing.
