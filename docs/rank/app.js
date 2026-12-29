'use strict';
(()=>{
 const X=TopicMatch,F=TopicForms,R=TopicReport,L=TopicWords;
 const {$,h,icon,download,toast}=Kit,{t,english,rule,short,rank,status,avg,how}=L;
 const modal=$('modal'),busy=$('busy');
 const modes=['sum','worst'];
 const btn=(id,text,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+text+'</button>';
 const bind=(id,fn)=>{if($(id))$(id).onclick=fn;};
 const code=s=>'<code>'+h(s)+'</code>';
 const line=s=>'<p class="hint">'+s+'</p>';
 const label=(s,c='')=>'<span class="status '+c+'">'+h(s)+'</span>';
 const persons=n=>t(n+' 人',n+(n===1?' student':' students'));
 const seats=n=>t(n+' 席',n+(n===1?' seat':' seats'));
 const topics=n=>t(n+' 个题目',n+(n===1?' topic':' topics'));
 const diff=(n)=>n>0?'+'+n:String(n);
 const tag=g=>g.kind==='topic'?t('题目 ','Topic ')+h(g.id):t('共享组 ','Pool ')+h(g.id);
 const capName=x=>x.kind==='pool'?t('共享上限','Shared limit'):t('题目名额','Topic seats');
 const lists=(arr,format=code,max=6)=>arr.slice(0,max).map(format).join(' ')+(arr.length>max?' +'+(arr.length-max):'');
 const glyph=(path,size=19)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
 const seal=glyph('M3 13h9V4M3 4h9m0 0 9 10m-5 0h5V9M3 20h9l9-10');
 const period=7;
 let base=null,trial=null,demo=true,working=false,mode='worst',filter='all',query='',page=0;
 let byTopic,byPool,voters;
 const active=()=>trial?.test||base;
 const current=()=>active()[mode];
 const metrics=()=>current().metrics;
 const opposite=()=>mode==='sum'?'worst':'sum';
 const actualTitle=id=>id?h(byTopic.get(id)?.title||id):t('候补','Waiting');
 const brief=id=>id?code(id)+' '+actualTitle(id):t('候补','Waiting');
 const display=(r,p)=>label(status(r,p),r.rank===1?'first':r.rank===2?'second':r.rank?'later':p.choices.length?'missing':'none');
 const who=id=>voters.get(id);
 const normalize=s=>String(s).normalize('NFKC').toLowerCase().trim();
 function clear(){for(const id of ['error','warning'])$(id).hidden=true;}
 function fail(e){
   const target=$(modal.open?'warning':'error');
   target.textContent=L.message(e);target.hidden=false;
   target.scrollIntoView({block:'nearest'});
 }
 function attempt(fn){clear();try{fn();}catch(e){fail(e);}}
 function show(title,html,actions='',kind=''){
   clear();modal.className=kind;
   $('dialogTitle').textContent=title;$('panel').innerHTML=html;
   $('actions').innerHTML=actions;$('actions').hidden=!actions;
   if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 function done(){return btn('done',t('知道了','Done'),'primary');}
 function close(){modal.close();}
 $('close').innerHTML=icon('close',20);bind('close',close);
 $('actions').addEventListener('click',e=>{if(e.target.closest('#done'))close();});
 busy.oncancel=e=>e.preventDefault();
 async function task(text,fn){
   if(working)return;
   clear();working=true;$('status').textContent=text;busy.showModal();
   await new Promise(r=>setTimeout(r,30));
   try{await fn();}catch(e){busy.close();fail(e);}
   finally{if(busy.open)busy.close();working=false;}
 }
 function resetFilter(){
   filter='all';query='';page=0;$('search').value='';
 }
 function install(plan,session=null,example=false,policy='worst'){
   base=plan;trial=session;demo=example;mode=policy;
   resetFilter();if(modal.open)close();$('workspace').hidden=false;render();
 }
 function loadDemo(){
   install(X.solve(F.sample(english())),null,true,'worst');
 }
 function header(){
   const d=active().d,m=metrics();
   $('demo').hidden=!demo;$('classTitle').textContent=demo?t('城市观察课','Urban fieldwork'):t('本次选题','Project choices');
   $('meta').textContent=[topics(d.topics.length),t('共享组 '+d.pools.length,d.pools.length+(d.pools.length===1?' pool':' pools')),t('复现编号 ','Seed ')+d.seed].join(' · ');
   $('stats').innerHTML=[['all',d.people.length,t('名单人数','Roster')],['placed',m.count,t('分到题目','Placed')],
      ['waiting',m.waiting,t('已填候补','Waiting')],['blank',m.blank,t('未填志愿','No entry')]].map(([k,n,name])=>
     '<button data-stat="'+k+'" aria-pressed="'+(filter===k&&!query)+'"><b>'+n+'</b><span>'+name+'</span></button>').join('');
   $('explain').innerHTML=icon('info',16)+t('规则与并列处理','Rules and ties');
 }
 function distribution(m){
   const nums=[m.first,m.profile[1]||0,m.count-m.first-(m.profile[1]||0)];
   const tags=t(['第一志愿','第二志愿','第三及以后'],['First','Second','Third or later']);
   return '<span class="bar" aria-hidden="true">'+nums.map((n,i)=>n?'<i class="c'+i+'" style="flex:'+n+'"></i>':'').join('')+'</span>'+
     '<span class="legend">'+nums.map((n,i)=>'<span><i class="c'+i+'"></i>'+tags[i]+' <b>'+n+'</b></span>').join('')+'</span>';
 }
 function policies(){
   $('policies').innerHTML=modes.map(k=>{
     const m=active()[k].metrics;
     return '<button class="policy" data-rule="'+k+'" aria-pressed="'+(mode===k)+'">'+
       '<span class="between"><b>'+rule(k)+'</b><span class="check">'+(mode===k?icon('check',16):'')+'</span></span>'+
       '<span class="numbers"><span>'+t('平均顺位','Average')+' <strong>'+avg(m)+'</strong></span>'+
       '<span>'+t('最末顺位','Worst')+' <strong>'+(m.worst||'—')+'</strong></span></span>'+
       distribution(m)+'</button>';
   }).join('');
 }
 function changedRows(key=mode){return trial?.changes[key]||[];}
 function changeBox(){
   const box=$('trial');box.hidden=!trial;if(!trial){box.innerHTML='';return;}
   const changes=F.updateList(base.d,trial.test.d),m=metrics(),before=base[mode].metrics;
   box.innerHTML='<div class="grow"><div class="row wrap">'+label(t('试算中','Scenario'),'second')+
     '<b>'+lists(changes,x=>tag(x)+' '+x.from+' → '+x.cap,3)+'</b></div>'+
     '<p>'+t('分到题目 ','Placed ')+before.count+' → '+m.count+'　'+t('候补 ','Waiting ')+before.waiting+' → '+m.waiting+
     '　'+t('结果改变 ','Changed ')+changedRows().length+'</p></div><div class="actions">'+
     btn('seeMoves',t('看变化','Changes'),'primary')+btn('back',t('返回原方案','Reset trial'))+'</div>';
   bind('seeMoves',()=>moves('trial'));
   bind('back',()=>{trial=null;resetFilter();render();toast(t('已回到原方案','Back to the original plan'));});
 }
 function filterNames(){
   const x=L.filters();
   if(!trial)delete x.moved;
   return {all:x.all,placed:t('已分配','Placed'),...x};
 }
 const hasAlt=r=>r.options.length+Number(r.canWait)>1;
 function different(){
   return X.differences(active()[opposite()].rows,current().rows);
 }
 function list(){
   const here=current(),delta=new Set(different().map(x=>x.id)),moved=new Set(changedRows().map(x=>x.id));
   const names=filterNames();
   if(!(filter in names))filter='all';
   $('filter').innerHTML=Object.entries(names).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');$('filter').value=filter;
   const q=normalize(query);
   const hits=here.rows.flatMap((r,i)=>{
     const p=who(r.id);
     const ok={all:true,placed:!!r.topic,waiting:!r.topic&&p.choices.length,blank:!p.choices.length,
      first:r.rank===1,other:r.rank>1,flex:hasAlt(r),different:delta.has(r.id),moved:moved.has(r.id)};
     if(!ok[filter]||q&&!normalize([r.id,r.topic,byTopic.get(r.topic)?.title||''].join(' ')).includes(q))return [];
     return [{r,p,i}];
   });
   const last=Math.max(0,Math.ceil(hits.length/period)-1);page=Math.min(last,page);
   $('heading').textContent=t('试排名单','Roster')+' · '+hits.length;
   $('compare').innerHTML=seal+t('两种分法相差 '+delta.size+' 人',delta.size+(delta.size===1?' difference':' differences'));
   const host=$('rows');
   host.innerHTML=hits.slice(page*period,(page+1)*period).map(({r,p,i})=>{
     const topic=r.topic?code(r.topic)+' '+actualTitle(r.topic):
       p.choices.length?t('暂无可分名额','Waiting for a seat'):t('没有填写志愿','No choices submitted');
     const flex=hasAlt(r);
     return '<button data-person="'+i+'" class="student'+(!r.topic&&p.choices.length?' wait':'')+'"><b>'+h(r.id)+'</b>'+
       '<span class="topic">'+topic+(flex?'<small>'+t('有同等方案','Alternative available')+'</small>':'')+'</span>'+
       display(r,p)+icon('right',15)+'</button>';
   }).join('')||'<div class="empty">'+t('没有匹配的记录','No matching entries')+'</div>';
   $('pager').hidden=!last&&filter==='all'&&!q;
   $('pager').innerHTML=btn('all',t('看全部','All'),'link')+
     (last?'<div class="row">'+btn('prev',icon('left',15))+'<span class="hint">'+(page+1)+' / '+(last+1)+'</span>'+btn('next',icon('right',15))+'</div>':'');
   bind('all',()=>{resetFilter();header();list();});
   if(last){
     $('prev').disabled=!page;$('next').disabled=page===last;
     $('prev').setAttribute('aria-label',t('上一页','Previous'));
     $('next').setAttribute('aria-label',t('下一页','Next'));
     for(const [id,move] of [['prev',-1],['next',1]])bind(id,()=>{page+=move;list();scrollRoster();});
   }
   $('tip').textContent=t('点代号核对志愿。标有「同等方案」的同学，在同一规则下还可能分到别的题目或进入候补。','Select a student to inspect their choices. Alternative placements can match the same objective values.');
 }
 function scrollRoster(){$('roster').scrollIntoView({block:'start'});}

 function resources(){
   const {cut:c}=active(),m=metrics();
   const caption=c.missing?t('为什么还有 '+c.missing+' 人候补？','Waiting list · '+c.missing):
     m.count?t('填报者都能分到','Everyone who chose fits'):t('还没有人填报','No ranked choices yet');
   const rows=c.boundary;
   $('cut').innerHTML='<div class="between wrap"><h2>'+caption+'</h2>'+btn('showCut',t('看依据','See why'),'link')+'</div>'+
     (c.missing?'<div class="funnel"><div><strong>'+c.people.length+'</strong><span>'+t('填报人数','Students')+'</span></div>'+
       icon('arrow',16)+'<div><strong>'+c.projects.length+'</strong><span>'+t('涉及题目','Listed topics')+'</span></div>'+
       icon('arrow',16)+'<div><strong>'+c.seats+'</strong><span>'+t('名额上限','Seats at most')+'</span></div></div>'+
       '<p class="cutText">'+t('这些志愿最多能安排 '+c.seats+' 人。重新分配也至少有 '+c.missing+' 人候补。','Their choices allow at most '+c.seats+' placements. At least '+persons(c.missing)+' must wait.')+'</p>'+
       '<div class="limitList">'+rows.slice(0,3).map(r=>'<div class="between wrap"><span>'+tag(r)+'</span><b>'+seats(r.cap)+'</b></div>').join('')+
       (rows.length>3?line(t('另有 ','Plus ')+(rows.length-3)+t(' 条上限',' more limits')):'')+'</div>'+
       '<div class="actions boost">'+btn('addOne',c.fixes.length===1?testLabel(c.fixes[0]):t('试算增加名额','Test extra seats'),'primary')+
         (c.open.length?btn('extra',t('不加名额呢？','Without extra seats?'),'link'):'')+'</div>':
       '<p class="cutText">'+(m.count?t('每个人都落在自己填过的志愿内。未填志愿的同学单独保留。','Each placed student gets a listed choice. Empty ballots are counted separately.'):
       t('请先录入志愿。空白行不会被安排到未选的题目。','Enter choices to begin. Empty ballots never get an unlisted topic.'))+'</p>')+
     (m.blank?'<div class="between wrap blankLine"><span>'+t('另有 ','Also ')+persons(m.blank)+t(' 未填，未计入候补',' with no entry')+'</span>'+
      btn('showBlank',t('查看','View'),'link')+'</div>':'');
   bind('showCut',proof);bind('showBlank',()=>selectFilter('blank'));bind('extra',volunteer);
   bind('addOne',()=>c.fixes.length===1?testFix(c.fixes[0]):fixOptions());
   const resources=[...m.pools.map(a=>({...a,kind:'pool'})),...m.topics.map(a=>({...a,kind:'topic'}))];
   $('room').innerHTML='<div class="between wrap"><h3>'+t('名额使用','Seats in use')+'</h3>'+
     btn('limits',icon('edit',15)+t('调整名额','Test limits'),'link')+'</div>'+
     '<div class="capacity">'+resources.slice(0,7).map(r=>'<div class="between">'+
       '<span>'+(r.kind==='pool'?label(t('共享','Pool'),'shared')+' '+h(r.id):brief(r.id))+
       (r.pool?' <small>· '+h(r.pool)+'</small>':'')+'</span>'+
       '<span class="usage"><i><em style="width:'+(r.cap?100*r.taken/r.cap:0)+'%"></em></i><b>'+r.taken+' / '+r.cap+'</b></span></div>').join('')+'</div>'+
     (resources.length>7?btn('allLimits',t('查看全部 ','See all ')+resources.length,'link'):'');
   bind('limits',customLimits);bind('allLimits',customLimits);
 }
 function render(){
   const d=active().d;
   byTopic=new Map(d.topics.map(t=>[t.id,t]));byPool=new Map(d.pools.map(t=>[t.id,t]));voters=new Map(d.people.map(t=>[t.id,t]));
   header();policies();changeBox();resources();list();
   $('announce').textContent=rule(mode)+' · '+persons(metrics().count)+t(' 已分配',' placed');
 }
 function selectFilter(k){resetFilter();filter=k;header();list();scrollRoster();}
 function jump(){document.querySelector('.roll').scrollIntoView({block:'start'});}
 function proof(){
   const c=active().cut,m=metrics();
   const section=(title,html)=>'<div class="group"><h3>'+title+'</h3>'+html+'</div>';
   show(t('名额够不够','Do the choices fit?'),
     (c.missing?
       '<div class="note"><b>'+persons(c.people.length)+' − '+seats(c.seats)+' = '+persons(c.missing)+'</b><p>'+
       t('以下这组人只填过下列题目。这些上限合起来只够其中一部分人。当前方案正好达到可分配人数的上限。','The students below chose only the listed topics. The limits cover fewer students than the group needs. The current plan reaches the maximum feasible count.')+'</p></div>'+
       section(t('受限的学生','Affected students'),'<div class="chips">'+c.people.map(code).join('')+'</div>')+
       section(t('他们填过的题目','Topics they listed'),'<div class="chips">'+c.projects.map(id=>'<span>'+brief(id)+'</span>').join('')+'</div>')+
       section(t('合起来的名额上限','Combined upper bound'),'<div class="limitList">'+c.boundary.map(r=>'<div class="between wrap"><span>'+tag(r)+'</span><b>'+seats(r.cap)+'</b></div>').join('')+'</div>')+
       line(t('同一名额只计一次。若共享上限已经计入，其覆盖的题目不会再加一次。可能还有其他同样紧的上限组合。','No seat is counted twice. Topics covered by a shared limit are not added again. Other equally tight bounds may exist.')):
       '<p class="note">'+(m.count?t('可以给所有填了志愿的人分到题目。','All students with ranked choices can be placed.'):t('还没有人填报。','No ranked choices yet.'))+'</p>')+
     '<p>'+t('已填但暂时没分到的同学有 ','Submitted but waiting · ')+persons(m.waiting)+t('。未填志愿的有 ','. No choices · ')+persons(m.blank)+t('。','. ')+
     t('计算只看列出的题目、各题席位和共享上限。不会将未填题目作为兜底。','Only listed options, topic seats and shared quotas enter this calculation.')+'</p>',
     (c.open.length?btn('extraMore',t('可征询的增报题目','Voluntary additions'),'soft'):'')+done());
   bind('extraMore',volunteer);
 }
 function volunteer(){
   const c=active().cut;
   show(t('不加名额，征询谁的意愿？','Who could volunteer for another topic?'),
     '<p>'+t('从下面的学生中选任意一位。只要这位同学愿意多填下方任一题目，就能找到多安排 1 人的方案。','Any one of the students below could voluntarily add any one of the topics shown. That single addition would allow one more placement.')+'</p>'+
     '<div class="group"><h3>'+t('可征询的学生','Students to consult')+'</h3><div class="chips">'+c.people.map(code).join('')+'</div></div>'+
     '<div class="group"><h3>'+t('可增报的题目','Topics they could add')+'</h3><div class="chips">'+c.open.map(id=>'<span>'+brief(id)+'</span>').join('')+'</div></div>'+
     '<p class="note">'+t('有些题目现在已经满额，也可能通过连带调换腾出位置。每次只看新增一项的影响，多个改动的收益不能直接相加。受益者可能是另一人。','Some topics can open through a chain of moves. Gains from separate changes cannot be added together. Someone else may be the student who benefits.')+'</p>'+
     line(t('没有改动任何人的志愿。仅在本人同意后更改原表并重新试分。','No ballot has changed. Edit the original choices only with permission, then run the allocation again.')),
     done());
 }
 function testLabel(group){
   if(group.length>1)return t('两项一起加 1','Raise both by 1');
   const g=group[0];
   return tag(g)+t(' 试加 1 席',' +1 seat');
 }
 function fixOptions(){
   const {fixes}=active().cut;
   show(t('哪一项能多安排一人？','Which change would place one more?'),
     '<p>'+t('每一行单独试算。若两项要一起加，只改其中一项无法多安排人。','Test one row at a time. Where two limits are shown, both must rise to place another student through that route.')+'</p>'+
     '<div class="choiceList">'+fixes.map((group,i)=>'<button data-fix="'+i+'"><span>'+group.map(r=>tag(r)+'　'+r.cap+' → '+(r.cap+1)).join('<br>')+'</span>'+icon('right')+'</button>').join('')+'</div>'+
     line(t('列出所有能单独奏效的增额，以及部分需要同时增加题目和共享上限的组合。','Includes every effective single-seat change and selected pairs that need both limits raised.')),
     btn('custom',t('自定名额','Custom limits'),'soft'));
   bind('custom',customLimits);$('panel').querySelector('.choiceList').onclick=e=>{
     const b=e.target.closest('[data-fix]');if(b)testFix(fixes[+b.dataset.fix]);
   };
 }
 function applyChanges(d){
   const edits=F.updateList(base.d,d);
   if(!edits.length){trial=null;if(modal.open)close();resetFilter();render();jump();return;}
   task(t('核对两种分法','Checking both rules'),()=>{
     const next=X.simulate(base,edits);trial=next;
     if(modal.open)close();resetFilter();render();jump();moves('trial');
   });
 }
 function testFix(group){
   attempt(()=>applyChanges(X.changed(active().d,group.map(v=>({...v,cap:v.cap+1})))));
 }
 function customLimits(){
   const m=metrics(),d=active().d;
   const items=[...m.pools.map(r=>({...r,kind:'pool'})),...m.topics.map(r=>({...r,kind:'topic'}))];
   show(t('试调名额','Try different seat counts'),
     '<p>'+t('改一项或多项，上限填 0 可暂停。志愿序号保持原样。试算结果始终与最初录入的名额比较。','Edit one or more limits. Use 0 to pause a topic. Original ranks are kept. Comparisons use the initial capacities.')+'</p>'+
     '<input type="search" id="findCap" placeholder="'+t('搜索题目或共享组','Filter topics or pools')+'" aria-label="'+t('筛选名额','Filter limits')+'">'+
     '<div class="adjust">'+items.map((v,i)=>'<label><span>'+(v.kind==='pool'?tag(v):brief(v.id))+
       '<small>'+capName(v)+' · '+t('已用 ','Used ')+v.taken+(v.pool?' · '+h(v.pool):'')+'</small></span>'+
       '<input type="number" aria-label="'+capName(v)+' '+h(v.id)+'" min="0" max="999" step="1" data-limit="'+i+'" value="'+v.cap+'"></label>').join('')+'</div>',
     btn('undoLimits',t('填回原值','Original limits'),'link')+btn('calculate',t('试算变化','Compare results'),'primary'));
   const boxes=[...document.querySelectorAll('[data-limit]')];
   $('findCap').oninput=()=>{
     for(const x of boxes)x.parentElement.hidden=!normalize(x.parentElement.textContent).includes(normalize($('findCap').value));
   };
   bind('undoLimits',()=>boxes.forEach((x,i)=>{
     const a=items[i];x.value=(a.kind==='topic'?base.d.topics:base.d.pools).find(r=>r.id===a.id).cap;
   }));
   bind('calculate',()=>attempt(()=>{
     const updates=boxes.map((x,i)=>({id:items[i].id,kind:items[i].kind,cap:x.valueAsNumber}));
     if(!updates.some((u,i)=>u.cap!==items[i].cap))throw Error('updates');
     applyChanges(X.changed(d,updates));
   }));
 }

 function changesTable(rows,from,to){
   if(!rows.length)return '<p class="note">'+t('名单没有变化。','The roster is unchanged.')+'</p>';
   const slot=(id,n)=>id?code(id)+'<small>'+rank(n)+'</small>':t('候补','Waiting');
   return '<div class="changeGrid"><div class="delta head"><b>'+t('代号','Student')+'</b><b>'+from+'</b><i></i><b>'+to+'</b></div>'+
     rows.map(r=>'<div class="delta"><b>'+h(r.id)+'</b><span>'+slot(r.from,r.rankFrom)+'</span>'+icon('arrow',16)+'<span>'+slot(r.to,r.rankTo)+'</span></div>').join('')+'</div>';
 }
 function summary(m){
   return '<div class="measure"><span>'+t('分到题目','Placed')+' <b>'+m.count+'</b></span><span>'+t('平均顺位','Average')+' <b>'+avg(m)+'</b></span>'+
     '<span>'+t('最末顺位','Worst')+' <b>'+(m.worst||'—')+'</b></span></div>';
 }
 function moves(kind){
   const testing=kind==='trial',old=testing?base[mode]:active()[opposite()],now=current();
   const left=testing?t('原方案','Original'):short(opposite());
   const right=testing?t('试算后','Trial'):short(mode);
   const changes=testing?changedRows():different();
   const adjustments=testing?F.updateList(base.d,trial.test.d):[];
   show(testing?t('名额变化的影响','Impact of changing limits'):t('两种分法相差在哪','Who changes between rules?'),
     (testing?'<div class="chips">'+adjustments.map(a=>'<span>'+tag(a)+'　'+a.from+' → '+a.cap+'</span>').join('')+'</div>':'')+
     '<div class="group"><b>'+left+'</b>'+summary(old.metrics)+'<b>'+right+'</b>'+summary(now.metrics)+'</div>'+
     '<p class="note">'+(testing?rule(mode)+' · ':'')+
       t('分到题目的人数变化为 ','Change in placements · ')+diff(now.metrics.count-old.metrics.count)+
       t('，有 ','. ')+persons(changes.length)+t(' 的结果不同。',' with a different outcome.')+'</p>'+
     changesTable(changes,left,right)+
     line(testing?t('两种分法各自与原方案比较。满足该规则的目标后，优先少改动原名单，再按复现编号打破并列。试算不覆盖录入的数据。','Each rule uses its own baseline. After meeting its objectives, the trial minimizes changed placements, then uses the seed. Inputs remain intact.'):
     t('展示按当前复现编号选出的两份具体名单。同一规则可能还有其他同等方案。','Two particular rosters at the current seed. Other equivalent rosters may exist.')),
     (testing?btn('further',t('再调名额','Edit limits'),'soft'):'')+done());
   bind('further',customLimits);
 }
 function student(i){
   const r=current().rows[i],p=who(r.id),next=active()[opposite()].rows[i];
   const other=r.options.filter(x=>x!==r.topic);
   if(r.topic&&r.canWait)other.push('');
   const cards=p.choices.map((group,j)=>'<div class="rankLine"><span>'+rank(j+1)+'</span><div>'+
     group.map(id=>{
       const topic=byTopic.get(id),a=byPool.get(topic.pool);
       return '<div class="topicChoice"><div>'+brief(id)+'</div>'+
         (r.topic===id?label(t('当前','Chosen'),'first'):other.includes(id)?label(t('同等可选','Possible'),'second'):
         (!topic.cap||a?.cap===0?label(t('暂停','Paused'),'missing'):'') )+'</div>';
     }).join('')+'</div></div>').join('');
   const currentText=v=>v.topic?brief(v.topic)+'　'+display(v,p):display(v,p);
   show(t('学生 ','Student ')+r.id,
     '<div class="group"><div class="between wrap"><span>'+rule(mode)+'</span><b>'+currentText(r)+'</b></div>'+
      '<div class="between wrap"><span>'+rule(opposite())+'</span><b>'+currentText(next)+'</b></div></div>'+
     (cards?'<div class="rankList">'+cards+'</div>':'<p class="note">'+t('未填写志愿。请先征询本人意愿，不会自动分配剩余题目。','No choices. Ask the student first. Spare topics are never assigned automatically.')+'</p>')+
     (other.length?
       '<div class="group"><h3>'+rule(mode)+' · '+t('还能怎么分？','Other possible outcomes')+'</h3>'+
       '<p>'+t('下列每一项都能单独实现，且不改变这套规则的最优目标。点开看需要谁一起换。','Each option can be achieved separately at the same objective values. Select one to see who else would move.')+'</p>'+
       '<div class="actions">'+other.map((k,j)=>'<button class="soft" data-alt="'+j+'">'+(k?t('试分到 ','Try ')+h(k):t('试为候补','Try waiting'))+icon('right',14)+'</button>').join('')+'</div></div>'+
       '<div id="witness" class="stack" hidden></div>':
       p.choices.length?line(t('在当前规则和名额下，保持目标值不变时，这位同学没有其他结果。','At the same objective values and limits, this student has no other outcome.')):'')+
     line(t('比较同等方案时忽略复现编号和试算中尽量少改的偏好。平均优先只固定人数与总顺位，最末顺位可能变化。','Equivalence ignores the seed and the preference for fewer changes. Under Lowest average, only the count and rank sum stay fixed. The worst rank can change.')),
     done());
   for(const b of $('panel').querySelectorAll('[data-alt]'))b.onclick=()=>attempt(()=>{
     const alt=current().witness(r.id,other[+b.dataset.alt]);
     for(const c of $('panel').querySelectorAll('[data-alt]'))c.setAttribute('aria-pressed',String(c===b));
     $('witness').innerHTML='<div class="note"><b>'+t('一种可行变化','One possible reassignment')+'</b>'+summary(alt.metrics)+'</div>'+
       changesTable(alt.changes,t('当前','Current'),t('同等方案','Alternative'))+
       line(t('这里只展示一份完整可行的变化。当前名单不会被修改，各人的替代方案不能任意拼在一起。','This is one feasible set of moves. The roster stays unchanged. Separate alternatives cannot necessarily be combined.'));
     $('witness').hidden=false;$('witness').scrollIntoView({block:'nearest'});
   });
 }
 function rules(){
   const d=active().d,m=metrics();
   const profile=m.profile.map((n,i)=>'<div class="between"><span>'+rank(i+1)+'</span><b>'+persons(n)+'</b></div>').join('');
   show(t('先保证人数，再比较顺位','Placement comes first'),
     '<p>'+t('两种规则都先让尽可能多的填报者分到一个已填题目。题目名额和共享上限同时生效。候补和未填都不计入顺位，填报之外的题目不会自动加入。','Both maximize placements on listed topics. Topic seats and shared limits apply together. Waiting and empty ballots are excluded from ranks. No new preference is inferred.')+'</p>'+
     '<div class="group">'+modes.map(k=>'<div><b>'+rule(k)+'</b><p>'+how(k)+'</p></div>').join('')+'</div>'+
     '<p>'+t('顺位越小越靠前。A=B、C 表示 A 和 B 并列第一，C 是第二。暂停某题不会把后面的志愿往前挪。','Lower ranks are better. With A=B then C, A and B share first place and C is second. Pausing a topic preserves later ranks.')+'</p>'+
     '<p class="note">'+t('当前复现编号为 ','Current tie seed · ')+d.seed+
       t('。同分时按固定顺序为选择生成权重，取总权重较低的方案。调整名额时会先尽量少改原名单。输入和编号相同就能复算。请事先约定编号，这种方法不保证人人等概率。','. Weights for each option are generated in a fixed order. A trial prefers fewer changes before minimizing total tie weight. Agree on the seed in advance. This does not guarantee equal odds.')+'</p>'+
     (profile?'<div class="group"><h3>'+rule(mode)+' · '+t('顺位分布','Assigned ranks')+'</h3>'+profile+'</div>':'')+
     line(t('这里只处理学生单向志愿，每人至多一个题目。未考虑导师偏好、成绩、成组录取、最低开班人数或学校优先级。需有这些规则时，请另行审核。','One-sided preferences and one placement per student. Supervisor rankings, grades, team applications, minimum group sizes and institutional priorities require additional review.')),
     done());
 }

 function edit(){
   const d=base.d,fields=F.forms(d,english());
   const hints=t({
    topics:'按题号、题目、名额、共享组排列。共享组可以留空，名额 0 表示暂停。',
    people:'每人一行。第一列为学生代号，从第二列起按顺位填题号，并列用 = 连接。只有代号的行计为未填。',
    pools:'每行填共享组代号和总上限。同一导师带多个题目时可共用一个上限。没有共享组可清空此表。'
   },{
    topics:'Use code, title, seats and optional pool. Set seats to 0 to pause.',
    people:'Start each row with a student ID. Rank topic codes in successive columns. Join ties with =. An ID alone is an empty ballot.',
    pools:'Use a pool ID and total limit per row. Several topics may share a supervisor. Clear this table if unused.'
   });
   let tab='topics',workbook=null;
   show(t('录入选题志愿','Enter project choices'),
     '<p>'+t('从表格复制粘贴，或逐页导入 CSV、TSV、XLSX。用短代号代替真实姓名与学号，数字代号请存成文本。','Paste from a spreadsheet or import CSV, TSV or XLSX by tab. Use short aliases instead of names or student numbers. Format numeric IDs as text.')+'</p>'+
     (demo||trial?'<div class="note">'+(demo?t('当前内容是示例，可先清空三张表。','These are demo values. Clear all three tables to start fresh.'):
       t('编辑的是试算前的三张原表。重新计算会清空名额试算。','These are the original inputs. Running again clears the trial.'))+'</div>':'')+
     '<div class="between wrap"><div class="tabs">'+F.kinds.map(k=>'<button data-tab="'+k+'">'+L.label(k)+'</button>').join('')+'</div>'+
     btn('blankAll',t('清空三表','Clear tables'),'link')+'</div>'+
     '<p id="inputHint"></p>'+
     F.kinds.map(k=>'<textarea spellcheck="false" autocomplete="off" wrap="off" id="data-'+k+'" aria-label="'+L.label(k)+'" rows="8">'+h(fields[k])+'</textarea>').join('')+
     '<div class="between wrap"><button class="soft" id="pick">'+icon('upload')+'<span id="chooseFile"></span></button>'+
       '<input type="file" id="file" hidden accept=".xlsx,.csv,.tsv,.txt">'+btn('template',t('下载示例三表','Example files'),'link')+'</div>'+
     '<div class="row wrap" id="sheets" hidden><select class="grow" id="sheet" aria-label="'+t('工作表','Worksheet')+'"></select>'+
       btn('import',t('读入此表','Import sheet'),'soft')+btn('cancelSheet',t('取消','Cancel'),'link')+'</div>'+
     '<div class="between wrap seed"><label for="seed">'+t('复现编号','Tie seed')+'</label>'+
       '<input type="number" inputmode="numeric" id="seed" value="'+d.seed+'" min="1" max="2147483647"></div>'+
     line(t('最多 400 人、250 个题目，每人 24 档，共 9,000 项志愿。复现编号影响同分选项，建议收集志愿前约定。用大写字母开头的短代号，避免空格或公式。','Up to 400 students, 250 topics and 24 ranks per student with 9,000 choices in total. Agree on the tie seed before collecting ballots. Use simple IDs such as S01.'))+
     '<input type="file" id="snapshot" accept=".json" hidden>',
     btn('loadBackup',t('恢复 JSON','Open backup'),'link')+btn('run',t('开始试分','Run allocation'),'primary'),'wide');
   const select=k=>{
     tab=k;workbook=null;$('run').disabled=false;$('sheets').hidden=true;$('file').value='';clear();
     for(const button of $('panel').querySelectorAll('[data-tab]'))button.setAttribute('aria-pressed',String(button.dataset.tab===k));
     for(const other of F.kinds)$('data-'+other).hidden=other!==k;
     $('inputHint').textContent=hints[k];$('chooseFile').textContent=t('导入','Import ')+L.label(k);
   };
   for(const b of $('panel').querySelectorAll('[data-tab]'))b.onclick=()=>select(b.dataset.tab);
   select(tab);
   function clearTables(){
     const temp=Object.fromEntries(F.kinds.map(k=>[k,$('data-'+k).value]));
     for(const k of F.kinds)$('data-'+k).value=F.lines(d,k,english())[0].join('\t')+'\n';
     select('topics');$('blankAll').textContent=t('撤销清空','Undo clear');
     bind('blankAll',()=>{
       for(const k of F.kinds)$('data-'+k).value=temp[k];
       $('blankAll').textContent=t('清空三表','Clear tables');select('topics');bind('blankAll',clearTables);
     });
   }
   bind('blankAll',clearTables);
   bind('cancelSheet',()=>select(tab));
   bind('template',()=>task(t('生成三张 CSV 表','Preparing sample CSVs'),async()=>{
     download('CampusKit-topic-template.zip',await R.template(F.sample(english())),'application/zip');
   }));
   const readSheet=async i=>{
     const text=await workbook.read(i);
     if(text.length>600000)throw Error('size');
     $('data-'+tab).value=text;$('sheets').hidden=true;$('run').disabled=false;
   };
   bind('pick',()=>{$('file').value='';$('file').click();});
   $('file').onchange=()=>{
     const f=$('file').files[0];if(!f)return;
     task(t('读取表格','Reading sheet'),async()=>{
       $('sheets').hidden=true;$('run').disabled=false;workbook=await F.open(f);
       if(workbook.choices.length<2)await readSheet(workbook.choices[0]?.i);
       else{
         $('sheets').hidden=false;$('run').disabled=true;$('sheet').innerHTML=workbook.choices.map(s=>'<option value="'+s.i+'">'+h(s.name)+'</option>').join('');
       }
     });
   };
   bind('import',()=>task(t('读取工作表','Reading worksheet'),async()=>readSheet(+$('sheet').value)));
   bind('loadBackup',()=>{$('snapshot').value='';$('snapshot').click();});
   $('snapshot').onchange=()=>{
     const f=$('snapshot').files[0];if(!f)return;
     task(t('检查备份并重新试分','Validating backup and recomputing'),async()=>{
       if(f.size>2500000||!/\.json$/i.test(f.name))throw Error('backup');
       const restored=F.restore(await f.text());
       install(restored.base,restored.trial,false,restored.rule);jump();
     });
   };
   bind('run',()=>task(t('比较两种分法','Comparing rules'),()=>{
     try{
       const input=Object.fromEntries(F.kinds.map(k=>[k,$('data-'+k).value]));
       const clean=F.parse(input,$('seed').value);
       install(X.solve(clean),null,false,mode);jump();
     }catch(e){
       let part=e.part;
       if(!part&&['unknownPool','topics','title'].includes(e.message))part='topics';
       if(!part&&['unknownTopic','tier','people','repeatedChoice','ranks','links'].includes(e.message))part='people';
       if(part)select(part);
       throw e;
     }
   }));
 }
 function exportPlan(){
   show(t('导出选题方案','Export the plan'),
    '<div class="group"><h3>'+t('全班讨论用','For class discussion')+'</h3>'+
     '<p>'+t('单页 HTML 可离线打开或打印，只列人数、顺位分布、复现编号和两种规则的结果。不含姓名、题名、个人代号和志愿。小班仍需考虑能否由汇总反推出个人。','Print or open the HTML offline. Only totals, rank distributions, seed and rule comparisons are shown. It omits names, titles, IDs and ballots. Consider disclosure risk in small classes.')+'</p>'+
     '<div class="actions">'+btn('summary',icon('download')+t('下载汇总页','Download summary'),'primary')+'</div></div>'+
    '<div class="group"><h3>'+t('负责人留存','For the organizer')+'</h3>'+
    '<p>'+t('ZIP 含两种分法的个人结果和同等选项、三张 CSV 表、汇总页及 JSON 备份。有名额试算时会附变化表。用「录入志愿」里的「恢复 JSON」重新计算。','The ZIP includes both rosters, equivalent options, the three CSV inputs, a summary and a JSON backup. Capacity trials include change lists. Use Enter choices → Open backup to recompute.')+'</p>'+
    '<label class="confirm"><input type="checkbox" id="agree"><span>'+t('我知道明细包含个人志愿，会妥善保管。','I will keep individual ballots private.')+'</span></label>'+
    '<div class="actions">'+btn('private',icon('download')+t('保存明细 ZIP','Save private ZIP'),'soft')+'</div></div>'+
    line(t('表格中的候选结果是逐人独立判断的，不可任意拼接成新名单。','Alternatives are computed one student at a time and cannot freely be combined.')));
   bind('summary',()=>{download('CampusKit-topic-summary.html',R.summary(base,trial,mode),'text/html;charset=utf-8');close();});
   bind('private',()=>attempt(()=>{
     if(!$('agree').checked)throw Error('confirm');
     task(t('生成本地备份','Building private archive'),async()=>{
       download('CampusKit-topic-private.zip',await R.privateFiles(base,trial,mode),'application/zip');close();
     });
   }));
 }
 function help(){
   show(t('先试城市观察课','Try the fieldwork class'),
     '<ol class="steps"><li>'+t('示例有 11 人。1 人没填，另有 1 人填了却在候补。两种分法都能安排 9 人。比较第一志愿人数与最末顺位，看取舍。','Of 11 students, one did not submit and one is waiting. Both rules place nine. Compare the number of first choices and the worst rank.')+'</li>'+
     '<li>'+t('点候补的 S03，看能否在保持同样结果指标的情况下拿到 A。点同等方案会列出需要一同变化的人。','Select S03 on the waitlist. Can they get A without changing the objective values? Open an alternative to see who else moves.')+'</li>'+
     '<li>'+t('A 和 B 各有两席，共用 LAB 的三席上限。只加 B 不够。给 LAB 多加一席，查看变动的两个人。用「返回原方案」复原。','A and B each have two seats but share a three-seat LAB limit. Raising B alone is insufficient. Raise LAB by one to see two changes. Reset the trial afterwards.')+'</li></ol>'+
     '<p class="note">'+t('新数据请点「录入志愿」。分配只使用填写的题目、名额、共享限制与复现编号。个人数据留在当前页，刷新前请导出备份。','Use Enter choices for your own data. Project choices, capacities, shared limits and the seed stay on this page. Export a backup before refreshing.')+'</p>'+
     '<p>'+t('已经选上课程，想和其他同学对换班级？试试','Already enrolled and seeking a different section? Try ')+
     '<a href="'+Kit.toolLink('swap',english())+'" target="_blank" rel="noopener">'+t('换班试排','Section Swap')+' ↗</a></p>',
     btn('why',t('了解规则','See rules'),'soft')+done());
   bind('why',rules);
 }
 bind('edit',edit);bind('export',exportPlan);bind('help',help);bind('explain',rules);bind('compare',()=>moves('compare'));
 bind('language',()=>{
   L.change();
   if(demo){
     const edits=trial?F.updateList(base.d,trial.test.d):[];
     base=X.solve(F.sample(english()));
     trial=edits.length?X.simulate(base,edits):null;
   }
   render();
 });
 bind('reset',()=>{
   if(demo&&!trial){loadDemo();jump();return;}
   show(t('载入示例','Load demo'),'<p>'+t('将清空当前输入与试算结果。需要留存时请先取消并导出明细。','Loading the demo clears this session. Close and export your plan first if needed.')+'</p>',
     btn('replace',t('载入示例','Load demo'),'primary'));
   bind('replace',()=>{loadDemo();jump();});
 });
 $('stats').onclick=e=>{const b=e.target.closest('[data-stat]');if(b)selectFilter(b.dataset.stat);};
 $('policies').onclick=e=>{
   const b=e.target.closest('[data-rule]');if(!b)return;
   mode=b.dataset.rule;page=0;render();
   $('policies').querySelector('[aria-pressed=true]').focus({preventScroll:true});
 };
 $('rows').onclick=e=>{const b=e.target.closest('[data-person]');if(b)student(+b.dataset.person);};
 $('search').oninput=()=>{query=$('search').value;page=0;header();list();};
 $('filter').onchange=()=>{filter=$('filter').value;page=0;header();list();};
 for(const [id,k] of [['edit','edit'],['export','download']])$(id).insertAdjacentHTML('afterbegin',icon(k));
 loadDemo();
})();
