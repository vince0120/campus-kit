'use strict';
// Deliberately phrased differently from the tool names. These are curated
// regression scenarios, not user logs or a representative accuracy sample.
const questions={
 circuit:['物理实验课每组都要轮流用一遍仪器','How can each group visit all the lab stations?'],
 fit:['我的模型放不下打印机平台怎么办','Will my STL fit if I turn it diagonally?'],
 meet:['我们几个哪天都有空开会','When can the entire team meet?'],
 due:['把群里说的作业截止日期加进日历','Put deadlines from a class message on my calendar'],
 replay:['上课录音里那句话想来回听','Loop one line of the lecture recording'],
 bind:['把几张手写作业压成两兆以内的 PDF','Put homework photos into a smaller PDF'],
 rota:['这周宿舍谁该打扫卫生了','Whose turn is it to clean the dorm?'],
 folio:['好几份讲义里哪个文件讲过这个词','Find a keyword across my lecture PDFs'],
 collect:['全班还有谁没交作业','Which classmates have not submitted their files?'],
 share:['聚餐我先垫了钱每个人该转我多少','How much does each roommate owe after dinner?'],
 views:['给了正面和侧面能拼出几块积木','How many cubes fit the three projections?'],
 plan:['单双周的课怎么选才不撞课','Which sections can I take without timetable clashes?'],
 pitch:['小组答辩练习时怎么给每个同学计时','Time each speaker while we rehearse our presentation'],
 motion:['用视频逐帧测小球加速度','Measure an object’s velocity from video'],
 cite:['论文里引用了哪些找不到的条目','Find missing references in my LaTeX file'],
 pair:['不同随机种子的两组实验怎么配对比较','Compare two models using the same random seeds'],
 review:['离考试只有两周了怎么安排复习','Build a revision schedule before my exams'],
 credits:['我的毕业学分还差几分','Do I have enough credits to graduate?'],
 scrub:['发照片前怎么去掉地理位置','Remove location data from my photo'],
 survey:['问卷里面的反向题怎么计分','Reverse score questionnaire items'],
 grade:['平时分 82 期末得考多少才能过','What score do I need on the final to pass?'],
 handout:['一张纸想双面印六页课件','Print six slides per sheet with space for notes'],
 peer:['分配小组作业互评要避开本组','Assign peer reviewers outside their own team'],
 bubble:['打印答题卡做完拍照批改','Grade a multiple choice answer sheet with a photo'],
 dedupe:['几个数据库导出的文献怎么去掉重复','Deduplicate papers from several reference libraries'],
 screen:['两个人筛摘要意见不一致','Resolve disagreements between two abstract reviewers'],
 vote:['学生不带手机怎么在课堂上投票','Can a class vote using printed cards?'],
 uncertainty:['几次测量的误差要怎样传播','Propagate measurement uncertainty with shared errors'],
 sync:['字幕越到后面越慢','My subtitles drift out of sync'],
 receipt:['两笔付款对应同一张发票怎么报销','Match several payments to one invoice'],
 changes:['这版考试安排和昨天比换了哪些考场','Which exam rooms moved in the revised schedule?'],
 slots:['社团招新面试怎么安排时段','Schedule interviews for new club applicants'],
 board:['黑板被人挡住了有两张照片','Recover the part of a blackboard obscured in one photo'],
 plot:['论文的折线图能不能读出数据点','Extract the coordinates of points on a graph'],
 links:['把全班要用的网址批量做成二维码','Turn a list of links into QR codes'],
 mix:['课堂分组每轮尽量换新同伴','Rotate groups without repeating partners'],
 delta:['老师换了新版课件到底改了哪几页','What changed in the updated slides?'],
 audit:['导入日历后看看课表有没有漏课','Did my calendar import miss any classes?'],
 rooms:['下节课之前去哪间教室能多学会儿','Where can I study until my next class?'],
 cue:['这页课件在录屏第几分钟出现过','When did this slide appear in the lecture recording?'],
 calibrate:['传感器测出电压怎么反算位移','Infer displacement from sensor readings'],
 burst:['活动连拍拍了好多张怎么挑清楚的','Pick the sharpest frame from a burst'],
 notebook:['我的 Python 作业换电脑就找不到数据集','How do I bundle the input files for my Jupyter notebook?'],
 deck:['换电脑后答辩 PPT 里的视频放不了','How can I embed a linked video in my PowerPoint?'],
 shuttle:['校车晚点了还能赶上下一班吗','How late can I leave for the next campus shuttle?']
};

