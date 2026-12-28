# 实验转站

[在线使用](https://vince0120.github.io/campus-kit/circuit/) · [下载离线 HTML](https://github.com/vince0120/campus-kit/releases/latest/download/CampusKit-circuit.html) · [全部工具](../README.md)

**仪器临时停用，学生还来得及做完全部实验吗？**

[试排 6 组 4 站](https://vince0120.github.io/campus-kit/circuit/) · [直接看学生端](https://vince0120.github.io/campus-kit/circuit/#route=AQYEBAH-DwPpNgBEMQwBEAIxgCIYRAAIYQ)

打开示例，每组要去光学、测距、转速、称量四站。每轮 15 分钟，换站 3 分钟。8:30 开始，四轮后 9:39 结束。第二轮光学站停用，剩下三个站各有两个位置，六组刚好排下。

![实验转站](../research/circuit.png)

点 **模拟第 2 轮 B 站少一台**。虽然四轮合计还有 29 个名额，第二轮最多接待 5 组。每组每轮只能去一站，所以全班能用的名额最多是 6 + 5 + 6 + 6 = 23，少于需要的 24 次到站。工具给出两种修正办法。

- 如果 B 站可以恢复一个位置，点「查看调整」，确认设备确实可用再应用。
- 如果只能延长时间，按常规容量加一轮。新表 9:57 结束，每组会有一轮整理记录。

![全日名额够，第二轮少一个位置](../research/circuit-conflict.png)

## 换成自己的班级

1. **设置班级**。填小组数、工位和每站常规容量，一组同时用一台设备就按可用台数填。首次从示例开始，默认清除那次停机。组名可以留空，显示 G1、G2 等编号。
2. **按轮改容量**。点某站某轮的格子，0 表示停用。常规容量用于新增轮次。未锁定时会计算最多能服务几组、按常规配置最少再加几轮。只要轮数足够，也会列出一种总补位数最少的办法。补位的单位是一次容纳一组的名额，不等于采购设备数量。
3. **按小组或工位核对**。点某一行看路线、复制文字，点列头投屏本轮名单。需要纸质表时选「导出与打印」，浏览器中使用 A4 横向。CSV 可留作签到底表，含标签。JSON 可以恢复设置。页面不会自动保存。
4. **中途故障先锁定**。在原表上锁定已完成的前几轮，再调后面的格子。已完成路线保持原样，后续可能重排。若复杂条件下搜索到达上限，页面会说明结果未定，不能据此认定无解。

最多 48 组、16 站、24 轮。全班同一天上课，每轮 1–180 分钟，换站 0–60 分钟。所有组走同一组站点，每站一次，次序不限，可有空档。个人请假、不同工序时长、共用助教、固定先后关系、换场和安全间隔等需要另行核对。

## 发给同学

![投屏每一站的组号，右侧放班级二维码](../research/circuit-project.png)

学生扫描投屏码，选择组号。也可以直接[打开示例链接](https://vince0120.github.io/campus-kit/circuit/#route=AQYEBAH-DwPpNgBEMQwBEAIxgCIYRAAIYQ)，选 G6。依次去 A、D、B、C。

[![手机上查看 G6 的四轮路线](../research/circuit-route.png)](https://vince0120.github.io/campus-kit/circuit/#route=AQYEBAH-DwPpNgBEMQwBEAIxgCIYRAAIYQ)

二维码和链接含**全班**的数字组号、工位字母、路线和时间，任何拿到链接的人都能查看。自定义名称不写入链接。打开链接需要联网，排表和生成二维码可离线。链接是发送时的快照，改表后要重发。班表号方便对照数字路线和时间，不能用于身份认证或防伪。投屏、JSON、复制和导出的内容可能含名称，请用代号。

[验证细节](../research/README.md) · [OR-Tools 对照脚本](../scripts/eval-circuit.py) · [二维码依赖与许可](../docs/links/vendor/LICENSES.txt)

## Lab Circuit

[Open the planner](https://vince0120.github.io/campus-kit/circuit/?lang=en) · [Open the team view](https://vince0120.github.io/campus-kit/circuit/?lang=en#route=AQYEBAH-DwPpNgBEMQwBEAIxgCIYRAAIYQ)

Try **Lose one rig at B in round 2**. The six teams need 24 visits, but only 23 fit the four rounds. Restore a slot if equipment permits or extend the class to 09:57. Set capacities in teams per round. Freeze completed rounds before changing the rest. A search limit leaves feasibility undecided.

Every team visits every station once, in any order, with equal-length rounds. Verify staffing, timing and lab constraints separately. The QR is a snapshot with all team numbers, station letters, routes and times. It excludes custom labels. Send a new link after changes. Keep a local JSON file to resume. For paper, choose landscape A4.
