# 断线后接着打包 · Offline kit recovery

[挑一份工具单](../guides/offline-kits.md) · [试试纸质作业工具单](https://vince0120.github.io/campus-kit/#kit=bind,duplex,gutter,collect) · [English](#retry-a-download)

在线打包到一半掉线时，**保留当前打包窗口**，网络恢复后点「重试」。本次已经核验完的文件可以复用。大文件会尝试从已收到的位置继续。遇到不支持分段的服务器，浏览器会改为读取完整文件。看到「保存 ZIP」后再保存，核对浏览器的下载记录。

刷新网页、关闭对话框或另选一份工具单都会结束本次打包。没有把文件写到浏览器本地存储或后台下载服务。直接下载 GitHub Release 附件和从整包离线提取，沿用原有流程。

## 一次未完成的初始化

在线版按需加载五个打包组件。如果选单先于目录样式组件到达，之前的选单代码在初始化时读取了尚不可用的格式化函数，浏览器会报 `KitShelf is not defined`。组件已经到达，原页面再次点击重试时也不会重新执行初始化。

[选单](../docs/kit/picker.js)把跨组件读取移到五个文件都成功加载之后。加载仍可并行。[浏览器回归](../tests/packer-order.browser.cjs)故意反向释放五个响应，再单独模拟目录组件第一次加载失败，以及还在加载时切到另一份工具单。重试时只重新请求缺少的脚本。

## 有限的断点续传

[下载器](../docs/kit/fetch.js)正常读取时每个文件只发一个请求。失败后在同一对话框重试时，再读取一次工具清单。

- 只保留与新清单相符的已验证文件与原始片段。片段没有通过校验前不进入组装流程。
- 对至少 256 KiB 的文件保留已读前缀。同一文件重试时每段最多请求 512 KiB。超过 512 KiB 的文件第一次没收到正文，重试也会从头分段。
- 分段响应需要范围和总长度都匹配。服务器直接发回整份文件时从头接收。范围错误或片段拼合后校验不符时，丢弃片段再试一次完整读取。
- 完整内容依次经过 UTF-8 解码、换行统一、字节长度与清单摘要核对。离线网页组装后还要和已发布的对应页面核对。校验失败不提供保存入口。

在 Chrome 的 320 像素宽窗口里，[中断测试](../tests/packer-range.browser.cjs)截断 3,223,719 字节的 PDF 阅读组件，只让第一次请求交付 88,337 字节。重试后收到 6 个连续片段，共 3,135,382 字节。解包后配页核对网页与同版本构建结果逐字节一致。这是受控模拟，不能代表实际网络吞吐。

[边界测试](../tests/packer-range.test.cjs)还覆盖跨中文多字节字符的断点、连续两次中断、部分内容损坏、清单更新、拒绝分段与错误编码。可在仓库根目录运行以下命令复查。浏览器脚本需要 Playwright 和 Chromium。

```sh
node scripts/offline.cjs
node --test tests/packer-range.test.cjs tests/subset.test.cjs
node tests/packer-order.browser.cjs
node tests/packer-range.browser.cjs
node tests/subset.browser.cjs
```

## Retry a download

Keep the kit dialog open and choose **Retry** when the connection is back. The builder rechecks the catalog, reuses verified files and can resume larger transfers. Servers that ignore byte ranges can still send a full file. Partially received bytes stay in the current dialog and are never packed before the full content passes verification.

Reloading the page or closing the dialog ends this attempt. When the **Save ZIP** button appears, click it and check your downloads. Extract the entire folder and open index.html. This recovery path applies to kits built from the online directory. [Read the offline guide](../guides/offline-kits.md#take-a-kit-offline).
