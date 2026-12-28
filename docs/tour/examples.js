'use strict';
const TourExamples=(()=>{
 const entries=[
  {
   slug:'board',shared:true,pair:[0,2],palette:'pine',
   labels:['板书接力','Board Merge'],short:['补回被挡的公式','Restore a formula'],
   title:['两张照片都有人挡，能拼全板书吗？','Can two blocked photos recover the formula?'],
   steps:[
     ['原图','Photo A','同学挡住了右侧的推导。对比照片 B，它恰好拍到了这段公式。','A classmate blocks the right side of photo A. Photo B happens to show that part of the board.'],
     ['看来源','Sources','框住人影，切到「来源」。蓝色这块来自照片 B，其他地方保留照片 A 的笔迹。','Mark the silhouette, then open Sources. Blue shows the patch from B. The rest comes from A.'],
     ['拼好后','Merged','积分结果 A = 2 又能看见了。如果两张都没拍到某一块，那一块会留白。','The integral evaluates to 2. A patch missing in both photos stays blank.']
   ],
   compare:['往左拖，看照片 B 补回被挡住的推导。点「看来源」，蓝色区域就是从 B 取回的部分。','Drag left to recover the hidden lines. Choose Sources to see the patch taken from photo B in blue.'],
   hint:['打开示例后先点「清空遮挡」，再框住人影。','Clear the sample masks and draw around the silhouette.']
  },
  {
   slug:'grid',palette:'peach',labels:['课表取格','Timetable Lens'],short:['截图变日历','Build a calendar'],
   title:['只有一张课表截图，怎么设上课提醒？','Set class reminders from one screenshot'],
   steps:[
     ['核对课块','Classes','这周有九次课。点第二个课块，对照原图检查线性代数的教室 A103。','Nine classes this week. Check the second card against the image. Algebra meets in A103.'],
     ['读取作息','Times','对着左侧时间栏核对每一节。第一节 08:00 开始，第二节 09:40 结束。','Compare each pair with the image. Period one starts at 08:00 and period two ends at 09:40.'],
     ['日期预览','Dates','核对周一和学校时区，提前 15 分钟提醒。导出 ICS 后，建议导入单独的课程日历。','Confirm the Monday date and campus time zone. Set a 15-minute reminder and export an ICS file for a separate calendar.']
   ],
   hint:['默认只导这一周。整学期要另外填写周次。','The default is one week. Set teaching weeks for a full term.']
  },
  {
   slug:'cue',shared:true,pair:[0,2],palette:'sky',labels:['课件定位','Slide Finder'],short:['定位讲课片段','Find a replay'],
   title:['同一页讲了两遍，哪次圈了波峰？','On which visit did the lecturer circle the peak?'],
   steps:[
     ['第一次','First visit','录屏到 00:05 时首次出现第 2 页。图里的波峰还没有红圈。','Slide 2 first appears at 00:05. There is no red circle around the peak.'],
     ['中间板书','Board','中间讲过下一页，还切到板书。这段没有匹配的课件页，单独留在时间线上。','After another slide, the recording cuts to the board. This stretch stays separate on the timeline.'],
     ['第二次','Revisit','第 2 页在 00:24 再次出现。点第二个时间戳播放，红圈就在左侧波峰上。','Slide 2 returns at 00:24. Play from the second timestamp to see the red circle on the first peak.']
   ],
   compare:['把分界线移到第一个波峰，看看两次讲解留下的差别。','Drag across the first peak to compare the two visits.'],
   hint:['示例是一段 36 秒的无声录屏。点第 2 页的 00:24。','Try 00:24 under slide 2 in the 36-second silent recording.']
  },
  {
   slug:'fit',pair:[0,2],palette:'slate',labels:['送印试摆','Bed Fit'],short:['不缩小也能放下','Fit at full size'],
   title:['246 毫米的零件，能放进 220 毫米的平台吗？','Can a 246 mm part fit on a 220 mm bed?'],
   steps:[
     ['平放','Straight','这把理线梳长 246 毫米。平台四周各留 5 毫米后，只剩 210 × 210 毫米可用。','The cable comb is 246 mm long. A 5 mm margin on each edge leaves a usable square of 210 × 210 mm.'],
     ['看俯视','Top view','俯视图里两头都越过了虚线。红色部分可以帮你检查越界的位置。','Both red ends cross the dashed boundary. The top view makes the overhang easy to check.'],
     ['转 45°','Turn 45°','转到 45° 后，长和宽各占约 200.8 毫米，两边都放得下，模型保持原尺寸。','At 45°, the footprint is about 200.8 × 200.8 mm. The comb fits at its original scale.']
   ],
   compare:['对比斜放前后的红色越界区。这里检查的是外形尺寸。','Compare the red ends with the diagonal placement. This checks dimensions.'],
   hint:['点「试摆到 45°」。送印前仍要在切片软件核对。','Try 45°. Check your slicer before printing.']
  },

  {
   slug:'views',hash:'#TV1-2-22-22-f',pair:[0,2],palette:'sky',labels:['三视练习台','Three-View Lab'],short:['同一题多种搭法','Same three views'],
   title:['正面、右面和上面都一样，方块数也一样吗？','Same three views. Same number of cubes?'],
   steps:[
     ['最少 6 块','Six cubes','从三个方向看，每一面都要填满 2 × 2 网格。在地面放满四块，上层沿对角线放两块。','Each view fills a 2 × 2 square. Start with four cubes on the floor. Put two more on opposite corners.'],
     ['换个搭法','Another six','把上层的两块换到另一条对角线。还是 6 块，三面轮廓完全相同。','Move the two top cubes to the other diagonal. The count stays at six and all three silhouettes match.'],
     ['最多 8 块','Eight cubes','补齐上层，变成 8 块，轮廓依旧相同。每列从地面连续堆起时，这道题一共有 7 种解。','Fill the top layer. Eight cubes still match the same views. There are seven solutions if every column starts on the floor.']
   ],
   compare:['拖动比较 6 块和 8 块的模型。缺少的两块从三个正投影里都看不出来。','Compare the six and eight cube models. None of the three views shows which cubes are missing.'],
   hint:['试试只用 7 块，再点「收录搭法」。','Find a seven-cube answer and save the arrangement.']
  },
  {
   slug:'burst',shared:true,pair:[1,2],palette:'peach',labels:['活动选片','Burst Desk'],short:['同一处比清晰度','Compare details'],
   title:['两张活动照很像，哪张适合做封面？','Which festival shot would you put on the cover?'],
   steps:[
     ['看全图','Full view','缩略图上两只风筝都很清楚。拿风筝中间的数字当作比较点。','Both kites look sharp in the thumbnails. Compare the number at the center of the kite.'],
     ['放大 A','Zoom A','对齐同一处，放大到 100%。A 图能看出 07，周围的小字已经模糊了。','Match the detail at 100%. In A you can make out 07, but the smaller lettering is blurry.'],
     ['放大 B','Zoom B','B 图里的 KITE CLUB 和 2026 都很清楚。把 B 放进入选清单，两张原图都会保留。','KITE CLUB and 2026 are readable in B. Shortlist B and keep both original files.']
   ],
   compare:['拖过 07 外圈的小字，比较两张连拍的清晰度。','Slide across the lettering around 07 to compare the two shots.'],
   hint:['打开后点「对齐细节」，拖一边，两张图同步移动。','Match the detail and pan one side. Both images move together.']
  },
  {
   slug:'spread',pair:[0,1],palette:'pine',labels:['分开读','Spread Reader'],short:['分开双页扫描','Split a spread'],
   title:['课本两页合扫，怎么让手机一次只翻一页？','How can a phone show one scanned page at a time?'],
   steps:[
     ['正中间','Midpoint','地形学笔记的装订缝偏右。按正中间切，左页的边缘会滑到右页。','The binding of these field notes sits right of center. Splitting at the midpoint leaves part of the left page on the right.'],
     ['沿书脊','At the spine','切换到建议位置，分割线就移到了装订缝。可以再拖动微调。','Use the suggested split at the spine. Drag the line to fine-tune it.'],
     ['保留全景','Panorama','中间两张各拆成两页，封面和山脉全景各留一整页。四张扫描图共得到六页。','Split the two middle spreads. Keep the cover and the mountain panorama whole. Four scans become six pages.']
   ],
   compare:['在图中央拖动，检查分割线和真正书脊之间的距离。','Compare the middle of the picture with the actual spine.'],
   hint:['拿第二张试「正中间」和「建议位置」。','Try the midpoint and suggested split on scan 2.']
  },
  {
   slug:'ocr',pair:[0,2],palette:'slate',labels:['扫页找词','Scan Finder'],short:['搜扫描讲义','Search a scan'],
   title:['讲义明明写着「凸透镜」，为什么搜不到？','Why does search miss the word on the page?'],
   steps:[
     ['原图','Source','在光学讲义里搜「焦距」能找到结果。但第一行里「凸透镜」的第一个字读错了。','Search finds 焦距 (focal length). On the first line, OCR misreads the first character of 凸透镜 (convex lens).'],
     ['核对一行','Check a line','放大第一行，能看出原图是「凸」，识别成了「号」。这行只用中文重读，再对照原图确认。','Compare the enlarged line with the text. OCR reads 凸 as 号. Reread this line in Chinese and check the suggestion.'],
     ['再搜索','Search again','现在能在第一行定位到「凸透镜」。可以带页码摘录，也可以导出带文字层的 PDF。','The search for 凸透镜 now lands on the first line. Export notes with page numbers or a searchable PDF.']
   ],
   compare:['拖过讲义里的标记。修正文字层后，原图仍完整保留。','Compare the highlighted lines. Correcting the text keeps the entire original image.'],
   hint:['点击待核行试试。不同设备的识别结果会有差异。','Open a flagged line. OCR results can vary by device.']
  },
  {
   slug:'mask',pair:[0,1],palette:'pine',labels:['遮住再想','Recall Sheet'],short:['遮住图注自测','Quiz a diagram'],
   title:['图里的 1 号框，遮住了哪一个结构？','Which part of the neuron is under box 1?'],
   steps:[
     ['遮住图注','Hide labels','先看图左边伸出的分枝。想起结构名称了吗？其余四处也盖住了。','Look at the short branches on the left. Can you name them while all five labels are covered?'],
     ['揭开一处','Reveal one','1 号框下是树突。其他答案继续遮着，可以把这题留到下一轮重练。','The label reads dendrites. The other four answers stay hidden. Mark this prompt for another round.'],
     ['跨行高亮','Two lines','第 2 页的答案占两行。因为来自同一条高亮，可以一次揭开两行。','The final answer on page 2 spans two lines. One highlight keeps both lines in the same prompt.']
   ],
   compare:['拖过左上角的绿色标签，核对刚才的猜测。','Slide over the green label at the top left to check your guess.'],
   hint:['打开后点「揭开答案」，再试「没记住」。','Reveal the answer and try Again.']
  },
  {
   slug:'stack',palette:'sky',labels:['口袋卡包','Flashcard Pack'],short:['做带图闪卡','Picture flashcards'],
   title:['两个波峰之间有多远？','What does the distance between two adjacent crests tell us?'],
   steps:[
     ['看图','Front','这张物理题卡的正面只给问题和波形。看橙色箭头，在翻面前先想一想。','Read the graph on the card. What quantity is the orange arrow marking?'],
     ['翻面','Back','沿横轴量相邻两个波峰的距离，得到波长 λ。答案面多了一张标注图。','The horizontal distance between adjacent peaks is the wavelength λ. The answer includes a labeled diagram.'],
     ['换道题','New card','第三张问竖直距离。你能看出振幅 A 和波长 λ 的区别吗？示例里的 6 张卡和 4 张图可以一起导入 Anki。','Card 3 asks about amplitude A. See how the vertical arrow differs from the wavelength. All six cards and four pictures can travel together to Anki.']
   ],
   hint:['打开后翻面，选第 3 张再试。','Reveal the answer, then try the third card.']
  },
  {
   slug:'duo',palette:'slate',labels:['双语对读','Parallel Captions'],short:['对照字幕听写','Practice captions'],
   title:['两份字幕行数不同，怎么逐句听写？','How do you practice when subtitles split a sentence differently?'],
   steps:[
     ['按时间','Timing','第一组有两条英文和一条中文。下方两条绿线加起来，刚好和紫线差不多长。','Two English cues fit one Chinese cue. The two green bars together span about the same time as the purple one.'],
     ['遮住英文','Hide A','第二组正好反过来。遮住英文，对照中文试着写出竖起一根杆的动作。','In the second pair the roles reverse. Hide the English and try to write the instruction about a pole.'],
     ['核对','Check','例句漏了 upright，还把 level 写成了 flat。标记按原句逐词比较，相近的意思也会标出。','The attempt omits upright and uses flat instead of level. The check compares words to the source, even for synonyms.']
   ],
   hint:['选一组，点「遮住 A」试着默写。','Choose Hide A and try a line from memory.']
  },
  {
   slug:'notes',palette:'peach',labels:['随页笔记','Slide Notes'],short:['整理课件备注','Slide handouts'],
   title:['每页想排三张课件，备注写在哪？','How can three slides and their notes fit on one page?'],
   steps:[
     ['看课件','Slide','一节抽样课。两个时段各观察 20 人，等候超过 10 分钟的人分别有 14 位和 2 位。','The class timed 20 diners in each lunch slot. Fourteen waited over 10 minutes at noon and two did at 1 pm.'],
     ['记问题','Question','第二张写了如何抽样。把自己的问题记在浅黄色的框里，老师的备注保留在上面。','Slide 2 sets the sampling rule. Add a question in yellow and keep the original speaker notes above it.'],
     ['看讲义','Handout','这是打印预览的前两行。课件图、备注和自己的疑问同行。可以直接打印或导出 Word 继续写。','The first two rows of the print preview show the notes beside each slide. Print the handout or keep writing in Word.']
   ],
   hint:['打开后点「预览打印」，看看跳过了哪一张。','Open the preview and find the skipped slide.']
  }
 ];
 const route='https://vince0120.github.io/campus-kit/tour.html';
 const modes=['1','2','3','compare'];
 const pick=(slug,mode='1')=>{
   const entry=entries.find(d=>d.slug===slug)||entries[0];
   const i=modes.indexOf(mode);
   return {entry,i:i<0||i===3&&!entry.pair?0:i};
 };
 function parse(hash){
   const match=/^#([a-z]+)(?:\/(1|2|3|compare))?$/.exec(String(hash).slice(0,96));
   return match?pick(match[1],match[2]):pick();
 }
 const fragment=(entry,i)=>'#'+entry.slug+(i?'/'+modes[i]:'');
 const locale=en=>en?'?lang=en':'';
 const share=(entry,i,en)=>route+locale(en)+fragment(entry,i);
 const image=(entry,i,en)=>entry.slug+'-'+(en&&!entry.shared?'en-':'')+i+'.webp';
 const files=entries.flatMap(e=>[e.slug+'-thumb.webp',...e.steps.flatMap((_,i)=>e.shared?[image(e,i,false)]:[image(e,i,false),image(e,i,true)])]);
 function destination(entry,en,packed=false,file=false){
   return (packed?'CampusKit-'+entry.slug+'.html':entry.slug+'/'+(file?'index.html':''))+locale(en)+(entry.hash||'');
 }
 return {entries,files,pick,parse,fragment,locale,share,image,destination};
})();
if(typeof module!=='undefined')module.exports=TourExamples;
