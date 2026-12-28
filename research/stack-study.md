# 口袋卡包的验证记录

2026-12-28 · [打开示例](https://vince0120.github.io/campus-kit/stack/) · [使用说明](../guides/stack.md)

## 图有没有跟对题

工作簿中，同一张图可能在多张表复用，一格也可以叠多张图。图片文件在压缩包里的先后顺序无法决定题号。浮动图按绘图锚点左上角定位。单元格内图片从工作表的值元数据进入 [Excel 本地图片类型](https://learn.microsoft.com/en-us/openspecs/office_standards/ms-xlsx/aac1e2a6-7072-4e66-b1de-f20b8bf63318)，再按关系表找文件。

测试用了 30 份公开工作簿、35 张工作表，覆盖 64 个图片位置。选择时特意包含图片复用、跨表换序和多个图落在同一个格子的情况。这些样本参与了开发。每处都在离线文件模式的 Chrome 中读取及重绘，检查未发出 HTTP 请求。

| 类型 | 实际核对内容 | 符合预期 |
| --- | --- | ---: |
| 浮动图 | 工作表名、左上角单元格、原媒体字节的 SHA-256。保留重复项 | 38 / 38 |
| 单元格内图 | 工作表名、单元格、重新编码后色块的颜色 | 26 / 26 |

- [XlsxWriter 固定版本的对照文件](https://github.com/jmcnamara/XlsxWriter/tree/89274394ebacad7e2bdf682ac628d07b8898c0db/xlsxwriter/test/comparison/xlsx_files) 29 份。单元格图片的预期位置、颜色依照上游对应测试的参数记录。例如 [第 13 例](https://github.com/jmcnamara/XlsxWriter/blob/89274394ebacad7e2bdf682ac628d07b8898c0db/xlsxwriter/test/comparison/test_embed_image13.py) 把红、蓝、黄三张图在三页各排一次。颜色按 JPEG 误差容限判断，低通道小于 12、高通道大于 243。
- [ExcelJS 固定版本的 images.xlsx](https://github.com/exceljs/exceljs/blob/5bed18b45e824f409b08456b59b87430ded023ab/spec/integration/data/images.xlsx) 1 份。所有浮动图的参照清单用 openpyxl 3.1.5 独立读取每张表的图片、原字节和起始锚点获得。测试以原件单元格为准，未推断出题人的配图意图。
- [样本清单和预期值](stack-cases.json)保留公开源地址和原件 SHA-256，未把上游表格打进工具。测试时另做了裁剪、外链、隐藏工作表、隐藏列、跨行、公式有无缓存、关系顺序打乱等内存样例。

### 复现方法

先把清单里的公开测试工作簿按原文件名放到一个独立目录。可以用下面的 Python 片段下载到一个新目录。在仓库根目录运行。

```python
import hashlib, json, pathlib, urllib.request

out = pathlib.Path("stack-check-data")
out.mkdir(exist_ok=False)
for row in json.loads(pathlib.Path("research/stack-cases.json").read_text(encoding="utf-8")):
    url = row["url"]
    if not url.startswith("https://raw.githubusercontent.com/"):
        raise ValueError(url)
    name = url.rsplit("/", 1)[-1]
    with urllib.request.urlopen(url, timeout=45) as response:
        data = response.read(2_000_000)
    if hashlib.sha256(data).hexdigest() != row["sha256"]:
        raise ValueError(name)
    (out / name).write_bytes(data)
```

装好 Playwright 和 Chromium 后运行 `node scripts/check-stack-pictures.cjs stack-check-data`。系统已有 Chrome 时可以设置环境变量 `CHANNEL=chrome`。输入内容变化会使校验停止。

## Anki 是否会重复收卡

[独立导入脚本](../scripts/eval-stack.py)用 Node 生成卡包，再用 Python [anki 26.11](https://pypi.org/project/anki/26.11/) 新建两份临时收藏进行实验。脚本只处理临时目录，不查找个人 Anki 配置。在单独的 Python 环境安装该版本后，运行 `python scripts/eval-stack.py`。

| 操作 | 笔记数和卡片数 | 核对项 |
| --- | ---: | --- |
| 初次导入，使用调度器回答三题 | 3 | 产生 3 条复习日志 |
| 原包再导入 | 3 | 旧笔记和卡片标识一致 |
| 颠倒顺序并按相同题号修改题面、答案 | 3 | 内容更新，复习日志与已答卡的调度字段逐项相同 |
| 加题 | 4 | 仅增一张 |
| 仅导入原来的一道题 | 4 | 旧卡仍在 |
| 用另一牌组名导入前三题 | 7 | 产生三个新标识 |

还检查了导入选项「总是更新」和「从不更新」、多卡重用同图、没有未引用或缺失媒体，以及音频标记按原文字显示。默认条件是较新时更新，测试数据的保存时间错开了 5 秒。[Anki 官方导入说明](https://docs.ankiweb.net/importing/packaged-decks.html)有更多选项。这里使用兼容交换格式，一条笔记生成一张正反面卡，原资料和调度历史不会随包一起写入。

## 从网页到导入程序

- 离线 HTML 的物理示例导出后，实际导入两次，均为 6 张卡、4 个媒体文件。
- 在中英文「遮住再想」分别下载示例 PDF 和遮挡 JSON，用口袋卡包生成 .apkg。两个卡包分别导入两次，各为 8 张卡、16 个媒体文件。三份卡包的 Anki 媒体检查都显示 0 缺失、0 未使用。
- [浏览器回归](../tests/stack.browser.cjs)用两块不同颜色的模拟答案分别检查两题。正面两处都不可见，背面只显示当前答案。还验证选错原件会阻止生成，保存再打开草稿后笔记字段和图片名一致。
- 测试范围是 Anki 桌面导入后端、Chrome 浏览器与列出的样本。未验证每种手机端、第三方客户端、学校自定义表格或各地区的 Excel 显示格式。图像是整页重绘，选框外仍可见。不能当成隐私遮盖工具。

## English summary

The checks cover 30 pinned public workbooks and 64 image placements. Floating images were compared with independently read anchors and source bytes. In-cell images were checked against the upstream fixture coordinates and expected colors. The Anki 26.11 desktop backend imported generated packages into temporary collections. Three scheduler-created review records and the corresponding scheduling fields survived reimport with stable keys. The results cover these inputs and settings. Mobile clients were outside this test.
