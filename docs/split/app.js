'use strict';
(()=>{
 const I=SplitInput,G=SplitGraph,P=SplitPlan,R=SplitReport,{t,en,error}=SplitWords;
 const {$,h,download,toast}=Kit,modal=$('modal');
 let table,g,raw='',example='',page='audit',result=null;
 let pins=new Map(),target=20,prefer='balance',focus=0,query='',scope='all',offset=0,marker=0,quiz=0;
 const number=n=>n.toLocaleString('en-US');
 const pct=(n,total,digits=1)=>total?(100*n/total).toFixed(digits)+'%':'—';
 const tag=p=>({train:t('训练','Train'),val:t('验证','Val'),test:t('测试','Test'),hold:t('待核','Hold')})[p];
 const side=p=>'<span class="pill '+p+'">'+tag(p)+'</span>';
 const button=(key,label,kind='',more='')=>'<button type="button" '+(key?'id="'+key+'" ':'')+'class="'+kind+'" '+more+'>'+label+'</button>';
 const state=b=>'aria-pressed="'+!!b+'"';
 const enable=b=>b?'':'disabled';
 const row=(body,cls='row wrap')=>'<div class="'+cls+'">'+body+'</div>';
 const between=body=>row(body,'between wrap');
 const field=(title,body)=>'<label class="field"><span>'+title+'</span>'+body+'</label>';
 const check=(id,label,yes=false)=>'<label class="check"><input id="'+id+'" type="checkbox" '+(yes?'checked':'')+'><span>'+label+'</span></label>';
 const note=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const headline=(title,other='')=>between('<h2>'+title+'</h2>'+other);
 const select=(id,options,value)=>'<select id="'+id+'">'+options.map(([x,s])=>'<option value="'+h(x)+'" '+(value===x?'selected':'')+'>'+h(s)+'</option>').join('')+'</select>';
 const iconArrow='<span class="arrow" aria-hidden="true">→</span>';
 function clearError(){$('error').hidden=true;}
 function bad(e){
   if(!modal.open)return toast(error(e));
   $('error').textContent=error(e);$('error').hidden=false;
   $('error').scrollIntoView({block:'nearest'});
 }
 function attempt(fn){try{fn();}catch(e){bad(e);}}
 function on(id,fn,type='click'){const el=$(id);if(el)el['on'+type]=ev=>attempt(()=>fn(ev));}
 function all(key,fn,node=document){
   for(const b of node.querySelectorAll('[data-'+key+']'))b.onclick=()=>attempt(()=>fn(b.getAttribute('data-'+key),b));
 }
 function show(title,body,end='',wide=false){
   marker++;$('title').textContent=title;$('content').innerHTML=body;$('bottom').innerHTML=end;
   modal.className=wide?'wide':'';clearError();if(!modal.open)modal.showModal();
   modal.scrollTop=0;$('close').focus({preventScroll:true});
 }
 function close(){marker++;modal.close();$('content').replaceChildren();$('bottom').replaceChildren();}
 function install(source,doc,m,mode=''){
   const data=I.select(doc,m),graph=G.link(data);
   raw=source;table=doc;g=graph;example=mode;page='audit';result=null;
   pins=new Map();target=20;prefer='balance';offset=0;query='';scope='all';quiz=0;
   const focusGroup=g.components.find(c=>c.conflict)||g.components.find(c=>c.crossed&&c.list.some(r=>r.keys.some(k=>!k)))||
     g.components.find(c=>c.crossed)||g.free[0]||g.components[0];
   focus=focusGroup.i;
   close();render();
 }
 function sample(k='walk'){
   const s=G.example(k),doc=I.read(s);
   install(s,doc,I.suggest(doc),k);
 }
 const heading=k=>({
   walk:t('校园步态','Campus walks'),fixed:t('原片误入测试集','Shared test clip'),rare:t('罕见动作','Rare activity')
 })[k];
 const column=(name)=>example?({subject:t('参与者','Subject'),clip:t('原片','Clip')})[name]||name:name;
 const labelName=name=>example?({walk:t('走路','Walk'),stairs:t('楼梯','Stairs'),stand:t('站立','Stand'),run:t('跑步','Run')})[name]||name:name;
 function change(k,scroll=true){
   page=k;offset=0;
   if(k==='plan'&&!result)calculate();
   render();
   if(scroll&&innerWidth<800)$('bar').scrollIntoView({block:'start'});
 }
 function source(){
   $('kind').textContent=example?t('演练 · ','Sample · ')+heading(example):t('本机清单','Local table');
   const titles=g.cols.map(x=>'<b>'+h(column(x))+'</b>').join('<span>'+t('或','or')+'</span>');
   $('source').innerHTML=row('<strong>'+number(g.rows.length)+t(' 条记录',' records')+'</strong><span>'+t('按','Match')+'</span>'+titles,'row wrap sourceKeys')+
     row(button('fields',t('检查字段','Review keys'),'link')+button('modify',t('改表','Edit table'),'link'),'row sourceBtns');
   on('fields',()=>mapDialog(raw,table,example));
   on('modify',()=>importDialog(raw,table.sep));
 }
 function overview(){
   const {before:b,impact:q}=g;
   const title=g.map.side<0?t('没有指定原划分','No existing split'):!b.val?t('清单中没有验证行','No validation rows'):
     q.exposed?t('原验证行与训练集同源','Original validation rows linked to training'):t('原划分未发现训练与验证重合','No train–validation link on these keys');
   $('diagnosis').classList.toggle('overlap',!!q.exposed);
   const main=b.val?'<strong>'+number(q.exposed)+'</strong><span> / '+number(b.val)+'</span>':'<strong>'+number(g.free.length)+'</strong><span> '+t('个可用组','usable groups')+'</span>';
   const cells=[['train',b.train],['val',b.val],['test',b.test]].map(([k,n])=>'<span class="dot '+k+'">'+tag(k)+' <b>'+number(n)+'</b></span>').join('');
   const test=q.hold?t(q.hold+' 行关联测试集，重排时先隔离','Hold '+q.hold+(q.hold===1?' row':' rows')+' linked to test'):
     b.test?t('原测试集已固定','Test set fixed'):t('未选出测试行','No test rows');
   $('diagnosis').innerHTML=row('<div>'+row(main,'metric')+'<h2>'+title+'</h2></div><div class="sourceCount"><b>'+number(g.components.length)+'</b><span>'+t('个来源组','groups')+'</span></div>','overview')+
     row(cells,'row wrap totals')+between('<span>'+t('训练与验证共有 '+q.cross+' 组',q.cross+' shared train/val '+(q.cross===1?'group':'groups'))+'</span>'+
       '<span class="'+(q.hold?'attention':'')+'">'+test+'</span>');
 }
 function proof(){
   const intro=t('3,645 条记录，哪次只测新同学？','Same 3,645 samples. Which run tested unseen people?');
   const msg=quiz===1?t('答对了。87.96% 那组按人分开。','Yes. 87.96% kept people separate.'):
     t('95.78% 那组已见过同一个人的其他片段。','95.78% included other clips from the same people.');
   $('proof').innerHTML=between('<span class="eyebrow">'+t('公开数据小测','Data quiz')+' · UCI HAR</span>'+button('study',t('看实验','Study'),'link'))+
     '<h2>'+(quiz?msg:intro)+'</h2>'+(!quiz?row(button('first','87.96%','pick')+button('second','95.78%','pick'),'picks'):
       note(t('两次训练的样本数和各类数量相同，差 7.82 个百分点。','A 7.82 point gap with matching training sizes and class counts.'),'quizWhy')+
       button('again',t('再来一次','Retry'),'link'));
   on('first',()=>{quiz=1;proof();});on('second',()=>{quiz=2;proof();});on('again',()=>{quiz=0;proof();});on('study',study);
 }
 function render(){
   source();overview();proof();
   $('pages').innerHTML=[['audit',t('查重合','Inspect')],['plan',t('按组重排','Regroup')],['rows',t('查每一行','Rows')]].map(([k,v])=>
     button('',v,'','data-page="'+k+'" '+state(page===k))).join('');
   all('page',k=>change(k),$('pages'));
   $('outputs').textContent=t('方案文件','Files');
   $('panels').className=page;
   if(page==='audit')audit();
   else if(page==='plan')propose();
   else browse();
   $('work').dataset.ready='yes';
 }
 function segment(k,n,total){
   if(!n)return '';
   return '<span class="seg '+k+'" style="flex:'+n+'" title="'+tag(k)+' '+n+'">'+(n/total>.16?n:'')+'</span>';
 }
 function groupBar(c){
   return '<div class="stack" aria-hidden="true">'+['train','val','test'].map(k=>segment(k,c.before[k],c.n)).join('')+'</div>';
 }
 const quantities=c=>['train','val','test'].filter(k=>c.before[k]).map(k=>tag(k)+' '+c.before[k]).join(' · ');
 const titleOf=c=>c.conflict?t('关联测试','Test link'):c.crossed?t('跨组','Overlap'):c.locked?t('已固定','Fixed'):t('同一侧','Together');
 const brief=(s,n=16)=>{
   const a=Array.from(s);
   return '<bdi title="'+h(s)+'">'+h(a.length<=n?s:a.slice(0,n-6).join('')+'…'+a.slice(-5).join(''))+'</bdi>';
 };
 const smallId=(r,k=r.side)=>button('',brief(r.id)+'<small>'+tag(k)+'</small>','chip '+k,'data-origin="'+r.i+'" aria-label="'+h(r.id+' · '+tag(k))+'"');
 function trail(start,end){
   const path=G.trace(g,start,end);
   if(!path?.length)return '';
   const hop=e=>'<div class="edge"><span>'+brief(column(g.cols[e.k]),12)+'</span><i></i>'+brief(e.value)+'</div>'+smallId(g.rows[e.to]);
   const short=path.length<=3?path.map(hop).join(''):
     hop(path[0])+'<span class="omitted">… '+(path.length-2)+t(' 次关联',' hops')+' …</span>'+smallId(g.rows[path.at(-1).from])+hop(path.at(-1));
   return '<div class="trace '+(path.length>=3?'vertical':'')+'">'+smallId(g.rows[start])+short+'</div>';
 }
 function linkFor(r,c){
   return c.conflict?(r.side==='test'?c.before.train?'train':'val':'test'):c.crossed?r.side==='train'?'val':'train':null;
 }
 function audit(){
   const c=g.components[focus];
   const target=c.conflict?'test':c.crossed?'train':'';
   const candidates=target?c.list.filter(r=>c.conflict?r.side!=='test':r.side==='val'):[];
   const chosen=candidates.find(r=>r.keys.some(x=>!x))||candidates[0];
   const picked=chosen&&c.conflict?candidates.find(r=>r.keys.every((v,k)=>!v||!g.testKeys[k].has(v)))||chosen:chosen;
   const explanation=c.conflict?
     t('测试行保持原样。同组的其余 '+(c.n-c.before.test)+' 行将转「待核」，暂停参与训练和验证。','Keep the original test rows. Hold '+(c.n-c.before.test)+' related rows out of both training and validation.'):
     c.crossed?t('只要有一条关联路径，就让整组留在同一侧。在「查每一行」里输入编号，可以核对原表。','Connected rows should stay together. Look up these IDs under Rows to check the source.'):
     c.locked?t('本组只含测试记录，全部固定。','This group contains only fixed test rows.'):
       t('按当前关联字段，这组只出现在一侧。','Using the current keys, this group stays on one side.');
   const callout=example==='walk'&&c.id==='G02'?t('B03 没有参与者编号，但它和 B02 来自同一原片。B02 又和训练行 B01 来自同一个人。','B03 has no subject ID but shares its clip with B02. B02 and training row B01 share a person.'):explanation;
   $('left').innerHTML=headline(t('沿着来源找一找','Follow the link'),button('jumpGroup',c.id+' · '+t('看全组','Details')+' ↗','link'))+
     (picked?trail(picked.i,target):'<div class="trace">'+c.list.slice(0,3).map(r=>smallId(r)).join('')+(c.n>3?'<b>+'+(c.n-3)+'</b>':'')+'</div>')+
     note(callout,'introText')+
     row(button('fix',t('按来源组重排','Regroup by source'),'primary')+button('columns',t('检查关联依据','Check group keys'),'soft'),'row wrap fixes')+
     note(t('只比较选中的文字字段。不会从图片、人脸或文件内容推断身份。','Only the selected text keys are compared. No identities are inferred from media or file contents.'));
   on('fix',()=>change('plan'));on('columns',signalDialog);on('jumpGroup',()=>details(c));
   all('origin',j=>details(c,+j),$('left'));
   const ordered=g.components.filter(c=>c.conflict||c.crossed).concat(g.components.filter(c=>!c.conflict&&!c.crossed));
   let shown=ordered.slice(0,6);
   if(!shown.includes(c))shown=[c,...shown.slice(0,5)];
   $('right').innerHTML=headline(t('哪些组被拆开了','Across splits'),button('goRows',t('查全部','All rows'),'link'))+
     row(['train','val','test'].map(k=>'<span class="dot '+k+'">'+tag(k)+'</span>').join(''),'row wrap legend')+
     '<div class="groups">'+shown.map(q=>button('',h(q.id)+groupBar(q)+'<span class="flag '+(q.conflict||q.crossed?'risk':'')+'">'+titleOf(q)+'</span>',
       'group','data-group="'+q.i+'" '+state(q===c)+' aria-label="'+h(q.id+' · '+quantities(q)+' · '+titleOf(q))+'"')).join('')+'</div>'+
     note(t('选中一组看关联路径。','Choose a group to trace an example.'));
   on('goRows',()=>change('rows'));
   all('group',k=>{focus=+k;audit();if(innerWidth<800)$('left').scrollIntoView({block:'nearest'});},$('right'));
 }
 function signalDialog(){
   const rows=g.signals.map(s=>'<section class="inset">'+headline(h(column(s.name)))+
     '<div class="signalCounts">'+[
       [s.unique,t('唯一值','Distinct')],[s.repeated,t('多次出现','Repeated')],[s.crossed,t('跨集合','Shared')],[s.blanks,t('空白行','Blanks')]
     ].map(([n,k])=>'<div><b>'+number(n)+'</b><span>'+k+'</span></div>').join('')+'</div></section>').join('');
   show(t('这些字段能说明什么','Check the group keys'),rows+
     note(t('逐列数不同的值，跨集合表示该值出现在至少两种原划分。空白不连线。每行只要有一列同源，就会和另一行连起来。也会保留间接关联。','Each key is counted separately. Shared values occur in more than one original partition. Blank values do not connect. One matching key is sufficient, including links through intermediate rows.'))+
     note(t('目标是测新同学时选参与者。目标是测新录制时选原片。不同来源都从 001 开始编号时，先在表中补上来源前缀。','For unseen people, use subject IDs. For new recordings, use clip IDs. Prefix local IDs that restart in another source. Repeated labels are not grouping keys.'),'note'),
     button('remap',t('重新选列','Remap columns'),'primary grow'));
   on('remap',()=>mapDialog(raw,table,example));
 }
 function pinPanel(c){
   if(c.locked)return note(t('本组关联原测试集，不能手动移动。其余同源记录先待核。','This group touches the fixed test set. The other rows stay on hold.'),'warnBox');
   const active=pins.get(c.i)||'';
   return '<section class="inset">'+headline(t('指定整组去向','Pin the group'))+
     row([['',t('自动','Auto')],['train',tag('train')],['val',tag('val')]].map(([k,v])=>button('',v,'','data-pin="'+k+'" '+state(active===k))).join(''),'row choice')+
     note(t('只改变备选方案。演练与原表始终保留原划分。','Pins affect the proposal. Original assignments stay visible.'))+'</section>';
 }
 function details(c,i=null){
   const r=i===null?null:g.rows[i],to=r&&linkFor(r,c);
   const rows=c.list.slice(0,12).map(o=>row(brief(o.id,26)+side(o.side)+(result?.ok?iconArrow+side(result.side[o.i]):''),'between exampleRow')).join('');
   show(c.id+' · '+titleOf(c),note(quantities(c))+
     (r?'<section class="inset">'+headline(t('原表第 '+r.at+' 行','Source line '+r.at))+
       note(h(r.id)+(r.label!==null?' · '+h(labelName(r.label)):'')+' · '+tag(r.side),'emphasis')+
       g.cols.map((col,j)=>between('<span>'+h(column(col))+'</span><bdi>'+h(r.keys[j]||'—')+'</bdi>')).join('')+'</section>':'')+
     (to?trail(i,to):'')+pinPanel(c)+
     headline(t('原划分','Original')+(result?.ok?t(' → 备选',' → Proposed'):''),'<small>'+t('前 12 条','First 12')+'</small>')+
     '<div class="detailList">'+rows+'</div>',
     button('locate',t('只看这组','Filter group'),'soft grow')+button('rerun',t('看重排','View plan'),'primary grow'),true);
   all('origin',j=>details(c,+j),modal);
   all('pin',k=>{
     if(k)pins.set(c.i,k);else pins.delete(c.i);
     result=null;
     if(page==='plan')calculate();
     render();details(c,i);
   },modal);
   on('locate',()=>{query='';scope='group';focus=c.i;close();change('rows');});
   on('rerun',()=>{close();change('plan');});
 }
 function calculate(){
   result=P.solve(g,{target,prefer,pins});
 }
 function outcome(c){
   if(!c.all)return t('仅待核','On hold');
   if(!c.nextTrain)return t('训练缺失','No train');
   if(c.support===1)return t('仅一组','One group');
   return !c.nextVal?t('验证缺失','No val'):pct(c.nextVal,c.all);
 }
 function balance(){
   const o=result,n=g.available;
   const sum='<div class="score"><strong>'+number(o.counts.val)+' / '+number(n)+'</strong>'+
     '<b>'+pct(o.counts.val,n)+'</b><span>'+t('验证行 · 目标 ','Validation · target ')+o.target+'%</span></div>';
   const count=between(['train','val','test','hold'].map(k=>'<div class="scoreBox '+k+'"><b>'+number(o.counts[k])+'</b><span>'+tag(k)+'</span></div>').join(''));
   const compare='<div class="barLabel">'+tag('train')+' + '+tag('val')+'</div>'+
     '<div class="ratio"><i style="width:'+pct(o.counts.val,n)+'"></i><span style="left:'+target+'%"></span></div>';
   const desc=t('训练和验证间移动 '+o.moved+' 行。比例不计固定测试行和待核行。',o.moved+(o.moved===1?' row changes sides.':' rows change sides.')+' Test and held rows are outside the ratio.');
   const missed=o.classes.filter(c=>c.all&&!c.nextVal);
   const head='<div class="classLine header"><span>'+t('类别','Class')+'</span><span>'+t('组数','Groups')+'</span><span>'+t('训练','Train')+'</span><span>'+t('验证','Val')+'</span><span>'+t('占比','Share')+'</span></div>';
   const rows=o.classes.map(c=>'<div class="classLine"><bdi>'+h(labelName(c.label))+'</bdi><span>'+c.support+'</span><span>'+c.nextTrain+'</span><span>'+c.nextVal+'</span><b class="'+(!c.nextTrain||!c.nextVal?'warning':'good')+'">'+outcome(c)+'</b></div>').join('');
   const one=o.classes.some(c=>c.support===1);
   const warnings=(o.counts.hold?note(t('和测试集相连的 '+o.counts.hold+' 行单列待核，导出前请逐一检查。',o.counts.hold+' rows linked to test are on hold. Review before export.'),'warnBox'):'')+
     (missed.length?note(t('验证集缺少 '+missed.length+' 类。','Validation lacks '+missed.length+(missed.length===1?' class. ':' classes. '))+
       (one?t('只有一个独立来源的类别须保留在训练侧，可再采集另一组。','Collect another group for classes with one source. They stay in training.'):
         t('可以试试优先类别覆盖，或取消固定。','Try class coverage first or clear pins.')),'warnBox'):'')+
     (o.classes.some(c=>!c.all)?note(t('有些类别的记录全部在待核区，暂不参与平衡。','Some classes are entirely on hold and excluded from balancing.'),'warnBox'):'');
   return headline(t('备选划分','Proposed split'),'<span class="good stamp">'+t('组间重合 0','0 shared groups')+'</span>')+sum+
     compare+count+note(desc)+warnings+
     (o.classes.length?'<div class="classList">'+head+rows+'</div>':note(t('未选择类别，只按记录数安排。','No class column selected. Balancing row counts only.')))+
     row(button('moves',t('核对移动行','Check changes'),'soft grow')+button('exportPlan',t('导出方案','Export plan'),'primary grow'));
 }
 function explainNo(){
   const o=result;
   const why=g.free.length<2?t('可用的独立组少于两个。先检查来源编号，或采集另一个独立来源。','Fewer than two usable groups. Check the IDs or collect another independent source.'):
     o.trainMiss.length?t('训练侧会缺少类别。请检查被指定到验证集的组。','The training set would lose a class. Check groups pinned to validation.'):
     t('两侧都要有记录，所有可用类别都要在训练里出现。若每个类别只在一组，不能强拆同一来源。','Both sides need records, and train needs each available class. Never split a single source just to fill a missing class.');
   return headline(t('未找到可用方案','No usable split'))+
     note(why,'warnBox')+
     (o.trainMiss.length?note(t('受影响的类别 ','Affected classes ')+o.trainMiss.slice(0,6).map(c=>h(labelName(c.label))).join(', ')):'')+
     row(button('viewAll',t('逐行核对','Review rows'),'soft grow')+button('reviewFields',t('检查字段','Check keys'),'grow'))+
     note(t('可以导出原划分的关联行，便于核对。','Export the linked rows to review the source split.'));
 }
 function propose(){
   const o=result;
   const strategy=row(button('',t('覆盖与比例','Coverage'),'','data-method="balance" '+state(prefer==='balance'))+
      button('',t('少改行','Fewer moves'),'','data-method="keep" '+state(prefer==='keep')),'row choice');
   const rule=prefer==='balance'?
     t('先尽量让两边都有各类，再让整体和各类的验证占比接近目标。相同分数优先少改行。','Favor class coverage, then closeness to target overall and by class. Break ties with fewer changes.'):
     t('优先减少原训练、验证之间的移动，比例可能偏离目标，部分验证类别也可能缺失。','Prioritize fewer changes. The ratio can differ from target and validation can miss classes.');
   const method=o.exact?t('已枚举 '+number(o.checks)+' 种整组分法','Exhaustive · '+number(o.checks)+' assignments'):
     t('启发式搜索，可能还有更优分法','Heuristic search. Better plans may exist.');
   $('left').innerHTML=o.ok?balance():explainNo();
   $('right').innerHTML=headline(t('重排条件','Plan settings'),button('method',t('怎么算','Method'),'link'))+
     '<div class="percent">'+field(t('目标验证占比，%','Validation target, %'),'<input type="number" min="1" max="50" step="1" inputmode="numeric" id="target" value="'+o.target+'">')+
     button('recompute',t('试算','Try'),'soft')+'</div>'+
     row([10,20,25,30,50].map(n=>button('',n+'%','','data-ratio="'+n+'" '+state(o.target===n))).join(''),'quick')+
     '<div>'+strategy+note(rule,'settingHint')+'</div>'+
     between(button('showPinned',t('已固定 '+pins.size+' 组','Pinned groups · '+pins.size),'link')+button('unlock',t('取消全部固定','Clear pins'),'link',enable(pins.size)))+
     note(t('点记录可以固定整组去向。原测试集始终锁定。','Select a row to pin its group. Original test rows always stay fixed.'))+
     note(method,'methodTag');
   const run=()=>{calculate();propose();};
   on('method',methodDialog);
   on('recompute',()=>{
     const n=+$('target').value;
     I.check(Number.isInteger(n)&&n>=1&&n<=50,'target');target=n;run();
   });
   on('target',e=>{if(e.key==='Enter')$('recompute').click();},'keydown');
   all('ratio',k=>{target=+k;run();},$('right'));
   all('method',k=>{prefer=k;run();},$('right'));
   on('reviewFields',signalDialog);
   const jump=k=>{scope=k;query='';change('rows');};
   on('viewAll',()=>jump('all'));on('moves',()=>jump('moved'));
   on('showPinned',()=>jump(pins.size?'pinned':'all'));
   on('unlock',()=>{pins.clear();run();});on('exportPlan',outputs);
 }
 function methodDialog(){
   show(t('先隔离，再比较','Separate before balancing'),
     note(t('同一列里有相同非空值就连起来，间接相连也算一组。整组若含 test，只保留其中原 test 行，其余行先待核。','A shared nonblank key in one column links rows. Chains count too. In a group with test rows, only those test rows stay in use. Other group members go on hold.'))+
     note(t('训练、验证各留至少一行，训练须含所有可用类别。每个固定组保持指定去向。','Both sides need records. Training must contain every usable class, and groups must honor their pins.'))+
     note(t('默认先尽量减少验证缺失的类别，只算还剩至少两个可用组的类别。再最小化整体与各类别的验证行数和目标行数的绝对差之和，最后比较移动行数。','Default order minimizes validation gaps for classes with two or more usable groups. Next comes the sum of absolute differences between actual and target validation row counts, overall and per class. Fewer moves break a tie.'))+
     note(t('「少改行」把移动数放在最前。固定测试行与待核行不参与目标比例或移动数。','Fewer moves puts the number of changes first. Test and held rows are excluded from the ratio and change count.'))+
     note(t('小规模逐一枚举分法，较大规模尝试四种起点，逐组调整和交换。只核对所选字段，不能证明数据完全独立。','Small problems use exhaustive search. Larger ones try four starts, group changes and swaps. Selected metadata can miss dependencies.'),'note'),
     button('read',t('明白了','Got it'),'primary grow'));
   on('read',close);
 }
 function browse(){
   const options=[['all',t('全部','All')],['linked',t('跨集合','Overlap')],['test',t('关联测试','Test links')],
     ['group',g.components[focus].id],['pinned',t('已固定','Pinned')]];
   if(result?.ok)options.push(['moved',t('有改动','Changed')],['hold',t('待核','Hold')]);
   if(!options.some(([k])=>k===scope))scope='all';
   $('left').innerHTML=headline(t('原表记录','Source rows'),button('viewPlan',t('看重排','View plan'),'link'))+
     row('<input type="search" id="lookup" maxlength="240" autocomplete="off" aria-label="'+t('查编号或来源','Search by ID or key')+
       '" placeholder="'+t('样本编号或来源','ID or source')+'" value="'+h(query)+'"><label><span class="sr-only">'+t('筛选','Filter')+'</span>'+select('scope',options,scope)+'</label>','row search')+
     '<div id="records"></div><div class="between" id="paging"></div>';
   $('right').innerHTML=headline(t('怎么查','Review a row'))+
     note(t('点记录，查看原表行号、关联值、关联路径和同组记录。可把整组固定在训练侧或验证侧。','Select a row to see the source line, group keys, path and related rows. Pin an entire group to train or validation.'))+
     note(t('如果多个来源编号碰巧一样，请先在原表加入区分前缀。测试行被保留。同源的其他行不能指定去向。','Disambiguate IDs reused across sources by adding a prefix in the table. Rows related to the fixed test set cannot be pinned.'),'note')+
     button('showSignals',t('核对各列','Check keys'),'soft')+button('reviewExport',t('导出跨集合记录','Export linked rows'),'','');
   on('viewPlan',()=>change('plan'));
   on('lookup',()=>{query=$('lookup').value;offset=0;drawRows();},'input');
   on('scope',()=>{scope=$('scope').value;offset=0;drawRows();},'change');
   on('showSignals',signalDialog);on('reviewExport',saveReview);$('reviewExport').disabled=!g.impact.risk;
   drawRows();
 }
 function drawRows(){
   const term=query.trim().toLowerCase();
   const matches=g.rows.filter(r=>{
     const c=g.components[g.member[r.i]];
     if(scope==='linked'&&!c.conflict&&!c.crossed||scope==='test'&&!c.locked||
        scope==='group'&&c.i!==focus||scope==='pinned'&&!pins.has(c.i)||
        scope==='moved'&&result.side[r.i]===r.side||scope==='hold'&&result.side[r.i]!=='hold')return false;
     return !term||[r.id,c.id,...r.keys].some(s=>s.toLowerCase().includes(term));
   });
   const limit=24;
   if(offset>=matches.length)offset=0;
   const list=matches.slice(offset,offset+limit);
   const rows=list.map(r=>{
     const c=g.components[g.member[r.i]],next=result?.ok?result.side[r.i]:null;
     const extra=pins.has(c.i)?t('已固定','Pinned'):titleOf(c);
     return button('','<div class="who">'+brief(r.id,32)+'<small>'+c.id+' · '+extra+'</small></div>'+
       row(side(r.side)+(next?iconArrow+side(next):''),'row sides'),'record','data-row="'+r.i+'"');
   }).join('');
   $('records').innerHTML=between('<small>'+t('编号与组','ID and group')+'</small><small>'+t('原划分','Original')+(result?.ok?t(' → 备选',' → Proposed'):'')+'</small>')+
     (rows||note(t('没有匹配的行。','No matches.'),'noResults'));
   $('paging').innerHTML=button('prev',t('上一页','Prev'),'soft',enable(offset>0))+
     '<small>'+(matches.length?(offset+1)+'–'+(offset+list.length)+' / '+matches.length:'0')+'</small>'+
     button('next',t('下一页','Next'),'soft',enable(offset+limit<matches.length));
   all('row',k=>details(g.components[g.member[+k]],+k),$('records'));
   for(const [id,step] of [['prev',-1],['next',1]])on(id,()=>{
     offset+=step*limit;drawRows();$('records').scrollTop=0;
   });
 }
 function saveReview(){
   download('CampusKit-links.csv','\ufeff'+R.review(g),'text/csv;charset=utf-8');
 }
 function outputs(){
   const ok=result?.ok;
   const reviewed=()=>$('ack')?.checked||false;
   show(t('导出与复核','Save and verify'),
     (ok?'<section class="inset">'+headline(t('备选方案','Proposal'))+
       note(t('JSON 保留完整编号和原表校验值，可用仓库里的 Python 脚本复核。CSV 用于查看，公式样式的字段会加安全前缀。','JSON preserves IDs and a digest for the repository’s Python checker. CSV is for review. Formula-like IDs receive a safety prefix.'))+
       (result.counts.hold?note(t('先单独核对 '+result.counts.hold+' 行。hold 不可参与训练或评估。','Review '+result.counts.hold+(result.counts.hold===1?' held row. ':' held rows. ')+'Exclude hold from training and evaluation.'),'warnBox')+
         button('inspectHold',t('先看待核行','See held rows'),'soft')+check('ack',t('我会把待核行留在训练与评估之外','I will keep held rows outside training and evaluation.')):'')+
       row(button('json',t('方案 JSON','Plan JSON'),'primary grow')+button('csv',t('行表 CSV','Row CSV'),'soft grow'))+'</section>':
       note(t('先在「按组重排」中获得可用方案，再保存逐行去向。','Get a valid proposal under Regroup before saving assignments.'),'note')+button('goPlan',t('去重排','Regroup'),'soft'))+
     button('reopen',t('用原表复核已有 JSON','Verify saved JSON against this table'),'soft')+
     '<input id="saved" hidden type="file" accept=".json,application/json">'+
     button('report',t('保存数字摘要 · Markdown','Save totals · Markdown'),'soft')+
     button('reviewCSV',t('原表跨集合记录 · CSV','Original overlaps · CSV'),'',enable(g.impact.risk))+
     note(t('数字摘要不含编号与标签。JSON 和 CSV 会包含样本编号，请自己保管。换划分后从头训练，别沿用已见过这些记录的模型。','The totals omit IDs and labels. Keep JSON and CSV private. Retrain on the new split, starting with a model that has not seen these examples.')),
     button('ok',t('完成','Done'),'primary grow'));
   on('ok',close);on('reviewCSV',saveReview);
   on('reopen',()=>{$('saved').value='';$('saved').click();});
   on('saved',async()=>{
     const f=$('saved').files[0],here=++marker;
     if(!f)return;
     try{
       I.check(f.size<=64*1024*1024,'restore');
       const text=await f.text();if(here!==marker||!modal.open)return;
       const saved=await R.reopen(text,g,{text:raw,sep:table.sep},P);
       if(here!==marker||!modal.open)return;
       show(t('复核通过','Plan verified'),
         note(t('原表、列选择与全部 '+number(g.rows.length)+' 行去向均匹配。','Source, mapping and all '+number(g.rows.length)+' assignments match.'),'note')+
         note(t('验证目标 '+saved.target+'%，手动固定 '+saved.pins.size+' 组。恢复会替换当前试算条件。','Validation target '+saved.target+'%, '+saved.pins.size+' manual pins. Restore replaces the current planning settings.')),
         button('cancelRestore',t('保留当前','Keep current'),'link')+button('restore',t('恢复这份方案','Restore plan'),'primary grow'));
       on('cancelRestore',close);
       on('restore',()=>{
         ({pins,target,prefer,out:result}=saved);close();change('plan');
       });
     }catch(e){if(here===marker)bad(e.kind?e:{kind:'restore'});}
   },'change');
   on('report',()=>download('CampusKit-split.md',R.summary(g,result,en()),'text/markdown;charset=utf-8'));
   on('goPlan',()=>{close();change('plan');});
   on('inspectHold',()=>{scope='hold';query='';close();change('rows');});
   on('csv',()=>download('CampusKit-split.csv','\ufeff'+R.mapping(g,result,reviewed()),'text/csv;charset=utf-8'));
   on('json',async()=>{
     const here=marker;
     try{
       const sha256=await R.digest(raw);
       if(here!==marker||!modal.open)return;
       const obj=R.recipe(g,result,{sep:table.sep,sha256},pins,reviewed());
       download('CampusKit-split.json',JSON.stringify(obj),'application/json');
     }catch(e){if(here===marker)bad(e);}
   });
   on('ack',clearError,'change');
 }
 function examples(){
   show(t('选一份演练表','Choose a sample'),
     ['walk','fixed','rare'].map((k,i)=>button('','<strong>'+heading(k)+'</strong>'+note([
       t('验证只有 4 条，几条能连到训练？','Which of four validation rows link to train?'),
       t('一份副本碰到固定测试行，哪些记录要先放一边？','A copy links to a fixed test row. What needs review?'),
       t('跑步只来自一位同学，能同时分到两边吗？','All running samples come from one person. Can both sides include running?')
     ][i]),'option','data-sample="'+k+'"')).join('')+
     note(t('切换例子会替换当前表和固定条件。请提前导出需要的方案。','Switching samples replaces the table and pins. Save any plan you need first.')),
     button('template',t('下载校园步态 CSV','Download sample CSV'),'soft grow'));
   all('sample',k=>sample(k),modal);
   on('template',()=>download('CampusKit-source.csv','\ufeff'+G.example(),'text/csv;charset=utf-8'));
 }
 function importDialog(text='',sep=''){
   const large=text.length>250000;
   show(t('导入元数据表','Import metadata'),
     note(t('一行一个样本。用编号代替姓名。可直接粘贴表格，或选择 UTF-8 CSV、TSV 文件。无需图片、音频或特征。','One sample per row. Use IDs instead of names. Paste a table or choose a UTF-8 CSV or TSV. No media or features needed.'))+
     '<input id="file" type="file" hidden accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain">'+
     row(button('choose',t('选文件','Choose file'),'soft grow')+button('fill',t('填入示例','Fill sample'),'grow'))+
     field(t('含表头的清单','Table with headers'),'<textarea id="input" rows="'+(large?4:6)+'" spellcheck="false" autocomplete="off" placeholder="id,subject,clip,label,split&#10;A01,P01,t1,walk,train&#10;A02,P01,t2,stand,val"></textarea>')+
     field(t('分隔符','Separator'),select('sep',[['',t('自动识别','Auto')],[',',t('逗号','Comma')],['tab',t('制表符','Tab')],[';',t('分号','Semicolon')]],sep==='\t'?'tab':sep))+
     note(t('建议含样本编号、来源组、类别、原划分。每行至少有一个非空来源。最多 12 MiB、5 万行、160 万个单元格。','Suggested columns are ID, source, class and current split. Each row needs a source. Up to 12 MiB, 50,000 rows and 1.6 million cells.')),
     button('inspect',t('下一步，选列','Next, map columns'),'primary grow'),true);
   $('input').value=text;
   const inspect=s=>{
     const sep=$('sep').value;
     const parsed=I.read(s,sep==='tab'?'\t':sep);
     mapDialog(s,parsed);
   };
   on('fill',()=>{$('input').value=G.example();$('sep').value='';clearError();});
   on('choose',()=>{$('file').value='';$('file').click();});
   on('inspect',()=>inspect($('input').value));
   on('file',async()=>{
     const f=$('file').files[0],here=marker;if(!f)return;
     try{
       I.check(f.size<=I.limit.bytes,'size');
       const bytes=await f.arrayBuffer();if(here!==marker||!modal.open)return;
       const s=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
       $('input').value=s;inspect(s);
     }catch(e){if(here===marker)bad(e.kind?e:{kind:'encoding'});}
   },'change');
 }
 function mapDialog(text,doc,mode=''){
   const m=doc===table?g.map:I.suggest(doc);
   const fields=doc.cols.map((v,i)=>[i,v]);
   const picker=(key,caption,none)=>field(caption,select('pick'+key,[[-1,none],...fields],m[key]));
   const keys=doc.cols.map((v,i)=>check('key'+i,h(v),m.group.includes(i))).join('');
   show(t('确认原表字段','Map columns'),
     note(t(number(doc.data.length)+' 条记录。修改列后会重置原来的固定条件。',number(doc.data.length)+' records. Remapping resets any group pins.'),'note')+
     '<div class="maps">'+picker('id',t('唯一编号','Sample ID'),t('使用数据行号','Use row numbers'))+
     picker('side',t('原划分','Current split'),t('无划分，全部待分','No existing split'))+
     picker('label',t('单一类别','Single class'),t('只看数量','Skip classes'))+'</div>'+
     '<section id="unassigned">'+check('noTest',t('已确认原表中没有预先指定的测试集','I confirm there is no preassigned test set.'))+'</section>'+
     note(t('划分用 train、val、test。原测试行永不移动。测试行类别可空。若没有样本编号，导出按数据行号对应，之后请勿重排原表。','Use train, val and test. Test rows stay fixed and may have blank classes. If you use row numbers, keep the original order.'))+
     headline(t('勾选 1 至 4 个关联字段','Choose 1–4 source keys'))+
     note(t('同一列有相同值就连起来。选人或原片可以把同一人的多段录制、同一原片的多个版本留在同一侧。不要勾选类别、设备型号等公共属性。','One match in the same column connects two rows. Choose subject or clip IDs to keep related versions together. Avoid class names and common attributes.'))+
     '<div id="keys">'+keys+'</div>'+check('fold',t('来源值忽略大小写并统一全半角','Fold case and normalize key widths (NFKC)'),m.fold)+
     note(t('来源默认去掉首尾空格，保留大小写和前导零。空白不连线，0、NA、未知等文字会作为普通值。','Keys are trimmed. Case and leading zeros are preserved by default. Blank cells do not link. Values like 0, NA and unknown do.')),
     button('backEdit',t('返回表格','Back'),'link')+button('apply',t('检查原划分','Inspect split'),'primary grow'),true);
   const read=k=>+$('pick'+k).value;
   const state=()=>{$('unassigned').hidden=read('side')!==-1;};
   state();on('pickside',state,'change');
   on('backEdit',()=>importDialog(text,doc.sep));
   on('apply',()=>{
     const map={id:read('id'),side:read('side'),label:read('label'),fold:$('fold').checked,
       group:fields.map(x=>x[0]).filter(i=>$('key'+i).checked)};
     I.check(map.side!==-1||$('noTest').checked,'original');
     install(text,doc,map,mode&&JSON.stringify(map.group)===JSON.stringify(m.group)&&map.side===m.side?mode:'');
   });
 }
 function study(){
   // Aggregates reproduced by scripts/eval-split-har.py. Never the user's table.
   const scores=[
     [t('走路','Walk'),607,552,606],[t('上楼','Upstairs'),529,470,528],
     [t('下楼','Downstairs'),489,421,482],[t('坐','Sit'),639,490,561],
     [t('站','Stand'),681,581,614],[t('躺','Lie down'),700,692,700]
   ];
   const head='<div class="activity head"><span>'+t('动作','Activity')+'</span><span>'+t('新同学','Unseen')+'</span><span>'+t('见过此人','Seen')+'</span></div>';
   const lines=scores.map(([k,n,a,b])=>'<div class="activity"><b>'+k+'</b>'+
      [a,b].map((v,i)=>'<span class="rate r'+i+'" style="--q:'+pct(v,n)+'">'+v+' / '+n+'</span>').join('')+'</div>').join('');
   const base='https://github.com/vince0120/campus-kit/blob/main/research/split-study.md';
   show(t('同一批测验，为何相差 7.82 个百分点','Why a 7.82 point gap?'),
     note(t('只使用 UCI HAR 公开训练部分。给每位参与者的每种动作留出约一半片段作测验。用同一套最近邻分类方法，在完全相同的片段上对比。','Only the UCI HAR training partition was used. For each subject and activity, about half the windows were held out. The same nearest-neighbor rule was tested on identical windows.'))+
     row('<div class="answer"><strong>87.96%</strong><span>3,206 / 3,645</span><b>'+t('未见此人','Unseen person')+'</b></div>'+
       '<div class="answer seen"><strong>95.78%</strong><span>3,491 / 3,645</span><b>'+t('见过同一人','Seen person')+'</b></div>','answers')+
     note(t('第一组训练只用其他人。第二组用同一个人的其他记录替换部分同类样本。两边训练数量和每类数量不变。下表为答对数和测验数。','One bank contains only other people. The other replaces some of them with the same person’s remaining windows, matching class counts. Each cell shows correct answers over probes.'))+
     '<div>'+head+lines+'</div>'+
     note(t('如果目标是预测从未见过的人，第一种才符合目标。这里也可能有相邻时间窗重叠，差值只描述这次对照。','For generalization to unseen people, use the first design. Nearby windows can also overlap. This gap describes this comparison only.'),'note')+
     row('<a target="_blank" rel="noopener" href="'+base+'">'+t('复现方法','Reproduce')+' ↗</a>'+
       '<a target="_blank" rel="noopener" href="https://doi.org/10.24432/C54S4K">UCI HAR · CC BY 4.0 ↗</a>')+
     note('Reyes-Ortiz, Anguita, Ghio, Oneto &amp; Parra (2013) · Human Activity Recognition Using Smartphones'),
     button('doneStudy',t('回到我的表','Back to table'),'primary grow'),true);
   on('doneStudy',close);
 }
 function help(){
   show(t('怎样看数据划分','How to check a split'),
     headline(t('1 · 先确定要测谁','1 · Choose what must be new'))+
     note(t('如果要测没见过的人，至少选参与者编号。要测新视频，则选原片编号。取景、拍摄时间或跨站点问题需要另行核对。','For new people, group by subject. For new videos, group by original clip. Review time order, scenes and sites separately.'))+
     headline(t('2 · 读一条关联路径','2 · Trace one link'))+
     note(t('只要输入表中任一关联列有相同的非空值，记录就连到一起。行与行之间也能通过第三条记录间接连在一起。没有找到重合，也要检查关联字段是否完整。','A matching nonempty value within any grouping column connects two rows. A third row can link them indirectly. Missing keys can hide overlap.'))+
     headline(t('3 · 保护原测试集','3 · Respect the original test set'))+
     note(t('测试行保持原样，关联到它的非测试行放到 hold 待核区。原来重合的训练与验证组按组移动。选「查每一行」可指定某一整组的去向。','Test membership is fixed. Related non-test rows go to hold. Train and validation rows move in groups. Open Rows to pin a whole group.'))+
     headline(t('4 · 复核，再训练','4 · Check, then retrain'))+
     note(t('点「方案文件」保存方案。重新打开原表，按相同方式选列，可以用 JSON 复核每一行并恢复。换划分后请从干净起点重训，披露已接触的测试信息。','Under Files, save JSON before closing. Open the original table with the same mapping to verify and restore a plan. Retrain from a clean start and report prior test access.'))+
     '<a target="_blank" rel="noopener" href="'+h(Kit.toolLink('curve',en()))+'">'+t('继续核对断点训练记录 ↗','Check resumed training runs ↗')+'</a>',
     button('helpTemplate',t('拿一份示例表','Sample CSV'),'soft grow')+button('understood',t('明白了','Got it'),'primary grow'),true);
   on('understood',close);
   on('helpTemplate',()=>download('CampusKit-source.csv','\ufeff'+G.example(),'text/csv;charset=utf-8'));
 }
 on('help',help);on('close',close);modal.oncancel=e=>{e.preventDefault();close();};
 on('language',()=>{SplitWords.toggle();render();});
 on('import',()=>importDialog());on('examples',examples);on('outputs',outputs);
 sample();
 if(new URL(location.href).searchParams.get('quiz')==='1'){
   $('proof').scrollIntoView({block:'center'});$('first').focus({preventScroll:true});
 }
})();
