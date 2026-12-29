# 拷贝核对 · Did all six files make it across?

[练习与使用说明](../guides/copycheck.md) · [Open Copy Check](https://vince0120.github.io/campus-kit/copycheck/?lang=en)

## 一个问题，两种计数

[12 月 29 日的 GitHub Trending 记录](trending-2026-12-29-pm.md)中，[3FS](https://github.com/deepseek-ai/3FS) 位列周榜第五。分布式文件系统面向大规模数据流。把视角缩小到机房，学生也需要确切地知道带走了哪些数据。榜单只用于发现方向。下面的使用场景和样例均由本项目设计，未假定课堂中某类错误的出现概率。

- [Cornell Virtual Workshop](https://cvw.cac.cornell.edu/datatransfer/tips-for-speed/sync-verify) 将传输后的核验列为单独环节。[rclone check](https://rclone.org/commands/rclone_check/) 给出按路径检查内容、区分单侧缺失和内容差异的先例。两台电脑各自选择文件、交换小清单，可以在没有共同挂载点时复查。
- [restic #22319](https://github.com/restic/restic/issues/22319) 报告了恢复到不区分大小写的文件系统时，仅大小写不同的名字和删除操作产生意外交互。[Syncthing #1734](https://github.com/syncthing/syncthing/issues/1734) 讨论了不同平台的命名约束。这里引用具体报告作为测试线索，不对其他版本的行为作推断。
- [Windows 命名文档](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file) 提醒我们检查保留名称、分隔符和结尾字符。跨目录比较时仍按原始字符串严格比较。兼容性提醒另用逐段 NFKC、小写和去尾点空格的近似键。即使末尾文件名不同，Lab/x 和 lab/y 也会触发目录提醒。规则可能多报，也无法覆盖全部文件系统。

第一问是 A 所需的相对位置在 B 上是否有相同内容。第二问是忽略位置后，可读文件还能一一配上多少份。例如 A 的两处目录都要用到同一张表，B 只有一份，这份表只算一次。先留出原位置匹配，再在每个摘要内按路径分配，避免一份多用。一个摘要组最多可配两侧可读份数的较小值，算法恰好取满。匹配关系不能证明移动历史。B 中多出的路径即使被用来满足另一处的内容需求，仍保留「仅 B 有此路径」标记。

遇到读取失败时保留该行和已知大小。未能配上的文件如果可能与 B 的未读文件相同，就标为待核对。若已知长度不同，可排除该候选。任意一侧有未读项都不声称全数校验通过。

## 实际发布文件，断网复核

将 [v0.69.0](https://github.com/vince0120/campus-kit/releases/tag/v0.69.0) 和 [v0.68.0](https://github.com/vince0120/campus-kit/releases/tag/v0.68.0) 的全部发布附件分别放在单独目录，包含原始 HTML、离线合集 ZIP 和 SHA256SUMS.txt。使用 Chrome 159.0.8154.108、390 像素宽的触屏模拟和本地单文件页面，浏览器断网且记录对外请求。独立检查用 Node 逐个读取原件，计算标准 SHA-256，按完整相对路径连接。没有使用用户的个人文件。

| A | B | 同位置一致 | A 缺对应位置 | 同位置变化 | B 多出的路径 |
| --- | --- | ---: | ---: | ---: | ---: |
| 69 的校验清单 | 69 的目录 | 70 | 0 | 0 | 1 |
| 69 的目录 | 69 的目录 | 71 | 0 | 0 | 0 |
| 69 的目录 | 68 的目录 | 67 | 1 | 3 | 0 |

第一行多出的文件正是校验清单自身。第二行是相同输入的对照。第三行同位置变化的是 CampusKit-links.html、CampusKit-offline.zip 和校验清单。仅缺 CampusKit-lines.html。全选缺失项生成的 ZIP 共 100,737 字节，只有这一个文件，解出的字节与 69 原件逐一相等。另用 Python zipfile 读取 ZIP 并校验 CRC 通过。全程没有对外网络请求。

## 枚举、长文件和失败读

[枚举脚本](../scripts/eval-copycheck.cjs) 固定三个路径，每个路径可选不存在、两个长度相同而内容不同的文件、空文件、模拟读取失败五种情况。排除完全空的输入后，每侧 124 种，合计 15,376 对。独立参照直接用原始字符串递归枚举一一分配，另按位置计算路径状态。所有配对数量、唯一性和状态断言通过。其中 11,407 对至少有一个未读项，279 对按原路径全部满足 A。另有 561 对没有未读项且内容份数足够，但原路径核对未通过。这些数字只适用于该构造集。

[分块检查](../scripts/check-copycheck.cjs) 生成一个 300 MiB 加 3 字节的 Blob，在离线页面中用 Worker 读取，结果和 Node 标准库一致。一次运行从开始扫描到第二次扫描取消共约 3.69 秒，主页面的 20 毫秒计时器触发 177 次。该数值仅用于确认此处主界面仍可响应，速度受设备、浏览器缓存和存储介质影响。另对已选的六字节文件和空文件做外部改写，两次旧 File 对象都得到未读状态。浏览器对外部改动的响应并不统一，扫描时应暂停写入，合并后重新选择核验。

## 实现边界

[目录选择](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/webkitdirectory) 和 [相对路径](https://developer.mozilla.org/en-US/docs/Web/API/File/webkitRelativePath) 决定可见范围，最外层名称只作界面提示，不写入清单。单文件选择不含上级目录。每次用 [Blob.slice](https://developer.mozilla.org/en-US/docs/Web/API/Blob/slice) 读取至多 2 MiB，使用 [js-sha256](https://github.com/emn178/js-sha256) 1.1.0 增量计算常规文件摘要。实现和许可随离线包提供。清单支持本工具的 JSON 和 [GNU 普通校验和格式](https://gnu.org/software/coreutils/manual/coreutils.pdf#page=53)的 UTF-8 子集，含二进制标记，不解析转义路径、绝对路径或父目录。

结果只代表选中项在读取时的状态。清单若被替换，摘要本身无法认证来源。导出 ZIP 前要求原始文件、B 上缺失、名字检查通过，复核并暂存实际导出字节，避免二次读错版本。对覆盖、删除、空目录、软链接目标和权限恢复不做任何自动处理。请在空目录打开 ZIP，手动核对，保留原件。

## Reproduce

Use Node with Playwright and Chromium installed. Set CHANNEL to chrome to use local Chrome. The large-file check is optional. The last command expects separate folders with the full asset sets for the two releases, without renaming or extracting their ZIP files.

```sh
node --test tests/copycheck.test.cjs
node scripts/eval-copycheck.cjs
node scripts/offline.cjs
node tests/copycheck.browser.cjs
node scripts/check-copycheck.cjs
node scripts/check-copycheck-releases.cjs ../v0.69.0 ../v0.68.0
```

The offline browser test covers a real nested folder, failed imports, a changed source during ZIP preparation, JSON and GNU lists, duplicate demand, filtering and paging. The exhaustive reference checks one-to-one content coverage independently of the folder comparison. With the two releases, 67 paths matched, three changed and one was missing. Only that missing HTML entered the ZIP.
