# CampusKit · 课间工具箱

给大学学习和生活用的开源小工具。中文界面，适配手机和电脑，无需注册、服务器配置或 API Key。

[打开工具箱](https://vince0120.github.io/campus-kit/) · [离线下载](https://github.com/vince0120/campus-kit/releases/latest) · [调研记录](research/README.md) · [反馈问题](https://github.com/vince0120/campus-kit/issues)

| 工具 | 解决的问题 | 在线使用 | 离线文件 |
|:--|:--|:--|:--|
| 凑个空 | 只分享能参加的时间，找出全组都有空的连续时段 | [发起邀约](https://vince0120.github.io/campus-kit/meet/) | [下载 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-meet.html) |

## 凑个空

周五要彩排，五个人的课表各不相同。把大家能来的时间放到同一张周表里，选出能从头到尾参加人数最多的时段。

1. 发起人新建邀约，选择起始日和时长，复制邀请到群里。
2. 同学打开邀请，点按或拖动涂出可用时间。也可用本地的 `.ics` 课表扣除忙碌时间，预留课前后路程，再手动核对。
3. 每人把 `CK1.` 开头的回执私发给发起人。发起人在原浏览器粘贴汇总，可一次导入多条。遇到同名会询问是否更新。
4. 勾选必须到场的人，选择推荐时间或点周表上的格子。复制群通知，或把选定的活动存入日历。

![凑个空的示例邀约，展示周表、连续时段和参与人](research/meet.png)

每次覆盖连续 7 天，每天 08:00 到 23:00，以北京时间计算。时长 30–180 分钟，步长 30 分钟。推荐优先考虑必到人员，然后按全程可参加人数降序、开始时间升序排列。首页只列最多三个互不重叠的推荐，点按其他格子可查看详情。超过 100 人请分组。

支持常见的全天、按天、按周、单双周、排除日期、额外日期和单次调整。支持 UTC、北京时间、部分东八区标识及按北京时间解释的浮动时间。暂不支持完整的时区转换和复杂重复规则。导入结果只作草稿，务必与原课表核对。变化后需要重新发送回执。

## 数据与离线使用

- 在 [Releases](https://github.com/vince0120/campus-kit/releases/latest) 下载对应 HTML，直接用现代浏览器打开。离线文件可以独立运行。凑个空生成的邀请指向公开网页版，收件人打开它时需要网络。也可以由发起人离线手动填报。
- 网页是静态文件。打开在线版会向 GitHub Pages 请求页面资源。工具代码不上传课表和填报内容，不调用第三方分析服务。文件版可断网运行。
- 邀请链接包含活动名、日期、预计时长和随机编号。回执包含邀约编号、日期、称呼和空闲格子。它可读、可被修改，没有身份认证。只发给信任的人。请勿在标题或称呼里填写学号等敏感信息。
- 凑个空只在发起人选择本机保存后保留最近一次邀约和回执。数据保存在当前浏览器，清除网站数据、切换设备或更换浏览器都可能使其不可见。公用电脑建议关闭保存选项。没有自动同步或自动发送。

## 本地运行与测试

源码在 `docs/`，直接打开 `docs/index.html` 或用本地静态服务器访问。打包和算法测试使用 Node.js 22+，不需要安装构建依赖。

```sh
node scripts/offline.cjs
node --test tests/*.test.cjs
```

打包产物在 `dist/`。浏览器集成测试额外需要 Playwright，测试会启动仅监听本机的临时服务器。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/meet.browser.cjs
```

如已安装 Google Chrome，可设置环境变量 `CHANNEL=chrome` 使用现有浏览器。测试数据均为虚构示例。提交问题时请使用脱敏样例，勿提交真实课表、回执或聊天记录。

[MIT License](LICENSE) · Built for students, with local processing and no account required.
