'use strict';
const GridReview=ctx=>{
 const W=GridWords,{t,weekday,periods,button:btn,field,input,options,alignFields,hint,reason}=W;
 const {h,$,icon,toast}=Kit,M=GridModel,R=AuditRules,G=GridDetector;
 const {s,active,choose,invalid,dialog,close,notice,refresh,render,step,add}=ctx;
 const code=n=>String(n+1).padStart(2,'0');
 const title=c=>c.title||t('未命名课程','Untitled class');
 const pending=c=>!c.ignore&&!c.checked;
 const selected=c=>c===active();
 const status=c=>c.ignore?t('略过','Skipped'):c.checked?t('已核','Checked'):t('待核','Review');
 const locateNext=i=>{
   const n=s.cards.length;
   for(let j=1;j<=n;j++)if(pending(s.cards[(i+j)%n]))return (i+j)%n;
   return -1;
 };
 const currentDay=()=>Number($('day').value)||null;
 function save(){
   const c=active();
   if(!c||c.ignore)return;
   Object.assign(c,{title:$('title').value,room:$('room').value,day:currentDay(),
     first:$('first').valueAsNumber||null,last:$('last').valueAsNumber||null,
     fixed:$('fixed').checked,when:$('when').value});
   if($('weeks'))c.weeks=$('weeks').value;
 }
 function times(){
   const c=active(),el=$('clock');
   if(!el||!c)return;
   try{
     const [from,to]=c.fixed?R.span(c.when):R.timeSpan(periodsValue(c),R.bells(s.settings.bells));
     el.textContent=Kit.time(from)+' – '+Kit.time(to)+'  ·  '+(c.fixed?t('按钟点','Own time'):s.settings.confirmed?t('学校作息','Bell schedule'):t('示例作息，待确认','Check bell times'));
     el.classList.remove('bad');
   }catch(e){el.textContent=reason(e);el.classList.add('bad');}
 }
 const periodsValue=c=>c.first&&c.last?c.first+'-'+c.last:'';
 function mark(){
   const c=active();if(!c||c.ignore)return;
   save();c.checked=false;invalid();times();refresh();
   $('verifyClass').textContent=t('核对并继续','Check and continue');
   $('entryState').textContent=status(c);$('entryState').className='chip pending';
 }
 function head(){
   const c=active();
   return '<div class="between rowHead wrap"><div class="row tight"><h2>'+t('核对第 '+(s.i+1)+' 门','Class '+(s.i+1))+'</h2>'+
     '<span id="entryState" class="chip '+(c.ignore?'skip':c.checked?'ok':'pending')+'">'+status(c)+'</span></div>'+
     '<div class="row tight"><span class="hint">'+(s.i+1)+' / '+s.cards.length+'</span>'+
     '<button id="back" aria-label="'+t('上一门','Previous class')+'" data-do="back">'+icon('left',16)+'</button>'+
     '<button id="next" aria-label="'+t('下一门','Next class')+'" data-do="next">'+icon('right',16)+'</button></div></div>';
 }
 function crop(c,el){
   if(!c.box)return;
   const src=GridRead.cut(s.canvas,c.box);
   src.setAttribute('aria-label',t('选中的课程原图','Original class card'));
   el.replaceChildren(src);
 }
 function form(){
   const p=$('panel'),c=active();
   if(!c){
     p.innerHTML='<div class="empty"><h2>'+t('这张图里没有找到课块','No class cards detected')+'</h2><p>'+
       t('可以在原图上框住一门课，再校对结果。无底色表格也可以逐门手动填。','Draw around one class on the image or enter details by hand. Plain tables often need manual boxes.')+
       '</p><div class="actions">'+btn('draw',t('在图上框选','Draw a box'),'primary')+btn('manual',t('手动添加','Type a class'))+'</div></div>';
     return;
   }
   const own=c.fixed,raw=c.lines.length>0;
   const issue=c.extra||c.loose||!raw||c.lines.some(l=>l.low<68||l.score<82);
   const source=c.box?'<div class="compare"><button id="crop" data-do="read" aria-label="'+t('放大查看','Open image and text')+'"></button><div>'+
     '<b>'+t('对照原图','Source card')+'</b><p class="hint">'+
       (c.extra?t('可能含多门课，请分开填。','Possibly several classes. Split as needed.'):
       !raw?t('没读到字，可手动填写。','No OCR result. Enter by hand.'):
       c.loose?t('检查星期与跨节范围。','Check alignment and duration.'):
       issue?t('有字读不准，请核对。','Check unclear characters.'):
       t('注意教室号和节次。','Check room and periods.'))+'</p>'+
     btn('read',t('看识别行','Inspect text'),'link')+'</div></div>':'';
   const alt=c.alternative&&c.alternative!==c.room&&!c.ignore?
     '<div class="choice">'+t('另一种读法','Also read as')+btn('alternate',h(c.alternative),'link')+'</div>':'';
   const range=s.settings.mode==='term'?field('weeks',t('上课周次','Teaching weeks'),
     input('weeks',c.weeks,'placeholder="'+t('如 1-8(单),10','e.g. 1-8(odd),10')+'" maxlength="256"')):'';
   const repeat=c.ignore?btn('restore',t('恢复这一门','Restore class'),'primary'):
     btn('confirm',c.checked?t('继续核对','Continue'):t('核对并继续','Check and continue'),'primary');
   const body=c.ignore?
     '<p class="note">'+h(title(c))+' · '+t('这一条不会生成日历。','No calendar entries will be made.')+'</p>':
     '<div class="edit" id="edit">'+
       '<div class="two course">'+field('title',t('课名','Course'),input('title',c.title,'maxlength="128" autocomplete="off"'))+
       field('room',t('教室','Room'),input('room',c.room,'maxlength="128" autocomplete="off"'))+'</div>'+alt+
       '<div class="periods'+(own?' own':'')+'" id="which">'+alignFields('',c)+
       field('when',t('起止时刻','Start and end'),input('when',c.when,'placeholder="08:00-09:40" maxlength="26"'),'ownClock')+'</div>'+
       '<div class="between wrap whenRow"><span id="clock"></span><label><input type="checkbox" id="fixed" '+(own?'checked':'')+'> '+t('单独填钟点','Set own time')+'</label></div>'+
       range+'</div>';
   p.innerHTML=head()+source+body+
     '<div class="row verify">'+repeat+(!c.ignore?btn('skip',t('略过','Skip')):btn('delete',t('移除','Remove'),'danger'))+'</div>'+
     '<div class="actions tight extra">'+(c.ignore?btn('next',t('下一门','Next class'),'link'):
       btn('duplicate',t('一格多课','Duplicate'),'link')+
       (c.box?btn('redraw',t('重框','Redraw'),'link'):'')+
       btn('goSettings',s.settings.mode==='term'?t('批量填周次','Set weeks'):t('改为整学期','Use term dates'),'link'))+'</div>';
   if(c.box)crop(c,$('crop'));
   if(!c.ignore){
     p.querySelector('[data-do=confirm]').id='verifyClass';
     times();
     $('edit').oninput=()=>{notice('');$('which').classList.toggle('own',$('fixed').checked);mark();};
   }
 }
 function advance(){
   const next=locateNext(s.i);
   if(next!==-1){choose(next);return;}
   if(!s.settings.confirmed)step(1);
   else step(2);
 }
 function confirm(){
   const c=active();
   save();
   c.title=c.title.trim();c.room=c.room.trim();
   const cfg=M.term({...s.settings,start:s.settings.start||'2027-01-04',moves:''});
   M.single(c,cfg,s.settings);
   invalid();c.checked=true;advance();
 }
 function inspect(){
   const c=active();
   const lines=c.lines.map((l,i)=>'<div class="rawRow"><span>'+h(l.text)+'</span>'+
     (c.ignore?'':'<div class="actions tight">'+btn('takeTitle',t('课名','Title'),'link',i)+
       btn('takeRoom',t('教室','Room'),'link',i)+btn('appendTitle',t('续课名','Append'),'link',i)+'</div>')+'</div>');
   dialog(t('对照原图','Check the source'),'<div id="detail"></div>'+
     hint(t('逐字核对。点右侧按钮，把这一行填进相应的输入框。','Compare each line. Choose where to put it in the form.'))+
     '<div>'+lines.join('')+'</div>'+btn('close',t('返回校对','Back to review'),'soft'));
   crop(c,$('detail'));
 }
 function fillLine(key,i){
   const line=active().lines[i];if(!line)return;
   const text=key==='appendTitle'?$('title').value+line.text:line.text;
   R.check(text.length<=128,'field');
   $(key==='takeRoom'?'room':'title').value=text;
   close();mark();
 }
 function roster(){
   const list=s.cards.map((c,i)=>'<button data-do="choose" data-value="'+i+'" class="rosterRow'+(selected(c)?' current':'')+'">'+
     '<b>'+code(i)+'</b><span><strong>'+h(title(c))+'</strong><small>'+[weekday(c.day),periods(c),c.room,s.settings.mode==='term'?c.weeks:''].filter(Boolean).map(h).join(' · ')+'</small></span>'+
     '<span class="chip '+(c.ignore?'skip':c.checked?'ok':'pending')+'">'+status(c)+'</span></button>');
   dialog(t('课程清单','Class list'),hint(t('检查网格外的课、同一格的多门课和被截掉的周末。','Remember classes outside the grid, shared cells and missing weekends.'))+
     '<div class="roster">'+list.join('')+'</div><div class="actions">'+btn('manual',t('手动添加','Add a class'),'soft')+
     (s.settings.mode==='term'?btn('bulk',t('批量填周次','Set weeks')):'')+'</div>','wide');
 }

 function align(){
   const c=active();
   if(!c?.box){notice(t('请先选一个带截图的课块。','Choose a card with an image first.'));return;}
   const cards=s.cards.filter(v=>v.box&&!v.ignore);
   if(c.ignore){notice(t('请先恢复或选择其他课块。','Restore this card or choose another one.'));return;}
   dialog(t('用这门课校准','Align using this class'),
     '<div id="anchorPic"></div>'+hint(t('填入这门课实际的星期和起止节次。若午休后有错位，可选下午第一门课，只校准从这一行开始的课。','Enter the true weekday and periods. If the timetable shifts after lunch, select the first afternoon class and start there.'))+
     alignFields('ref',c)+'<label class="hint"><input type="checkbox" id="fromHere"> '+t('只校准这一行及下方的课','Only classes starting on this row or below')+'</label>'+
     '<label class="hint"><input type="checkbox" id="changeChecked"> '+t('同时更新已核对的课，并重新核对','Also reset and align checked classes')+'</label>'+
     '<p class="hint" id="mapMethod"></p>'+
     '<div id="estimates"></div><div class="actions">'+btn('applyMap',t('应用到课表','Apply alignment'),'primary')+btn('close',t('返回','Back'))+'</div>','wide');
   crop(c,$('anchorPic'));
   const calculate=()=>{
     const day=Number($('refday').value),first=$('reffirst').valueAsNumber,last=$('reflast').valueAsNumber;
     const partial=$('fromHere').checked;
     const next=G.calibrate(cards.map(v=>v.box),cards.indexOf(c),day,first,last,partial?null:s.scale);
     const {y,scale}=partial?G.fromHere(s.scale,next,c.box):{y:0,scale:next};
     const mapped=cards.filter(v=>v.box.y>=y&&(v===c||!v.checked||$('changeChecked').checked)).map(v=>{
       const result=v===c?{day,first,last,loose:false}:G.locate(v.box,scale);
       return {v,result};
     });
     return {scale,mapped,rail:!!next.rail};
   };
   const preview=()=>{
     try{
       const {mapped,rail}=calculate();
       $('mapMethod').textContent=(rail?t('参考左侧节次标记','Using marks in the left column'):t('按等高节次推算','Assuming equal row heights'))+
         ' · '+t('以下 '+mapped.length+' 门课需要重新核对。','Review these '+mapped.length+' classes again.');
       $('estimates').innerHTML=mapped.map(({v,result:f})=>'<div class="between"><span>'+h(title(v))+'</span><strong>'+
         h(weekday(f.day))+' '+h(v.fixed?v.when:periods(f))+(f.loose||!f.day||!f.first?' ?':'')+'</strong></div>').join('');
     }catch(e){$('mapMethod').textContent='';$('estimates').textContent=reason(e);}
   };
   $('pane').oninput=preview;preview();
   $('pane').querySelector('[data-do=applyMap]').onclick=()=>{
     try{
       const {scale,mapped}=calculate();s.scale=scale;
       for(const {v,result} of mapped)Object.assign(v,result,{checked:false});
       close();invalid();choose(s.i);toast(t('已更新，请核对。','Aligned. Check the results.'));
     }catch(e){notice(reason(e));}
   };
 }
 function actions(key,id){
   const c=active(),n=s.cards.length,i=Number(id);
   switch(key){
     case 'choose':close();choose(i);break;
     case 'next':choose((s.i+1)%n);break;
     case 'back':choose((s.i-1+n)%n);break;
     case 'read':inspect();break;
     case 'takeTitle':case 'takeRoom':case 'appendTitle':fillLine(key,i);break;
     case 'alternate':{
       const old=$('room').value;$('room').value=c.alternative;c.alternative=old;
       mark();form();break;
     }
     case 'confirm':confirm();break;
     case 'skip':invalid();c.ignore=true;c.checked=false;advance();break;
     case 'restore':invalid();c.ignore=false;render();break;
     case 'delete':dialog(t('移除这一门','Remove class'),'<p>'+h(title(c))+'</p>'+hint(t('移除后不能恢复，也可以继续保留为略过。','Removal cannot be undone. You can also keep it skipped.'))+
       '<div class="actions">'+btn('erase',t('移除','Remove'),'danger')+btn('close',t('保留','Keep'))+'</div>');break;
     case 'erase':close();invalid();s.cards.splice(s.i,1);choose(Math.max(0,Math.min(n-2,s.i)));break;
     case 'duplicate':{
       const twin={...c,id:Kit.randomId(),checked:false,ignore:false,weeks:'',manual:true};
       add(twin);toast(t('已复制课格，请填写另一门课。','Card copied. Enter the other class.'));break;
     }
     case 'goSettings':if(s.settings.mode==='term')ctx.dates.bulk();else{ctx.dates.mode('term');step(1);}break;
   }
 }
 return {form,align,roster,actions,pending,status,save};
};
