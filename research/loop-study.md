# 解题接龙的六个站为什么会变成两个圈

在[校园早八](https://vince0120.github.io/campus-kit/loop/)里试试「检查答案条 → 试试贴错两条」。六张题卡都在，六个答案也没有重样。从 01 站走到 03、06，下一步就回到了 01。其余三站自成一圈。

## 从课堂做法到可检查的条件

[Hoff Math 的站点活动](https://www.hoffmath.com/2021/06/scavengerhunt.html)在一张卡的上方印另一题的答案，下方出题。[MathsBox 的接龙练习](https://www.mathsbox.org.uk/free/mathsloops.php)允许从任意一张卡开始。[NOCN 的分数接龙](https://www.nocn.org.uk/data/Products_Downloads/Activity-FractionsL1LoopActivity.pdf#page=1)给出纸卡活动实例。这里的校园早八和实验室八问另行编写。现有活动提供了课堂规则，不能据此推断某种练习对学习成绩的影响。

[Oppia #20153](https://github.com/oppia/oppia/issues/20153) 记录了一项选择题编辑问题。只在选项末尾多敲一个空格，就能录入看起来相同的选项。这给了录入检查一个边界。标题、题目、答案和解析先做 NFC，去除首尾空白，连续空白合一。遇到重复题目或重复答案，给出两行位置。大小写、兼容字符以及简单的整数分数、小数和百分比可能另有含义，只提示出题人逐对检查。比如 `1/2` 和 `50%` 的数值会用整数交叉乘法比较。程序不推断单位、同义词或解题步骤，也不运行公式。

[本轮 GitHub 周榜第 17 位的 OR-Tools](trending-2026-12-29-night.md) 让人想到[访问各站后回到起点](https://developers.google.com/optimization/routing/tsp)的条件。这里的箭头由卡顶答案决定，问题是能否一圈走完，教室距离不参与计算。页面没有引入优化求解器。

## 两种修法

设卡顶的答案各出现一次。每题指向标着其答案的站，所以每站有且只有一条入边和一条出边。沿箭头走就能列出所有互不相交的圈，包括贴着自己答案的单站圈。

- 如果要保留原答案和原二维码，按站号列出与原版不同的卡顶，逐条改回去。
- 如果只需一圈，任取两个不同圈中的站，交换它们的卡顶。原本指向这两站的边交换终点，两圈被接成一圈。一次交换最多把圈数减少一，所以接通 $c$ 个圈最少需要 $c-1$ 次。依次把每个剩余小圈接入首圈，恰好用这么多次。结果可能与原路线不同，需要另存新题组、重打答案并遮住旧码。这里的最少次数只对“任意两条可以互换”的模型成立。

原题顺序始终是站号顺序。轮次只改变行走顺序和卡顶。六站的第一轮从 01 起为 `01 → 03 → 06 → 02 → 04 → 05 → 01`，在 01、02 两站贴反后出现两个三站圈。把 03 作为起点核对同一闭环也应通过。少写最后一个 03 时应提示补上返回一步。

## 独立枚举

[核查脚本](../scripts/eval-loop.cjs)对 3–8 站的每种卡顶排列，从 01 出发直接查找下一张卡。把能走完一圈的所有排列作为距离为零的状态，枚举每一步可交换的任意两条，用多源广度优先搜索得出其他状态的最短交换距离。独立判断和搜索部分不使用工具的分圈或修复函数。再比较工具给出的步数，真正执行建议的每一步，重新查一圈。

| 站数 | 全部排列 | 单圈 | 分别需要 0、1、2…次交换的排列数 |
| ---: | ---: | ---: | --- |
| 3 | 6 | 2 | 2 / 3 / 1 |
| 4 | 24 | 6 | 6 / 11 / 6 / 1 |
| 5 | 120 | 24 | 24 / 50 / 35 / 10 / 1 |
| 6 | 720 | 120 | 120 / 274 / 225 / 85 / 15 / 1 |
| 7 | 5,040 | 720 | 720 / 1,764 / 1,624 / 735 / 175 / 21 / 1 |
| 8 | 40,320 | 5,040 | 5,040 / 13,068 / 13,132 / 6,769 / 1,960 / 322 / 28 / 1 |

共 46,230 种排列，5,912 个单圈。建议交换合计 78,521 次，各状态都达到独立搜索给出的最小值。对这些单圈逐个换起点，得到 46,230 条路径。分别检查完整返回、只差返回、改错一格三种情况，并核实第一次偏离的位置。另测 3–24 站与 1–48 组的组合，分到各起点的组数最多差一。等分起点不保证后续没有排队。

## 纸张和分享图

[打印核查](../scripts/check-loop.cjs)在断网浏览器中运行。两种题组 × 两种语言 × 两种纸张 × 四种版式生成 32 个 PDF、112 页。程序打开每个文件，解出各页实际嵌入的 JPEG。题卡和单站大卡中 112 个二维码全部读回对应题组、语言、轮次和起点。教师答案和记录条另存，无二维码。另用 24 道长题渲染 88 页自编材料，检查在测试机字体下能够排版且不生成分享码。

把 28 张内置邀请图写成 PNG 并重新解码，做 96 次不同尺寸测试。中英文首题图检查 1,440、960、768、660、540、414、390、360 和 320 像素宽，其余图检查 1,440、768 和 540。全部读回预期网址。这是本机 Chrome 的数字图像测试。未实测纸张、相机和光照。字体、缩放方式、浏览器和打印机都可能改变结果。打印前请检查符号和字形，先小批量试印。

## Reproduction

Run at the repository root with Node, Playwright and a Chromium browser. For an installed Chrome set the environment variable `CHANNEL=chrome`. The PDF and QR libraries ship with CampusKit.

```sh
node --test tests/loop.test.cjs
node scripts/eval-loop.cjs
node scripts/offline.cjs
node scripts/check-loop.cjs
node tests/loop.browser.cjs
```

The independent breadth-first search covers all 46,230 permutations of three through eight stops. It agrees with the proposed swap count for every case. The PDF test reads the compressed images back out of the exported files. The invitations are tested after PNG encoding and resizing. These checks do not establish classroom learning gains, physical print quality or the meaning of the answers.

[使用指南](../guides/loop.md) · [Loop Cards](../guides/loop.md#loop-cards) · [研究记录](README.md)
