# 活动选片

[在线使用](https://vince0120.github.io/campus-kit/burst/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-burst.html) · [全部工具](../README.md)

## 连拍 10 张，选 3 张给社团推文

[试用中文页面](https://vince0120.github.io/campus-kit/burst/) · [English demo](https://vince0120.github.io/campus-kit/burst/?lang=en) · [社团活动工具单](https://vince0120.github.io/campus-kit/#kit=meet,slots,rota,share,receipt,burst,scrub)

开页是三组原创校园节插画。点「对齐细节」，两张图会对着风筝中间的数字放大。向下拖动一张，另一张一起移动。点 B 下的「入选」作封面，再去徽章和夜场各选一张。

![活动选片的同步对照](../research/burst-demo.gif)

## 自己挑

1. 点「导入照片」或拖入文件。支持静态 JPEG、PNG、WebP，每批 1 至 144 张、合计 560 MiB，单张最多 32 MiB、3600 万像素、单边 2 至 12288 像素，长短边之比不超过 12。请在导入前转换 HEIC、RAW、动态图和实况照片。较旧的手机建议按时段分批。
2. 从「常规」开始。宽松模式更容易归到一起，严格模式会拆开更多画面。「只看完全相同」只将内容指纹相同的文件放在一组。所有文件均保留。组名不表示先后顺序，不读取拍摄时间排序。
3. 选 A 或 B 指定下次换哪一侧。点缩略图可跨组比较。点照片定位，拖动平移，方向键逐像素调整，Shift 加方向键每次 30 像素。100% 表示一个源像素占一个 CSS 像素。屏幕物理像素比例因设备而异。
4. 「对齐细节」以 A 的标记寻找 B 中的局部匹配，仅用于预览。适合小幅平移。纹理不清、重复图案、运动主体、明显变焦或换机位时可能误配或没有结果。关掉联动后可以手调一张，再打开联动。
5. 入选、暂放、用途标签和顺序都可以撤销。第一张为封面，整批最多入选 36 张。计划张数只作提示。查看没选的组、同组选了多张的情况和内容完全相同的入选项，防止漏掉场景。

![活动选片](../research/burst.png)

## 和同学一起选

- 「一起选片」默认包含入选和待看的编号，排除暂放项。可以只给同学看入选照，或改为全部。编号在同一批照片里保持不变。
- 核对编号和分享许可后，下载离线小样 HTML 或 A4 编号样张 PDF。两者都带缩略图，**能看见画面中的人和字**。没有原文件名、原片附加字段或你的票数。工具不会代发文件。需要遮挡敏感内容时先用[发图前](scrub.md)处理再选。
- 同学用浏览器打开 HTML，勾选编号并把底部的选择短码发回。负责人逐条粘贴到「汇总推荐」。一份回复至多选 36 张，最多收 100 份。相同短码不重复计数。同一页面的选择有改动时可替换原记录。重新打开文件会得到新回复标识，**不能保证一人一票**。汇总只供选片参考，无法认证身份或阻止手改短码。
- 小样和投票使用同一批编号。更换小样范围后，旧票仍保留。需要比较时请统一范围。纸质勾选可带上批次号和照片编号另行汇总。
- 收回复前请先保存原片和本地存档。恢复时在同一个导入框里选回原片和 JSON。按 SHA-256 内容指纹匹配，不依赖文件名和导入顺序，内容完全相同的多个文件按导入顺序对应。存档含指纹、选片顺序、用途和回复，不含照片或原名。保护好存档。演示数据不提供存档。

## 导出

JPEG 压缩包按入选顺序编号。可选最长边 1600、2560、4096 或原尺寸。重编码会改变画质并将透明区域变成白色，原件保持不变。副本合计不超过 235 MiB。每张重新编码后检查附加字段，画面里的个人信息仍须自行处理。CSV 记录全批状态、用途、票数与输出名，默认不带原文件名。复制工具网址不会复制照片。

## Burst Desk

[Open the English version](https://vince0120.github.io/campus-kit/burst/?lang=en). Import still JPEG, PNG or WebP files. Inspect two shots at the same zoom and choose a detail in A to match against B. Manual panning is available when the match is ambiguous. No face recognition or automatic deletion.

Use **Team picks** to review included numbers and generate an offline HTML ballot or a printable PDF. Both contain visible photos. Check permission first. Each response gives suggestions only. Reopening a ballot creates a fresh ID. No identity verification is performed.

The first pick becomes the cover. Export re-encoded JPEG copies and a CSV, or back up the session as JSON. Keep the originals to resume. Names are omitted from the backup. File fingerprints and votes are included.
