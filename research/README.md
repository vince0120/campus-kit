# 从 GitHub 趋势到校园需求

[2026-12-27 榜单快照](trending-2026-12-27.md)记录了 GitHub Trending 全语言日、周、月榜共 50 个榜位，去重后 46 个项目。先根据具体工作场景筛选，再查项目文档、相关社区反馈与已有校园工具。排名只能说明受到关注，不能证明用户需求的普遍程度。以下是产品假设及其依据，尚未做学生群体调查。

## 01 · 凑个空

日榜第 4 位 [Google OR-Tools](https://github.com/google/or-tools) 展示了调度与约束求解的价值。[学校排程示例的讨论](https://github.com/google/or-tools/issues/1478) 涉及教育场景。与此相关，[Rallly #2513](https://github.com/lukevella/rallly/issues/2513) 描述过长列表难以比较、填报时反复切换到个人日历的困扰。该问题已经关闭，这里仅采用其对使用场景的描述。[时区反馈 #1789](https://github.com/lukevella/rallly/issues/1789) 也提醒我们要验证跨时区显示。

已有 [课程表导出工具](https://github.com/yuanyihuairuo/schedule-importer) 可产出 iCalendar 文件。新工具可以直接接收这种格式，让每个人在本地扣除课表占用，只发回愿意共享的时段。目标是让一个无需配置后端的小组也能通过群聊汇总，尤其适合几个人临时约一次活动。

算法独立实现。七天共 210 个半小时格，逐个枚举起点，逐人验证能否全程参加。任何必到成员缺席就排除该时间。回执的校验值只用于发现复制错误。日历实现参考 [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545) 的常用子集。实现没有复用上述项目的源码。

**验收场景**　前半小时甲乙能来，后半小时甲丙能来，整小时只能计甲一人。其他场次的回执须拒绝。浏览器切到美国时区后，同一场会议仍按北京时间显示，导出的日历按 UTC 表达。见 [算法用例](../tests/meet.test.cjs)、[日历用例](../tests/calendar.test.cjs) 和 [浏览器测试](../tests/meet.browser.cjs)。

## 继续观察的需求

| 线索 | 可验证的问题 |
|:--|:--|
| 日榜第 1 位 [Horizon](https://github.com/Thysrael/Horizon)，[群组来源建议 #191](https://github.com/Thysrael/Horizon/issues/191) | 学生能否只粘贴几条群通知，核对日期、延期和冲突，再导出提醒，且不必授权读取整个聊天账号？ |
| 周榜第 5 位 [Anarlog](https://github.com/fastrepl/anarlog)，[导出命名建议 #5321](https://github.com/fastrepl/anarlog/issues/5321) | 课堂转写如何保留时间出处、定位复习难点，并方便迁移到自己的笔记库？ |
| 日榜第 14 位 [MinerU](https://github.com/opendatalab/MinerU) | 已经转为 Markdown 的课程讲义，能否离线做检索与自测，同时保留章节出处？ |

这些是从现有需求推导的校园场景。工具发布后会单独记录实现范围、验收方法和限制。
