# 实习回信

[在线使用](https://vince0120.github.io/campus-kit/apply/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-apply.html) · [全部工具](../README.md)

[English version](https://vince0120.github.io/campus-kit/apply/?lang=en) · [How it works](#application-inbox) · [示例与验证](../research/apply-study.md)

你投了星桥科技的两个岗位。第一封面试邀请写着申请编号 HL-101，第二封拒信只能看出公司名。哪条进度可以改？

[![在两份投递间核对回信](../research/apply-demo.gif)](https://vince0120.github.io/campus-kit/apply/)

## 用三封虚构回信试试

1. 看第一封的编号。HL-101 对应数据分析岗，HL-147 是产品设计岗。原信说笔试已经通过，下一步是面试。选「面试」。
2. 勾选「加备注或跟进日期」，写下「回复面试时间」，日期填 2026 年 11 月 10 日。这是回复期限，具体面试时间还未约定。核对后确认记录。
3. 第二封写了结果，却没写岗位。先留在队列里。点右箭头看第三封，回复关系指向数据分析岗，正文却说产品设计岗。回到原信核实，不确定就先搁置。
4. 点「我的投递」里的数据分析岗，查看笔试和面试两条记录。点「撤销」可退回最近一次修改。

## 换成自己的记录

- 点「添加岗位」，填公司、岗位和实际投递日期。一个公司多次投递同名岗位时，补上各自的申请编号，或在岗位名里加上批次。职位编号通常标识招聘岗位，不能替代你的申请编号。
- 选几封自己的回信。可以在 [Gmail](https://support.google.com/mail/answer/9261412?hl=zh-Hans) 下载邮件，或用 [Outlook](https://support.microsoft.com/zh-cn/outlook/mail/save-an-outlook-message-as-a-eml-file-a-pdf-file-or-as-a-draft) 另存为 .eml。支持每批 32 封、合计 16 MiB、单封 4 MiB。无法下载时可以粘贴本次回复。导入个人内容会移除示例。
- 回信可以先于投递表导入。点「补录岗位」，检查从公司、岗位、申请编号等带标签的行里提取的文字，补填真实投递日。
- 每封都要自己选择记录类型并确认。文字可能同时提到笔试、面试和未通过。只想留记录就用「仅记一笔」。进度按设备本地时间排序，同一分钟按记录顺序处理。关闭投递、回退阶段、补记早期进度或手动指定不一致的岗位都需要再次核对。
- 点岗位可手工记进度、改岗位名、移除错误记录。删除投递会连同这份投递的待办一起移除。逐条记录和待办相互独立，移除记录或结束投递后，请另行处理已有待办。

## 关闭网页前

| 操作 | 保存的内容 |
| --- | --- |
| 保存 JSON | 公司、岗位、申请编号、进度、手写备注、待办。默认保留文件和邮件标识的指纹，可取消。下次从「存档与导出」打开。 |
| 投递一览 CSV | 每份投递一行，含当前进度与最近一项未完成的待办。表格软件可能改写带前导零的编号，建议按文本导入。 |
| 全天待办 ICS | 未完成的任务。默认标题统一为「投递跟进」。取消隐藏后标题包含真实任务、公司和岗位。重复导入可能产生副本。 |

待核对队列与草稿只在当前页面保留。不会连接邮箱、发送消息、读取其他邮件或自动保存。没有配置消息提醒。回信分析时可能保留部分引用，也可能截断内容，发件人身份未经验证。只看原信才能确认上下文。

相同字节的文件会查重，粘贴文字或改写过的邮件不会按文件合并。手写备注和手动复制的内容会进入相应导出。存档为明文，请放在自己的安全位置。分享工具网址只包含公开入口与可选的语言参数。

## Application Inbox

[Try the English example](https://vince0120.github.io/campus-kit/apply/?lang=en) · [Review the test setup](../research/apply-study.md#verification)

[![File the interview and leave the ambiguous rejection open](../research/apply-demo-en.gif)](https://vince0120.github.io/campus-kit/apply/?lang=en)

1. Match HL-101 with the data role. Choose Interview and optionally add a task to reply by Nov 10. Review and confirm. The actual interview date is still undecided.
2. The next message mentions the employer only. Leave it in the queue. In the third example, the reply thread and the job title disagree.
3. Add your own role with its application date. Choose up to 32 .eml files at a time, up to 4 MiB each and 16 MiB total. Or paste the latest reply. You can also create a role from a message, then check each field against your application.
4. Choose an event yourself. Note only preserves the status. Local timestamps order events, with filing order breaking ties. Click a role to view or correct its timeline. Review tasks separately after a rejection or withdrawal.
5. Save the JSON log before closing. It excludes unfiled messages and form drafts. Optional fingerprints enable exact-file checks and thread matching on later imports. Notes and tasks are saved as plain text. Keep personal downloads private.

An ICS file contains open tasks as all-day events with generic titles by default. CSV shows the current status and next task for each application. No account access, automatic sending or scheduled notifications. Quotes and long messages may be incomplete. The tool cannot verify senders or decide the outcome of an application.

![实习回信示例界面](../research/apply.png)
