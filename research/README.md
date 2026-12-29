# 从 GitHub 趋势到校园需求

[2026-12-27 榜单快照](trending-2026-12-27.md)记录了 GitHub Trending 全语言日、周、月榜共 50 个榜位，去重后 46 个项目。先根据具体工作场景筛选，再查项目文档、相关社区反馈与已有校园工具。排名只能说明受到关注，不能证明用户需求的普遍程度。以下是产品假设及其依据，尚未做学生群体调查。

[同日晚间复查](trending-2026-12-27-pm.md)覆盖 48 个榜位、46 个不同项目。38 个也在上一轮样本里，两轮共计 54 个不同项目。

[第三次观察](trending-2026-12-28.md)在 12 月 28 日凌晨完成，47 个榜位、46 个不同项目，三轮累计 55 个不同项目。

## 01 · 凑个空

日榜第 4 位 [Google OR-Tools](https://github.com/google/or-tools) 展示了调度与约束求解的价值。[学校排程示例的讨论](https://github.com/google/or-tools/issues/1478) 涉及教育场景。与此相关，[Rallly #2513](https://github.com/lukevella/rallly/issues/2513) 描述过长列表难以比较、填报时反复切换到个人日历的困扰。该问题已经关闭，这里仅采用其对使用场景的描述。[时区反馈 #1789](https://github.com/lukevella/rallly/issues/1789) 也提醒我们要验证跨时区显示。

已有 [课程表导出工具](https://github.com/yuanyihuairuo/schedule-importer) 可产出 iCalendar 文件。新工具可以直接接收这种格式，让每个人在本地扣除课表占用，只发回愿意共享的时段。目标是让一个无需配置后端的小组也能通过群聊汇总，尤其适合几个人临时约一次活动。

算法独立实现。七天共 210 个半小时格，逐个枚举起点，逐人验证能否全程参加。任何必到成员缺席就排除该时间。回执的校验值只用于发现复制错误。日历实现参考 [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545) 的常用子集。实现没有复用上述项目的源码。

**验收场景**　前半小时甲乙能来，后半小时甲丙能来，整小时只能计甲一人。其他场次的回执须拒绝。浏览器切到美国时区后，同一场会议仍按北京时间显示，导出的日历按 UTC 表达。见 [算法用例](../tests/meet.test.cjs)、[日历用例](../tests/calendar.test.cjs) 和 [浏览器测试](../tests/meet.browser.cjs)。

## 02 · 通知钉

日榜第 1 位 [Horizon](https://github.com/Thysrael/Horizon) 的[群组来源建议 #191](https://github.com/Thysrael/Horizon/issues/191) 提到，讨论群包含频道之外的重要消息。大学里常见的例子是老师在群里再次调整作业截止时间。这个校园场景是从上述反馈推导的产品假设。

已有 [Notice Hub](https://github.com/ExpertKT/notice-hub) 和 [DDL 小助手](https://github.com/AZ123IT/ddl-helper-miniprogram) 探索了通知转任务。[Obsidian Tasks #4118](https://github.com/obsidian-tasks-group/obsidian-tasks/issues/4118) 展示了数字短日期可能被反向解读的具体例子。这里选择让用户主动粘贴少量消息，按每行原始发送日计算相对日期，显式核对改期，直接与本地课表比对，减少引入账号接入、云端模型和平台依赖。

**验收场景**　周日发出的“明晚八点半”应指次日 20:30。旧时间和新时间同时出现时须保留原文供复核。改成“九点”却没写上下午时不能直接选定。没有确认的条目不得写进导出文件。见[解析用例](../tests/due.test.cjs)与[浏览器用例](../tests/due.browser.cjs)。

## 03 · 回听卡

周榜第 5 位的本地笔记项目 [Anarlog](https://github.com/fastrepl/anarlog) 有一条关于[按标题导出可管理文件](https://github.com/fastrepl/anarlog/issues/5321)的反馈。[Subtitle Edit #4854](https://github.com/SubtitleEdit/subtitleedit/issues/4854) 提到希望书签能携带时间码和原文导出。两条反馈均已关闭。已有 [asbplayer](https://github.com/asbplayer/asbplayer) 等媒体与字幕制卡工具，以及 [Lectern](https://github.com/metaxylen/lectern) 等课堂转写工具。

这里聚焦学生已经有字幕、只记得笔记中的一句话、想找回原讲解的情况。工具把跨行匹配、局部回听、遮词自测、按课程名保存卡组组合在可离线打开的单文件内。格式参考 [WebVTT](https://www.w3.org/TR/webvtt1/) 的常见子集和 [Anki 文本导入](https://docs.ankiweb.net/importing/text-files.html)。不依赖平台账号、扩展或本地模型。

**验收场景**　“先”和“进先出”跨两条字幕也应命中。间隔很长的两句话不能拼成一次命中。通过合成的静音 WAV 测试片段定位、倍率、循环和自动停止，另测项目保存、恢复与自测成绩。见[逻辑用例](../tests/replay.test.cjs)和[浏览器用例](../tests/replay.browser.cjs)。

## 04 · 交件夹

周榜第 10 位 [Immich](https://github.com/immich-app/immich) 关注个人照片管理。[照片地理信息的相关讨论](https://github.com/immich-app/immich/discussions/21723) 提示照片可能带有文件之外的定位信息。学校提交材料还有具体的格式约束。例如[南京林业大学的通知](https://it.njfu.edu.cn/DFS/file/2026/03/17/20260317152815318jucazq.pdf#page=3)要求将材料按序合并成单个不超过 5 MB 的 PDF。[南京大学的作业说明](https://www.lamda.nju.edu.cn/HSEA25/HW/HSEA-hw4.pdf#page=2)也有单份 PDF 的要求。这些仅是具体课程或批次的例子，以实际通知为准。

浏览器已有[本地清理照片元数据](https://github.com/iAnonymous3000/metadata-remover)等工具。这里把页序、旋转、裁剪、手动遮盖、限额和实际压缩图复查放在同一次导出中。按每次编码结果选出最占空间的页降低清晰度，达到限制后不再处理其他页。PDF 中只写重新编码的像素和可选页码。原图不作为附件或遮挡层保留。

**验收场景**　大小按 PDF 最终字节数计算，包含文件头、页码和索引开销。三页合并、遮盖后旋转再调序、灰度与裁剪、超限时拒绝导出均有[算法用例](../tests/bind.test.cjs)或[浏览器用例](../tests/bind.browser.cjs)。设置环境变量 `BIND_QA_DIR` 指向一个已存在的目录，可保留浏览器生成的测试 PDF 进行额外渲染检查。

## 05 · 轮到谁

[Google OR-Tools #2331](https://github.com/google/or-tools/issues/2331) 讨论过如何均衡轮班工作量。实际的教育场景包括[菏泽学院公寓管理规定](https://xsc.hezeu.edu.cn/info/1077/1209.htm)提到的每日一人值日，以及[福州工商学院的公寓管理办法](https://xuesheng.fzgsxy.edu.cn/index.php?a=show&c=index&catid=116&id=876&m=content)提到的值日表张贴。不同学校和宿舍可以自行决定如何安排。

小范围排班不需要在浏览器里部署通用求解器。这里独立实现最小费用流，将每个日期连到可用成员，周末日期先经过周末计数节点。每个人增加一次班次的费用取累计次数平方的增量。通过有界整数权重分开累计次数平方和、周末次数平方和、改动日期数三项目标。分配完成后尝试两人对调与三人轮换，在前三项不变的前提下缓解连班。提醒和变更通知可单独复制。

**验收场景**　用 200 组小规模穷举分别核对两种优先级。无可用成员时保留待补项。已通知的班表可锁定，单次请假能只改一天时，少改模式不能牵连其他日期。见[穷举对照](../tests/rota.test.cjs)和[浏览器测试](../tests/rota.browser.cjs)。

## 06 · 讲义页签

日榜第 14 位 [MinerU](https://github.com/opendatalab/MinerU) 的[页码映射反馈 #1190](https://github.com/opendatalab/MinerU/issues/1190) 描述过资料转为 Markdown 后难以回到 PDF 原页的问题。该条反馈已关闭。还有[按页提取的讨论](https://github.com/opendatalab/MinerU/discussions/4546)以及 [PDF.js 跨页查询反馈](https://github.com/mozilla/pdf.js/issues/10620)。

复习时可以反过来，从多个知识点同时找出处。程序读取现有 PDF 文字层，为讲义集生成索引。通常会尝试跳过至少出现三次且覆盖六成页面的重复首尾行，同时保留原文件供本地预览。跨页匹配只看同一文件相邻页。导出索引包含文件名、页码、知识点和自填备注，默认不抄录课件段落。

**验收场景**　中文讲义里的“牛顿”和“莱布尼茨”分两页时应命中两页。重复课名不应该让每页都命中。纯图页面应提示文字不足。参见[检索用例](../tests/folio.test.cjs)和[浏览器用例](../tests/folio.browser.cjs)。

## 07 · 收齐没

日榜第 8 位 [Open Code Review](https://github.com/alibaba/open-code-review) 提供了一个切入点，把能明确判断的异常先交给规则检查，剩下的交给人确认。在校园里，[上海电力大学自动化工程学院的通知](https://zdhxy.shiep.edu.cn/0c/92/c4936a265362/page.htm)要求按班级、学号、姓名和项目命名，再由班委收齐、打包。

已有 [submission-fix](https://github.com/weeks001/submission-fix) 处理批量作业下载，[gradescope-submissions-rename](https://github.com/aghitza/gradescope-submissions-rename) 处理 Gradescope 导出文件的重命名。这里关注从群聊、网盘等不同渠道收齐文件的场景。每个学号与材料类别组成一个位置。只有学号、姓名、类别相符才自动匹配。文件名冲突、同名、零字节和重交需要复核。群提醒只给人数，原文件内容只在确认打包时读取。

**验收场景**　学号 001 不会匹配 1001。同名者只交姓名时均列待核，重交时禁止自动采用最后一版。核对后归档应保留原始内容和中文文件名。参见[匹配和 ZIP 测试](../tests/collect.test.cjs)及[浏览器测试](../tests/collect.browser.cjs)。

## 08 · 分分清

晚间日榜第 5 位 [Google OR-Tools](https://github.com/google/or-tools) 启发了对结算优化的关注。现成开源分账工具的反馈里有两个具体场景，[Spliit #14](https://github.com/spliit-app/spliit/issues/14) 希望一次消费记录多位付款人，[Spliit #374](https://github.com/spliit-app/spliit/issues/374) 讨论均摊后差一分钱的问题。[#547](https://github.com/spliit-app/spliit/issues/547) 也讨论了余额不守恒，这条已关闭。这些问题是用户场景的来源，不代表对现有版本的评测。

社团活动可能有车费全员参加、租借器材仅部分人参加、退款由另一个同学代收的情况。每笔支出先按整数份数用最大余数法分到分。退款依据该笔尚未退回的各人实际分摊额再次分配。付款、分摊与成员转账分别记账，并校验个人余额之和为零。

小组最少笔数采用独立实现的子集动态规划。在任一可行的转账网络里，每个连通分量内的余额和必须为零。一个有 k 个人的连通分量至少需要 k−1 笔。把人排序，求最多可切出多少个和为零的连续段，即可求出最大的零和分组数。组内依次配平可以达到这一下界。状态数限制在 2 的 17 次方以内。

**验收场景**　250 个小组与独立递归穷举对比，800 组份数分配、150 组分次退完的账单校验到分。网页实际覆盖了多人垫付、代收退款、错误更正、保存恢复和逐笔结清。见[算法测试](../tests/share.test.cjs)及[浏览器测试](../tests/share.browser.cjs)。

## 09 · 三视练习台

晚间月榜第 21 位 [Three.js](https://github.com/mrdoob/three.js) 带来一个课堂应用方向。[上海理工大学相关教学研究](https://jss.usst.edu.cn/html/2017/1/20170113.htm)讨论用三维建模帮助理解二维三视图，[苏州市职业大学的图学课程实践](https://zyk.jsspu.edu.cn/2021/0406/c2783a173995/page.htm)列有根据三视图求体积的题型。[Pixel Ortho](https://github.com/IvRogoz/pixel-ortho) 展示了多个投影相交获得体素模型的做法。

这里把问题限定为从地面连续堆叠的方块。模型用正交几何和 SVG 自行绘制。俯视图每个有方块的格子，最高允许高度是正面与右面相应高度的较小者。若所有格子都取最高仍不能复现目标，则题面无解，直接指出缺失的视线。可解时每个目标高于 1 的视线都至少需要一列达到指定高度。

用至多 12 个标记记录哪些视线已满足。依次处理每列，未达到上限的所有正高度有相同的标记变化，可合并计数。以任意精度整数统计全部方案、最少用量的方案数量，并保留两个不同的最小解作为示范。只实现这类练习的轮廓约束。

**验收场景**　穷举所有 1,296 组 2 × 2 投影和所有 262,144 种 3 × 3 高度表，核对投影是否可解、总解数、高度下界和最少最多块数。6 × 6 全满轮廓用独立的容斥公式验证。见[求解测试](../tests/views.test.cjs)与[交互测试](../tests/views.browser.cjs)。

[中英文挑战题回归](../tests/views-language.browser.cjs)独立遍历四列分别取 1 或 2 层的 16 种情况，在浏览器内搭出全部 7 个合法高度表。两种用 6 块，四种用 7 块，一种用 8 块。检查切换语言、重复收录、移除与还原、离线分享题码及中英文打印。分享链接不包含收录的解。

## 10 · 选课拼图

晚间日榜第 5 位 [OR-Tools](https://github.com/google/or-tools) 提供了约束排程方向。[西安交通大学选课通知](https://jwc.xjtu.edu.cn/info/1093/8561.htm)中，同一门课可有多个教学班志愿。[HIT-A 的已关闭需求 #22](https://github.com/HIT-A/dsh-hita/issues/22) 描述了需要同时看撞课、赶路与日历的问题。[cu-schedule](https://github.com/VincentJiang06/cu-schedule) 展示了针对具体学校的班级配对和上课日排序。

在浏览器里做可离线运行的跨校版本，手动归并同班的讲课和实验。先按原周次生成每个实际日期的上课时段，检查同班自冲突与已导入日程，再建立班级两两不能同时选择的关系。按剩余候选数从少到多搜索，保留前六套。限制计算量，部分结果会标明搜索范围。

当完整搜索证明无解，逐门尝试删去仍能保持无解的课程，给出一组需要一起检查的课程和具体冲突。解释搜索受限时不保证该组不可继续缩小。整个工具不接入教务账号，未实现学分或资格核验。

**验收场景**　300 份小课表与独立笛卡尔积枚举核对总数、前六名、各统计项。覆盖单双周、补课、跨区恰好赶得上和三门争两个时段。浏览器把导出的真实 ICS 文件分别送入凑个空与通知钉，验证忙碌扣除和撞课提醒。见[算法测试](../tests/plan.test.cjs)与[浏览器测试](../tests/plan.browser.cjs)。

## 11 · 答辩彩排

晚间日榜第 8 位 [Whisper](https://github.com/openai/whisper) 可以[输出 SRT 与 VTT](https://github.com/openai/whisper/blob/main/whisper/transcribe.py)。已有录制字幕可以帮助复盘交接时刻。[南开大学的本科创新科研结项答辩通知](https://zfxy.nankai.edu.cn/info/1147/7711.htm)提到每组 6 分钟并要求反复演练。[复旦大学的答辩经验分享](https://philosophy.fudan.edu.cn/03/71/c20854a263025/page.htm)提到计时和录音演练。[Presmith #7](https://github.com/RyoOuchi/Presmith/issues/7) 记录了将计时、提示与观众视图分开的需求。

以手动翻页和交接为分段边界，只累计运行中的单调时钟时间。提词留在主窗口，放映窗口仅显示一块画布。计划时长支持锁定环节，剩余时间按比例分配，先处理低于 5 秒下限的环节，再按余数从大到小分完尾差。复盘按环节和讲者汇总，另可用现有字幕时间区间的并集对齐交接。不录音、不调用语音识别服务。

**验收场景**　2,500 种预算核对整秒分配和锁定，500 轮带随机延迟和暂停的模拟核对计时。浏览器生成四页 PDF，实际检查放映窗口和前后翻页颜色、私用提词隔离、黑屏、误交接撤回、两轮比较、章节导入回听卡和 320 像素宽离线恢复。见[算法测试](../tests/pitch.test.cjs)与[浏览器测试](../tests/pitch.browser.cjs)。

## 12 · 轨迹尺

晚间日榜第 12 位 [NVIDIA Warp](https://github.com/NVIDIA/warp) 提供了物理仿真的方向。[田纳西大学物理实验](https://labs.phys.utk.edu/mbreinig/phys221core/Studio/Session%203.html)要求逐帧记录二维位置，再求速度。[佐治亚理工的 Tracker 指南](https://physicsbook.gatech.edu/How_to_Use_Tracker)说明如何借助已知长度校准画面。[Motion Tracker Lab](https://github.com/JamesOlarve/motiontracker) 已有浏览器取点方案。

[W3C 关于视频跳转精度的讨论](https://github.com/w3c/media-production-workshop/issues/47)提示浏览器跳转位置和实际帧时刻不一定相同。这里重点保留每次的请求时刻、浏览器返回的[帧呈现时间戳](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)以及是否为估计。无时间戳的取样点和被手动排除的点均有显式标记。也可以导入已知采集帧率的照片序列。

按标尺长度与方向，把像素坐标换到二维直角坐标系。对时间居中和缩放，将常量、一次项和二次项正交化，分别拟合两个坐标，再求导。用剩余自由度估计残差方差。只有在各点等方差、独立、时间已知等前提下，加速度的回归标准误才有对应的统计解释。

**验收场景**　生成[两份已知时间戳的小球运动视频](../tests/fixtures/motion/generate.py)，检查显示内容与时间对应关系。覆盖 1,000 个标尺方向、非等间隔取样、同一帧覆盖、排除与撤销、误差估计和无帧回调降级。见[算法测试](../tests/motion.test.cjs)与[浏览器测试](../tests/motion.browser.cjs)。

## 13 · 引文核对

日榜第 1 位 [Horizon](https://github.com/Thysrael/Horizon) 关注多来源信息整理。沿着从收集到写作的过程，[scientific-agent-skills #423](https://github.com/K-Dense-AI/scientific-agent-skills/issues/423) 记录了不同论文同键时去重误删的案例。[Zotero 对重复条目的说明](https://www.zotero.org/support/duplicate_detection)涉及题名、DOI 等多类证据。[Better BibTeX #1221](https://github.com/retorquere/zotero-better-bibtex/issues/1221) 则涉及合并后原有引用键的保留。

把键冲突和相似题录分开。前者以正文上下文为依据逐处改名，后者只有在规范化的 DOI 相同，或缺少 DOI 时题名、作者、年份都相符，才提供人工确认的合并入口。保留每个常规引用在原文中的位置，按不重叠的区间改写副本，重新扫描。沿显式关联键遍历可达题录，避免把引用的父项当作闲置项。宏、别名、动态引用和版本差异仍需人工复核。

**验收场景**　300 组随机选择检查未选文本、注释、BOM 和换行符。浏览器完成拆键、撤销、补引、合并、导出和离线重读。用 Tectonic 编译浏览器导出的虚构示例，四处引用显示为 [2]、[3]、[1]、[2]，文后有三条记录。另用 [VZ Research Studio](https://vince0120.github.io/vz-research-studio/index.html?lang=zh#tab=papers) 导出的三条记录试读。见[算法测试](../tests/cite.test.cjs)与[浏览器测试](../tests/cite.browser.cjs)。

## 14 · 实验对照台

晚间周榜第 10 位 [MLflow](https://github.com/mlflow/mlflow) 的 [#20824](https://github.com/mlflow/mlflow/issues/20824) 讨论分组均值图如何展示离散程度。课程小组的两份实验记录还常要回答哪些测量可以放在一起比较。[NIST 配对观测说明](https://www.itl.nist.gov/div898/handbook/prc/section3/prc311.htm) 介绍了对自然配对的差值计算均值和标准差。[宾州州立大学统计课程](https://online.stat.psu.edu/stat200/Lesson08) 讨论配对均值推断条件。

用指定列的原始文本组合作为编号，在两个方案内分别筛选状态。重复完成、单边缺失、无效数值和控制条件不一致时都保留原表位置。按 B − A 计算差值。可选配对 t 区间使用差值样本标准差除以配对数的平方根作为标准误。通过三角换元对 t 密度积分，用余弦幂递推和二分求临界值。配对规则按列名导出，不包含具体样本。原表的独立性、可比性和缺失机制需要用户自行检查。

**验收场景**　500 组模拟表格逐编号独立核对配对、均值、标准差、排除数与方向。另对 110 组、每组 2 至 6,000 个差值与 SciPy 对照，两端点最大绝对差小于 10⁻⁹。浏览器测试实际下载并重读规则、覆盖列重排和状态变化，核对 CSV、Markdown、SVG 以及 320 像素宽的离线 JSONL 操作。见[算法测试](../tests/pair.test.cjs)与[浏览器测试](../tests/pair.browser.cjs)。

## 15 · 复习倒排

[OR-Tools](https://github.com/google/or-tools) 在两次日榜中位于第 4、5 位。[BrainSpace #17](https://github.com/BrainSpace-labs/BrainSpace/issues/17) 提出应考虑考试日期和剩余时间。[hyperpolymath-v2 #400](https://github.com/filippo-fonseca/hyperpolymath-v2/issues/400) 希望以章节为单位复习。[布兰迪斯大学的五天计划](https://www.brandeis.edu/academic-services/peer-support/study-skills/5-day-study-plan.html)讨论拆分资料、分散练习与自测，[宾夕法尼亚大学的期末安排建议](https://weingartencenter.universitylife.upenn.edu/how-to-create-a-finals-week-study-plan/)则考虑多门课的优先级。

先从可用时段中扣掉已有课表与完成记录，按相同时长和最短休息间隔计算每天容量。在浏览器内实现[最小费用流](https://developers.google.com/optimization/flow/mincostflow)。每轮复习连接到对应章节可用的日期，章节到单日的容量为一。先最大化可安排次数，然后最小化轮次与优先级的加权代价，最后按各轮偏离均匀分布目标的平方距离和每日总次数平方计费。优先级和日期权重是产品选择，不代表记忆效果模型。

无增广路径时，从剩余网络求出受限的章节集合。该集合每天最多能排的次数为当天剩余容量和可参加章节数中的较小值。将这些上限求和，再和待安排的次数比较，可解释最少缺口。此时能从源点到达的日期若可多提供一个名额，就能再多排一次。

**验收场景**　500 份小日历与独立穷举核对次数和代价，逐日加一个名额验证调整建议。浏览器实际导入选课拼图的课表，并覆盖单日补缺、已完成保留、移动端离线重排、隐名日历与 A4 打印。见[算法测试](../tests/review.test.cjs)和[浏览器测试](../tests/review.browser.cjs)。

## 16 · 学分盘点

日榜 [OR-Tools](https://github.com/google/or-tools) 的[带任务大小的分配问题](https://developers.google.com/optimization/assignment/assignment_cp)提供了把一门课整体归入一类的思路。[YourTJ-Hub #1103](https://github.com/YourTongji/YourTJ-Hub/issues/1103) 讨论总学分无法反映分项缺口、已修与在修应分开的问题。[CourseScheduler #48](https://github.com/wood20q/CourseScheduler/issues/48) 涉及小数学分和重复计入规则。

[上海科技大学的培养方案问答](https://faculty.sist.shanghaitech.edu.cn/office/Academics/Undergraduate/Others/Degree_Program_Concentration_QA.pdf) 展示了子模块共享、上层去重的实际例子。[浙江理工大学的毕业生提示](https://jiangong.zstu.edu.cn/info/1127/3313.htm) 涉及同一课程不同层次的认定限制。具体政策因专业和年级而异，工具只对用户输入的规则试算。

每门课学分以百分之一学分为整数单位，单选归属不拆分。先计入所有分配中必然满足的部分，再按共用课程划分相关模块。动态规划合并剩余学分与门数缺口相同的状态，按未满足模块数、累计学分缺口、累计门数缺口的顺序最小化。分支过多时限制搜索并标记不确定性。每个汇总行都按课号取并集。

**验收场景**　600 个小型随机方案分别独立枚举三列的全部分配，与动态规划结果对照。另以公开问答中的六门课分值做简化去重检查，三门课分别在两个模块出现，汇总仍为 23 学分。用浏览器下载规则、在断网手机页面重新导入课程表并恢复相同的完整计划。见[算法测试](../tests/credits.test.cjs)与[浏览器测试](../tests/credits.browser.cjs)。

## 17 · 发图前

[周榜](trending-2026-12-27-pm.md)里的 [Immich](https://github.com/immich-app/immich) 展示了个人相册的整理场景。[Apple 的位置元数据指南](https://support.apple.com/zh-cn/guide/personal-safety/ips0d7a5df82/web)提到照片分享时可能带出位置信息。[ExifExodus](https://github.com/dmotz/ExifExodus) 关注移除地理标记。校园场景还需要保留活动通知、遮掉签到口令，并避免把尚未复查的图片混入压缩包。

参照 [ExifTool 标签表](https://exiftool.org/TagNames.pdf#page=12)、[PNG 规范](https://www.w3.org/TR/png-3/)和 [WebP 容器说明](https://developers.google.com/speed/webp/docs/riff_container)检查部分字段类型，不提取或显示具体坐标。依据方向绘制裁剪区，再以实色覆盖选区。用 [Canvas 编码](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob)生成新图，去掉附加段，复查并解码供用户检查。已核对的字节直接进入压缩包，后续编辑会取消相应核对。识别范围有限，画面和分享权限仍需人工检查。

**验收场景**　两种字节序、八种方向、截断和多扫描 JPEG、PNG 文本、WebP 元数据和动图拒绝。浏览器测试覆盖拖框、转向、裁剪、复查失效、部分打包与断网小屏操作。另用 Pillow 读取合成样本和浏览器下载的副本，核对位置目录、注释、旋转后的遮盖色块和透明区域白底，并用 Python 标准库核对 ZIP 成员及校验值。见[解析测试](../tests/scrub.test.cjs)和[浏览器测试](../tests/scrub.browser.cjs)。

## 18 · 问卷核分

[周榜](trending-2026-12-27-pm.md)里的 [MLflow](https://mlflow.org/docs/latest/tracking/index.html) 将实验参数与结果一起记录。课程问卷里同样需要先核对规则和样本。[JASP #3525](https://github.com/jasp-stats/jasp-issues/issues/3525) 曾报告调换题目顺序后负相关提示变化，这条反馈已经关闭。[jamovi #1060](https://github.com/jamovi/jamovi/issues/1060) 提到希望直接查看题间平均相关。

按[量表计分说明](https://www.personality-project.org/r/psych/help/score.items.html)区分正向、反向和不计分列。使用事先指定的量尺边界。依据 [psych 的 α 说明](https://personality-project.org/r/psych/help/alpha.html)区分原始 α、题间平均相关和去掉本题后的题余相关。本工具统一使用一批完整答卷，不对缺答做插补。重复编号须人工核对，导入规则按完整列名匹配。

**验收场景**　500 组模拟数据与直接中心化计算交叉核对并颠倒题序。另用 NumPy 对照 31 个矩阵的 1,863 个有限值，最大绝对误差小于 10⁻¹⁰。其中 [UCLA 教学示例](https://stats.oarc.ucla.edu/spss/faq/what-does-cronbachs-alpha-mean/)的四题数据共 60 行，实际导入得到原始 α 0.839、题间平均相关 0.567。课堂原始数据不随仓库分发。浏览器验证文字映射、重复组撤销、重排后的规则复用、断网导出和汇总不夹带原始标识。见[算法测试](../tests/survey.test.cjs)和[浏览器测试](../tests/survey.browser.cjs)。

## 19 · 期末要几分

[日榜](trending-2026-12-27-pm.md)里的 [OR-Tools](https://developers.google.com/optimization/cp/cp_solver/) 展示了整数决策与约束求解。[PrairieLearn 的计分设计讨论](https://github.com/PrairieLearn/PrairieLearn/issues/14717)涉及等权与点数权重。[Canvas 的组内规则](https://community.instructure.com/en/en/kb/articles/660670-unknown)说明按总点数时，移除百分比最低的一项未必能让组得分率最高。[Canvas #2299](https://github.com/instructure/canvas-lms/issues/2299)也讨论了去最高与去最低同时使用的复杂性。本工具只实现指定次数的择优保留。[承德医学院曾发布的成绩录入说明](https://jwc.cdmc.edu.cn/art/2024/12/31/art_524_91400.html)展示了卷面另设门槛的场景。实际课程规定需自行确认。

以百分之一分为单位记录输入，用任意精度整数表示分数。各次等权时保留锁定项与其余得分率最高的项目。按总点数时，对试探比率 p/q，按「得分 × q − 满分 × p」排序选择其余保留项。和非负则可达到试探比率。设 D 为本组全部满分之和，两个不同可行比率至少相隔 1/D²。取 q = D² + 1 后二分最大的可行整数 p，即可找到最优组合，再用该组合的精确比率计分。

固定保留组合时，各项分数提升都不会降低组分。取所有可选组合中的最大值仍保持这一性质。因此同时取各项上限和下限可给出对应端点，卷面最低要求也可在允许的步长上二分。仅在课程明确要求时对最终总评四舍五入。

**验收场景**　700 组随机计分规则分别遍历所有允许的组合与卷面档位。另用 Python Fraction 独立核对 300 个多分组案例，覆盖 1,337 个计分组，其中 40 个端点情景无法达到目标。浏览器覆盖端点变化、临界分、卷面门槛、个人文件与不含成绩的模板复用。见[算法测试](../tests/grade.test.cjs)和[浏览器测试](../tests/grade.browser.cjs)。

## 20 · 讲义拼印

[日榜](trending-2026-12-27-pm.md)中的 [MinerU](https://github.com/opendatalab/MinerU)关注文档解析。带着课件去上课，还会遇到选页、书写空间和装订问题。[PowerPoint 打印说明](https://support.microsoft.com/en-us/powerpoint/print-your-handouts-notes-or-slides)展示了三页加笔记线的讲义。[PDF Slides to Handouts](https://github.com/flodlol/PDF-Slides-to-Handouts-Converter)演示了浏览器内多页拼版，[UnitePDF](https://github.com/yasithranusha/unitepdf)考虑了双面合并的补白。这些需求可以串在一起，尤其是只拿到几份 PDF、又想分章装订的场景。

先按照资料内部的显式页序分配格子，再区分「下一格」「下一面」「下一张纸」。只有下一份需要从正面开始且前面有奇数面时，才插入无内容的背面。手动双面拆分时另行给末张补齐背面，再按进纸顺序排列。所有坐标以纸张左下角为原点。相交后的裁切框按旋转角等比缩放，反面切换装订边。[pdf-lib 的页面嵌入接口](https://pdf-lib.js.org/docs/api/classes/pdfdocument)、[批注讨论](https://github.com/Hopding/pdf-lib/issues/849)和[裁切讨论](https://github.com/Hopding/pdf-lib/issues/1307)提示了版面复查的必要性。这里同时提供重新绘制为图片的选择。

**验收场景**　1,260 组纸型、布局、换面和边距检查。四种旋转角的裁切样张在两种模式下各核对 16 个位置。另用 PyMuPDF 在 144 dpi 下逐像素核对正面、反面和倒序反面共 6 面，均与整份对应页一致。用 Poppler 看中文和旋转样张。断网导出的中文示例能在讲义页签中搜到「函数的极限」。未实测物理打印机，送纸朝向及跳过空白页设置需先试印。见[算法测试](../tests/handout.test.cjs)、[样张生成](../tests/handout-fixture.cjs)和[浏览器测试](../tests/handout.browser.cjs)。

## 21 · 互评补位

[日榜](trending-2026-12-27-pm.md)中的 OR-Tools 提供了[用最小费用流处理分配的示例](https://developers.google.com/optimization/flow/assignment_min_cost_flow)。[RepoBee #1076](https://github.com/repobee/repobee/issues/1076)描述了一次课堂互评中途失败、重跑后重复派发的问题。[Moodle 的随机分配实现](https://github.com/moodle/moodle/blob/a8cfae9d7aa3eab9c4771e5f667eef0f60c92b2c/public/mod/workshop/allocation/random/lib.php#L164)考虑保留已评分记录和[排除同组](https://github.com/moodle/moodle/blob/a8cfae9d7aa3eab9c4771e5f667eef0f60c92b2c/public/mod/workshop/allocation/random/lib.php#L562)。[波特兰州立大学的互评说明](https://oaiplus.pdx.edu/peer-review-in-canvas/)也提到逾期提交可能需要手工补派。本工具处理名单与已经派出的任务，不连接教学平台。

移除已锁定任务所占的名额后，建立源点、作品、评阅人、汇点四层网络。两人之间每个允许方向只能使用一次。持续沿最短费用增广路送流到没有增广路为止。固定分配数量后，每份作品第一条反馈之后的名额收取最高级费用，以增加覆盖作品数。给新增分配收取次级费用以减少改派。最后使用 1、3、5 等边际费用，使评出数和收到数各自平方的总和最小。每一级权重都大于所有较低级成本之和的上界。重抽只去掉改派费用。

缺口说明来自剩余网络的可达集。除去锁定名额，集合内作品可得到的反馈不超过可达评阅人总余量加上跨出集合的可用关系数。两者之和与需求的差给出缺口。若能到达一个未触及全局上限的评阅人，增加他的一份容量即可增广一单位。每次具体操作前均先展示差异。工具不自动发送任何任务。

**验收场景**　1,200 组小班名单穷举可行分配，对比四级目标并实测推荐补位。另用 SciPy MILP 独立建模，96 个班级中 56 个存在缺口，含 1,476 项锁定任务，分四步共核对 384 个最优值。浏览器实测锁定冲突、进度恢复、跨组回避、断网导入及个人单 ZIP，另用 Python 解包核对 6 份个人单的 10 项任务。见[算法测试](../tests/peer.test.cjs)和[浏览器测试](../tests/peer.browser.cjs)。

## 22 · 纸笔自测

[日榜](trending-2026-12-27-pm.md)中的 [MinerU](https://github.com/opendatalab/MinerU)面向文档解析。纸笔练习的另一个难点是保留题号、核对铅笔痕迹。[OMRChecker #196](https://github.com/Udayraj123/OMRChecker/issues/196)记录了图像变形时局部对齐的困难，[#251](https://github.com/Udayraj123/OMRChecker/issues/251)讨论了空白和方向识别。[Gradescope 的答题卡说明](https://guides.gradescope.com/hc/en-us/articles/22065675043341-Grading-a-Bubble-Sheet-Assignment)也给不确定的作答留了人工检查步骤。这里的用户是拿着自己的题册独立练习的学生，只需浏览器、纸张和自己的参考答案。

模板自带四角嵌套方块、非对称定位条和 80 个行标。根据局部亮度、连通区域和中心点筛选四角，枚举旋转和镜像，用上下定位条验证方向。利用[透视映射](https://docs.opencv.org/4.x/da/d54/group__imgproc__transform.html)在原图取样，每行再按两侧行标的位移和明暗进行修正。检查圆边、填涂强度、覆盖度及第二处痕迹。只有定位可靠且仅一处明显涂黑时才预选。原图特写供人核对，参考答案不参与定位或识别。没有调用外部视觉库或在线服务。

**验收场景**　[独立合成相机模型](../tests/bubble-fixture.cjs)模拟旋转、镜像、透视、卷曲、渐暗和噪声。[压力测试](../scripts/stress-bubble.cjs)中常规 200 张均成功定位，极端 85 张中 49 张成功、36 张拒读。成功定位的卡中 9,275 道单选被正确预选，另有 35 道单选交给人核对。5,630 道空白、多涂或浅涂均未预选，其中 27 道的提示原因与合成类别有差异。这是合成样本结果，不能代表实拍准确率。另在 Chrome 生成空白、测试填涂两张单页 A4 PDF，用 Poppler 转为图像，核对两张卡的全部 120 行和每张 80 个行标。未实测实体打印机和手机镜头。见[算法测试](../tests/bubble.test.cjs)和[浏览器测试](../tests/bubble.browser.cjs)。

## 23 · 文献去重

[日榜](trending-2026-12-27-pm.md)中的 [Horizon #180](https://github.com/Thysrael/Horizon/issues/180)讨论过短标题和摘要缺少识别线索导致的重复信息。在文献综述场景，[ASReview #2238](https://github.com/asreview/asreview/issues/2238)记录了多库重复筛选的问题，[#2632](https://github.com/asreview/asreview/issues/2632)展示了混合 RIS 导出中 TI / T1、AB / N2 的逐条差异，[#2528](https://github.com/asreview/asreview/issues/2528)提出同名的预印本和正式版可能需要不同决定。这些是用户报告，用于界定场景。另对照 [Zotero 的 RIS 字段映射](https://github.com/zotero/translators/blob/master/RIS.js)、[CSL JSON 结构](https://github.com/citation-style-language/schema/blob/master/schemas/input/csl-data.json)及[同名学位论文和期刊文章的讨论](https://forums.zotero.org/discussion/109637/zotero-mistakenly-identifies-the-identical-doctoral-thesis-and-journal-article-as-duplicate-entries)。

### 匹配规则

以每条源记录为节点。规范化 DOI 相同或非空规范化题名相同的记录建立候选关系。题名跨年至少出现 4 次时，题名本身只能连接相同且非空的年份。缺题名不会被当成相同题名。近似标题限制为规范化后 14 到 450 个 UTF-16 码元，取最多 24 个作者词，在同年及前后一年内比较。同年出现于超过 64 个不同题名的作者词跳过该项查找。使用相邻字符对的多重集 Sørensen–Dice 系数，结合作者词的重合程度和是否包含副标题来筛选。跨年要求更严格。详见[匹配实现](../docs/dedupe/match.js)。

每个连通分量只提供一组候选。组内可以分别保留，或只选择其中几条并逐字段确认。未确认的条目不会丢弃。重复出现的栏目标题、作者缩写、HTML 字符、不同语种和多个版本仍可能产生误配或漏配。

### 公开数据核对

使用[莱比锡大学 DBLP–ACM 书目配对基准](https://pubs.dbs.uni-leipzig.de/research/projects/benchmark-datasets-for-entity-resolution)的[固定版本 UTF-8 副本](https://github.com/terminusdb-labs/acm-dblp/tree/6bd15bf7d9a041bfa25e357697c39d3d4ff7275b)。介绍页的 DBLP 数量为 2,614，该副本实际包含 2,616 条 DBLP 和 2,294 条 ACM，标注 2,224 对。导入时没有 DOI。原始 DBLP 行号从 0 起，除以 5 余 2 的 523 行作为开发部分，调整规则后再统计其余 2,093 行。两部分在同一批候选图中计算，划分针对标注核对，不能视为跨领域独立测试。

把同一候选组里的所有跨库配对都计作候选，包括间接关系。初版使用规范化题名、首位作者和近似题名。根据开发部分中重复栏目名、姓名次序和副标题差异改进。指标仅描述供人核对的**候选对**。

| 部分 | 规则 | 标注对 | 找到 | 多列 | 漏列 | 精确率 | 召回率 |
|:--|:--|--:|--:|--:|--:|--:|--:|
| 开发 | 初版 | 453 | 422 | 54 | 31 | 88.66% | 93.16% |
| 开发 | 当前 | 453 | 452 | 15 | 1 | 96.79% | 99.78% |
| 留出 | 初版 | 1,771 | 1,654 | 235 | 117 | 87.56% | 93.39% |
| 留出 | 当前 | 1,771 | 1,750 | 75 | 21 | 95.89% | 98.81% |

下载该副本中的 `DBLP2.utf8.csv`、`ACM.csv`、`DBLP-ACM_perfectMapping.csv` 到同一目录。在仓库根目录运行 `node scripts/eval-dedupe.cjs 路径` 即可[重算](../scripts/eval-dedupe.cjs)。另从断网浏览器中导出来源表，用 Python 按候选组和原记录编号核算，结果一致。没有将评测数据或标注打包到应用。

**其他验收**　用 [Crossref 内容协商](https://www.crossref.org/documentation/retrieve-metadata/content-negotiation/)获取 4 篇文献的 12 份 RIS、BibTeX 和 CSL JSON 元数据。合并后用 rispy 0.10.0 核对 4 条输出的 DOI、作者、年份、类型和 12 行来源。浏览器另测 8,000 条合成记录。240 组随机决策验证每条记录只进入一个导出组。见[核心测试](../tests/dedupe.test.cjs)和[浏览器测试](../tests/dedupe.browser.cjs)。

## 24 · 双人初筛

接续[文献去重](../guides/dedupe.md)。[昆士兰大学图书馆](https://guides.library.uq.edu.au/tools-and-techniques/systematic-reviews/select-studies)介绍了分别阅读题名摘要、再核查全文的流程。[ASReview 讨论 #1912](https://github.com/asreview/asreview/discussions/1912)描述了合并独立进度时有些摘要只被一人看过的情形。[Rayyan 的分歧处理](https://help.rayyan.ai/hc/en-us/articles/25316026225041-How-to-Resolve-Screening-Conflicts-in-Rayyan)和 [Covidence 对 Maybe 的说明](https://support.covidence.org/en/help/voting-maybe)提供了不同处理方式。这里采用明确的课堂约定，所有「待讨论」和不同排除理由都进入讨论清单。

两份 JSON 共用批次号、筛选标准和规范化后的逐条题录。两名同学分别保存自己的判断。汇总时先核对批次与完整数据，再核对未判断的记录。缺项清单不含对方的判断或备注。确认表把原始判断和共同决定分开保存。所有数据都在浏览器内计算。明文文件支持人工核查，不提供身份保证。

原始判断的 3×3 计数矩阵按甲为行、乙为列。设总条数为 N，对角线之和为 d，行合计向量与列合计向量的点积为 e。未加权 Cohen κ 为 (Nd − e) / (N² − e)，分母为零时不定义。类别相同仍可能需要讨论，例如双方的排除理由不一致。另用 [scikit-learn](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html) 核对 704 组原始判断，矩阵全部一致，2 组未定义，其余最大绝对误差小于 3×10⁻¹⁶。

**验收场景**　用两个隔离的浏览器环境传递甲乙文件，其中一人使用 320 像素宽的断网单页。检查同角色、不同批次、标准错序、书目变化、个人缺项、讨论与撤回。用 Python 解压分发包和两组结果包，借助 rispy 核对导出的查全文 RIS 与 CSV 编号、题名及源编号。另验证 8,000 条合成记录的合并和输出。见[核心测试](../tests/screen.test.cjs)及[浏览器测试](../tests/screen.browser.cjs)。

## 25 · 举卡讨论

[当天热榜](trending-2026-12-27-pm.md)里 MinerU 等项目让我们关注纸面信息如何进入数字工具。大学课堂有一个具体场景。[哈佛 ABLConnect](https://ablconnect.harvard.edu/peer-instructionclicker-questions)和[马里兰大学的同伴教学说明](https://physics.umd.edu/perg/role/PIProbs/)都讨论了先独立作答、与同伴讨论、再投一次的过程。比较两次百分比时，两轮到场的人可能不同。即使总数完全一样，也可能有同学中途加入或漏投。

[Abstimmbar](https://github.com/virtUOS/abstimmbar)面向大学课堂提供联网作答。[微软研究院的纸卡投票工作](https://www.microsoft.com/en-us/research/publication/low-cost-audience-polling-using-computer-vision/)和 [QCMCam 介绍](https://avant-dane.blog.ac-lyon.fr/2019/12/08/qcmcam-une-alternative-a-plickers/)展示了纸卡思路。CampusKit 的取舍是一个可离线的双轮流程。无需学生设备或名册，投屏窗口先隐藏分布，交叉表只取同一卡号的交集，按次缺席单列。

[OpenCV #26922](https://github.com/opencv/opencv/issues/26922) 和 [#30986](https://github.com/opencv/opencv/issues/30986) 记录了斜拍、图像边缘、小标记对其他识别器的挑战。这里未采用它们的码表和检测器。自制 CK64 使用黑框和 5×5 图案，64 个编号乘四个朝向乘水平镜像共 512 种观察图案，任意两种至少有 8 格不同。[生成程序](../scripts/vote-codes.cjs)可重建。局部阈值找四边形，对四条边重新拟合，用透视映射读原灰度图。只允许至多一个错格，并筛掉对比度低、边框不全或倾斜难辨的候选。三次稳定视频读数仍需人工确认。

### 如何复测

- [算法测试](../tests/vote.test.cjs)枚举 512 种姿态和逐格变化的匹配，逐一模拟带噪声透视图。另测遮挡、过斜、同帧重号、前后读数冲突、无配对和汇总导出。
- [浏览器测试](../tests/vote.browser.cjs)用实际生成的卡片图像经过像素识别、复核和二次投票。JPEG、相机拒绝、取消、模拟视频停帧与释放、投影内容、中英文切换和 320 像素断网文件均有覆盖。测试不调用个人摄像头。
- 另用 Chrome 输出每页 1、2、4 张的 A4 PDF，Poppler 将共 19 页渲染为长边 1600 的 PNG，68 个卡片实例（含全部 64 个编号）均识别为预期卡号和 A 朝上。只覆盖数字印刷流程。
- 运行 `node scripts/eval-vote.cjs 20261228` 复测[合成压力场景](../scripts/eval-vote.cjs)。每组 100 帧，每帧 16 个图案。使用另一组种子 617243 调试边线后，固定代码换用 20261228。清晰组黑框边长参数 72–94 像素，旋转 ±18°，1600 张读对 1600。困难组 32–78 像素，旋转 ±34°，并加大噪声、模糊和对比度变化，1600 张读对 943，漏读 657。两组观察到 0 次错号或错选。1600 个扰乱内部图案的负例未触发识别。这些数字不代表真实教室的识别率。优先把卡拍大，按区核对和补录。

## 26 · 实验不确定度

[晚间热榜](trending-2026-12-27-pm.md)的 NVIDIA Warp 把[自动微分](https://nvidia.github.io/warp/latest/user_guide/differentiability.html)用于模拟。大学实验也需要知道一个结果对不同输入的灵敏度。[加州州立大学长滩分校的实验手册](https://home.csulb.edu/~tgredig/phys152lab/uncertainties.html)列出不确定度传播这一学习内容。开源社区中，[Measurements.jl #77](https://github.com/JuliaPhysics/Measurements.jl/issues/77) 和 [#74](https://github.com/JuliaPhysics/Measurements.jl/issues/74) 展示了同一量重复使用与数值相同的独立测量容易混淆。[uncertainties #38](https://github.com/lmfit/uncertainties/issues/38) 也有人问及合并多个测量的方式。这里选用可检查的表达式、配对组选项与共享来源表，帮助学生明确写出假设。

### 模型

- [NIST 的 A 类评定](https://physics.nist.gov/cuu/Uncertainty/typea.html)、[B 类评定](https://www.nist.gov/pml/nist-technical-note-1297/nist-tn-1297-4-type-b-evaluation-standard-uncertainty)、[不确定度合成](https://physics.nist.gov/cuu/Uncertainty/combination.html)和[包含因子](https://physics.nist.gov/cuu/Uncertainty/coverage.html)给出基础方法。只实现指南列明的一组教学情形，无外部运行依赖。
- [公式模块](../docs/uncertainty/math.js)解析有限语法树，携带 SI 量纲、梯度和二阶导数。未执行用户提供的代码。在输入均值处求偏导，导数按原始输入单位与目标输出单位缩放。多次出现同一变量共享同一个坐标。
- [计算模块](../docs/uncertainty/model.js)把同组第 j 轮的中心化观测除以 √(n(n−1))，形成一个向量。独立仪器分量、独立重复测量的均值标准差、共享项也写成向量。每项与灵敏度向量点乘再平方累加，等价于计算 cᵀΣc。配对组各轮的贡献合并显示。两个输出投影到相同来源后可计算相关系数，零标准不确定度时相关系数无定义。
- 仅一阶值进入合成。界面把 ½√tr(HΣHΣ) 与约 0.1u 比较作为局部曲率检查，H 是所选输出的二阶导数矩阵。该阈值是本工具的教学提示，不是标准规定。无告警也不保证线性化成立。

### 复算

[国际计量局发布的 JCGM 100:2008 表 H.2 和 H.3](https://www.bipm.org/documents/20126/2071204/JCGM_100_2008_E.pdf/cb0ef43f-baa5-11cf-3f85-4dcd86f77bd6#page=98)提供五组同时测量的数据和按均值传播的对照。直接代入五轮原始观测，不把中间统计量截断。

| 输出 | 估计值 Ω | 一阶 u Ω | 若忽略输入相关性 u Ω | 表 H.3 的 u Ω |
|:--|--:|--:|--:|--:|
| R | 127.73217 | 0.071071 | 0.194544 | 0.071 |
| X | 219.84651 | 0.295582 | 0.200909 | 0.295 |
| Z | 254.25970 | 0.236336 | 0.204076 | 0.236 |

三个输出之间的相关系数按 R–X、R–Z、X–Z 顺序为 −0.58843、−0.48526、0.99251。X 的标准不确定度比表 H.3 所列数值大约 0.00058 Ω。按原始数据保留复算值，未推定差异原因。

[单元测试](../tests/uncertainty.test.cjs)包含这个例题、同源抵消、反向影响、配对与独立读数、量纲、零斜率和解析失败。[独立复算脚本](../scripts/eval-uncertainty.py)用 NumPy 样本协方差和复步长导数核对 600 个随机实验。项目根目录运行 `python scripts/eval-uncertainty.py`，需 Node 和 NumPy。本次核对 10800 个数值，最大绝对差约 2.84 × 10⁻¹⁴。[浏览器测试](../tests/uncertainty.browser.cjs)覆盖中英文、导入、复算、CSV、SVG、错误时撤下旧结果和手机断网使用。

## 27 · 字幕校时

[第二次热榜快照](trending-2026-12-27-pm.md)里有 Whisper。[长视频逐渐漂移](https://github.com/openai/whisper/discussions/1811)、[校准点在关闭后丢失](https://github.com/SubtitleEdit/subtitleedit/issues/10670)和[从某一句开始单独平移](https://github.com/SubtitleEdit/subtitleedit/issues/14789)是三个不同的使用情形。已有 [Subtitle Edit 多点同步](https://github.com/SubtitleEdit/subtitleedit/blob/main/docs/features/point-sync.md)。这里集中在课堂剪辑后的分段校对、复用无正文的校准表，以及给回听卡生成新字幕。

以原始毫秒数作自变量，片段内部按相邻点分段线性插值，外侧保持最近偏移。插值的乘法和舍入用整数，时间映射应用于起点、终点及 [WebVTT](https://www.w3.org/TR/webvtt1/) 逐字时间。剪切由使用者指定，跨段倒退阻止导出，重叠和显著速度变化需要复核。

[算法测试](../tests/sync.test.cjs)覆盖校准、切段、重叠和损坏输入。[浏览器测试](../tests/sync.browser.cjs)用仓库自制的变帧率 WebM 验证播放、粘贴和导出，也验证断网移动端。[独立参考脚本](../scripts/eval-sync.py)在 300 组合成字幕上用 Python Fraction 核对 28,800 个时间边界，再用 PyAV 解复用两种格式共 768 句，均与参考相符。这些测试验证已知校准点下的计时和格式，不代表能自动找出人声起点。

## 28 · 报销对票

[北师大珠海校区学生项目材料示例](https://hongwen.bnuzh.edu.cn/docs/2025-03/cf8d8347e23b40868f462bcb5cc67efd.pdf#page=25)展示了把发票和相应订单、支付截图按决算表顺序整理的场景。[西南交通大学学生社团制度汇编](https://youth.swjtu.edu.cn/upload/202304/24/202304242328510762.pdf#page=127)也举出了对应支付证明的要求。这里只用这些例子说明工作量，各校口径不同。

[ERPNext #54823](https://github.com/frappe/erpnext/issues/54823)提到了多张票一次付清和一张票分次支付的匹配问题。[热榜记录](trending-2026-12-27-pm.md)里的 MinerU 有[发票识别不全的反馈](https://github.com/opendatalab/MinerU/issues/4316)。本工具复用本地 PDF.js 的文字层读取，只对带标签的金额给出提示，冲突留空并由人确认。

以整数分为单位，枚举一对至多三的双向正金额候选。按共享明细划分连通分量，记忆化搜索互不重叠的组合，用最优方案计数判断一组匹配是否在所有最优方案中出现。超出规模上限只展示局部候选。手选支持更多明细和负数，确认后才参与打包。

[算法测试](../tests/receipt.test.cjs)包括 1,600 个小账本的独立子集与划分穷举。[浏览器测试](../tests/receipt.browser.cjs)使用自制 PDF 与两份同名图片，核对批量导入、重连、冲突、ZIP 内原始字节及断网恢复。合成测试不代表真实票据字段识别准确率，也不验证票据真伪。

## 29 · 考表找改动

[第三次热榜](trending-2026-12-28.md)里有 Horizon。[Horizon #180](https://github.com/Thysrael/Horizon/issues/180) 讨论如何辨认同一事件，[changedetection.io #2741](https://github.com/dgtlmoon/changedetection.io/issues/2741) 提出比较表格数据变动的需求。校园里的实际例子有[哈工大的考试教室变更通知](https://hituc.hit.edu.cn/2026/0615/c17860a394112/page.htm)和[东莞理工学院发布的更新版考试安排](https://cs.dgut.edu.cn/info/1075/19468.htm)。这里聚焦拿到两版附件后，如何从调序的行中查出自己那一场。

本地读取 XLSX 参考微软的[单元格取值](https://learn.microsoft.com/en-us/office/open-xml/spreadsheet/how-to-retrieve-the-values-of-cells-in-a-spreadsheet)、[两种日期系统](https://support.microsoft.com/en-us/excel/date-systems-in-excel)和[内置数字格式](https://learn.microsoft.com/en-us/openspecs/office_standards/ms-oi29500/17d11129-219b-4e2c-88db-45844d21e528)。把所选列组合成完整的匹配键，只对两边各唯一的正常记录自动配对。公式仅读缓存，空白、冲突或错误记录保留行号等待复核，匹配失败不按行号猜测。

[算法测试](../tests/changes.test.cjs)包含 800 组调序比较。[浏览器测试](../tests/changes.browser.cjs)覆盖压缩文件、缓存缺失、列映射、手动撤销、筛选导出和断网手机宽度。[独立核验](../scripts/eval-changes.py)用 openpyxl 写入 24 份合成工作簿，交替使用两种日期系统，含合并单元格、隐藏数据、编号前导零和行列重排。离线浏览器读回 8,391 行、41,955 个字段，2,258 项变化的类型、来源行和变化列与生成记录一致。没有使用真实考生数据。

## 30 · 面试排期

[南京邮电大学校庆志愿者面试通知](https://www.njupt.edu.cn/_t44/2011/1103/c72a3539/page.htm)说明了分时分组面试的场景。[得州农工大学的报名指南](https://help.dsasites.tamu.edu/getinvolved/admin/signups/)描述了按场次选位与收集多个可用时间的区别。[Aplio #552](https://github.com/SGAOperations/aplio/issues/552)提出了面试预约和个人通知的需求。[爱丁堡大学项目衍生的排期器](https://github.com/stonneau/cdt-interview-scheduler)已经可以在浏览器中调整面试安排。这里限定面试组与房间事先排好，专注于用匿名代号选时、已确认预约的保留和给哪场增加一席有用。

从[第三次热榜](trending-2026-12-28.md)中的 OR-Tools 延伸阅读[分配与最小费用流](https://developers.google.com/optimization/flow/assignment_min_cost_flow)。本工具用 JavaScript 实现带容量的二分图分配。扣掉锁定预约，增广到最大人数。在同等人数下按优先级最大化保留数、首选数，最后最小化各场次人数平方和。已有安排的权重可在重排时取消。从未排入的人沿可选场次和可移动占座者交替搜索，给每个可达且尚能扩容的场次构造一条可行路径，试排时重算整个分配。

[算法测试](../tests/slots.test.cjs)用 1,000 组小名单逐一枚举全部合法安排，核对四项目标以及每场加座的效果。[独立复核](../scripts/eval-slots.py)将同一问题写成二元指派与人数平方的分段线性约束，使用 SciPy 的混合整数规划分四步求解，160 份合成名单共 640 个目标值一致。[浏览器测试](../tests/slots.browser.cjs)覆盖加座、指定换场、撤销、主办方与断网手机间传回执、日历与私有存档。

## 31 · 板书接力

[第三次日榜](trending-2026-12-28.md)中的 [HeyPuter/everything #75](https://github.com/HeyPuter/everything/issues/75) 提出白板拍照、透视校正和增强等需求。[TeXSnap #52](https://github.com/YonahBerthels/TeXSnap/issues/52) 讨论拍下的手写公式。[斯坦福 CS231A 课程项目](https://web.stanford.edu/class/cs231a/prev_projects_2016/RecoveryandReconstructionofBlackboardorWhiteboardimageswithocclusions.pdf)探讨多张照片中的板书遮挡。本工具让用户指定遮挡范围，并查看每个输出区域的照片来源。范围限定为同一平面上内容未变的笔记。

按四角建立[透视映射](https://docs.opencv.org/4.x/da/d54/group__imgproc__transform.html)，从目的点反查源坐标并作双线性采样。自动找框根据长线两侧近、远邻域的色差投票。笔迹微调参考[角点特征](https://docs.opencv.org/4.x/d4/d8c/tutorial_py_shi_tomasi.html)、[归一化模板匹配](https://docs.opencv.org/4.x/df/dfb/group__imgproc__object.html)和[一致性筛选与单应性](https://docs.opencv.org/4.x/d1/de0/tutorial_py_feature_homography.html)。自写 JavaScript 实现不需要下载模型。每个像素由优先顺序和遮挡框决定唯一来源。缺失区域不参与局部对比度计算。

[几何和像素测试](../tests/board.test.cjs)包括 500 组变换、遮挡顺序、空白、同色图和离群点。[浏览器测试](../tests/board.browser.cjs)读入 JPEG、PNG、WebP，重读导出像素，检查图片字段、PDF、来源图和断网手机宽度。

- [找框测试](../scripts/eval-board.cjs)用 `node scripts/eval-board.cjs 281231 500`。按四角最大偏差小于图像对角线 2% 计，普通和低对比局部遮挡两组合成图各 500/500。额外加入墙面线条并扩大透视范围后为 429/500，另有 50 张超出阈值、21 张未给建议。因此每张照片都需要确认四角。
- [微调测试](../scripts/eval-alignment.cjs)用 `node scripts/eval-alignment.cjs 312812 100`。两组各 100 对初始错位图，四角最大偏差的中位数从 19.61 降至 0.37 像素，局部擦改组从 19.30 降至 0.65 像素。两组合计 200 对均有改善。另测无关笔迹、重复方格、已对齐三组各 100 对，均未给出调整建议。仅衡量几何对齐，不判断哪一版内容正确。

示例为程序绘制，测试全部使用合成输入。没有在真实课堂照片上测量准确率。

## 32 · 图上取数 / Plot Reader

[第三轮日榜](trending-2026-12-28.md)上的 [MinerU](https://github.com/opendatalab/MinerU) 引出一个后续问题。读者拿到文档里的图后，怎样把截图或讲义照片变成能复核的数字？

- [WebPlotDigitizer](https://www.automeris.io/docs/) 已有图表数字化工作流。用户分别描述过[手机斜拍产生的形变](https://github.com/automeris-io/WebPlotDigitizer/issues/306)和[误差棒单端、双端及含义不同](https://github.com/automeris-io/WebPlotDigitizer/issues/248)。这里将历史讨论作为需求来源，不推断现有软件是否仍有相同问题。
- [Cochrane Handbook 第 5 章](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-05)讨论了图中取数与独立提取后解决分歧。用于课堂演练时，两份记录保留原始点击。核对器按系列和图像位置找相互唯一的邻居，分别显示点选分歧和标定分歧。不会自动采信任一方。
- [几何核对脚本](../scripts/eval-plot.py)可用 NumPy 和 Node 运行 `python scripts/eval-plot.py 281232 1600`。独立求解八个线性方程构造投影，16 种对数、线性和方向组合共 1,600 张模拟图的参数。6,400 个中心及端点坐标的最大绝对误差除以 max(1, |参考值|) 后为 5.68 × 10⁻¹⁴。沿横向偏离纵线的端点，投影吸附距离最大误差 1.73 × 10⁻¹² 像素。固定标定后 102,400 个方框内随机点的读数均被计算出的范围覆盖。这只验证几何换算。
- [取色基准](../scripts/eval-trace.cjs)可用 sharp 执行 `node scripts/eval-trace.cjs 281233 100`。每组 100 张 640 × 400 合成曲线，已知准确角点与曲线中部取色位置。取每张 61 列中去掉两个端点后的 59 列。4 像素 PNG 线得到 5,551 / 5,900 个候选，位置误差中位数 0.176 像素，95 分位数 0.523。相同图形经过质量 72 JPEG 编码后为 5,422 / 5,900、0.193、0.636，最大 3.103。1.5 像素 JPEG 细线为 5,066 / 5,900、0.223、0.676。另 100 张有断口和双分支的图，预设的 1,800 个负例列都跳过，剩余 4,100 列产生 3,673 个候选。误差只统计候选，覆盖不足与误读均可能发生。真实图例、照片模糊和人为选错刻度未覆盖。
- [算法测试](../tests/plot.test.cjs)和[浏览器测试](../tests/plot.browser.cjs)覆盖对数反向轴、单端误差棒、斜投影、超界、候选歧义、同尺寸异图、CSV 文字保护、手机断网与双人核对。示例自制，曲线和误差棒不来自实验。

## 33 · 课堂链接卡 / Link Cards

从[日榜](trending-2026-12-28.md)的文档整理项目转向教室分发。学生能得到链接的前提是看得清、扫得到，也知道去哪里。已有 [QR-NINJA 批量导出请求](https://github.com/AadiXC0DE/QR-NINJA/issues/30)和 [eLabFTW 实验室纸质标签讨论](https://github.com/elabftw/elabftw/issues/3840)。[华盛顿大学 Bothell 校区指南](https://www.uwb.edu/marketing-communications/website/accessibility/qr-codes)提到在码旁保留可读目标地址。因而这里同时输出完整文字网址、可独立使用的图片和纯文本列表，并能从纸卡照片核对卡号。

- [DENSO WAVE 的留白说明](https://www.qrcode.com/en/howto/code.html)和[纠错等级说明](https://www.qrcode.com/en/about/error_correction.html)。采用 M 级纠错，四边各保留四个模块。静态编码使用 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)，回读用 [jsQR](https://github.com/cozmo/jsQR)。不访问目标地址，不判断网页是否仍然有效。见[离线依赖和许可](../docs/links/vendor/LICENSES.txt)。
- 用 Playwright、Chromium、NumPy、Pillow、PyMuPDF 和 zxing-cpp 运行 [python scripts/eval-links.py](../scripts/eval-links.py)。在 Chrome 断网环境创建含查询、片段、中文路径和最长 240 字节地址的 32 张卡。ZXing 独立解码投屏 PNG、单码 PNG、SVG 各 32 张，96 张字节全部匹配。A4 每页 4 张得 8 页，每页 8 张得 4 页。两份 PDF 分别提取到完整文字网址 32 条，按 96、150、300 dpi 渲染后，192 次解码全部匹配页内网址集合。这里测的是数字输出，未测实物打印、相机拍摄或教室投影距离。
- [算法测试](../tests/links.test.cjs)和[浏览器测试](../tests/links.browser.cjs)包括错误行定位、中文序列化、重复链接、凭据拒绝、框选、错卡、投屏翻页、ZIP、恢复和手机断网。首页工具单增加投屏入口，同时保留旧清单标题及成员顺序。

## 34 · 讨论换组 / Group Rotation

[第三次观察](trending-2026-12-28.md)中 OR-Tools 位居日榜第五。已有 [level-group-assignment](https://github.com/polgilf/level-group-assignment) 用 OR-Tools 处理学生分组和重复搭档。[相邻组大小研究](https://www.mdpi.com/2073-8994/13/1/13)也讨论了人数不能整除的教学场景。这里把问题延伸到上课以后，重点是能逐人检查、锁定已经发生的分组和处理迟到请假。工具不依赖求解服务。

- [CSPLib 010](https://www.csplib.org/Problems/prob010/) 和 [MathWorld](https://mathworld.wolfram.com/SocialGolferProblem.html) 介绍经典的 32 人、8 组问题。根据 [Ed Pegg Jr. 的说明](https://www.mathpuzzle.com/MAA/54-Golf%20Tournaments/mathgames_08_14_07.html)实现自生成的互补席位，另用循环平移和交换搜索生成其他规模。[生成器](../scripts/mix-designs.cjs)直接运行即可重建。独立重算 28 套布局、318 轮、21,252 次同组搭档，逐套零重复。实际使用会再验证每轮出勤、组大小和分开要求。
- [运行 python scripts/eval-mix.py](../scripts/eval-mix.py) 用另一种枚举方式复核 270 个 4 至 8 人样例。33,951 个分组组合中，222 个有解样例的四项排序指标都与最优一致，48 个无解样例均检出。222 例中下限有 188 例达到最优，另 34 例下限偏松。逐一切换出勤后，1,151 次完成最小改动并在同改动数内取得最优分数，26 次需整轮重排，141 次受条件限制无法安排。
- 另有 48 组模拟，16、23、32、41、72 和 120 人各八组，每轮 0 至 3 人缺席，三对同学要求分开。对照为逐轮均匀洗牌、均衡切分、违反分开要求则重抽。两边锁定完全相同的第一轮。六种人数下累计重复次数分别为 235→29、242→0、1,110→141、1,064→30、2,298→89、1,342→0，共 6,291→289。这些样例只比较重复数，不衡量教学效果。一般大班使用有限搜索，有可行解也可能没找到，非零结果未必最优。
- 加参数 `--slips`，用 Playwright、Chromium 和 PyMuPDF 从生成的 12 页 A4 文件逐格读回。120 个最长 24 字符的合成代号尾号、1,920 个组号均匹配。未做实物打印。[算法测试](../tests/mix.test.cjs)和[浏览器测试](../tests/mix.browser.cjs)还覆盖分开要求、撤销、投屏、存档、手机断网、CSV 和长代号。

## 35 · 课件找改动 / Slide Changes

[日榜](trending-2026-12-28.md)的 MinerU 提供文档处理方向。[diff-pdf #7](https://github.com/vslavik/diff-pdf/issues/7) 和 [Stirling PDF #6762](https://github.com/Stirling-Tools/Stirling-PDF/issues/6762) 曾讨论插页造成后续整段错位。[Zotero 用户](https://forums.zotero.org/discussion/125669/transfering-my-annotations-from-old-pdf-to-new-pdf)遇到讲义换版后笔记失去位置的问题。[pdf-annotations-transfer](https://github.com/maforn/pdf-annotations-transfer) 提供按文字迁移高亮的做法。这里选择维护学生手里的页码清单，兼顾无文字层的图形、讲义页签索引和补印。

- 根据两版的文字三元组和页面网格特征打分。检索时识别随页序递增的短页眉页脚，实际判别仍用原始提取文字和渲染图。采用带空匹配的一对一最大权重分配，允许乱序。低分和竞争候选会被降权，可查看其他建议。仅唯一采样一致且无警告的配对自动用于笔记，其他项等人工决定。采样一致不能证明原文件等价。
- 用 Playwright Chromium、sharp 和仓库内的 pdf-lib 运行 [node scripts/eval-delta.cjs 138602](../scripts/eval-delta.cjs)。两套种子各六对自制讲义，插页、删除并乱序。下表按已知生成标签逐页计数。页序相同的基线只数真实对应仍留在同一个物理页码的页。错误建议包含本来没有对应页却被配在一起的情况。

| 合成场景 | 真实对应 | 正确建议 | 错误建议 | 自动可用 | 仍同页码 |
|---|---:|---:|---:|---:|---:|
| 内容保持，重新排序 | 108 | 108 | 0 | 108 | 1 |
| 更新页脚、数字、柱状图 | 108 | 108 | 0 | 1 | 1 |
| JPEG 图形重压缩与小平移 | 72 | 72 | 0 | 0 | 1 |
| 逐行展开的公式 | 108 | 108 | 1 | 1 | 1 |
| JPEG 降质且横移最多 18 像素 | 72 | 72 | 0 | 0 | 1 |
| 相同标题的短公式 | 108 | 108 | 1 | 1 | 1 |

- 共 578 条建议，576 条正确。111 条自动可用的配对都匹配标签。两条错误建议均停留在待核对。样本共享生成逻辑，不代表真实课件的匹配准确率。手写批注、真实扫描畸变、内容大幅重排及一页拆多页未覆盖。
- [算法测试](../tests/delta.test.cjs)对照 336 个可选矩形分配问题的穷举最优值，并覆盖重复、空白、截断、跨卷索引与存档。[浏览器测试](../tests/delta.browser.cjs)覆盖双语、断网、页码改配、确认冲突、公式、补印和笔记。额外用 PyMuPDF 独立渲染示例的补印版与新版每页，按 RGB 平均绝对差寻找最近原页，回读顺序为 2、4、8，与选择一致。

## 36 · 课表查漏

[日程导入工具](https://github.com/yuanyihuairuo/schedule-importer)已能从常见课表生成日历。学生把它导入手机、之后又有节假日调课时，需要对照的是**现有日历里每一次实际上课的记录**。课堂教学和考试时间分别由课表查漏、考表找改动处理。

- [Personal-OS #29](https://github.com/Alexstraza-0126/Personal-OS/issues/29) 记录了局部单周修饰符影响后面单独教学周的问题。[Bugaoshan #334](https://github.com/The-Brotherhood-of-SCU/Bugaoshan/issues/334) 留下了连续周次被误判为单双周的回归案例。工具逐段解析规则，不根据两个端点的奇偶性推断中间周。
- [NEEPU 课程表 #1](https://github.com/Augi1424/NEEPU-class-schedual-for-android/issues/1) 记录了不同导出表格、全角符号和合并区域带来的实际问题。[MySCUT #71](https://github.com/Kozmosa/MySCUT/issues/71) 给出了按日期移动课程并保留目标日安排的需求。课表查漏保留原始行列号、单格核对与人工分拆，预览调课时按原日程逐次处理。
- 依据 [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html) 检查日期、重复、取消、文本转义和折行。工具只实现课程日历的一个子集，详见[指南](../guides/audit.md)。同一时间出现不同活动会阻止直接补录。仅比较手动导出的文件，不请求日历账号权限。

| 合成核验 | 内容 | 本轮结果 |
|---|---|---|
| [周次与配对测试](../tests/audit.test.cjs) | 1 到 32 周内每段区间的每周、单周和双周。700 组含重复和交叠的课表逐对核查 | 通过 |
| [独立 ICS 读写](../scripts/eval-audit.py) | 120 张含局部单双周的表。另有 360 组重复事件，包含不同周起点、UTC、浮动时间、排除及追加日期 | 导出 9,370 次、重复规则展开及回读 2,610 次，按起止、课名、地点和重复次数相符 |
| [Excel 核验](../scripts/eval-audit-sheets.py) | openpyxl 生成 64 份 XLSX，列序打乱，896 个竖向合并区域和 896 对单独的起止时刻。浏览器设为美国西海岸 | 13,493 次课逐项相符 |
| [浏览器测试](../tests/audit.browser.cjs) | 两侧各 28 次，漏课与重复抵消总数，另有改期、时间和地点差异。导出与回读、修订表格、无效工作表、英文、320 像素断网 | 仅补 1 次，整表回读 28 对相符 |

独立读写使用 Python icalendar 7.3.3、recurring-ical-events 3.10.3 及 openpyxl 3.1.5。首次交叉检查发现日历文本尾部空格被截断，已修复并加入回归测试。用例均为生成的模拟数据，不代表任意学校模板或日历软件的成功率。

## 37 · 自习接力

- [第三次趋势快照](trending-2026-12-28.md)中 [OR-Tools](https://github.com/google/or-tools) 排日榜第 5。[时间窗路线模型](https://developers.google.com/optimization/routing/vrptw)提供了把移动、等待和到达时间放在一起计算的思路。自习有另一个选择，停留多长、去哪几间都可以变。
- [YOURoom](https://github.com/Tale2229/YOURoom) 提供指定节次的空教室筛选。[xjtu-dzhz/dzhz 的空教室建议](https://github.com/xjtu-dzhz/dzhz/issues/1226)提到剩余可用时长和提醒，[另一条建议](https://github.com/xjtu-dzhz/dzhz/issues/374)把课间空档和走路时间联系起来。工具要回答的是留在一处和多走一次究竟差几分钟。
- [首都经济贸易大学教务处](https://jwc.cueb.edu.cn/jwgg/de2824df4341457785276a2827434283.htm)说明开放范围、排课和临时借用均影响自习。[中山大学教务部](https://jwb.sysu.edu.cn/node/4194)的开放安排区分普通自习和有声研讨。不同学校规则不同。计算时取允许使用和确认空闲的交集，再减临时停用。没有座位实时数据，不从空白格推断可用。
- 浏览器按整分钟做动态规划。对每个停靠次数、结束楼栋和时刻保留最优前缀。在连续可用段内维护此前学习分钟减本段开始时刻的最大值。每条转移要走得过去、收拾得完，并满足本段学习下限。最后另核到达下一站和提前到课余量。

[独立复核脚本](../scripts/eval-rooms.py)使用 Python 和 OR-Tools 9.15.6755 的 CP-SAT，先以分钟集合构造窗口，再独立求解。160 份合成场景 × 4 个换场上限，640 项的可行性、净时长、停靠数、步行和到达时刻全部相符，其中 144 项无解。对有解路线逐段重放并检查时间总和。124 份有单间方案，其中 55 份允许最多三次换场时有提升，这 55 份的提升中位数为 23 分钟。合成案例不能估计真实校园的空座率或节省时间。

[算法测试](../tests/rooms.test.cjs) · [浏览器测试](../tests/rooms.browser.cjs) · [使用指南](../guides/rooms.md)。中英文 1 到 4 段的 8 张路线图用 ZXing-C++ 3.2.2 独立解码，仅含对应语言的公开工具 URL。结束提醒使用 [RFC 5545 的相对触发方式](https://www.rfc-editor.org/rfc/rfc5545.html#section-3.8.6.3)。

## 38 · 课件定位

[第三次趋势快照](trending-2026-12-28.md)里 [MinerU](https://github.com/opendatalab/MinerU) 排日榜第 6，[Whisper](https://github.com/openai/whisper) 第 8。解析文档和转写音频各有成熟方案。学生拿到 PDF 和记下来的时间轴之后，仍要解决页码与播放位置之间的对应，特别是回翻、课外演示和近乎相同的连续页。

- [LectureTimestampTool](https://github.com/leoxyu/LectureTimestampTool)通过检测变化给出时间点。[lecture-slide-sync](https://github.com/Fingii/lecture-slide-sync)进一步对照 PDF 并组合字幕，项目的说明提到，新增板书或演示可能被归入前一页。我们想保留每次出现的时间，无法判页的片段也要能找到。
- 本工具按固定选区比较每页和录屏画面。粗排后取前 12 个候选，比较颜色、局部边缘和 48 个分区。弱证据、接近并列和局部色彩变化可能触发复核。转场处用额外采样缩小区间。没有强制按页码前进，也不把所有画面都归给某一页。
- 画面采用浏览器 [seeked 事件](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/seeked_event)后的播放位置，只估计时间，不报告逐帧 PTS。分段使用 [WebVTT 章节](https://www.w3.org/TR/webvtt1/)格式。[示例生成脚本](../scripts/demo-cue.cjs)用矢量 PDF 和 [WebM](https://www.webmproject.org/docs/container/) 演示[采样与混叠](https://www.dspguide.com/ch3/2.htm)。[双语操作动图](../scripts/preview-cue.cjs)来自离线版真实点击。

### 公开讲义交叉验证

[脚本](../scripts/eval-cue-deck.cjs)读取本机 PDF，以 Poppler 26.11.0 独立渲染长边 1280 像素的画面，对照工具中的 PDF.js。再放进 848 × 480 画面，加入指针后压成 JPEG。另一次从候选库中移除正确页，检查原图是否被误派给别的页。四份课件仅做本地验证，仓库没有附带原件或课件截帧。原课件按照 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用，转换和测试由本项目完成，作者未参与评测。

| 原课件与文件标识 | 页数 | 原图自动定位正确 | 压缩后自动定位正确 | 缺页时误配 |
|---|---:|---:|---:|---:|
| [Stefania Marcassa · Environnement et anatomie des données](https://github.com/StefaniaMarcassa/analyse_des_donnees/blob/main/slides/01-intro.pdf) · 31817931d982 | 25 | 25 | 22 | 0 |
| [Yiqing Xu · The Parametric Approach](https://yiqingxu.org/public/panel-lectures/handout/Xu_1parametric_handout.pdf) · 4e6e205615fb | 52 | 51 | 50 | 0 |
| [Yiqing Xu · Difference-in-Differences](https://yiqingxu.org/public/panel-lectures/handout/Xu_2did_handout.pdf) · a638c32e3c87 | 47 | 43 | 43 | 0 |
| [Yiqing Xu · Factorial Difference-in-Differences](https://yiqingxu.org/public/panel-lectures/handout/Xu_3fdid_handout.pdf) · 653c45fd12b7 | 39 | 38 | 39 | 1 |

文件标识为 SHA-256 前 12 位。课件来源与许可见 [Stefania Marcassa 课程仓库](https://github.com/StefaniaMarcassa/analyse_des_donnees)和 [Yiqing Xu 教学说明](https://teaching.yiqingxu.org/panel-lectures/teaching.html)。Poppler 报告 Symbol 与 ArialUnicode 缺少显示字体，测试继续按实际输出图像比对。

总计 163 页。给出原课件时，原图 157 页自动指对，6 页未自动决定。压缩后分别为 154 和 9，均未见自动指错。**主动拿走正确页后，出现 1 次错误指派**。第 4 份原图第 21 页被配到 PDF 第 15 页。故意抽页是压力测试，实际拿到不同版本的 PDF 时也要核实。调试期间发现固定标题栏、模板和图上的细小变化容易导致误判。为此增加了正文区域和区分度检查。这些数据参与过开发复测，不能据此推断任意录屏的错误率。

### 两段独立生成的录屏

[模拟脚本](../scripts/eval-cue.cjs)使用 Playwright、VP8 和两组种子 38171、19642531，每组先构造 84 页课件，每段视频含 36 个连续片段。网页以两秒为间隔抽样并在标签切换处细查。按真实片段中点检查对应页，按最近检测点测量各个真实切换点的偏差。

| 时长 | 指对 / 待确认 / 指错 | 另有课件外片段 | 检出段数 | 35 个边界的中位 / 最大绝对误差 |
|---|---|---|---:|---|
| 112.3 秒 | 32 / 1 / 0 | 3 段均未配页 | 36 | 50 / 100 ms |
| 109.7 秒 | 32 / 1 / 0 | 3 段均未配页 | 36 | 50 / 400 ms |

两组静态压力测试中，右下角覆盖约 7% 时分别指对 46/60 和 43/60，其余交给用户核对。忽略对应角落后两组各 60/60。遮挡范围和位置固定，不代表移动遮挡。短于间隔的画面可能根本未被观测到，[单元测试](../tests/cue.test.cjs)包括这个反例。[浏览器回归](../tests/cue.browser.cjs)还检查了回翻、切换点修订、放大、取消、源文件不匹配、字幕不随默认导出、章节在回听卡里重新打开、320 像素宽度的离线索引恢复。

## 39 · 标定反算

[第三次榜单快照](trending-2026-12-28.md)的周榜第 9 名 [MLflow](https://github.com/mlflow/mlflow)提示了记录输入和复查实验的问题。具体任务来自[上海大学位移传感器的设计及标定](https://ceme.shu.edu.cn/info/1200/1281.htm)以及《大学物理》的[往返读数法讨论](https://dxwl.bnu.edu.cn/CN/article/downloadArticleFile.do?attachType=PDF&id=2120)。在一节实验课内，一个同学拿到示值后既要反求位移，也要解释标定直线为什么可用。R 的 [investr](https://github.com/bgreenwell/investr) 已提供[反演预测区间](https://search.r-project.org/CRAN/refmans/investr/html/calibrate.html)。这里把两类表格、同点重复、独立核查和往返差异放在一个离线工作页上，便于教学。

[标定模型](https://www.itl.nist.gov/div898/handbook/mpc/section3/mpc361.htm)采用有截距直线，假设标准值已知，误差在读数轴上。对 x、y 先线性缩放并中心化，保留原始重复数，不按组平均后再做等权拟合。[失拟检验](https://itl.nist.gov/div898/handbook/pmd/section4/pmd446.htm)把残差平方和分解为同点纯误差和组均值对直线的偏差，分别使用 n − k 和 k − 2 个自由度。F 上尾通过正则化不完全 beta 计算。

[单次标定区间](https://itl.nist.gov/div898/handbook/pmd/section5/pmd521.htm)通过反演预测限获得。对同一未知量的 m 次独立新读数，将单次的噪声项替换为 1/m。令 z = x − x̄、d = ȳ* − ȳ、Sxx = Σ(xᵢ − x̄)²、q = t(0.975, n − 2) s。求解 (d − bz)² ≤ q² (1/m + 1/n + z²/Sxx)。二次项系数 b² − q²/Sxx 非正或数值接近零时，不把结果写成有界区间。系数为正时先求绝对值较大的根，再由根的乘积求另一个，以减少相消。页面另对外推、失拟和近零散布作保守提示。

### 可复核的检查

[计算脚本](../scripts/eval-calibrate.py)使用 NumPy 2.1.3、SciPy 1.15.3 和 statsmodels 0.14.4，随机种子 632187。360 组正负斜率、非平衡重复与部分弯曲数据都核对了截距、斜率、R²、嵌套模型 F、p 和反算点估计。252 组有区间，在原始单位上用 Brent 法单独求两端点，最大绝对差 2.53 × 10⁻¹²。108 组因失拟或外推未给区间。2,564 个 F 上尾对照 SciPy 按较小自变量计算的 beta 函数，最大绝对差 5.55 × 10⁻¹²。另对照 SciPy 的 F 生存函数和 14 个 t 分位点。

在 12 个互异的固定标准值上用强线性信号和独立正态误差再模拟 12,000 次。真值在标定范围内部随机变化，未用失拟检验筛选。每次重新生成标定表和新读数。未发生区间扣留。

| 每个新样本读数次数 | 包含真值的次数 | 区间宽度中位数 |
|---:|---:|---:|
| 1 | 3798 / 4000 | 0.43130 |
| 3 | 3785 / 4000 | 0.26938 |
| 9 | 3796 / 4000 | 0.18703 |

另用 openpyxl 写入 54 张模拟工作表共 3,741 条读数，经 Chromium 中的读取器处理，斜率、截距和 R² 与 SciPy linregress 对照的最大绝对差约 5.7 × 10⁻¹⁴。这些结果不能推广到自相关、异方差、参考值不确定、取整、漂移或事后挑选样本的实验。[算法测试](../tests/calibrate.test.cjs)和[浏览器测试](../tests/calibrate.browser.cjs)还覆盖两点法、弱斜率、零散布、直接输入、含隐藏行的多表 XLSX、隐私字段、实时重算、备份与离线触屏。

## 40 · 活动选片

[第三次榜单观察](trending-2026-12-28.md)中 [Immich](https://github.com/immich-app/immich) 位列周榜第 12。[Immich 讨论 #19722](https://github.com/immich-app/immich/discussions/19722) 和 [Czkawka #1065](https://github.com/qarmin/czkawka/issues/1065) 分别提到了对照图尺寸与细节比较的困难。[digiKam 的灯箱](https://docs.digikam.org/en/light_table/lighttable_overview.html)已有双图比较功能。具体使用场景参考了[中山大学社团宣传技能分享会](https://sog.sysu.edu.cn/article/3282)中关于照片取景、重点瞬间和后期选片的讨论。校园活动结束后的任务还包括交给同伴看小样、收回推荐和按推文顺序打包。这里把这些步骤放在一个离线网页里。

### 分组和比较

每张照片先按文件方向解码，再对长边不超过 640 的预览显式分块取均值。40 × 40 网格的亮度经轻微平滑后，比较小范围平移下的相关性，同时参考颜色、亮度、反差与宽高比。按相似度从高到低尝试合并，每一对跨组画面都过阈值才合并。A 像 B 且 B 像 C 不足以认定 A、C 同组。常规阈值 0.83，数值是工程参数。低纹理画面和大幅缩放可能拆散。内容完全一致单独按文件指纹识别。相似程度不决定保留或删除。

局部对齐以 A 的选点为中心，多尺度搜索 B 的亮度相关峰。弱纹理、重复峰、边界或形状差异大时不自动移动。只改变预览中心。相似图分组、局部匹配和文件一致性是三个独立判断。

### 两轮检查

[受控脚本](../scripts/eval-burst.cjs)读取本机 scikit-image 0.25.0 自带的 15 个样图，生成 75 个裁切位置、亮度、焦点和 JPEG 质量受控的测试帧。本次使用 Chrome 159.0.8154.108。固定画幅 1276 × 960，以相同原图为同源。总计 150 对同源、2625 对异源。常规设置从初版的 118 对提高到 144 对同组，没有观察到异源同组。300 个局部点中 220 个给出匹配，位置误差中位 0.056 像素，最大 1.04 像素。另 46 个纹理不足、34 个出现竞争峰。此组用于调整分组方法。

随后用[牛津大学 VGG 序列及其几何参考](https://www.robots.ox.ac.uk/~vgg/research/affine/index.html)再检查 48 张图。每个序列 6 张，按同一序列为同源，跨序列没有混组。对每组以第 1 帧为基准，其余 5 帧各测 9 个点。参考点由随附的平面变换得到。测试中先将原始 PPM、PGM 无损装入 PNG，再经过网页入口。图像与源文件不随项目分发。

| 序列 | 同组对数 / 15 | 接受匹配 / 45 | 接受中相差不超过 3 像素 |
|---|---:|---:|---:|
| bikes | 15 | 43 | 43 |
| trees | 15 | 11 | 11 |
| leuven | 10 | 35 | 35 |
| ubc | 15 | 42 | 42 |
| graf | 0 | 2 | 1 |
| wall | 4 | 11 | 11 |
| bark | 0 | 0 | 0 |
| boat | 0 | 0 | 0 |

[独立检查脚本](../scripts/eval-burst-oxford.cjs)共接受 144/360 个位置。graf 序列有一次偏差 7.57 像素。大幅转动、变焦和视角改变时容易拆组或对不齐。同序列也未必拍到完全相同内容。数值仅描述上述样本，不能用作任意校园相册的准确率。

### 使用流程

[单元测试](../tests/burst.test.cjs)覆盖非传递关系、重复峰、候选排序、错批次和回复更新。[浏览器测试](../tests/burst.browser.cjs)使用自制插画、带模拟 Exif 的 JPEG、透明 PNG、WebP 检查联动与分开移动、小样编号、离线选择回传、压缩包副本、导出清单与乱序恢复。另在 360 像素宽的断网浏览器中导入 144 张 640 × 420 模拟图片，生成 12 页 A4 样张。大尺寸原图与设备内存仍会影响可处理规模。

## 目录 · 从一句话找到工具

第 40 款发布后，首页要翻过十多行卡片。参考 GitHub 的 [README 指南](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)和开源指南的[寻找用户](https://opensource.guide/finding-users/)，把三个能上手的例子放在目录前面，让第一次打开的人从自己想做的事开始。

在 v0.40.0 的离线首页依次输入 [questions](../tests/find-cases.cjs) 的首批 40 组中英文场景句，80 句都没有结果。旧逻辑把空格分开的各段作为必须同时出现的字串。短词查找很方便，但「打印答题卡做完拍照批改」很难整句出现在同一张卡片上。

保留关键词筛选。只在没有匹配时，尝试[本地规则](../docs/find.js)，识别特征短语或两组不重叠的提示。三类线索同时出现时优先考虑更具体的用途。搜索「合并板书照片」优先推荐板书接力，加上「成 PDF」优先推荐交件夹。分类和工具单限制候选范围，建议最多三条。查询文本不进入地址、不保存在应用里，也不发给远程服务。

初版规则在另外 40 句中漏了 20 句，还给 35 个范围外的问题误推了 4 次，包括把“预约空教室”推荐到只会比较自习时间的工具。修改规则后，Chrome 离线打开目录，首批 80 句和补充 40 句的首项均符合预期，35 个范围外的请求均保留空结果。所有句子都由开发时编写，调规则时已看过这些用例。这些数量只记录回归覆盖，不能推算真实搜索的准确率。遇到复杂表达可改用简短关键词。

[规则测试](../tests/find.test.cjs) · [浏览器、分享与手机测试](../tests/find.browser.cjs) · [离线包导航](../tests/pack.browser.cjs)

## 41 · 赶校车

[第三次榜单](trending-2026-12-28.md)中的 [OR-Tools](https://github.com/google/or-tools) 提供了时间约束求解的思路。[OpenTripPlanner #8397](https://github.com/opentripplanner/OpenTripPlanner/issues/8397) 提出换一班车后重新判断步行和转乘是否来得及。[#7650](https://github.com/opentripplanner/OpenTripPlanner/issues/7650) 记录过一个间隔较长的车次落在搜索窗口外的例子。因此这里检查选定服务日内所有能搭上的首程，不用固定的半小时截断。

[中山大学的信息服务介绍](https://inc.sysu.edu.cn/article/1190)提到统一门户可查校车资讯。[重庆交通大学的一份时刻表](https://jw.cqjtu.edu.cn/gyxx/xcskb.htm)里有周五晚上不发的班次，另一个乘车点也有统一的时间偏移。[亚利桑那州立大学线路说明](https://cfo.asu.edu/maroon-route)提醒通行时间受路况影响。这些通知只用来了解规则类型。页面用虚构数据，班次和时长都由使用者提供。运行日、按日期例外和最短换乘时间参考 [GTFS Schedule](https://gtfs.org/documentation/schedule/reference/) 的概念，只读简化表格。

按换乘站建立发车时间序列，从后向前维护可达的最早到站车次。二分查找第一班能留够步行和候车时间的接驳，再取后缀最早到站方案。首程晚到只会推迟可换车的起点。程序分别选择最早到达和满足到达要求的最晚出门方案。限制为直达或同站换一次，不推断运力和实时位置。

[算法测试](../tests/shuttle.test.cjs)用 240 组随机时刻表逐个枚举可用的班次对。[独立校验脚本](../scripts/eval-shuttle.py)用 OR-Tools 9.15 的 CP-SAT 建立车辆选择、站点平衡和时刻整数约束。在 300 组生成表中比较准点、首程晚到各自的两个目标，1,200 项结果一致，含 386 项不可行。覆盖工作日、日期例外、同站换乘、跨午夜和仅直达。这是对建模和求解逻辑的核对，未评估真实出行误差。

[浏览器测试](../tests/shuttle.browser.cjs)覆盖多工作表、公式拦截、隐藏行、出门提醒、单独的班次表文件、换乘失败和离线手机。另在 Chrome 读入 openpyxl 写出的日期与时间数值，用 icalendar 7.3.3 读回白天和跨午夜的提醒，核对 UTC+8 起止时刻与提前量。

## 42 · 换机检查 / Deck Check

[12 月 28 日趋势快照](trending-2026-12-28.md)中的 [HeyPuter/everything](https://github.com/HeyPuter/everything) 引出了一个本地软件问题。把文件带到另一台电脑上时，用户是否知道还要带走什么？[武汉华夏理工学院一份答辩公告](https://www.whhxit.edu.cn/yssjycm/info/1201/146871.htm)明确安排了到教室提前试播、拷贝答辩材料。[PowerPoint 外部文件链接说明](https://support.microsoft.com/en-us/powerpoint/update-or-remove-a-broken-link-to-an-external-file)解释了外部文件移动后的处理办法。[自定义字体说明](https://support.microsoft.com/en-gb/office/fonts/benefits-of-embedding-custom-fonts)也提示字体嵌入有条件。需求来自这些具体使用场景，未对故障频率作估计。

**实现选择。** 根据 [PresentationML 结构](https://learn.microsoft.com/en-us/office/open-xml/presentation/working-with-presentations) 按演示顺序而非文件名取页。只处理可识别的一组链接，留存未修改部件的原压缩流。[python-pptx #974](https://github.com/scanny/python-pptx/issues/974) 和 [PptxGenJS #1449](https://github.com/gitbrent/PptxGenJS/issues/1449) 提醒我们，修改关系和跨软件显示都要做实测。图表、网页、带缓存的链接和不一致的引用只提示。原始外链地址不参与导出的文本清单。生成后重新解析页序与标记、逐条检查链接、逐字节对照补入文件。

**原生对照。** 用两页自制课件、CampusKit 的举卡及板书界面，配合 PowerPoint 16.0 的 [AddMediaObject2](https://learn.microsoft.com/en-us/office/vba/api/powerpoint.shapes.addmediaobject2) 制作外链、内嵌和无视频对照。发现同一视频会有两条关系。保留 DrawingML 层的 link 字段，转换 PowerPoint 扩展中的媒体字段并将两条关系改指向同一内嵌部件。公开示例只含自制内容，清除了作者属性，链接改为相对文件名。

- 离线网页修复示例里的 2 秒无声 MP4。暂移源文件后，PowerPoint 报告嵌入为真、链接为假、时长 2,000 ms。另一份含本机外链的 1 秒视频也通过。两页分别导出 854 × 480 PNG，与修改前逐字节一致，第一页备注和第二页隐藏状态保留。
- 同一流程批量补入 1 秒静音 WAV 与 PNG。移开源文件后，音频为内嵌、1,000 ms，图片为普通图片对象。两页导出结果与修改前分别一致。这些数据只涉及自制文件和此 PowerPoint 环境，未测试所有编码、播放器和放映效果。
- [结构回归](../scripts/eval-deck.cjs) 在离线浏览器内变换自制示例。50 组通过，含 21 份生成并复查的副本。30 页压力样本中 29 页引用同一个视频，只写入一个新视频部件。可在安装 Playwright 和浏览器后运行 node scripts/eval-deck.cjs。另见 [包与清单测试](../tests/deck.test.cjs)、[浏览器操作](../tests/deck.browser.cjs) 和 [使用指南](../guides/deck.md)。

## 43 · 重跑包 / Notebook Pack

[本轮周榜第 9 的 MLflow](trending-2026-12-28.md) 有一条很具体的[目录结构需求](https://github.com/mlflow/mlflow/issues/13420)。只拷贝依赖文件，可能丢掉调用方指望的父目录。把这一问题放到课程作业里，[犹他大学一门课的提交要求](https://sutherland.che.utah.edu/teaching/chen6703/6703homework/)提到了附带必要的数据与图片、重启内核运行全部。[Jupyter 可复现性研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC8106381/)也讨论了依赖、隐式状态、执行顺序和数据可访问性。没有把科研语料中的失败比例当作大学作业的失败比例。

**选择。** 按 [nbformat](https://nbformat.readthedocs.io/en/latest/format_description.html) 读取单元，以 [Lezer Python](https://github.com/lezer-parser/python) 解析语法和原文位置，无需浏览器内的 Python 环境。调用、注释与普通字符串分开处理。参考 [Data 8 读表接口](https://www.data8.org/datascience/_autosummary/datascience.tables.Table.read_table.html)，识别课程常用的目录加文件名。保留向上相对路径的做法是将笔记本本身放进更深的目录。替换时只在原始 JSON 选定字段内修改，避免把其他区域的大整数等内容重新编码。所选附件写入后与原件逐字节核对。清空输出可关闭，不自动改执行顺序。

**验证。**

- [160 组对照](../scripts/eval-notebook-paths.py)包括 12 种读取写法 × 12 个路径变体，以及 16 组不应自动改写的对照。对比 CPython 的语法树、注释与 ZIP 目标路径，160 组一致。运行 python scripts/eval-notebook-paths.py。
- [公开教材检查](../scripts/eval-notebook-books.py)静态读取 [Data 8 教材 41a47b8](https://github.com/data-8/textbook/tree/41a47b89e03bf8edd1bed013b1ab225220212823/chapters) 的 80 份和 [Python Data Science Handbook d662314](https://github.com/jakevdp/PythonDataScienceHandbook/tree/d66231454ef753818dc9213c9b5942e067266966/notebooks) 当前版的 67 份文件。未执行或再分发教材代码。132 份可检查，共 2,213 个非空代码单元，14 份没有非空代码，1 份无单元。独立脚本只找 pd.read_csv、pd.read_json、Table.read_table、imread 四种写法，忽略绘图指令，39 个单元因语法等未进入参考分析。按单元、行号和可解析的路径值核对，参考集合 78 条均对上。其中 60 条向上引用目录，8 条存在通配导入遮蔽风险，需单独确认。另有 13 条普通相对路径、3 条网址、2 条可能由前序步骤生成的图片。该检查不衡量未知依赖的召回率，也没有证明教材都能运行。向脚本依次传入这两份固定版本的本地根目录即可复核。
- [新内核实跑](../scripts/eval-notebook.py)只使用项目自制的等车示例。两个版本分别把笔记本放在根目录和 work/part2/。逐一核对内容、校验格式，在两个干净的 Python 3 内核里从头执行。两次运行编号均为 1 到 4，五个数的均值为 8.0、最大值为 12。使用 nbformat 5.11.1、nbclient 0.11.0、ipykernel 7.4.0。可在安装这些依赖后运行 python scripts/eval-notebook.py。该脚本拒绝传入外部文件。
- [算法测试](../tests/notebook.test.cjs)、[离线浏览器测试](../tests/notebook.browser.cjs)、[使用范围](../guides/notebook.md)和 [Lezer 许可及来源](../docs/notebook/vendor/LICENSES.txt)。

## 44 · 送印试摆 Bed Fit

[12 月 28 日的趋势快照](trending-2026-12-28.md)中 [three.js](https://github.com/mrdoob/three.js) 位于月榜第 20 位。浏览器里看模型很方便，但创客空间收件前，学生还要解释模型有多大、能否放得下。[密歇根州立大学图书馆](https://libguides.lib.msu.edu/c.php?g=1307747&p=9611797)要求申报尺寸，原因之一是 STL 不记录单位。[香港城市大学（东莞）图书馆](https://lib.cityu-dg.edu.cn/3Dprint)要求提交 STL，同时说明预估耗材、时间和预约时段。因此先做本机尺寸检查，再用清单提醒学生到切片软件完成后续工作。

[STL 格式说明](https://www.fabbers.com/node/12)、[three.js 关于二进制判定的历史讨论](https://github.com/mrdoob/three.js/issues/10883)、[多实体讨论](https://github.com/mrdoob/three.js/issues/6882)和 [Cura 的精确角度输入诉求](https://github.com/Ultimaker/Cura/issues/2779)用于确定测试情形。这里独立写了读取、网格索引、朝向计算和带深度缓冲的预览。二进制按总长度和三角面数核对，允许文件头以 solid 开始。逐行文本可包含多个实体。共边只按精确坐标判定，避免偷偷改变设计。

**为什么不直接找投影面积最小的矩形？** 将一把细长的梳子沿边摆，外接矩形的面积可能很小，但长边仍放不下。固定底面后，将顶点投影取凸包，记可用宽深为 W、D，目标是让 max(投影宽 / W, 投影深 / D) 最小。按凸包边的法向以及相差 90° 的方向分段。每一段内四个极值点固定，每个跨度都是非负的正弦、余弦线性组合，二阶导数等于自身的相反数。两条曲线各自为凹函数，所以再按两者的交点分段，只要比较端点和交点。最后用实际顶点复核。这个结论限于固定底面、矩形边界和等距留边。没有优化悬垂或材料消耗。

[自动测试](../tests/fit.test.cjs)覆盖双格式、畸形文件、断边、重复面、翻面、不同底面、读回和 48 组逐角度对照。[浏览器测试](../tests/fit.browser.cjs)覆盖回车确认、手机选面、抽样提示、完整导出、清单和断网。安装 NumPy、SciPy 和 trimesh 后运行 python scripts/eval-fit.py，可复核 [500 组确定性合成点集和两个模型](../scripts/eval-fit.py)。一半水平，一半随机朝上。[SciPy 凸包](https://docs.scipy.org/doc/scipy/reference/generated/scipy.spatial.ConvexHull.html)配合 1,440 个方向和局部数值搜索，最大占用比绝对差约 3.37 × 10⁻⁸。196 组在宽深高约束内。用 [trimesh](https://trimesh.org/trimesh.html)独立读取两个导出文件，面数分别为 1,080 和 10，开边为 0 和 4，最低点均为零。比较的是几何与数值计算，未做实体打印测试。

[使用说明与动图](../guides/fit.md) · [中英文录制脚本](../scripts/preview-fit.cjs)

## 45 · 实验转站 Lab Circuit

[12 月 28 日快照](trending-2026-12-28.md)里 [OR-Tools](https://github.com/google/or-tools) 排在日榜第 5 位。[宾州州立大学机械实验讲义第 3 页](https://www.me.psu.edu/cimbala/me345/Lectures/Labs/Mechanical/Mechanical_lab.pdf#page=3)要求每组在一节课内走完七站，站点顺序不限。[常州大学的实验安排](https://phylab.cczu.edu.cn/2022/0303/c4989a283616/page.htm)也包含分组轮换。[OR-Tools 历史讨论](https://github.com/google/or-tools/issues/823)中设备只在特定时段可用的约束启发了逐轮容量编辑。和「讨论换组」的区别在于，这次小组保持不变，目标是每组去齐全部工位。

**开课前**。构造[最大流](https://developers.google.com/optimization/flow/maxflow)。每个工位需要 G 次访问，工位到轮次的边按实际容量限流，每轮总接待量最多 G。若存在缺口，残量网络给出一组工位。逐轮将它们的容量总和与 G 取较小值，再求和，便得到这些工位的可用名额上界。若总轮数至少等于工位数，可以在缺额工位与空闲轮次间逐个补位。每增加一个名额最多补一次访问，脚本会验证总缺额。

流量够时，对每轮允许的最大负载做二分，得到能排完的最低峰值。在峰值约束下，按增加一个名额的边际代价，进一步降低各站各轮占用数平方和及每轮总占用数平方和。工位和轮次形成二分多重图，平行边表示同一站同一轮可接待多组。加入虚拟边后得到 G 正则图，将它[分成 G 个完美匹配](https://mathweb.ucsd.edu/~gptesler/154/slides/154_graphcoloring_20-handout.pdf#page=16)，每个匹配对应一个小组。去掉虚拟边就得到每组路线，因而该模型下排满也充分。

**开课后**。锁定的组已去过不同站点。若各轮容量足以支持固定数量的平行设备，就分配到设备并按轮次做边着色。其他情况按剩余小组、工位和轮次的可行选项搜索。这里优先求可行解，不承诺把未来改动最小化。工作量超过上限时单列为未确定，不输出未经复核的表。

[单元测试](../tests/circuit.test.cjs)含 70 组小规模穷举比较。设置 LAB_CIRCUIT_STRESS=1 后运行 node --test tests/circuit.test.cjs 可复核 3,500 个随机配置，包括 1,294 个可按建议补位的例子。另用 [CP-SAT](https://developers.google.com/optimization/scheduling/employee_scheduling) 对每个组、站、轮建布尔变量，运行 [独立脚本](../scripts/eval-circuit.py) 的 480 例。无锁定可行 125 例、不可行 115 例，锁定可行 152 例、不可行 88 例。两种求解方式全部一致。另有 42 个修正方案独立复算通过。

[浏览器测试](../tests/circuit.browser.cjs)覆盖停机、修复、冻结、断网、别名、二维码链接、打印与 CSV。额外用 ZXing-C++ 解读投屏示例和最大班表的导出二维码，两者与原链接一致。Chrome 打印样例为 1 页 A4，48 组、16 站、24 轮长标签测试为 28 页，抽查渲染并检查全部文字边界。以上是合成与软件验证，未在真实课堂试点。

[使用说明与学生端示例](../guides/circuit.md)

## 46 · 分开读

[最近一轮趋势观察](trending-2026-12-28.md)中，[MinerU](https://github.com/opendatalab/MinerU) 在日榜第 6。整理课本还有一个更靠前的需求。学生只是想用手机把扫描书读完。[KOReader #13013](https://github.com/koreader/koreader/issues/13013) 的用户具体描述了两页合扫带来的放大和平移，也希望可以让右页排在前面。[乔治敦大学图书馆的书刊扫描仪](https://library.georgetown.edu/scanning/overhead) 可以在扫描时自动拆页。[ScanTailor](https://github.com/scantailor/scantailor) 也提供桌面扫描后处理。这里处理已拿到的 PDF，保留混排的封面与插图，在同一个页面完成核对、阅读和另存。

### 如何决定切在哪里

- [检测与页码规划](../docs/spread/split.js) 在长边约 800 像素的预览上工作。深色底板上的书先找连续亮带、两侧边缘和可能的装订位置，在靠近中间的位置分 15 段检查阴影是否延伸到上下页边，降低把内文竖框认成书脊的概率。纸边只给建议，确认后才会裁掉。
- 普通浅底页先比较暗带和两侧背景，再找两侧都有内容的留白区。多个位置同样可疑时保留整张待确认。几乎全白的预览也提示复核，包括竖页。双栏和双页有时在像素上很相似。这里不尝试猜文字方向、弯曲校正或 OCR。
- [PDF.js](https://github.com/mozilla/pdf.js) 在本机预览。[pdf-lib](https://pdf-lib.js.org/docs/api/classes/pdfpage) 负责重组原页或写入可见区域的 JPEG。[转换代码](../docs/spread/pdf.js) 在旋正后的同一坐标系生成页码表和 PDF，重新打开核验物理尺寸。复用原页可能保留裁切线外的内容，不能用于打码。

### 真书页的复查范围

来源为[『日本古典籍データセット』（国文研等所蔵）](https://codh.rois.ac.jp/pmjt/)，由[人文学オープンデータ共同利用センター CODH](https://codh.rois.ac.jp/) 提供，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 使用。选取[西算速知](https://codh.rois.ac.jp/pmjt/book/200021689/index.html.ja)、[早道算用集](https://codh.rois.ac.jp/pmjt/book/200021865/index.html.ja)、[江戸鑑](https://codh.rois.ac.jp/pmjt/book/200018680/index.html.ja)和[日本山海名産図会](https://codh.rois.ac.jp/pmjt/book/200021673/index.html.ja)。仓库不分发原图。[记录表](spread-checks.json) 对原图增加了目测位置、处理建议和校验值，按同一许可发布。演示的地图与 PDF 是项目自制样例。

开发时先用 48 张调整深色底板检查，另 44 张中曾把局部扫描误判为完整书本，还有两条建议线离目测位置超过整幅宽度的 2%。随后改了背景和边缘判据，这两批都计入调试集。

最后取上述每本的第 5、11、17、23、29、35、41、47、53、59 帧，共 40 张此前未用的图。在查看算法输出前，由编程助手在约 207 像素宽的缩略图上目测分界或标为应保留。28 张有双页分界的图都得到拆分建议，另 12 张整张保留待核。相对粗略目测位置，28 张建议线在 800 像素宽图上平均偏差约 2.72 像素，最大约 10.84 像素。**来自已见过的四本书，按页留出，未经专家标注。** 不能据此估计其他图书的准确率，也不能保证没有切到字。此项只测图像判断，未经过 PDF 编解码。

### 如何复现

- [单元测试](../tests/spread.test.cjs) 含 2000 组裁边面积和接缝检查。[浏览器测试](../tests/spread.browser.cjs) 走真实界面、批量回退、触摸翻页、空白警告、CSV 和两种下载。
- 装好 Node、Playwright 和 Chromium 后运行 [`node scripts/eval-spread-pages.cjs --fetch`](../scripts/eval-spread-pages.cjs)。只有主动使用此参数才会联网，按编号逐张读取 CODH 的 800 像素图，先核对 SHA-256。也可将参数换成已有 `编号-帧号.jpg` 文件的目录。服务端重新编码可能导致校验失败。
- 安装 NumPy、PyMuPDF 后运行 [`python scripts/eval-spread.py`](../scripts/eval-spread.py)。[合成输入](../scripts/eval-spread.cjs) 组合 PDF 自带旋转和手动旋转的 16 种情况、偏移的裁剪框、非默认单位、右页在前和空白页。用独立渲染器比较每一页和原图相应区域。每种模式 33 页，8 位 RGB 单页平均绝对误差最大分别为 0.92 和 2.03（向上取到百分位）。这检查几何映射，不衡量教学内容的可读性。
- 另装 sharp 后可用 [`node scripts/preview-spread.cjs`](../scripts/preview-spread.cjs) 从自制示例和真实按钮操作重录双语动图。

## 47 · 扫页找词

[12 月 28 日的日榜](trending-2026-12-28.md)里 [MinerU](https://github.com/opendatalab/MinerU) 排第六。[MasteryPath 用户](https://github.com/Weizihao-2006/Mastery_Path_Langchain4J/issues/1)描述了教材和课件图片里的信息没法靠纯文字检索找回的问题。[南阿拉巴马大学图书馆](https://libguides.southalabama.edu/PDF_Canvas/Scans)也解释了图片式 PDF 为什么无法查词和复制。这一版只解决印刷文字的定位、核对和再利用。插图含义、公式理解、无障碍阅读顺序都需要别的处理。

浏览器在本地读取用户选中的页面。可以框正文、分左右栏、对照放大原图、在低分行上换语言重读。把文字改对之后再导出，或交给讲义页签做多篇索引。图片仍包含整页，不能用来遮盖隐私。为兼容原资料，导出前提示会丢失的交互元素和批注。

用 [OmniDocBench](https://huggingface.co/datasets/opendatalab/OmniDocBench/tree/aa1ee96d106dbe53d0ae59474d75c6e6d9b53fec) 的 64 个留出页面做小规模检验。默认中英混合、整页单栏，每页取正文中间八个字符作查询。精确定位 52 页，允许一次编辑时 55 页。已知段落边界时，11,163 个归一化原文字符对应 784 次编辑。两种任务的输入不同，见[分组结果和复现步骤](ocr-study.md)。

[使用指南](../guides/ocr.md) · [算法测试](../tests/ocr.test.cjs) · [浏览器测试](../tests/ocr.browser.cjs) · [评测脚本](../scripts/eval-ocr.py) · [操作演示生成器](../scripts/preview-ocr.cjs)

## 48 · 课表取格

[12 月 28 日的日榜](trending-2026-12-28.md)中 [MinerU](https://github.com/opendatalab/MinerU) 把复杂文档变成可用资料。在课表上，单靠识字还缺两样信息，分别是网格对应的节次和学校的真实上下课时间。[Recess #7](https://github.com/jiangkaiqi2005/Recess/issues/7) 记录了课表与提醒采用两套钟点的问题。[fkwakeup #47](https://github.com/Leng-CS/fkwakeup/issues/47) 记录了网格外的课程易漏和信息不完整时需要预览纠偏的场景。两条记录都已关闭，这里用它们提炼需求。

[AirCourse](https://github.com/Lounwb/AirCourse/blob/main/README_zh.md) 等已有课表图片转换方案。CampusKit 采用无需账号和 API 密钥的本地方案。用课块边界与左侧节次标记建立位置候选，保留原图逐门核对。知道完整开课周次时再扩展到学期，停调课按原日期执行一次，采用 [iCalendar](https://datatracker.ietf.org/doc/html/rfc5545) 导出。可把规则 CSV 和导出的 ICS 交给[课表查漏](../guides/audit.md)继续对照。

8 张公开示例覆盖 4 套安排，参与了开发。共 83 个课块位置对上，81 个可比教室编号中首选读法对了 73 个。钟点起止成对正确 53 / 64。另用三组各 60 种模拟布局检查压缩与午休留白，独立日历库核对 12 个时区的 2,808 次课。详见[样本出处、条件与复现方法](grid-study.md)。

[使用指南](../guides/grid.md) · [算法测试](../tests/grid.test.cjs) · [浏览器测试](../tests/grid.browser.cjs) · [演示生成器](../scripts/preview-grid.cjs)

## 49 · 遮住再想

[本期趋势里的 MinerU](trending-2026-12-28.md) 关注文档解析。复习图表时，学生还需要保留标注在纸面上的位置。[Anki 用户讨论](https://forums.ankiweb.net/t/native-pdf-import-live-sync-for-image-occlusion/69254)提到逐页截图的繁琐步骤，[Image Occlusion Enhanced #117](https://github.com/glutanimate/image-occlusion-enhanced/issues/117)直接提出从 PDF 批注生成遮挡卡的需求。[思源 #21733](https://github.com/siyuan-note/siyuan/issues/21733)记录了半透明复习背景露出原文的体验。

[Anki 的图片遮挡](https://docs.ankiweb.net/manual/editing)、[AnkiPDF](https://github.com/Andr3wGustavo/AnkiPDF) 和 [PDF Occlusion](https://github.com/bananasrlowkeygood/anki-pdf-occlusion) 已经能解决部分问题。这里选的是浏览器里的短练习。保留高亮原位置，允许按颜色筛选、合并或拆开多行，遮住其他答案再自评。无需安装 Anki。把空白卷、答案 PDF 与可复用的遮挡位置分别导出。

用五个 Mozilla 测试文件复核 10 条标准高亮、146 个区域。另造两份答案不同的 24 页模拟讲义，经离线浏览器导出。空白练习页图像 24 对相同，答案页图像 24 对不同。这里只检查明确框定的内容，实际讲义仍需逐页核对。

[使用指南](../guides/mask.md) · [验证与边界](mask-study.md) · [算法测试](../tests/mask.test.cjs) · [浏览器测试](../tests/mask.browser.cjs) · [演示生成器](../scripts/preview-mask.cjs)

## 50 · 口袋卡包

[午间 GitHub 榜单](trending-2026-12-28-noon.md)中 [MinerU](https://github.com/opendatalab/MinerU) 与 [Whisper](https://github.com/openai/whisper) 分别提示文档和语音资料如何进入复习流程。[DeepTutor #3373](https://github.com/HKUDS/DeepTutor/issues/3373) 提到筛选错题后导出到 Anki，[Anki 论坛的 Excel 用户](https://forums.ankiweb.net/t/import-pictures-from-excel-to-anki/33234)则遇到了文字能导入、图片跟不过去的问题。

[Anki 文本导入](https://docs.ankiweb.net/importing/text-files.html)已有媒体目录与字段映射流程，[2anki/csv-to-apkg](https://github.com/2anki/csv-to-apkg) 和 [genanki](https://github.com/kerrickstaley/genanki) 提供转换方案。这里把容易出错的步骤放在下载前。逐题显示 Excel 配图、重复题号和缺失答案，可改图或排除。另接入回听卡的 TSV 和遮住再想的 JSON 与原件。生成的 Anki 卡包和可编辑草稿分开保存。

30 份公开测试文件中检查 26 处单元格内图片与 38 处浮动图片。用 Anki 26.11 在临时收藏中答了 3 张卡，再重新导入改过的题，核对了卡片编号、复习日志和调度字段。证据与限制见[专项验证](stack-study.md)。

[使用指南](../guides/stack.md) · [算法测试](../tests/stack.test.cjs) · [浏览器测试](../tests/stack.browser.cjs) · [演示生成器](../scripts/preview-stack.cjs)

## 51 · 双语对读

[午间榜单](trending-2026-12-28-noon.md)里的 [Whisper](https://github.com/openai/whisper) 引出一个听课问题。两种语言各有一份字幕，能否顺着讲课节奏练听写？[CaptionCut #117](https://github.com/zhyzx35607/captioncut/issues/117) 提到了分句、缺句，[Subtitle Edit #17483](https://github.com/SubtitleEdit/subtitleedit/issues/17483) 记录了同时打开两轨时的错位和上游修复。近邻时间和行号都可能在分段处失效。

[双语对读](../guides/duo.md)按时间或句长给原句分组，留出单边句，可以手动校时、合并再拆开。遮住一边听写，核对后直接生成练习纸、双语字幕或星标闪卡。全程在浏览器里运行，需要现成的两份字幕，不生成译文。

[验证记录](duo-study.md)比较了 35 节数学课中的原句边界，另列追加的 11 节和删句、时间扰动结果。独立 Anki 临时牌库核对了两个方向的 20 张卡片。[算法测试](../tests/duo.test.cjs) · [浏览器测试](../tests/duo.browser.cjs) · [测量脚本](../scripts/eval-duo.cjs)

## 52 · 随页笔记

[午间榜单](trending-2026-12-28-noon.md)上的 [MinerU](https://github.com/opendatalab/MinerU) 引出一个提取之后的问题。[学生希望把几张课件和各自的备注排在同一页](https://learn.microsoft.com/en-us/answers/questions/4829786/how-do-i-print-my-powerpoint-presentation-with-not)。PowerPoint 有[备注页](https://support.microsoft.com/en-gb/powerpoint/create-and-print-notes-pages?nochrome=true)，Windows 还可以[发送讲义到 Word](https://support.microsoft.com/en-us/powerpoint/edit-or-print-powerpoint-handouts-in-word)。这里关注没有桌面 Office、手头又有课件和 PDF 两份文件的学生。

[随页笔记](../guides/notes.md)把讲者备注和本人笔记分栏编辑，按文字把逐页 PDF 配回课件。重复、缺失或省略隐藏页时，可以逐张核对。支持 Word、打印和 Markdown。浏览器不渲染 PPTX 版式，需要逐页 PDF 才能输出课件图。

[验证记录](notes-study.md)比较了 94 份 PPTX 的备注，又用 1 组同名文件和追加的 66 组课件检查页序变化与选错 PDF 的影响。另用自制文件在 Word 和 Chrome 验证分页。[算法测试](../tests/notes.test.cjs) · [浏览器测试](../tests/notes.browser.cjs) · [演示生成器](../scripts/preview-notes.cjs)

## 53 · 换班试排

[12 月 28 日午间榜](trending-2026-12-28-noon.md)日榜第 5 位是 [OR-Tools](https://github.com/google/or-tools)。它的[指派示例](https://developers.google.com/optimization/assignment/assignment_example)适合处理单项分配。可学生换班时，一个可行选择可能牵涉多门课。[NIAEFEUP/tts #976](https://github.com/NIAEFEUP/tts/issues/976) 记录了两门课要么一起换、要么都保留的需求。[NUS Computing](https://www.comp.nus.edu.sg/cug/mrm/) 的说明也提醒学生区分同类活动和正式申请渠道。

[换班试排](../guides/swap.md)把一整份组合当作一个选择。它先核对所填的课时与忙时，找出互换或多人轮换，再把需要一起征得同意的人连起来。退出一位同学后，仍换到同一个班的人也可能要换搭档。应用前展示变化，按组重新确认。所有结果都是协商草案。

[公开课时验证](swap-study.md)用了 113 个真实班次、100 张模拟志愿表。两种规则下的 200 个目标值均与独立 OR-Tools 模型一致。另列出大规模合成输入的搜索上限。[算法测试](../tests/swap.test.cjs) · [浏览器测试](../tests/swap.browser.cjs)

## 54 · 海报分印

从[文档处理的热门项目](trending-2026-12-28-noon.md)追到校园展示环节。[斯坦福 GRID](https://gridlab.stanford.edu/making-posters/poster-design-tips)讨论了展板的设计与打印。[PdfCraft #10981](https://github.com/storytold/pdfcraft/issues/10981) 希望自己设定边距，让四张 A4 容纳一张 A2。[Open PDF Studio #855](https://github.com/OpenAEC-Foundation/open-pdf-studio/issues/855) 则显示了对 A1 和 A3 关系的误解。按[标准纸幅](https://www.adobe.com/uk/creativecloud/design/discover/guide-paper-sizes.html)，两张 A3 的长边相加仍少 1 mm。不能默认两者等长。

[Acrobat 的海报打印](https://helpx.adobe.com/acrobat/desktop/print-documents/booklets-posters-banners/posters-banners.html)可设缩放、重叠和裁切标记。[海报分印](../guides/poster.md)再从两个实际限制出发。纸张数已定，成品能有多大？二维码正好在接缝上，移动接缝要牺牲多少宽度？用户可以先比较两种尺寸，再选需要补印的分片。

[验证记录](poster-study.md)含 22 份公开 PDF、132 张分片、4 种旋转方向、独立二维码识别和接缝计算对照。测试在浏览器和文件上完成，未做实物打印。[算法测试](../tests/poster.test.cjs) · [浏览器测试](../tests/poster.browser.cjs)

## 55 · 跳过停顿

[12 月 29 日 GitHub 榜单](trending-2026-12-29.md)里有本地会议记录项目 [anarlog](https://github.com/fastrepl/anarlog)。回听课堂录音时，还有一道难题。停顿缩短了，纸质笔记上的原始时间如何查？[Auto-Editor #270](https://github.com/WyattBlue/auto-editor/issues/270) 提到剪辑后定位原时间，[#582](https://github.com/WyattBlue/auto-editor/issues/582) 提到轻声词尾。两条历史讨论都已关闭。

[Audacity](https://manual.audacityteam.org/man/truncate_silence.html)能按阈值缩短静音。[跳过停顿](../guides/gap.md)让学生对照原声与精听版，按原课字幕和笔记保护声音，并在离线时间表里查回原句。无需转写。内置单摆实验用原创英语合成语音，制作时插入停顿并调低了一句话的音量。

[验证记录](gap-study.md)包含 32 名留出说话者的 2,105 段公开英语朗读，叠加三种条件。较强噪声下自动处理仍碰到 8 个词的对齐区间。在约 40 分钟未加停顿的普通话讲述里只缩短了 19.27 秒。另检查了导出文件、90 分钟压力样例、浏览器解码和离线互查。[算法测试](../tests/gap.test.cjs) · [浏览器测试](../tests/gap.browser.cjs)

## 56 · 找回引用

[12 月 29 日榜单](trending-2026-12-29.md)里 [MinerU](https://github.com/opendatalab/MinerU) 关注文档内容提取。对学生而言，报告里的题注和引用关系也值得保留。微软的[书签排错说明](https://support.microsoft.com/zh-cn/word/troubleshoot-bookmarks)记录了引用目标丢失的情形。[Pandoc #11943](https://github.com/jgm/pandoc/issues/11943) 和 [docx4j #708](https://github.com/plutext/docx4j/issues/708) 分别提醒我们处理损坏的域结构和多余的目录书签，两条历史问题都已关闭。

[找回引用](../guides/xref.md)在旧稿按书签名找到原指向，回到当前稿按题注和标记位置核对。用户可一次核对所有同名引用，确认后只在副本里添加书签。域内容保留原样，最后仍需[在 Word 里更新](https://support.microsoft.com/zh-cn/word/update-fields)。

[验证记录](xref-study.md)覆盖 247 份公开测试文档中的 384 处文内引用。另做 113 个改名对照，107 例给出唯一正确建议，6 例没有唯一候选。按已知映射核对了 87 份修补副本。真实改稿时还可能出现题注重写和同名异义。[算法测试](../tests/xref.test.cjs) · [浏览器测试](../tests/xref.browser.cjs)

## 57 · 选题试分

[12 月 29 日榜单](trending-2026-12-29.md)的 [OR-Tools](https://github.com/google/or-tools) 有[最小费用流分配示例](https://developers.google.com/optimization/flow/assignment_min_cost_flow)。大学选题时，实际争议往往是该优化什么。Moodle 的 [Fair Allocation](https://teachinghub.bath.ac.uk/guide/what-is-moodle-fair-allocation/) 有三条相关讨论。[#331](https://github.com/learnweb/moodle-mod_ratingallocate/issues/331) 追问平均满意度与最差结果的区别，[#165](https://github.com/learnweb/moodle-mod_ratingallocate/issues/165) 希望区分未填与候补，[#104](https://github.com/learnweb/moodle-mod_ratingallocate/issues/104) 希望先知道需要开放多少选项。

[选题试分](../guides/rank.md)在同一张表上对照两种规则。点同一位同学可以看到谁会跟着改题。出现候补时可以查看受哪些名额限制、哪一处加座才有效，或先征求本人同意增填志愿。还可以把[课程项目工具单](https://vince0120.github.io/campus-kit/#kit=rank,meet,notebook,cite,xref,pitch,deck,peer)分享给同学。

用 [PrefLib 00038](https://preflib.github.io/PrefLib-Jekyll/dataset/00038) 的八届公开选题数据和两种截短对照试算。原始志愿下可安排 309 人。只保留前两项时合计 42 人候补，只保留第一项时 105 人候补。独立 CP-SAT 模型核对了两种目标、6,896 次个人去向判断和 2,028 次单处加座试验。[数据出处、署名与验证](rank-study.md) · [算法测试](../tests/rank.test.cjs) · [浏览器测试](../tests/rank.browser.cjs)

## 58 · 装订预检

[12 月 29 日榜单](trending-2026-12-29.md)上的 [MinerU](https://github.com/opendatalab/MinerU)关注页面上的信息。拿着报告去打印店时，内容离书脊有多远也很重要。[thuthesis #543](https://github.com/tuna/thuthesis/issues/543) 和 [#545](https://github.com/tuna/thuthesis/issues/545) 两条已关闭的讨论提到，封面后少了空白面，正文可能整段换边。[fduthesis #87](https://github.com/stone-zeng/fduthesis/issues/87) 则记录了纸本和电子交稿对空白页的不同要求。

[装订预检](../guides/gutter.md)翻开 PDF 看相邻两页，试印时取同一张纸的正反面。补一面空白前，可以先看后面哪些页会换边。打印时另存副本，原稿不变。[论文交稿工具单](https://vince0120.github.io/campus-kit/#kit=cite,xref,delta,gutter)

用 11 份公开 PDF、270 页比较两种缩放方式。另用 102 页已知位置和颜色的标记验证旋转、裁剪与空白面。独立渲染器复核了内容边界，还要在实际设备上试印。[样本与测量记录](gutter-study.md) · [算法测试](../tests/gutter.test.cjs) · [浏览器测试](../tests/gutter.browser.cjs)

## 59 · 续跑曲线

[12 月 29 日周榜](trending-2026-12-29.md)第 10 位是 [MLflow](https://github.com/mlflow/mlflow)。[MLflow #11982](https://github.com/mlflow/mlflow/issues/11982) 描述同一步写入多次时的比较困难，[TensorBoard #6782](https://github.com/tensorflow/tensorboard/issues/6782) 讨论中断后产生的多份日志，[PyTorch #42379](https://github.com/pytorch/pytorch/issues/42379) 提到了多个标量目录的清理差异。

[续跑曲线](../guides/curve.md)把问题放到实验课的报告里。旧分支在第 340 步拿到 95.83%，最终分支只走到第 240 步。逐条追溯实际采用的记录，才知道这个分支的最高值是第 180 步的 95.28%。[模型实验工具单](https://vince0120.github.io/campus-kit/#kit=curve,pair,notebook,plot)

用 TensorBoard、tensorboardX 和 MLflow 本地生成日志，核对 9 种恢复顺序和 60 组同一步冲突。另有 500 组随机接续对照。[实验与验证](curve-study.md) · [算法测试](../tests/curve.test.cjs) · [浏览器测试](../tests/curve.browser.cjs)

## 60 · 宿舍试摆

[GitHub 日榜第 7 位](trending-2026-12-29.md)的 [OR-Tools](https://github.com/google/or-tools) 让我们关注约束下的物件摆放。[vernacular #1391](https://github.com/drmrd/vernacular/issues/1391) 讨论门扇扫过的范围，[mutinybim #2304](https://github.com/permitzip/mutinybim/issues/2304) 提醒门打开后还会占据通道。参考[学勤书院的家具清单](https://diligentia.cuhk.edu.cn/page/958)，我们构造了一间虚拟宿舍。

[宿舍试摆](../guides/dorm.md)同时检查摆放和行李路线。54 cm 的箱子能过 90 cm 的门，但到床边还差 8 cm。试着左挪收纳箱，或在门外转向。[来做挪动挑战](https://vince0120.github.io/campus-kit/dorm/?challenge=1) · [宿舍入住工具单](https://vince0120.github.io/campus-kit/#kit=dorm,meter,rota,share,shuttle)

用独立的半厘米网格法核对 652 个几何场景，179 个可达，473 个不可达。检查 416 段行李轨迹。结论只针对行李的平面占地。[示例与验证](dorm-study.md) · [算法测试](../tests/dorm.test.cjs) · [浏览器测试](../tests/dorm.browser.cjs)

## 61 · 实习回信

[周榜首位的 Horizon](trending-2026-12-29.md)引出了信息筛选问题。投实习时，来自同一公司的邮件可能对应几份申请。[rapport #14](https://github.com/EGulinsky/rapport/issues/14) 记录过错误关联已被拒岗位的情况，[JobPilot #82](https://github.com/SagiEv/JobPilot/issues/82) 记录过跨公司的误判。

[实习回信](../guides/apply.md)让学生只挑几封邮件，在本机对照申请编号、回复关系、公司与岗位。证据冲突时不预选，任何进度变化都要本人确认。[打开三封虚构回信](https://vince0120.github.io/campus-kit/apply/)

32 种情形各生成 6 种邮件，共 192 封。60 封给出预期建议，132 封按预期保留人工判断。测试没有使用私人邮箱。[方法与限制](apply-study.md) · [算法测试](../tests/apply.test.cjs) · [浏览器测试](../tests/apply.browser.cjs)

## 62 · 简历读序

[GitHub 日榜第 10 位](trending-2026-12-29.md)的 [MinerU](https://github.com/opendatalab/MinerU) 有一条关于[跨栏内容打断读序的反馈](https://github.com/opendatalab/MinerU/issues/4219)。类似情况也在[简历模板的复制测试](https://github.com/cnotv/designo/issues/112)中出现过。投递前怎样发现这种问题？

[简历读序](../guides/flow.md)在原页上标出提取顺序。两份长得一样的虚构简历，一份在两栏间切换 23 次，一份只换 1 次。[对比 A 和 B](https://vince0120.github.io/campus-kit/flow/) · [实习投递工具单](https://vince0120.github.io/campus-kit/#kit=flow,scrub,bind,apply,pitch)

144 页生成样本核对规范化全文，50 页浏览器打印样本核对标签序列，另用两份公开模板检查局限。这里没有测试真实招聘平台。[方法与结果](flow-study.md) · [算法测试](../tests/flow.test.cjs) · [浏览器测试](../tests/flow.browser.cjs)

## 63 · 单摆周期

[日榜第 5 的 NVIDIA Warp](trending-2026-12-29.md)启发了可视化演示。[手机传感器到实验笔记的需求](https://github.com/harveymarshall/cosmos-notebook/issues/50)和[单摆数据集的讨论](https://github.com/taspinar/physics-by-construction/issues/437)把问题缩小到一次具体核对。表格里相隔 0.9 秒的两个峰，实际经过了几个来回？

[单摆周期](../guides/swing.md)同步回放两个信号，按方向计时，显示每轮的起止行号与去留原因。[试一道题](https://vince0120.github.io/campus-kit/swing/) · [实验报告工具单](https://vince0120.github.io/campus-kit/#kit=motion,swing,plot,calibrate,uncertainty,pair,cite,bind)

45 组阻尼摆记录对照同侧极值，15 组手机记录对照实验作者的报告值。手机记录整段有 3 组未通过稳定性检查，选窗会改变结果。[方法与局限](swing-study.md) · [算法测试](../tests/swing.test.cjs) · [浏览器测试](../tests/swing.browser.cjs)

### 工具单的离线版

[Kolibri 的资料导出流程](https://kolibri.readthedocs.io/en/latest/manage/resources.html)允许选择课程资源并带到另一台设备。[下载请求显示过早成功的问题](https://github.com/learningequality/kolibri/issues/15254)也提示我们，要让同学区分「正在准备」「可以保存」和已经保存到自己的设备。CampusKit 把这两个细节用在静态工具单上。

[选中需要的网页和许可文件](../guides/offline-kits.md)，可以直接从在线版生成 ZIP，也可以断网从同版本整包提取。两种途径生成的实验报告工具单经浏览器逐字节对比。还检查了同长度文件被改动、取消和重试、包外链接、语言切换与清单中非法路径。[实现与数据](offline-kits.md) · [规则测试](../tests/subset.test.cjs) · [浏览器测试](../tests/subset.browser.cjs)

## 64 · 宿舍电账

[试试四晚电费怎么算](https://vince0120.github.io/campus-kit/meter/) · [使用指南](../guides/meter.md) · [样例和验证方法](meter-study.md)

[day-in-school #37](https://github.com/yellowpeachxgp/day-in-school/issues/37) 提出室友中途搬走后按入住时间分账，[mini-hbut #1455](https://github.com/superdaobo/mini-hbut/issues/1455) 提到照明、空调分表和轮流充值。把余额与充值分开后，就能比较一次换宿时有没有读数对个人分摊的影响。示例里同样住了 4 晚，差了 2 元。

每块表按各自的抄表日分段，结清时只把真正留在表里的钱带入下一期。用独立分数算法核对 2,240 份模拟账，包含 9,726 个区间。没有使用学生账单或校园账号。

## 65 · 配页核对

[找回单摆报告漏扫的一面](https://vince0120.github.io/campus-kit/duplex/) · [图解](../guides/duplex.md) · [数据与复测](duplex-study.md) · [第六轮榜单](trending-2026-12-29-pm.md)

[Stirling-PDF #414](https://github.com/Stirling-Tools/Stirling-PDF/issues/414) 提到正面顺扫、背面倒扫的两份 PDF。[NAPS2 #313](https://github.com/cyanfish/naps2/issues/313) 记录了提前删除空白背面造成的错配。作业要求也各不相同，有的课程要求保留模板里的空白。这里按原纸保留位置，先配对，再由使用者决定补扫、补白、略过还是把重复件暂放一旁。

独立枚举 21,844 种单摞安排。用 [MIT 8.01SC 的 12 份习题](https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/download/)做两轮已知位置的补扫测试，154 页与各自的输入页逐一核对。相同表格上只改一个勾也会被标成相似，因此提供差异预览，保留人工判断。

## 66 · 答疑候场

[试试 2 号暂离 15 分钟](https://vince0120.github.io/campus-kit/hours/) · [图解](../guides/hours.md) · [方法和验证](hours-study.md) · [第六轮榜单](trending-2026-12-29-pm.md)

[illinois/queue #327](https://github.com/illinois/queue/issues/327) 提到上课时恰好被叫到、回来又得重排。[office-hours #747](https://github.com/sandboxnu/office-hours/issues/747) 要求合讲由本人选择。我们让助教给暂离者留号，把预计回来的时间放入两份试算，回到现场才可以叫号。同题合讲要经每个人同意，叫号前再确认。换规则前可逐号看谁提前、谁延后。

独立逐分钟模拟核对了 4,608 份计划和 22,440 次回队试算。演练里每轮 8 分钟时，合讲让 1 号有机会追问。若每轮花 12 分钟，能多排进来的变成了 4 号。验证只针对排队规则，实际用时需要现场观察。

## 67 · 划分体检

[87.96% 和 95.78%，哪个能代表新同学？](https://vince0120.github.io/campus-kit/split/?quiz=1) · [动图与清单](../guides/split.md) · [对照与复现](split-study.md)

[第六轮周榜](trending-2026-12-29-pm.md)的 [MLflow](https://github.com/mlflow/mlflow) 引出一个实验前的问题。数据分过了，训练和验证真的来自不同的人吗？[scikit-learn #12076](https://github.com/scikit-learn/scikit-learn/issues/12076) 还提到整组分开后某个类别可能只留在一边。工具可以沿多个编号追查间接重合，固定测试集，比较保留类别和减少移动两种方案。

在 [UCI HAR](https://doi.org/10.24432/C54S4K) 的训练分区内，固定 3,645 条测验记录和两组训练的类别数量。最近邻分类器见过同一人的其他片段时多答对 285 条。时间窗也可能重叠。这是一次具体对照。另用 7,352 行练习表检验划分方案，独立穷举 2,097,150 种非空分法。

## 68 · 录音补句

[十个周期用了几秒？听备份补一句](https://vince0120.github.io/campus-kit/mend/?listen=1) · [操作动图](../guides/mend.md) · [双麦克风验证](mend-study.md)

[周榜](trending-2026-12-29-pm.md)上的 [anarlog](https://github.com/fastrepl/anarlog) 讨论过文字暂停时不应保证恢复内容。结合[大学录课故障](https://iet.ucdavis.edu/faculty-checklist-successful-lecture-recordings)和[设备时钟差](https://github.com/SebsCubs/Audio-synchro)，这里选择两份已有录音的场景。以主录音为准，只从备份借用听过并确认的一小段。

[AMI](https://groups.inf.ed.ac.uk/ami/corpus/) 六场新会议对调主备后，36 处人工静音中有 33 处至少覆盖一半。12 个跳时和 12 个错配对照均未自动对齐。逐一导出后，选区外 33,059,840 个 16 位采样值全部保留。这些检查不判断一句话是否听清或是否该替换。

## 69 · 曲线直标

[谁漏测了两个小时？](https://vince0120.github.io/campus-kit/lines/) · [操作动图](../guides/lines.md) · [原始数据、布局与复现](lines-study.md)

[周榜](trending-2026-12-29-pm.md)中的 [MLflow](https://github.com/mlflow/mlflow/issues/12992) 用户曾提出多条曲线难以靠颜色分辨。[adjustText #182](https://github.com/Phlya/adjustText/issues/182) 还提到标签移动后引线交叉。这里把名字放在线尾，同刻度分图保留缺测和早停，配合符号、黑白预览和数值表核对。

用 [UCI 北京十二站](https://doi.org/10.24432/C5RK5G) 1,461 天的数据检查两种图宽。浏览器逐一测量 34,934 个标签，右侧文字无重叠，引线无交叉。单栏的 1,461 张图全都需要增高。这个检查不涉及图内曲线之间的交叉。

## 70 · 通知对版

[两份作业谁提前交？](https://vince0120.github.io/campus-kit/notice/) · [逐条核对与附件](../guides/notice.md) · [真实修订与验证脚本](notice-study.md)

[周榜首位](trending-2026-12-29-pm.md)的 [Horizon #180](https://github.com/Thysrael/Horizon/issues/180) 提到只看摘要会丢掉关联线索。课程通知要同时关注两件事，哪几行说的是同一项作业，哪几处要求已经改了。[Data 8 的一次修订](https://github.com/data-8/fa26/commit/24f9177b0b2058de9c5421609b7e6bd96ecfefee)中两项任务的先后位置发生变化。[西安交大教务处](https://dean.xjtu.edu.cn/info/1093/9282.htm)也有更新附件的实例。

比较 15 组公开课程文件，逐行记录两版的 734 和 726 个非空行。单独按行计数，旧版独有 37 行，新版独有 29 行。工具列出 29 处修改和 8 行移除。行号配对由人核对，仍需查看实际发布的通知。

## 71 · 拷贝核对

[工具](https://vince0120.github.io/campus-kit/copycheck/) · [中英文示例](../guides/copycheck.md) · [测试数据与复现](copycheck-study.md)

从 [3FS 的周榜记录](trending-2026-12-29-pm.md) 回到机房里常见的交接问题。用相对路径核对文件，再用未分配的内容逐份找回移动项。15,376 对小文件夹中有 561 对读数完整、内容份数足够，却缺原路径或同路径内容不同。真实两个 CampusKit 发布目录对照出 67 份原路径一致、3 份改变、1 份缺失，补拷包只带走那 1 份。[对照脚本](../scripts/check-copycheck-releases.cjs)

## 72 · 后排试读

[试读时刻表](https://vince0120.github.io/campus-kit/backrow/) · [操作演示](../guides/backrow.md) · [三份课件与复核脚本](backrow-study.md) · [晚间榜单](trending-2026-12-29-night.md)

[课堂投影反馈](https://github.com/lukasSchweiger/data-to-service/issues/5)提到图表标记、表格和页脚在教室后排可能太小。用标尺换算观看角度，按个人参考线找文字段，框选讲解细节。179 页公开课件中 172 页有可测文字，其余 7 页单列人工检查。两套解析器对宽屏条件下的逐页候选标记一致。使用者需到实际场地确认。

## 73 · 解题接龙

[从校园早八开始](https://vince0120.github.io/campus-kit/loop/) · [课堂用法](../guides/loop.md) · [46,230 种卡顶排列与打印核查](loop-study.md)

六张卡、六个不同答案，贴错两条就可能走成两个小圈。对 3–8 站所有排列做独立广度优先搜索，最少交换次数逐一吻合。另从 32 个 PDF 里读回 112 个题卡二维码，检查内置邀请图的 96 种渲染结果。纸面打印和真实相机表现要另试。

## 74 · 引文回查

[对照 18 和 1.8 分钟](https://vince0120.github.io/campus-kit/quote/) · [上手指南](../guides/quote.md) · [公开文献测试与复现](quote-study.md)

同一句话在另一份文件里出现，另一句话省去了否定词。逐条核对手稿里的直接引文、数字、文献代号和页码。5 篇论文 79 页共 805 个构造案例，798 个在目标页找到候选，包含相似片段。另有 7 个未定位。原文、页脚和上下文需要人工复核。

## 75 · 仓库查链

[找出课程项目中的六处问题](https://vince0120.github.io/campus-kit/shelf/) · [四处可改，两处需补](../guides/shelf.md) · [公开仓库与对照方法](shelf-study.md)

打开文件夹或 ZIP，按文档所在目录检查截图、数据文件和章节。可对照 Git 索引清单，导出单份 Markdown 修改稿。12 份 README 的 1,483 处地址与 226 个非空锚点分批和 GitHub 渲染结果对照。在 4 个真实 ZIP 中离线检查，复现了课程评语提到的四处缺图。

## 76 · 双打叫场

[试排两块场地](https://vince0120.github.io/campus-kit/rally/) · [看 03、04 号如何上场](../guides/rally.md) · [来源、规则与复现](rally-study.md)

每块场地独立完场。严格排队只调整前四人的搭配，多换搭档允许在前六位中选人，继续排队的球友至多被越过一次。独立枚举核对了 4,096 组输入的 36,864 种候选顺序。每种规则用相同的 512 组模拟场地时刻表比较了重复搭档、排队后移与实际等候的取舍。
