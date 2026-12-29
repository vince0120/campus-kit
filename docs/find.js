'use strict';
// Local suggestions for queries that have no literal match. Rules have a
// plain-language label, distinctive phrases, and independent clues. Require
// one distinctive phrase or several clues. Never put the query in a link.
const CampusFind=(()=>{
 const scenarios={
  rally:['安排双打上场次序，记录搭档和候场时间','Rotate doubles teams as courts open',
    '双打叫场|羽毛球|羽球|换搭档|球场轮换|双打排场|双打轮换|羽协|羽社|双打轮转|排球局|双打搭档|多块场地|羽球社|网球双打|约球排队|几块场地|badminton|doubles queue|doubles rotation|rotate partners|pickleball|doubles pairings|doubles pair|court rotation|court time',
    '打球|双打|球场|球友|球局|球馆|场地|打完|队友|组队|上场|搭档|等场|空场|乒乓球|网球|doubles|court|courts|partner|players|rackets',
    '上场|安排|场次|轮换|排队|计时|谁上|空场|下一场|几场|公平|候场|等场|重复|搭档|组队|对手|比分|rotation|pair|play|queue|repeat|score|who|sit out|bench|turns|fair|team|waiting|rotate'],
  shelf:['检查 README 中缺失的图片、路径和章节','Find missing README images, paths and headings',
    '仓库查链|readme|md 链接|markdown 链接|项目缺图|仓库缺图|说明文档缺图|git 清单|git ls-files|github 截图|github 图片|相对路径|大小写不对|章节链接|repo links|missing screenshots|broken image paths|markdown links|untracked file|github readme|link to a heading',
    '仓库|github|开源|git|课程项目|项目说明|说明文档|markdown|目录锚点|repo|repository|capstone',
    '图片|缺图|截图|链接|大小写|地址|打不开|路径|断链|跳转|找不到|空格|文件名|检查|章节|链接失效|附件|漏交|锚点|missing|case|broken|paths|image|anchor|links|screenshot|file|submission|appendix'],
  quote:['对照文献原文、页码和省略内容','Check quoted wording, numbers and source pages',
    '引文回查|直接引语|逐字核对|原文出处|核对原句|引文页码|引号里的|引文原文|查引文|核实引文|查证引文|引文中的|省略号|direct quote|direct quotation|quote check|verify a quote|check a quote|verify quotes|quoted passage|page of a quote|omitted text',
    '引文|原句|引语|原话|引用的|引用了|引用原文|这句话|quotation|quoted|quote|quotes|quotations',
    '哪一页|原文|哪篇|哪份|出处|省略|逐字|页码|是否准确|写错|查证|核实|说过|数字|一样|来源|source|wording|paper|pages|page|pdf|reliable|verify|accurate|verbatim|number|omitted|ellipsis'],
  loop:['用答案串起下一站，打印一圈题卡','Follow answers around a loop of printable cards',
    '解题接龙|答题接龙|答案条|一圈题卡|接龙题|题卡接力|校园早八|loop cards|question loop|quiz loop|scavenger hunt|answer strips|math loop|loop of cards',
    '课堂|小组|班级|分组|练习|答题|题卡|环节|教室|同学|class|exercise|worksheet|quiz|card|activity|answer',
    '接龙|串起来|绕圈|站点|分站|每站|下一站|寻宝|走一圈|找错卡|走一遍|loop|stations|next stop|chain|hunt'],
  backrow:['按座位距离试读，放大课件上的细节','Try the last seat and enlarge slide details',
    '后排试读|后排看|投影太小|投影看不清|最后一排|投影字号|课件字号|幻灯片字|后排能|讲解页|back row|back of the room|last row|projector readability|projected slides|slide readability',
    '投影|幻灯片|课件|ppt|答辩|汇报|后排|大屏幕|投屏|projector|projected|slides|slide|presentation|projecting',
    '字号|图例|字太小|看不清|看得清|能看清|试读|可读|放大|后面|坐多远|座位|distance|seat|font|readable|legible|too small|can read|see the labels|zoom'],
  copycheck:['核对文件夹和清单，找出漏拷的路径','Check a folder or manifest for missing copies',
    '拷贝核对|对比文件夹|两个文件夹|文件夹比对|拷齐|拷全|漏拷|补拷|sha256sum|copy check|check my backup|compare folders|verify transfer|missing files|folder comparison|compare two folders',
    '拷贝|文件夹|备份|目录|u盘|移动硬盘|文件清单|复制|folder|folders|directory|directories|backup|usb|manifest|flash drive',
    '漏|齐全|有没有少|对比|核对|比较|校验|完整|少了|遗漏|复制|同步|查漏|漏掉|改名|changed|renamed|missing|verify|copied|different|complete|same|compare|checksum'],
  notice:['对比通知正文、链接和两份附件','Compare announcement text, link targets and files',
    '通知对版|两版通知|同名附件|通知改了|通知修改|附件更新|新旧通知|公告改动|更新通知|compare notices|announcement changes|notice diff|same name files|same filename',
    '通知|公告|附件|报名表|模板|原文|announcements|announcement|notice|notices|attachment|attachments',
    '新版|对比|改动|变化|比较|内容相同|同名|更新|差异|重发|修改|一样|改过|换了|changed|new version|compare|different|diff|revised|identical|updated|same name'],
  lines:['在线尾排标签，查缺测，预览黑白打印','Label lines directly and preview them in black ink',
    '曲线直标|末端标注|末尾标注|线尾标签|曲线的名字|图例挤|线条分不清|折线标签|折线末端|direct labels|label my lines|line labels|label lines|end labels|grayscale chart',
    '曲线|折线|图例|论文图|多条线|线型|图表|线条|折线图|lines|plot|legend|graph|chart|curves|series',
    '标注|名字|线尾|挤|分不清|黑白|灰度|区分|打印|分图|重叠|label|black and white|tell apart|grayscale|overlap|distinguish|line style'],
  mend:['对齐两份录音，试听备份再补回缺句','Align two recordings and patch a missing sentence',
    '录音补句|备份录音|录音断了|缺了一句|录音突然没声|两份录音|两段录音对齐|录音缺了|漏录|录音掉音|双轨录音|lecture patch|audio dropout|backup recording|sync two recordings|align two recordings|patch a recording|sound cut out',
    '录课|声音|课堂录音|录音|麦克风|声轨|音频|audio|recording|microphone|lecture|recordings',
    '断掉|没声|缺一段|备份|补上|对齐两|断了|缺失|另一份|两路|听不见|missing sentence|dropout|fill gap|backup|second copy|cuts out|restore sound'],
  split:['按来源检查训练与验证重合，固定测试集','Trace shared sources in a train and validation split',
    '划分体检|数据泄漏|数据泄露|数据集划分|训练集和验证集|训练验证划分|训练集验证集|同源泄漏|按人分组|训练测试划分|train test split|train val split|groupkfold|data leakage|dataset split|split dataset|train validation split|holdout set|training and validation sets|subject leakage',
    '样本|抽帧|数据集|机器学习|训练集|验证集|受试者|参与者|dataset|sample|train|validation|training|holdout|subjects',
    '验证|分层|划分|泄漏|同源|重合|训练|切分|拆分|分组|split|overlap|leak|stratify|leakage|groups|stratified|partition|shared|same'],
  hours:['保留暂离顺序，比较结束前能问几轮','Hold a place in an office hours queue and compare waits',
    '答疑候场|助教答疑|答疑排队|排队答疑|答疑取号|排队叫号|暂离保号|同题合讲|课后答疑|office hours|ta queue|help queue|ticket queue|help desk queue|queue for help',
    '助教|答疑|提问|问题|排队|office|ta|tickets|waiting|queue|tutoring',
    '等候|排队|轮到|叫号|暂离|回来|追问|合讲|保号|回队|取号|waiting|line|queue|wait|return|group|hold|turn'],
  duplex:['把正反面扫描件配成对，检查漏扫和重复','Match scanned fronts and backs and rescan a missing side',
    '配页核对|漏扫|补扫|单面扫描仪|双面扫描|扫描双面|正反面分开|先扫正面|交错合并|扫描背面|漏掉背面|背面倒序|重复扫描|duplex scan|duplex scanning|scanned fronts|backs separately|fronts and backs|interleave scans|interleave pdf|missing scan|one sided scanner|single sided scanner|scan both sides',
    '扫描件|扫描仪|两摞|正面|背面|反面|scan|scanned|scanner|fronts|backs|stacks',
    '配对|交错|倒序|漏掉|错位|反转|配页|缺一页|missing|interleave|reverse|duplicate|skipped|rescan'],
  meter:['按入住日期和余额分摊宿舍电费','Split prepaid electricity around a roommate change',
    '宿舍电费|电账|寝室电费|空调费|电费分摊|分摊电费|预付电费|电费余额|剩余电费|交电费|分电费|退电费|电费退款|电表余额|电表读数|electricity bill|power bill|prepaid power|prepaid electricity|electricity credit|split electricity|dorm power|top-ups',
    '寝室|宿舍|室友|换宿|退宿|搬走|合租|用电|电费|kwh|dorm|flatmates|roommate|roommates|electricity',
    '空调|照明|充值|退费|分摊|电费|电表|余额|抄表|top up|split|utilities|meter|balance|credit|refund'],
  swing:['核对单摆周期和传感器波形','Check pendulum periods and sensor traces',
    '单摆周期|单摆实验|摆动周期|半周期|物理摆|简谐运动|陀螺仪|摆球|phyphox|pendulum|gyroscope|swing period|oscillation period',
    '摆动|摆角|振动|角速度|传感器|加速度计|振子|单摆|oscillations|swing|accelerometer|sensor',
    '周期|间隔|频率|过零|曲线|波峰|峰值|角度|频谱|对照|csv|记录|波形|period|frequency|time|peaks|cycles|data|samples'],
  flow:['检查双栏简历的文字顺序','Trace the reading order of a résumé',
    '简历读序|读序|阅读顺序|双栏简历|复制简历|简历解析|简历复制|简历排版|文字串栏|两栏串行|网申回填|简历顺序|resume parsing|resume pdf|cv parser|résumé order|resume order|reading order|mix columns|two column cv|resume columns|ATS',
    '简历|PDF|双栏|分栏|两栏|校招|网申|resume|résumé|cv|columns|ats',
    '文字|提取|错位|复制|粘贴|顺序|混在一起|混乱|跳栏|回填|检查|串栏|order|paste|extract|mixed|layout|copy|read|parse|scrambled'],
  apply:['核对实习邮件对应的岗位，记录进度','Match a reply to an internship application',
    '实习回信|实习投递|投递进度|求职进度|校招进度|秋招进度|找实习|投了两个岗位|招聘邮件|求职邮件|面试邀请|拒信|岗位回信|申请编号|实习面试|实习申请|job application|internship application|interview invitation|track internship|recruiter email|job rejection|offer letter|job tracker|application inbox',
    '实习|校招|秋招|春招|应聘|求职|招聘|岗位|面试|笔试|offer|internship|recruiter|hiring|job|role',
    '投递|回信|邮件|哪份|哪个|编号|跟进|进度|通知|拒绝|申请|公司|回复|email|reply|applied|company|interview|invitation|follow up|track|status|application|rejection'],
  dorm:['画宿舍平面图，试走行李路线','Plan a dorm and test a suitcase route',
    '宿舍布局|摆家具|宿舍试摆|布置宿舍|寝室布局|寝室家具|家具摆放|摆放家具|宿舍平面图|试摆家具|行李箱能过|寝室摆放|房间布局|宿舍搬家|家具挡门|dorm layout|dorm room|furniture layout|arrange furniture|suitcase fit|door swing|room planner|furniture placement|move furniture',
    '宿舍|寝室|房间|床边|行李箱|衣柜|书桌|床架|furniture|wardrobe|suitcase|dorm|desk|bed',
    '搬|摆放|尺寸|通道|开门|留空|挡门|通过|挪|布局|door|fit|layout|clearance|aisle|move|arrange|across'],
  curve:['接起中断前后的训练曲线','Reconnect training logs after a restart',
    '续跑曲线|续跑日志|断点续训|续训|断点续跑|训练中断|训练日志|训练曲线|训练步数|恢复训练|模型重启|重启训练|tensorboard|tfevents|mlflow|trainer_state|training logs|training curve|training curves|resumed training|training resumed|restart training|resume from checkpoint',
    '训练|模型|实验|checkpoint|training|metrics|loss|accuracy|steps',
    '中断|重复|续跑|重启|接上|对齐|最高分|回退|restart|interrupted|resume|reset|overlap|duplicated|duplicate'],
  gutter:['检查打印件的装订边，试着补空白面','Check binding margins and add a blank verso',
    '装订边|装订线|装订预检|双面装订|装订留白|书脊留白|打印留白|内侧留白|论文打印|打印论文|毕业论文装订|打印边距|奇偶页|给封面留白|镜像页边距|binding margins|binding edge|margin for binding|gutter margin|add a blank page|start on a right page|print my thesis|mirrored margins|add gutter|thesis binding',
    '打印|双面|论文|封面|报告|pdf|装订|印刷|print|printing|cover|thesis|report|dissertation|duplex',
    '靠边|留白|页边距|补白|空白页|订住|正反面|反面|正面开始|错边|书脊|内侧|gutter|bind|binding|margin|margins|blank|verso|recto|spine'],
  rank:['按志愿试分课题和导师名额','Compare project assignments under shared limits',
    '选题分配|分配选题|选题志愿|选题试分|分配课题|课题分配|志愿分配|分配志愿|选导师|导师名额|毕业设计选题|项目志愿|按志愿分|project allocation|allocate projects|assign projects|project preferences|project assignment|project choices|supervisor capacity',
    '选题|课题|毕业设计|课程设计|导师|项目|project|projects|supervisor|supervisors|topics|thesis',
    '名额|按志愿|分配|顺位|分到|志愿表|候补|限额|ranked|preference|preferences|allocate|assign|capacity|quota|waitlist'],
  xref:['找回 Word 交叉引用丢失的书签','Restore missing Word cross-reference targets',
    '交叉引用|未找到引用源|找不到引用源|未定义书签|引用源不存在|修复书签|找回书签|文内链接|题注编号|cross references|cross reference|reference source not found|bookmark not defined|missing bookmarks|broken bookmark|pageref|noteref',
    'word|docx|题注|文档|报告|caption|captions|word document',
    '书签|引用源|图编号|表编号|图表编号|断了的链接|跳转|更新域|引用错|bookmark|bookmarks|internal links|field codes|update fields|broken links'],
  gap:['缩短录音停顿，查回原声时间','Skip long pauses while keeping the original clock',
    '缩短停顿|跳过停顿|剪掉停顿|跳过静音|去掉静音|跳过空白|去掉停顿|去掉空白段|剪掉空白|remove silence|skip silence|trim silence|skip pauses|shorten pauses|dead air',
    '录音|上课|听课|原声|精听|音频|听力|wav|mp3|m4a|recording|lecture|audio|podcast',
    '停顿|没声音的地方|静音|空白段|长空白|空白时间|缩短时长|安静的部分|原声时间|pause|pauses|silence|long gaps|silent parts|silent sections'],
  poster:['把大海报分到几张小纸上印','Print a poster across ordinary sheets',
    '海报分印|海报打印|打印海报|打印大图|拼接海报|海报拼接|海报分割|避开接缝|分块打印|分片打印|分割打印|分张打印|poster printing|tile a poster|print a poster|poster tiles|tiled printing|split a poster',
    '大图|大幅|海报|展板|展架|a0|a1|a2|poster|large drawing|large image|large page',
    '几张纸|多张|打印|分开印|重叠|接缝|a4|分成|分割|几张|裁切|print|sheets|pieces|tile|split|overlap|seams'],
  swap:['按完整志愿找换班搭档','Match linked requests for section swaps',
    '换班|互换班|换教学班|换实验班|对换课|班级互换|调班|换课搭档|section swap|swap sections|swap class|swap tutorial|switch tutorial|lab swap|swap lab|exchange sections',
    '班级|课程|实验课|实验班|教学班|习题课|课表|class|course|section|tutorial|lab',
    '换班|互换|对调|换到|一起换|调换|换课|换个班|swap|switch with|exchange with'],
  notes:['让讲者备注和课件一起进 Word','Place speaker notes beside slides in Word',
    '演讲者备注|讲者备注|课件备注|ppt备注|幻灯片备注|导出备注|演示文稿备注|speaker notes|presenter notes|powerpoint notes',
    '课件|ppt|pptx|幻灯片|讲稿|演示文稿|powerpoint|slide|deck',
    '备注|讲稿|演讲词|docx|word讲义|word文档|to word|in word|speaker note|presenter note'],
  duo:['配对两份字幕，跟读或听写','Pair two subtitle tracks for listening practice',
    '中英字幕|双语字幕|双字幕|两份字幕|两条字幕|两套字幕|字幕对读|字幕听写|字幕合并|dual subtitles|bilingual captions|dual captions|parallel captions|two subtitle|two captions',
    '字幕|srt|vtt|subtitle|caption',
    '双语|中英|两份|合并|两条|配对|听写|对读|跟读|分句|bilingual|merge|pair|combine|shadowing|dictation|dual|parallel'],
  stack:['把带图表格做成 Anki 卡包','Turn a table and pictures into an Anki deck',
    'anki|apkg|表格制卡|带图闪卡|做成闪卡|背单词卡|flashcard|flashcard deck',
    '表格|题库|错题|单词表|词表|配图|图片|csv|excel|tsv|spreadsheet|picture|vocabulary',
    '记忆卡|复习卡|背诵卡|做卡|制卡|闪卡|做成卡片|flashcard|study deck|study card'],
  mask:['遮住 PDF 高亮或图片标签再自测','Turn PDF highlights or covered image labels into a quiz',
    '遮住答案|遮挡自测|遮挡练习|高亮出题|遮挡卡|隐藏答案|image occlusion|hide answers|mask labels|quiz my highlights',
    '高亮|荧光笔|标注|划线|注释|标签|highlight|highlighted|annotation|label',
    '考考|复习|自测|抽背|背图|挡住|遮住|盖住|闪卡|填空|quiz|test|practice|cover|hide|recall|flashcard',
    'pdf|讲义|解剖图|笔记|示意图|人体图|diagram|anatomy|lecture notes'],
  meet:['找大家都有空的时间','Find a time everyone can meet',
    '都有空|共同空档|共同空闲|凑时间|约个时间|everyone free|common availability|freebusy',
    '组会|聚会|碰面|开会|约饭|meet|meeting|gather',
    '大伙|同学|组员|我们|小组|队友|团队|everyone|group|team|classmate|friend',
    '约时间|哪天|没课|有空|空闲|空档|时间段|availability|when|available|free time'],
  due:['把群通知里的日期存进日历','Save dates from a class message',
    '群通知|群公告|通知转日历|作业截止|班群消息|作业提醒|class message|deadline reminder',
    '班群|群里|通知|群消息|微信群|公告|message|notice|announcement|chat',
    '截止|ddl|提醒|日历|待办|延期|改期|deadline|reminder|calendar|due date|reschedule'],
  replay:['循环回听一段录音','Loop a recording or make a flashcard',
    '来回听|反复听|跟着读|重复听|循环播放|循环听|跟读|听写|挖空|听力练习|cloze|flashcard|dictation',
    '录音|听力|音频|字幕|听课|recording|audio|caption|lecture',
    '重听|重复|复读|闪卡|背诵|这一句|loop|repeat|replay|line by line'],
  bind:['把作业照片合成限大小的 PDF','Combine assignment photos into a smaller PDF',
    '图片转pdf|照片转pdf|作业拍照|作业照片|作业合并|作业压缩|photos to pdf|image to pdf',
    '手写|图片|拍照|作业图|照片|photo|picture|image',
    '压缩|压成|兆以内|太大|限大小|合成|合并|打包成|smaller|compress|combine|merge|size limit',
    'pdf|a4|交作业|上交|一份文件|submit'],
  rota:['排值日和宿舍轮班','Plan a cleaning or duty roster',
    '排值日|值日表|值班表|轮流打扫|宿舍卫生|倒垃圾|duty roster|duty rota|cleaning schedule',
    '宿舍|寝室|室友|轮流|轮到|轮班|舍友|dorm|roommate|shift|turn',
    '打扫|卫生|扫地|值班|值日|排班|换班|垃圾|clean|cleaning|duty|roster'],
  folio:['从多份讲义查词和页码','Search across PDFs for a keyword',
    '跨pdf|反查页码|跨文档|搜讲义|讲义搜索|search pdf|page index|keyword across',
    'pdf|讲义|课件|教材|文档|slide|lecture|document|handout',
    '查找|搜|关键词|关键字|页码|哪个文件|在哪一页|哪份|提到|哪一章|在哪页|哪个词|这个词|第几页|search|keyword|which page|find a term|mentioned'],
  collect:['按名单找出谁还没交','Check submissions against a roster',
    '谁没交|没交作业|没交齐|收齐|收作业|缺交|漏交|催交|submission check|missing submission',
    '作业|名单|学生|文件|班级|全班|收件|收上来|压缩包|roster|submission|student|classmate|file',
    '没交|未交|还没交|交了几|重复提交|交齐|重交|核对文件|漏了谁|没收到|漏掉的同学|not submitted|has not submitted|did not submit|still missing|who submitted'],
  share:['分摊费用，算清谁转给谁','Split expenses and settle balances',
    'aa制|分摊|垫钱|分账|转我多少|平摊|谁付谁|split bill|split expense|settle up|split cost',
    '聚餐|聚会|舍友|室友|宿舍|饭钱|旅行|拼单|团建|dinner|trip|roommate|friend|bill|expense',
    'AA|垫了|垫付|转给|欠谁|还我|分钱|均摊|怎么摊|摊钱|结算|owe|owes|split|share cost|settle'],
  views:['从三视图搭方块','Rebuild blocks from three views',
    '三视图|俯视图|正视图|侧视图|three views|orthographic',
    '正面|侧面|投影|俯视|侧视|主视|projection|front view|side view',
    '方块|积木|立方体|搭法|最少几|正方体|cube|block|solid'],
  plan:['按单双周和冲突选课','Compare course sections and avoid clashes',
    '抢课搭配|排选课|选课冲突|撞课|课程冲突|冲突选课|timetable clash|schedule clash|course conflict',
    '选课|单双周|课表|校区|课程|选修|section|course|class|timetable',
    '怎么选|排不开|冲突|跨校区|重叠|错开|组合|时间撞|clash|conflict|alternate|alternating|choose|travel time'],
  pitch:['彩排答辩，给发言人计时','Time speakers during a rehearsal',
    '答辩彩排|答辩计时|演讲计时|汇报计时|排练计时|speaker timer|presentation timer',
    '答辩|汇报|演讲|路演|上台|发言|presentation|talk|speaker|defense',
    '计时|超时|演练|练习|时间分配|彩排|换人|多久|排练|time|timer|rehearse|rehearsal|practice|handover'],
  motion:['逐帧测速度或加速度','Measure motion frame by frame',
    '小球运动|逐帧测|自由落体|抛物运动|运动轨迹|motion tracking|frame by frame',
    '视频|小球|轨迹|逐帧|物体|video|ball|frame|object',
    '加速度|速度|位置随时间|拟合运动|位移时间|velocity|acceleration|trajectory|speed'],
  cite:['核对正文引用和参考文献条目','Check citation keys and bibliography entries',
    '引用键|漏引|缺引用|孤立条目|缺失引用|citation key|bibliography key|undefined citation',
    '引用|引文|正文|参考文献|latex|bibtex|citation|reference',
    '找不到|缺少|缺的|对不上|没用|未用|未引用|未被引|核对|缺失|missing|unused|uncited|missing key|check|broken'],
  pair:['在相同种子或样本上比较实验','Compare runs on matched seeds or samples',
    '配对实验|实验对照|随机种子|配对比较|对照实验|paired experiment|random seed|paired run',
    '模型|实验|样本|model|sample|experiment',
    '种子|对照|配对|哪组更好|多次运行|seed|matched|paired|baseline|run'],
  review:['从考试日期倒排复习','Plan revision backwards from exams',
    '复习计划|安排复习|复习时间|复习排程|复习进度|考前规划|revision schedule|study plan|exam prep',
    '备考|复习|准备考试|revision|study|revise|prepare',
    '计划|安排|几天|不够|多久|倒排|期末|考试|exam|final|timetable|schedule|plan'],
  credits:['查毕业还缺哪些学分','Check credit requirements for graduation',
    '毕业学分|还差学分|学分够|分够毕业|学分还差|学分缺口|credit requirement|graduation credit',
    '学分|credit|elective',
    '毕业|够不够|缺多少|差多少|还差|模块|修满|graduate|graduation|enough|remaining|outstanding'],
  scrub:['检查位置标签和可见隐私','Remove photo location tags or mask details',
    '去定位|去除定位|照片隐私|去掉定位|照片经纬度|隐藏位置|打码|遮学号|exif|geotag|mask faces',
    '照片|图片|截图|图像|拍照|相片|photo|picture|image',
    '地理位置|位置信息|拍摄位置|定位|隐私|遮住|脱敏|gps|location|privacy|metadata|mask'],
  survey:['核对问卷反向题和信度','Check reversed items and reliability',
    '反向题|信度|反向计分|反向分|量表计分|克隆巴赫|cronbach|reverse score|reverse code',
    '问卷|量表|survey|questionnaire|likert',
    '得分|分数|计分|缺失|反向|统计|reverse|score|scoring|reliability|missing value'],
  grade:['算期末至少要考多少','Calculate the final score you need',
    '期末考几分|期末要考|考多少分|期末几分|能及格|才能过|及格线|grade needed|need on the final',
    '期末|平时分|总评|卷面|final|grade|test score',
    '考多少|多少分|考几分|及格|挂科|能过|够过|保底|目标分|加权|pass|required|need|target score|what score'],

  handout:['把多页课件拼到一张纸上','Arrange several slides on one printed sheet',
    '一纸多页|多页合一|一张纸印|讲义打印|双面打印|拼印|duplex|n up|double sided printing|per sheet',
    '讲义|课件|一张纸|幻灯片|pdf|slide|slides|handout|page',
    '双面|多合一|缩印|六页|四页|留白|节省纸|打印|装订|print|note space|on one page'],
  peer:['分配互评，避开同组同学','Assign reviewers outside each team',
    '作业互评|同伴互评|分配互评|分配评阅|互批|peer review|peer reviewer|peer assessment',
    '评阅|互评|作业|批作业|评审|评委|reviewer|peer|assessment',
    '分配|分派|避开|同组|本组|退出|补位|assign|reassign|outside|exclude|assigning'],
  bubble:['用配套答题卡拍照核分','Mark a printed practice sheet from a photo',
    '涂卡|答题卡|机读卡|选择题批改|阅卷|omr|answer sheet|bubble sheet',
    '练习|选择题|试卷|错题|multiple choice|quiz|practice test',
    '批改|核分|扫描|涂黑|判分|重做|grade|mark|scan|retry'],
  dedupe:['合并重复的文献条目','Find duplicate papers in several libraries',
    '文献去重|参考文献去重|合并文献|重复文献|重复论文|duplicate paper|duplicate reference|deduplicate paper',
    '文献|论文|参考书目|题录|数据库|条目|paper|bibliography|library|bibtex|reference|zotero|ris',
    '去重|去掉重复|重复项|有重复|重了|合并|duplicate|deduplicate|deduplication|merge|dedupe'],
  screen:['独立筛选摘要，再核对分歧','Screen abstracts and reconcile decisions',
    '筛摘要|筛选摘要|文献初筛|双人筛选|纳排标准|abstract screening|screen abstracts|systematic review',
    '题录|摘要|初筛|文献|纳入|abstract|paper|article',
    '两人|两个人|两位|双人|分歧|筛选|不一致|盲筛|disagreement|screen|screening|two reviewers|reconcile|inclusion'],
  vote:['让学生举纸卡投票','Run a classroom poll with printed cards',
    '纸卡投票|课堂投票|举牌投票|举卡|同伴教学|peer instruction|paper poll|class poll|card poll',
    '课堂|教室|学生|手机|纸卡|举牌|卡片|class|classroom|card|student',
    '投票|表决|答题|选项|回答|互动|投两次|poll|vote|voting|voter|polling'],
  uncertainty:['计算测量不确定度和共同误差','Propagate measurement uncertainty',
    '不确定度|误差传递|误差传播|合成误差|误差合成|a类误差|b类误差|measurement uncertainty|uncertainty propagation|shared errors',
    '误差|不确定性|精度|偏差|uncertainty|error',
    '实验|传播|测量|仪器|读数|游标卡尺|合成|测了|measurement|combine|reading|instrument|propagate|measured'],
  sync:['把字幕和录音重新对齐','Correct a subtitle offset or drift',
    '字幕校时|字幕对齐|字幕不同步|声音对不上|字幕慢|字幕快|subtitle drift|out of sync|retime subtitles',
    '字幕|时间轴|srt|vtt|subtitle|caption',
    '慢|快|同步|错位|延迟|延后|提前|漂移|滞后|对不|对齐|偏移|越来越|drift|offset|late|delay|early|fix|shift|sync|synchronize|retime|timing'],
  receipt:['把付款和发票逐笔配起来','Match payments and invoices',
    '报销|发票核对|合并开票|付款记录|报账|拆票|reimburse|reimbursement|expense report',
    '付款|支付|收据|账单|流水|转账|payment|purchase|expense|receipt',
    '发票|对账|小票|核对|凭证|invoice|matching|match|reconcile'],
  changes:['对比两版考表里的时间和考场','Compare rooms and times across exam schedules',
    '考场变更|换考场|考表更新|考表改|考表变化|考试改期|exam changes|exam room change',
    '考试|考场|考表|考务|考试安排|期末考|exam|examination|finals',
    '新旧|变化|换了|变动|调整|改了|更新|对比|有没有变|哪里变|比对|新版|提前了|改期|changed|moved|shifted|revised|updated|compare|change|moved room'],
  slots:['按双方空档排面试','Schedule interviews around availability',
    '招新面试|面试排期|面试安排|面试时间|面试时段|interview slot|interview schedule|schedule interview',
    '招新|面试|面谈|报名人|候选人|interview|applicant|interviewer',
    '排期|排时间|时段|安排|预约|改签|排班|分配|哪天|schedule|assign|availability|time slot|scheduling|reschedule'],
  board:['从另一张照片补回被挡的板书','Recover blocked writing from another board photo',
    '板书拼接|黑板被|黑板拼|白板被|合并板书|拼板书|板书照片|黑板照片|白板照片|挡住的字|merge board|board photo',
    '板书|黑板|白板|粉笔字|board|chalkboard|whiteboard|blackboard',
    '挡|遮|补|拼|合并|拼图|照片|对齐|blocked|obscured|hidden|overlap|align|photo|combine|recover|merge'],
  plot:['从图表中读坐标和误差棒','Read coordinates and error bars from a chart',
    '图上取数|曲线取数|提取曲线|图表取数|误差棒|曲线数字化|digitize a graph|plot digitizer|error bar',
    '图表|折线图|散点图|曲线|坐标图|柱状图|论文图|函数图|graph|plot|chart|figure|curve',
    '读数|读出|读点|取数|数据点|提取|坐标|数值|取点|coordinate|point|data point|value|extract|digitize|trace'],
  links:['批量制作和核对网址二维码','Make and check printable QR codes',
    '二维码|扫码卡|链接卡|网址转码|qr code|qrcode',
    '网址|链接|网页|网站|url|link|website',
    '扫码|批量制码|转码|制成码|投屏|批量生成|批量做|qr|batch|scan|printable'],
  mix:['轮换讨论组，减少重复搭档','Rotate groups and avoid repeat partners',
    '讨论换组|轮换分组|换组|换搭档|换同伴|每轮分组|重复搭档|rotate groups|round robin group|group rotation|social golfer',
    '分组|小组|同伴|搭档|队友|讨论组|partner|group|team|classmate',
    '每轮|轮换|重排|重复|几轮|换新|不重|轮次|round|rotate|rotating|rotation|repeating|repeat|reshuffle'],
  delta:['找出新版课件里改动的页','Find which slides changed in a new version',
    '课件更新|课件改|课件对比|对比课件|讲义变化|新版课件|课件版本|slide changes|compare slides|compare pdfs',
    '课件|讲义|幻灯片|pdf|幻灯|slide|handout|lecture note',
    '改了|改动|重印|变化|变了|不同|差别|差异|两版|修订|新旧|更新|新版|对比|两份|updated|revised|changed|change|version|difference|diff|compare|reprint'],
  audit:['核对课表和日历里漏掉的课','Check for missing classes in a calendar',
    '漏课|少了课|重复上课|课表查漏|日历缺课|课表核对|missing class|missing session|timetable audit',
    '周课表|课表|课程表|上课|课程|日历|timetable|schedule|calendar|class|course',
    '漏了|遗漏|漏掉|少了|重复导入|导错|对照|缺了|查漏|有没有漏|核对|不一致|miss|missed|missing|duplicate|audit|mismatch'],
  rooms:['比较课间去哪里自习更久','Find a study spot between classes',
    '空教室|找自习室|自习室|自习地点|自习教室|自习时间|自习多久|study room|study spot|empty classroom',
    '下节课|课间|教室|图书馆|安静|自习|classroom|library|room|next class|between class|where',
    '到哪|去哪|空闲|有空|有座|空着|能学|多学|找间|自习|学习|待多久|study|quiet|available|free room|study time'],
  cue:['用课件页找到录屏时间','Jump from a slide to its place in a recording',
    '录屏定位|视频定位|课件定位|录课时间|录屏时间|slide timestamp|slide in a video|locate a slide',
    '课件|讲义|投影片|这一页|第几页|幻灯片|pdf|slide|handout|page',
    '录屏|录像|录播|视频|回放|录课|第几分钟|第几秒|recording|video|timestamp|minute|timecode'],
  calibrate:['用标定曲线反算未知量','Calibrate a sensor and infer a new value',
    '校准曲线|标定曲线|传感器标定|拟合直线|标准曲线|逆预测|反算浓度|inverse prediction|calibration curve|calibrate sensor|linear fit',
    '传感器|电压|位移|标定|校准|标准液|吸光度|标准品|sensor|standard solution|absorbance|calibration',
    '反算|反推|标定|校准|拟合|回归|滞回|读数|测量值|回算|读取|估计|浓度|infer|prediction|predict|estimate|reading|regression|fit|calibrate|inverse'],
  grid:['把课表截图整理成日历','Convert a timetable screenshot to a calendar',
    '截图转课表|课表截图|课表图片|图片课表|截图课表|截图转日历|课程表截图|timetable screenshot|timetable image|photo of my timetable|schedule screenshot',
    '课表|课程表|我的课程|上课时间表|timetable|class schedule|course schedule',
    '截图|图片|照片|作息|截图里|screenshot|photo|image|picture',
    '导入|日历|ics|import|calendar|reminder'],
  ocr:['在扫描图片和 PDF 里搜字','Search text in scans and images',
    'ocr|照片转文字|图片转文字|识别图片文字|提取图片文字|扫描件搜|扫描版搜|双层pdf|搜索扫描|搜扫描|文字层|searchable pdf|extract text from a scan|text recognition|image to text',
    '扫描|影印|拍照|拍的|照片|图片|印刷|scan|scanned|picture|photo|image|image only',
    '复制文字|搜不到|查不到|选中文字|摘录|识字|识别|提取文字|查字|文字|文本|关键字|关键词|搜字|选不了字|搜|查找|copy text|select text|find a word|find text|keywords|extract text|search'],
  spread:['把合扫的书页拆成手机单页','Read a two-page scan one page at a time',
    '拆双页|跨页拆|扫描书拆|两页合扫|分割书脊|book spread|two page scan|double page scan|split spreads',
    '扫描版|扫描本|扫描件|电子书|扫描书|课本|教材|古籍|pdf|scanned|scan|book|textbook',
    '左右拆|一分为二|单页|劈开|拆开|切成两|拆成两|从中间|书脊|一张两页|一页一页|single page|separate pages|split in half|gutter|two pages|one page at a time'],
  circuit:['给实验小组排工位轮转表','Rotate lab teams through stations',
    '实验轮转|实验转站|实验室轮换|实验轮换|实验台分组|工位轮换|实验排班|分组轮转|lab rotation|rotate teams|station rotation|lab circuit',
    '仪器|实验台|实验课|实验室|工位|实验组|分组实验|lab|station|equipment|rig|apparatus',
    '轮流|轮换|轮转|每组|分组|每一组|转站|换组|每轮|排班|排期|轮着|rotate|rotation|every team|time slots|teams|each group|take turns'],
  fit:['看 STL 斜着摆能否放下','Check whether an STL fits diagonally',
    '送印试摆|3D打印平台|模型斜放|STL 尺寸|STL 旋转|print bed|printer bed|rotate STL|build plate|STL viewer',
    '模型|3D打印|三维打印|创客空间|STL|3d printer|makerspace|mesh',
    '斜放|底面|旋转|平台|打印机|开边|网格|单位|留边|放得下|放不下|多大|fit|size|dimension|rotate|diagonal|open edges|units|too big'],
  notebook:['检查 Jupyter 作业并按目录打包','Check notebook inputs and prepare a ZIP',
    '重跑包|作业重跑|ipynb 打包|jupyter 作业|notebook pack|notebook inputs|jupyter submission',
    'jupyter|python|ipynb|notebook|笔记本代码|代码作业',
    '重跑|复现|找不到|打不开|缺文件|路径|数据集|附件|压缩包|打包|运行顺序|漏交|zip|input|path|submission|file not found|restart kernel|bundle|rerun|run all|missing file'],
  deck:['检查 PPTX 外链并补齐本机素材','Check a PPTX and embed linked media',
    '换机检查|答辩换电脑|幻灯片换机|视频断链|ppt播放不了|linked media|pptx links|deck check',
    'ppt|pptx|幻灯片|答辩|演示文稿|演示稿|投影电脑|powerpoint|presentation|slide|slideshow|deck',
    '换电脑|换机|打不开|放不了|播不了|播放不了|外链|素材|链接失效|嵌入|隐藏页|字体|断链|试播|本机|教室电脑|linked|embed|another computer|broken link|missing video|playback|classroom computer|font'],
  shuttle:['算出赶校车最晚几点出门','Check the latest start for a campus shuttle',
    '错过校车|错过班车|赶校车|赶班车|校车换乘|跨区班车|最晚出门|校园巴士|missed shuttle|missed the bus|shuttle schedule|campus bus',
    '校车|班车|巴士|接驳车|摆渡车|跨校区|公交|shuttle|bus|campus ride',
    '出门|出发|几点|晚到|晚点|赶上|赶得上|换乘|迟到|误车|末班|转车|下节|早八|错过|多久|最晚|跨区|班次|transfer|connection|late|leave|latest|miss|catch|depart|departure|delay|time'],
  burst:['并排挑连拍，收集同学的选择','Compare similar photos and collect picks',
    '连拍|选片|挑相片|挑照片|照片筛选|照片投票|底片小样|contact sheet|photo culling|burst photo',
    '照片|相片|活动照|多张|摄影|拍照|合照|photo|picture|shot|frame|burst',
    '挑选|筛选|对比|哪张|挑清楚|最清晰|好看|选出|并排|选一|清楚的|放大看|pick|sharpest|choose|side by side|select|cull|best shot']
 };

 // Keep Latin words separate even when they touch Chinese text. This also
 // avoids matching "class" in "classification" and "plot" in "subplot".
 function normalize(text){
   return text.normalize('NFKC').toLowerCase()
     .replace(/[^a-z0-9\p{Script=Han}]+/gu,' ')
     .replace(/[a-z0-9]+/g,w=>{
       if(w.length>4){
         if(w.endsWith('ies'))w=w.slice(0,-3)+'y';
         else if(/(?:ss|sh|ch|x)es$/.test(w))w=w.slice(0,-2);
         else if(!/(?:ss|us|is)$/.test(w)&&w.endsWith('s'))w=w.slice(0,-1);
       }
       return ' '+w+' ';
     }).trim().replace(/\s+/g,' ');
 }
 const phrases=list=>list.split('|').map(normalize).map(words=>({
   key:(/^[a-z0-9]/.test(words)?' ':'')+words+(/[a-z0-9]$/.test(words)?' ':''),
   length:words.length
 })).sort((a,b)=>b.length-a.length);
 const rules=Object.entries(scenarios).map(([slug,[zh,en,...list]])=>({
   slug,labels:[zh,en],groups:list.map(phrases)
 }));
 // Avoid suggestions for common requests that the tools cannot carry out.
 const unsupported=phrases('代写|抢课脚本|抢座|订座|预约教室|预订教室|借教室|订教室|订自习室|预约座位|选座|预约图书馆|查重率|论文查重|自动翻译|翻译|生成字幕|去水印|移除水印|去掉水印|gpa|绩点|plagiarism|translate|translation|transcribe|transcription|book a room|reserve a room|reserve a seat|book a study room|remove watermark');
 function match(keys,q,used=[]){
   for(const {key,length} of keys){
     let i=q.indexOf(key);
     if(i<0)continue;
     const a=i+Number(key.startsWith(' ')),b=a+length;
     if(!used.some(([start,end])=>start<b&&end>a))return [a,b];
   }
 }
 function suggest(query,scope){
   if(typeof query!=='string'||query.length>256)return [];
   const q=' '+normalize(query)+' ';
   if(q.trim().length<2||match(unsupported,q))return [];
   if(/购票|订票|抢票|买票|买车票|预约校车|校车预约|实时位置|\b(?:tickets?|book a bus|reserve a shuttle|live tracking)\b/.test(q))return [];
   if(/(?:预约|预定|预订|租借).{0,10}(?:图书馆|自习|教室|座位)/.test(q))return [];
   if(/手写|板书|白板|黑板|录音|录像|音频|视频|语音|\b(?:handwrit\w*|(?:black|white|chalk)?board|audio|video|recording)\b/.test(q)&&
      /(?:识别|提取|转).{0,14}(?:文字|文本)|ocr|\b(?:extract text|recognize text|to text|read handwriting)\b/.test(q))return [];
   const ranked=[];
   for(const {slug,labels,groups} of rules){
     if(scope&&!scope.has(slug))continue;
     // This book works from the occupant's entries. It cannot access an
     // account or pay a bill on the school's website.
     if(slug==='meter'&&/(?:查(?:询|看|一下)?|代缴|在线缴|帮我交|自动交|自动充|充值入口|监控|实时).{0,8}(?:电费|余额|电表|用电)|(?:电费|电表|余额).{0,4}(?:查询|充值入口|监控|实时)|\b(?:look up|pay my|pay our|monitor|live balance|current balance|automatically pay)\b/.test(q)&&
        !/(?:分摊|怎么分|平分|核对|对账|split|divide)/.test(q))continue;
     const phrase=match(groups[0],q),clues=[];
     for(const list of groups.slice(1)){
       const span=match(list,q,clues);
       if(span)clues.push(span);
     }
     if(!phrase&&clues.length<2)continue;
     if(slug==='grid'&&!phrase&&(!match(groups[1],q)||!match(groups[2],q)))continue;
     if(slug==='mask'&&!phrase&&(!match(groups[1],q)||!match(groups[2],q)))continue;
     // Binder accepts images. It cannot compress a PDF already on disk.
     if(slug==='bind'&&!phrase){
       if(!match(groups[1],q))continue;
       if(/板书|黑板|白板|\b(?:black|white|chalk)?board\b/.test(q)&&!match(groups[3],q))continue;
     }
     const width=span=>span[1]-span[0];
     // Three independent details (such as photos + combine + PDF) are
     // more specific than a single phrase like "blackboard photos".
     // A scan needs a text layer before the regular PDF indexer can help.
     const score=(slug==='ocr'&&clues.length===2?3:0)+(phrase?6:0)+clues.length*2+(clues.length>=3?5:0)+
       Math.min(12,Math.max(phrase?width(phrase):0,clues.reduce((s,c)=>s+width(c),0)))/12;
     ranked.push({slug,labels,score});
   }
   ranked.sort((a,b)=>b.score-a.score);
   return ranked.filter(r=>ranked[0].score-r.score<=2.5).slice(0,3);
 }
 return {suggest,slugs:rules.map(r=>r.slug)};
})();
if(typeof module!=='undefined')module.exports=CampusFind;
