# CampusKit 如何统计使用情况

[English](#usage-counts) · [回到工具箱](https://vince0120.github.io/campus-kit/)

在线版默认关闭计数。可以忽略页首的邀请，或选择「不参与」。这不影响打开、计算、复制、导出或下载。只有在正式站点选择「允许统计」后才会发送计数。页脚的「统计设置」可以更改选择，启用浏览器的 GPC 或 DNT 隐私信号也会停用计数。

## 实际发出的内容

例如，同一个浏览器先打开目录，再第一次打开「期末要几分」，会向项目在 ChatGPT Sites 上的接收端发送下面这样的纯文本。

```text
1|grade|view|15|0
```

从左到右依次是格式版本、固定页面代号、操作类别、这个工具的首次操作标记、全站的首次操作标记。浏览器按北京时间计算当天、当周（周一起）、当月和本机记录以来的首次操作，对应 1、2、4、8。这里 15 表示四项都是首次，0 表示全站已记录过这类操作。没有访客编号，也没有发送本机保存的日期。

| 类别 | 什么时候计入 | 注意事项 |
| --- | --- | --- |
| `view` | 页面在前台显示 | 刷新增加打开次数，浏览器数在对应时段内去重 |
| `use` | 编辑工具输入、选取文件、执行指定操作或产出结果 | 内置样例上的操作也算。一次打开同一天最多计一次。只看说明、逛目录或切换语言不算 |
| `out` | 触发结果下载或成功复制工具结果 | 无法判断是否最终保存到磁盘、是否交了作业或结果是否正确 |
| `share` | 点击复制公开工具、目录、示例或工具单的链接 | 无法判断是否已经发给他人 |
| `repo` | 点击指向仓库首页的入口 | 包含结果提示里的点击 |
| `ask`、`star` | 看到产出后的 Star 提示、从该提示点击前往仓库 | 真实 Star 数以 GitHub 为准，无法识别某位访客后来是否点了 Star |

## 选择与数据范围

- 计数请求不携带 Cookie、来源页面、链接参数、锚点、文件、文件名、搜索词、输入框内容或设备编号。表中只按日期、公开页面代号和类别累加数字。汇总报表仅对站点所有者开放。
- 网页资源由 GitHub Pages 提供。选择参与后，计数请求会经过 ChatGPT Sites 及其网络基础设施。和其他联网请求一样，服务提供方在传输过程中会接触网络地址和浏览器请求头。应用计数表不写入这些内容。
- 浏览器在本机保存选择。若参与，还会按工具和类别保存最近一次计数的日期。退出时清除本机计数日期，并记住不参与的选择。已汇总的数字无法按访客单独撤回。未参与时的操作不会补报。断网或被拦截时没有待上传队列。
- 结果提示可以关闭。为避免反复打扰，浏览器只记住本次会话是否显示过，以及你是否选择了不再提示。提示不要求参与统计，不会自动关注项目，任何功能都无需 Star。
- 离线下载文件不包含计数脚本。源码在其他域名或本机打开时也不启用。浏览器换设备、清除记录、隐私模式、设备时间偏差或网络失败都会影响去重。共用设备可能少算。参与者有自选偏差，公开计数也可能受自动请求影响。无法据此推算精确人数、全部访客的偏好或收入。

可以在浏览器开发者工具的网络面板筛选 `/api/count`，对照[客户端代码](../docs/shared/usage.js)、[离线打包代码](../docs/kit/pack.js)和[浏览器测试](../tests/usage.browser.cjs)。测试会在本地拦截所有计数请求。

## Usage counts

Counts are off by default. Ignore the invitation, choose **Decline**, or opt in with **Allow counts** on the official website. Change your choice in **Usage settings** in the footer. All features work either way. The downloadable tools omit the script. Local copies and mirrors do not participate. Global Privacy Control and Do Not Track disable counting.

After you opt in, the site sends a fixed page code, an action code and first-use flags to a project counter on ChatGPT Sites. In `1|grade|view|15|0`, the first field is the protocol version. The last two fields mark the first occurrence on that page and across the site for the day, week starting Monday, month and local history, using Beijing time. The browser keeps the latest day for each action locally. Opting out clears those days and remembers your choice. Past totals cannot be split by visitor. No offline queue or backfill.

Views, interactions, exports or successful result copies, share buttons, GitHub visits and the display and click of the optional Star invitation are counted separately. Sample interactions count too. A click cannot tell us whether someone starred the repository. A brief hint after a result remembers whether it was shown in this session or dismissed. It never gates any feature.

The counter omits credentials, page referrers, URLs, inputs, search terms, files, filenames and visitor IDs. GitHub Pages serves the site. Network providers handling requests can see IP addresses and standard headers in transit. The application database only adds to daily totals by page and action. Only the owner can read the report. Opt-in counts omit offline and blocked traffic. Shared devices, cleared storage, clock differences, network failures and automated requests can affect totals. Browser estimates cannot establish an exact number of people.