// Extra paraphrases and unsupported requests exposed gaps during development.
const outside=[
 '帮我申请助学金','怎么预约一间空教室','帮我在学校图书馆预约座位','查宿舍电费','打卡签到','预测期末考试题目',
 '识别照片中的板书文字','给上课录音自动生成字幕','可以把演讲稿翻译成法语吗','怎么把照片去水印','压缩现成的PDF到500KB',
 '我想看看这张照片的清晰度','查询五一放假安排','小组作业代写','帮我查找最近的论文','对比三家餐厅的价格',
 '屏幕共享功能怎么打开','帮我做分类模型','把这份PPT转为PDF','打印一张校园地图','GPA calculation','Locate my classroom',
 'Remove a watermark from my photo','Translate my lecture subtitles','Book a study room in the library','Help me buy a bus ticket',
 'I need to email my TA','Make a PDF editable','Extract text from my blackboard photo','Transcribe my lecture audio',
 'Solve a graph theory exercise','Find a plagiarism checker','Build a website for my club','Show me a classification report','What should I eat for dinner?'
];
const inside={
 meet:'组员都有哪几段时间没课',due:'把微信群里通知的 DDL 存起来',replay:'想听英语课某一段反复跟着读',
 bind:'拍的作业图太大交不了',rota:'室友轮流值日怎么公平一点',folio:'某个定义出自哪份课件',collect:'收上来一堆压缩包，找漏掉的同学',
 share:'宿舍聚会花的钱大家怎么摊',views:'Can you reconstruct cubes from side and front projections?',
 plan:'我想选的两门课程时间重叠了',pitch:'How can we practice slide handovers in a talk?',motion:'求视频中小球的运动速度',
 cite:'Is there any uncited BibTeX entry?',pair:'How to test two models with paired scores?',
 review:'期末来不及复习怎么办',credits:'查一下还缺多少选修课学分',scrub:'如何删掉手机拍照的定位',survey:'How do I reverse Likert responses?',
 grade:'想及格期末卷面至少要拿几分',handout:'打印讲义时旁边想空出笔记栏',
 peer:'小组互相评作业，有人临时退出了',bubble:'能不能给我做一张涂卡练习纸',dedupe:'How do I merge duplicate records in Zotero?',
 screen:'两位同学各自初筛论文，最后怎样核对',vote:'想用纸卡让大家回答课堂选择题',
 uncertainty:'How can I include common errors across lab measurements?',sync:'让 srt 延后两秒怎么弄',receipt:'一张发票要对好几笔支付',
 changes:'考务处重新发了期末表，想知道时间地点有没有变',slots:'安排一对一面试，已确认的别动',
 board:'老师挡着板书，能用其他角度的图补吗',plot:'Can I get the points from a plotted curve?',
 links:'怎么把很多个网页做成扫码卡',mix:'小组讨论换几轮让同学们都能认识',delta:'对比老师重发的两份 PDF 讲义',
 audit:'对照学校课程表检查 ICS 里缺了哪几节',rooms:'离上课还有一个半小时，哪里能安静自习',
 cue:'想按幻灯片找上课录像里的时间点',calibrate:'用标准液的吸光度估计未知浓度',burst:'社团合照哪张最清楚'
};
module.exports={questions,inside,outside};
