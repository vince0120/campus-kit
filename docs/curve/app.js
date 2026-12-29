'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit;
 const E=Curves,I=CurveInput,P=CurvePlot,{t,toggle,mode,reason,explanation,message}=CurveLabels;
 const opt=(k,label,chosen)=>'<option value="'+h(k)+'"'+(chosen?' selected':'')+'>'+h(label)+'</option>';
 const btn=(id,text,cls='',extra='')=>'<button type="button" id="'+id+'" class="'+cls+'" '+extra+'>'+text+'</button>';
 const field=(label,body)=>'<label class="field">'+label+body+'</label>';
 const para=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const number=(id,n,signed=false)=>'<input id="'+id+'" type="number" step="1" min="'+(signed?-1e12:0)+'" max="1000000000000" value="'+n+'">';
 const on=(id,f)=>{if($(id))$(id).onclick=f;};
 const cta=(id,label)=>btn(id,label,'primary');
 const press=(id,v)=>$(id).setAttribute('aria-pressed',String(v));
 const err=kind=>{throw Object.assign(Error(kind),{kind});};
 const modal=$('modal'),busy=$('busy'),block=7;
 let files=[],settings,state,tag,high=true,percent=false,ghost=true,series,chart,start=0,end=0,selected=null;
 let demo=true,history=[],scope='metric',filter='all',page=0,view=[],worker=null,operation=0;
 const letter=i=>String.fromCharCode(65+i);
 const record=i=>t('记录 ','Record ')+i;
 const step=i=>t('第 '+i+' 步','Step '+i);
 const segment=i=>t('第 '+(i+1)+' 段','Segment '+(i+1));
 const textVal=(v,asPercent=percent)=>v===null?'—':asPercent?(v*100).toFixed(2)+'%':P.short(v,6);
 const tone=r=>r.reason==='keep'?'keep':['ask','conflict'].includes(r.reason)?'ask':'removed';
 const signed=n=>n>0?'+'+n:String(n);
 function show(title,html,cls=''){
   $('warning').hidden=true;$('title').textContent=title;$('panel').innerHTML=html;
   modal.className=cls;if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 function report(e){
   if(!modal.open)show(t('请检查','Check input'),'');
   $('warning').hidden=false;$('warning').textContent=message(e);
   $('warning').scrollIntoView({block:'nearest'});
 }
 const close=()=>modal.close();
 on('done',close);$('done').innerHTML=icon('close',19);
 for(const [id,symbol] of [['open','upload'],['output','download'],['prev','left'],['next','right']])
   $(id).insertAdjacentHTML('afterbegin',icon(symbol));
 function mutation(fn,full=true){
   try{
     const next=structuredClone(settings);fn(next);
     const out=E.assemble(files,next);
     if(out.stale)err('recipe');
     history.push(settings);if(history.length>30)history.shift();
     settings=next;state=out;
     if(!state.tags.includes(tag))choose(initial());
     close();render(full);
     return true;
   }catch(e){report(e);return false;}
 }
 const initial=()=>state.tags.find(k=>/(eval|val).*(acc|f1|auc)/i.test(k))||state.tags[0];
 function choose(k){
   tag=k;high=!/(loss|error|wer|mse|mae|rmse|perplexity|time|latency)/i.test(k);
   percent=demo&&k==='val/accuracy';
   selected=null;scope='metric';filter='all';page=0;
 }
 function reset(isDemo,inputs,setup){
   const out=E.assemble(inputs,setup);
   demo=isDemo;files=inputs;settings=setup;state=out;history=[];ghost=true;
   choose(initial());render(true,demo);
   $('work').dataset.ready='yes';
 }
 async function digest(bytes){
   if(!crypto.subtle)err('secure');
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   return Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');
 }
 function sample(){
   const inputs=CurveDemo.map((data,i)=>{
     const bytes=new TextEncoder().encode(JSON.stringify(data));
     const f=I.read(bytes,letter(i)+'.json');
     f.hashReady=digest(bytes).then(value=>{f.hash=value;}).catch(()=>{});return f;
   });
   reset(true,inputs,E.demo(inputs));selected=180;probe();
 }
 function render(full=false,zoomDemo=false){
   series=E.series(state,tag,high);
   if(!series.raw.every(r=>Math.abs(r.v)<=1))percent=false;
   if(full||start<series.start||end>series.end||start>end){
     start=zoomDemo?80:series.start;end=series.end;
     selected=series.best?.t??null;
   }
   $('tag').innerHTML=state.tags.map((k,i)=>opt(i,k,k===tag)).join('');
   press('high',high);press('low',!high);press('percent',percent);press('ghost',ghost);
   $('percent').disabled=!series.raw.every(r=>Math.abs(r.v)<=1);
   $('ghost').innerHTML='<i></i>'+t('未采用','Excluded')+(ghost?'':' +');
   $('pendingKey').hidden=!state.questions&&!state.unresolved;
   $('output').disabled=!state.ready;
   $('undo').disabled=!history.length;
   $('demo').hidden=demo;
   $('scope').innerHTML=opt('metric',t('当前指标','This metric'),scope==='metric')+opt('all',t('所有指标','All metrics'),scope==='all');
   $('filter').innerHTML=[['all',t('全部记录','All records')],['keep',t('只看保留','Kept only')],['out',t('未采用','Excluded')],
     ['tail',t('被替换的旧尾段','Replaced tail')],['conflict',t('未决冲突','Unresolved')],['invalid',t('非有限值','Non-finite')]].map(([k,l])=>opt(k,l,filter===k)).join('');
   $('source').innerHTML=demo?t('示例采用手写数字数据的训练指标。时间和中断为模拟。','Example metrics come from a digit classifier. Interruptions and times are simulated.')+
     ' <a href="https://doi.org/10.24432/C50P49" rel="noreferrer" target="_blank">UCI Digits · E. Alpaydin &amp; C. Kaynak (1998)</a> · <a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer" target="_blank">CC BY 4.0</a>':
     t('只在本页内存中处理。切换日志或关页前请先保存结果。','Logs stay in page memory. Export before replacing them or leaving this page.');
   scores();draw();parts();audit();
 }
 function scores(){
   const extreme=high?t('最高','high'):t('最低','low');
   const stat=(id,label,r,cls='')=>{
     const v=textVal(r?.v??null);
     return btn(id,'<span>'+label+'</span><b'+(v.length>8?' class="tiny"':'')+'>'+v+'</b><small>'+
       (r?step(r.t):'—')+'</small>','score '+cls,r?'':'disabled');
   };
   const {best,last,original}=series;
   $('scores').innerHTML=stat('best',t('保留'+extreme,'Kept '+extreme),best,'winner')+
     stat('last',t('保留末次','Last kept'),last)+stat('raw',t('原始'+extreme,'Input '+extreme),original,original&&original.reason!=='keep'?'old':'');
   for(const [id,r] of [['best',best],['last',last],['raw',original]])on(id,()=>{
     if(!r)return;
     if(r.reason!=='keep')ghost=true;
     if(r.t<start||r.t>end){start=series.start;end=series.end;}
     selected=r.t;render();
   });
 }
 function draw(){
   const width=$('plot').clientWidth;
   chart=P.draw(state,settings,series,{start,end,width,en:t(false,true),ghost,percent});
   $('plot').innerHTML=chart.svg;
   $('thin').hidden=!chart.reduced&&!chart.precision;
   $('thin').textContent=chart.precision?t('刻度已四舍五入，请查看原值。','Ticks are rounded. Inspect exact values below.'):
     t('密集区按像素保留端点与极值。CSV 保留全部选中记录。','Dense columns show endpoints and extrema. CSV includes all retained records.');
   $('range').textContent=t('步数 ','Steps ')+start+'–'+end+' ▾';
   $('whole').hidden=start===series.start&&end===series.end;
   if(!chart.buckets.has(selected))selected=chart.positions[0]??null;
   probe();
 }
 function probe(){
   const index=chart.positions.indexOf(selected),rows=chart.buckets.get(selected)||[];
   $('cursor').innerHTML=chart.cursor(selected);
   $('step').textContent=selected===null?'—':step(selected);
   $('prev').disabled=index<1;
   $('next').disabled=index<0||index===chart.positions.length-1;
   $('evidence').disabled=!rows.length;
   $('probeRows').innerHTML=rows.slice(0,4).map(r=>'<span class="'+tone(r)+'">'+letter(r.s)+
     ' <b>'+textVal(r.v)+'</b> '+reason(r,true)+'</span>').join('')+(rows.length>4?' +'+(rows.length-4):'');
 }
 function move(delta){
   const idx=chart.positions.indexOf(selected)+delta;
   if(idx>=0&&idx<chart.positions.length){selected=chart.positions[idx];probe();}
 }
 function inspect(e){
   const rect=$('plot').getBoundingClientRect(),x=(e.clientX-rect.left)*chart.width/rect.width;
   const n=chart.nearest(x);
   if(n!==selected){selected=n;probe();}
 }
 $('plot').onpointermove=e=>{if(e.pointerType==='mouse'&&e.buttons===0)inspect(e);};
 $('plot').onclick=inspect;
 $('plot').onkeydown=e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}
   if(e.key==='Enter'&&selected!==null)$('evidence').click();
 };
 on('prev',()=>move(-1));on('next',()=>move(1));
 on('whole',()=>{start=series.start;end=series.end;draw();});
 on('range',()=>{
   show(t('放大一段曲线','Zoom to steps'),'<div class="row">'+field(t('起点','Start'),number('from',start))+field(t('终点','End'),number('to',end))+'</div>'+
     para(t('横轴仅显示这个区间。上方数值和 CSV 始终使用全程。','Only the chart is cropped. Scores and CSV always use the full run.'))+
     '<div class="actions">'+btn('allSteps',t('全程','Full run'))+cta('crop',t('查看区间','Zoom'))+'</div>');
   on('allSteps',()=>{close();$('whole').click();});
   on('crop',()=>{
     const a=$('from').valueAsNumber,b=$('to').valueAsNumber;
     if(![a,b].every(Number.isSafeInteger)||a<series.start||a>b||b>series.end)return report({kind:'range'});
     start=a;end=b;close();draw();
   });
 });
 on('ghost',()=>{ghost=!ghost;render();});
 on('percent',()=>{percent=!percent;render();});
 on('high',()=>{high=true;selected=E.series(state,tag,high).best?.t;render();});
 on('low',()=>{high=false;selected=E.series(state,tag,high).best?.t;render();});
 $('tag').onchange=()=>{choose(state.tags[Number($('tag').value)]);render(true);};
 on('language',()=>{toggle();render();});
 new ResizeObserver(()=>{if(chart&&$('plot').clientWidth!==chart.width)draw();}).observe($('plot'));
 function parts(){
   const {parts}=settings;
   $('data').textContent=t(files.length+' 份日志',files.length+(files.length===1?' log':' logs'))+' ↗';
   $('intro').innerHTML=demo?'<span class="tag">'+t('示例','Example')+'</span>'+
     t('手写数字分类。第 120 步恢复一次，再从第 180 步续跑，最后一段从 0 重新计步。','Digit recognition. Resume at 120, then at 180. The last counter starts from zero.'):
     t('按实际续跑顺序排列。点击任一段可修改接法与步数。','Order segments by restart. Select one to edit the join or step offset.');
   const bounds=state.summaries.map((d,n)=>({...d,lo:d.lo===null?null:d.lo+parts[n].shift,hi:d.hi===null?null:d.hi+parts[n].shift,min:Infinity,max:-Infinity}));
   for(const r of state.retained){const x=bounds[r.n];x.min=Math.min(x.min,r.t);x.max=Math.max(x.max,r.t);}
   const max=Math.max(1,...bounds.map(p=>p.hi??0));
   const band=(cls,lo,hi)=>lo===null||!Number.isFinite(lo)?'':'<span class="'+cls+'" style="left:'+Math.min(99,100*lo/max)+'%;width:'+(100*(hi-lo)/max)+'%"></span>';
   const names=demo?[t('初次训练','First run'),t('恢复训练','Restart'),t('本地步数','Local counter')]:[];
   $('parts').innerHTML=parts.map((p,n)=>{
     const d=bounds[n];
     const title=names[p.s]||p.alias||files[p.s].name;
     let summary=p.mode==='ask'?mode('ask'):p.mode==='skip'?mode('skip'):p.mode==='mix'?t('合入全部步数','Combine all steps'):
       p.mode==='from'?t('从 '+p.t+' 起替换','Replace from '+p.t):t('接在 '+p.t+' 之后','Resume after '+p.t);
     if(p.shift)summary+=' · '+t('偏移 ','Shift ')+signed(p.shift);
     const span=d.lo===null?t('空段','No points'):t('步数 ','Steps ')+d.lo+' – '+d.hi;
     const meta=p.kind==='start'?' · START '+p.mark:p.kind==='back'?t(' · 计数回退',' · Step reset'):'';
     return '<div class="segment '+p.mode+'"><span class="badge">'+letter(p.s)+'</span>'+
       btn('part'+n,'<span class="between"><strong>'+h(title)+'</strong>'+icon('edit',15)+'</span><small>'+
       span+' · '+d.kept+' / '+(p.end-p.i)+t(' 条',' kept')+meta+'</small><span class="track">'+
       band('raw',d.lo,d.hi)+band('kept',d.min,d.max)+'</span><em>'+summary+'</em>','','data-segment="'+n+'"')+'</div>';
   }).join('');
   parts.forEach((_,n)=>on('part'+n,()=>edit(n)));
   let actions='';
   const n=parts.findIndex(p=>p.mode==='ask');
   if(n>=0)actions+=cta('pending',t('核对第 '+(n+1)+' 段 · 剩 '+state.questions+' 段','Review segment '+(n+1)+' · '+state.questions+' left'));
   if(state.unresolved)actions+=btn('alert',t('处理 '+state.unresolved+' 组冲突','Resolve '+state.unresolved+' conflicts'),'soft');
   if(state.warnings)actions+=btn('check',settings.ack?t('已看过读入提示','Import warnings reviewed'):t('先看读入提示','Review import warnings'),settings.ack?'link':'soft');
   if(state.ready){
     const first=series.original,r=series.best;
     const headline=t('保留 '+state.retained.length+' / '+state.rows.length+' 条标量',state.retained.length+' of '+state.rows.length+' scalars kept');
     const text=first&&r&&first.reason!=='keep'&&first.v!==r.v?
       t(step(first.t)+'的'+(high?'最高':'最低')+'值未采用，保留的'+(high?'最高':'最低')+'值在'+step(r.t)+'。','The input '+(high?'high':'low')+' at step '+first.t+' is excluded. The kept '+(high?'high':'low')+' is at step '+r.t+'.'):
       r?t('可导出各指标对应的步数与原始数值。','Export the retained steps and values for each metric.'):
       t('当前指标未保留任何数值，请切换指标。','No values retained for this metric. Choose another.');
     actions+=para('<b>'+headline+'</b>'+text,'note');
   }else if(!state.retained.length&&n<0&&!state.unresolved)actions+=para(t('没有保留的记录。请检查接法和步数。','No observations kept. Check steps and join rules.'),'error');
   if(demo)actions+=btn('practice',n>=0?t('按示例接好','Apply example joins'):t('从头拼一遍','Try the joins yourself'),n>=0?'soft':'');
   $('actions').innerHTML=actions;
   on('pending',()=>edit(n));on('alert',()=>conflict());on('check',sourceInfo);
   on('practice',()=>{
     const fixed=n>=0;
     if(mutation(s=>Object.assign(s,E.demo(files,fixed)))&&fixed){start=80;selected=180;draw();}
   });
 }
 function sourceInfo(){
   const size=f=>f.rows.length+t(' 条标量',' scalars');
   const review=state.warnings&&!settings.ack;
   show(t('日志与读入提示','Logs and warnings'),files.map((f,i)=>{
     const warn=[];
     if(f.tail)warn.push(t('末尾 '+f.tail+' 字节未写完，已忽略。','Dropped '+f.tail+' incomplete bytes at the end.'));
     if(f.invalid)warn.push(t('非有限值 '+f.invalid+' 个，不参与计算。',f.invalid+' non-finite values excluded.'));
     if(f.ignored)warn.push(t('跳过 '+f.ignored+' 个非数字字段。',f.ignored+' nonnumeric fields ignored.'));
     if(f.empty)warn.push(t(f.empty+' 条记录没有指标。',f.empty+' records with no metrics.'));
     return '<div class="item"><strong>'+letter(i)+' · '+h(f.name)+'</strong>'+para(f.format+' · '+size(f)+' · '+
       t(f.records+' 条原记录',f.records+' source records')+(f.skipped?t(' · 另跳过 '+f.skipped+' 个不支持的摘要',' · '+f.skipped+' unsupported summaries'):''))
       +para([...new Set(f.rows.map(r=>r.tag))].map(h).join(' · '))+(warn.length?para(warn.join(' '),'error'):'')+'</div>';
   }).join('')+para(t('超出已支持类型的 TensorBoard 摘要会跳过。非有限值留在核对表中。文件名不写入导出结果。','Unsupported TensorBoard summaries are skipped. Non-finite values remain in the audit. Source filenames are not exported.'))+
     (review?cta('accept',t('了解并继续','Acknowledge warnings')):''));
   on('accept',()=>mutation(s=>{s.ack=true;},false));
 }
 function edit(n){
   const p=settings.parts[n],d=state.summaries[n],f=files[p.s];
   const control=field(t('接法','Join rule'),'<select id="join">'+E.modes.map(m=>opt(m,mode(m),p.mode===m)).join('')+'</select>');
   const details=para(letter(p.s)+' · '+h(f.name)+' · '+(p.end-p.i)+' '+t('条','scalars'))+
     (p.end>p.i?para(t('原始步数 ','Source steps ')+d.lo+'–'+d.hi+' · '+t('原记录号 ','Records ')+d.first+'–'+d.last):'')+
     (p.kind==='start'?para(t('发现 TensorBoard START '+p.mark+'。若沿用该标记，请从偏移后的这一步开始替换。','TensorBoard START at '+p.mark+'. To honor it, replace from this step plus your offset.'),'note'):
      p.kind==='back'?para(t('同一指标步数倒退，已建议分段。请确认是续跑还是乱序写入。','A metric stepped backwards. Check whether it is a restart or out-of-order logging.'),'note'):'');
   const alias=d.tags.length===1?field(t('指标名（可选）','Metric name (optional)'),'<input id="alias" maxlength="128" placeholder="'+h(d.tags[0])+'" value="'+h(p.alias)+'">'):'';
   const canSplit=d.first<d.last&&p.end>p.i;
   show(segment(n),details+control+
     '<div class="row">'+field(t('步数偏移','Step offset'),number('shift',p.shift,true))+
     '<div class="field" id="pivot">'+field(t('衔接步数 T','Cut step T'),number('cut',p.t))+'</div></div>'+
     '<p class="hint" id="where"></p><p class="note" id="rule"></p>'+alias+
     cta('apply',t('应用到这一段','Apply to segment'))+
     '<div class="actions">'+btn('up',t('提前一段','Move up'),' ',n?'':'disabled')+
     btn('down',t('延后一段','Move down'),' ',n<settings.parts.length-1?'':'disabled')+'</div>'+
     (canSplit||E.joinable(settings.parts,n)?'<details id="manual"><summary>'+t('中途还有一次重启','Split or rejoin records')+'</summary><div class="stack">'+
       (canSplit?field(t('从这个原记录号另起一段','Start a segment at record'),number('splitAt',d.last))+btn('split',t('在此拆分','Split here')):'')+
       (E.joinable(settings.parts,n)?btn('combine',t('并回前一段','Undo split')):'')+'</div></details>':'')+
     para(t('移动与拆分立即生效，使用已应用的设置。改动顺序或接法会重置逐组挑选，可撤销。','Moves and splits use saved settings. Changes reset individual conflict choices. You can undo them.')));
   const refresh=()=>{
     const j=$('join').value,a=$('shift').valueAsNumber,b=$('cut').valueAsNumber;
     $('pivot').hidden=!['after','from'].includes(j);
     $('where').textContent=d.lo===null||!Number.isSafeInteger(a)?'':t('偏移后步数 ','Shifted steps ')+(d.lo+a)+'–'+(d.hi+a);
     $('rule').textContent=explanation(j,Number.isSafeInteger(b)?b:'T');
   };
   $('join').onchange=refresh;$('shift').oninput=refresh;$('cut').oninput=refresh;refresh();
   on('apply',()=>mutation(s=>{
     const q=s.parts[n];
     q.mode=$('join').value;q.shift=$('shift').valueAsNumber;
     if(['after','from'].includes(q.mode))q.t=$('cut').valueAsNumber;
     if($('alias'))q.alias=$('alias').value.trim();
     s.ack=false;s.picks={};
   }));
   const reorder=delta=>mutation(s=>{
     const [q]=s.parts.splice(n,1);s.parts.splice(n+delta,0,q);s.picks={};
   });
   on('up',()=>reorder(-1));on('down',()=>reorder(1));
   on('split',()=>mutation(s=>E.split(files,s,n,$('splitAt').valueAsNumber)));
   on('combine',()=>mutation(s=>E.unsplit(s,n)));
 }
 on('data',sourceInfo);
 on('undo',()=>{
   if(!history.length)return;
   settings=history.pop();state=E.assemble(files,settings);
   if(!state.tags.includes(tag))choose(initial());render(true);
 });
 function audit(){
   const headings=[t('来源','Source'),t('原始步数','Raw step'),t('对齐步数','Step'),t('指标','Metric'),t('数值','Value'),t('去留依据','Decision')];
   const {retained,rows}=state;
   $('summary').textContent=t('所有指标共 '+rows.length+' 条，保留 '+retained.length+' 条。点击任意一条查看来源。',retained.length+' kept out of '+rows.length+' across all metrics. Select a row for its source.');
   $('resolve').textContent=t('同一步冲突 ','Conflicts ')+state.unresolved+' / '+state.conflicts.length;
   $('resolve').disabled=!state.conflicts.length;
   view=rows.filter(r=>(scope==='all'||r.tag===tag)&&(
     filter==='all'||filter==='out'&&tone(r)==='removed'||r.reason===filter||filter==='invalid'&&r.v===null));
   const limit=Math.ceil(view.length/block);
   page=Math.max(0,Math.min(limit-1,page));
   const begin=page*block,shown=view.slice(begin,begin+block);
   $('audit').innerHTML=shown.length?'<div class="auditRow head">'+headings.map(l=>'<span>'+l+'</span>').join('')+'</div>'+
     shown.map((r,i)=>{
       const cells=[r.id,r.step,r.t,h(r.tag),textVal(r.v,percent&&r.tag===tag),reason(r)];
       return btn('row'+i,cells.map((text,j)=>'<strong class="'+(j===5?tone(r):'')+'"><small>'+headings[j]+'</small>'+text+'</strong>').join(''),'auditRow');
     }).join(''):para(t('没有符合条件的记录。','No matching records.'));
   shown.forEach((r,i)=>on('row'+i,()=>evidence([r])));
   $('page').textContent=view.length?(begin+1)+'–'+(begin+shown.length)+' / '+view.length:'0 / 0';
   $('back').disabled=!page;$('more').disabled=page+1>=limit;
 }
 $('scope').onchange=()=>{scope=$('scope').value;page=0;audit();};
 $('filter').onchange=()=>{filter=$('filter').value;page=0;audit();};
 on('back',()=>{page--;audit();});on('more',()=>{page++;audit();});
 function evidence(rows,index=0){
   const label=t('原记录','Source records');
   const start=index*5,shown=rows.slice(start,start+5);
   const body=shown.map((r,i)=>{
     const value=r.v===null?t('非有限值','Non-finite'):r.v;
     return '<div class="item"><div class="between"><strong>'+h(r.tag)+' · '+value+'</strong><b class="'+tone(r)+'">'+reason(r)+'</b></div>'+
       para(r.id+' · '+h(files[r.s].name)+' · '+record(r.at))+
       para(h(r.original)+' · '+step(r.step)+' → '+step(r.t)+
         (r.wall===null?'':' · '+r.wall+' s'))+
       (typeof r.by==='string'?para(t('选用记录 ','Kept record ')+h(r.by)):'')+
       '<div class="row">'+btn('ref'+i,segment(r.n)+' ↗','link')+
       (r.reason==='conflict'?btn('pick'+i,t('选择数值','Choose value'),'link'):'')+'</div></div>';
   }).join('');
   show(label,body+(rows.length>5?'<div class="between">'+btn('prevEvidence',t('上一页','Back'),'',index?'':'disabled')+
     (start+1)+'–'+(start+shown.length)+' / '+rows.length+btn('nextEvidence',t('下一页','Next'),'',start+shown.length<rows.length?'':'disabled')+'</div>':''));
   shown.forEach((r,i)=>{
     on('ref'+i,()=>edit(r.n));on('pick'+i,()=>conflict(state.conflicts.findIndex(c=>c.k===E.position(r.tag,r.t))));
   });
   on('prevEvidence',()=>evidence(rows,index-1));on('nextEvidence',()=>evidence(rows,index+1));
 }
 on('evidence',()=>evidence(state.rows.filter(r=>r.tag===tag&&r.t===selected)));
 function conflict(index=-1,block=0){
   const list=state.conflicts;
   if(!list.length)return;
   if(index<0)index=Math.max(0,list.findIndex(c=>!c.chosen));
   const {k,cluster,chosen,custom}=list[index];
   const first=cluster[0],start=block*7;
   const policy=field(t('全局同一步取值规则','Default for conflicting values'),'<select id="policy">'+
     [['review',t('逐组决定','Review separately')],['first',t('取先出现的值','Keep first')],['last',t('取后出现的值','Keep last')]].map(([k,l])=>opt(k,l,settings.policy===k)).join('')+'</select>');
   const moves='<div class="between">'+btn('older','←','','aria-label="'+t('上一组','Previous group')+'"'+(!index?' disabled':''))+
     (index+1)+' / '+list.length+btn('newer','→','','aria-label="'+t('下一组','Next group')+'"'+(index+1===list.length?' disabled':''))+'</div>';
   show(t('同一步多个数值','Multiple values at one step'),policy+para(t('先后按片段和原记录顺序判断。全局规则不覆盖单独选定的记录。','First and last use segment and record order. Individual choices override this default.'))+
     btn('applyPolicy',t('应用全局规则','Apply default'),'soft')+moves+
     '<div class="item"><strong>'+h(first.tag)+' · '+step(first.t)+'</strong>'+
     cluster.slice(start,start+7).map(r=>'<label class="choice"><input type="radio" name="pick" value="'+r.id+'"'+(chosen===r?' checked':'')+'><b>'+r.v+'</b><span>'+r.id+' · '+record(r.at)+'</span></label>').join('')+
     (cluster.length>7?'<div class="between">'+btn('fewer',t('上一批','Prev'),'',block?'':'disabled')+
       (start+1)+'–'+Math.min(start+7,cluster.length)+' / '+cluster.length+
       btn('later',t('下一批','Next'),'',start+7<cluster.length?'':'disabled')+'</div>':'')+'</div>'+
     '<div class="actions">'+(custom?btn('release',t('跟随全局','Use default')):'')+cta('pick',t('只选这一条','Keep selected'))+'</div>');
   on('older',()=>conflict(index-1));on('newer',()=>conflict(index+1));
   on('fewer',()=>conflict(index,block-1));on('later',()=>conflict(index,block+1));
   on('applyPolicy',()=>mutation(s=>{s.policy=$('policy').value;},false));
   on('release',()=>mutation(s=>{delete s.picks[k];},false));
   on('pick',()=>{
     const v=$('panel').querySelector('input[name="pick"]:checked')?.value;
     if(!v){toast(t('请点选一个值','Select a value'));return;}
     if(mutation(s=>{s.picks[k]=v;},false)&&state.unresolved)conflict();
   });
 }
 on('resolve',()=>conflict());
 // No input bytes are interpolated into the worker source.
 async function readJob({data:{list,room}}){
   const parser=createCurveInput(createRunEvents());
   let source=0;
   try{
     const items=[];
     for(const f of list){
       source++;
       postMessage({progress:source});
       const a=new Uint8Array(await f.arrayBuffer());
       const row=parser.read(a,f.name,room);room-=row.rows.length;
       if(!crypto.subtle)throw {kind:'secure'};
       const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',a));
       row.hash=Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');
       row.bytes=f.size;
       items.push(row);
     }
     postMessage({items});
   }catch(e){postMessage({error:{kind:e.kind,at:e.at,source}});}
 }
 function startBusy(name,cancel=true){
   $('task').textContent=name;$('bar').removeAttribute('value');$('cancel').hidden=!cancel;
   busy.showModal();
 }
 function stop(){
   operation++;worker?.terminate();worker=null;busy.close();
 }
 on('cancel',stop);
 busy.oncancel=e=>{e.preventDefault();if(!$('cancel').hidden)stop();};
 function load(list,append){
   const base=append&&!demo?files:[];
   try{
     if(!list.length||list.length+base.length>I.limit.files)err('files');
     if(list.some(f=>!f.size||f.size>I.limit.bytes)||base.reduce((n,f)=>n+f.bytes,0)+list.reduce((n,f)=>n+f.size,0)>I.limit.total)err('size');
     const id=++operation;
     const url=URL.createObjectURL(new Blob([createRunEvents.toString(),'\n',createCurveInput.toString(),'\nonmessage=',readJob.toString()],{type:'text/javascript'}));
     try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
     startBusy(t('正在本机读取','Reading on this device'));
     const error=e=>{if(id!==operation)return;stop();report(e);};
     worker.onerror=()=>error({});
     worker.onmessage=({data})=>{
       if(id!==operation)return;
       if(data.error){error(data.error);return;}
       if(data.progress){
         $('task').textContent=t('读取日志 ','Reading log ')+data.progress+' / '+list.length;
         $('bar').max=list.length;$('bar').value=data.progress-1;
         return;
       }
       try{
         const inputs=base.concat(data.items);
         const setup=E.plan(inputs);
         if(base.length){
           setup.parts=[...settings.parts,...setup.parts.filter(p=>p.s>=base.length)];
           if(setup.parts.length>I.limit.parts)err('parts');
           setup.policy=settings.policy;setup.picks={...settings.picks};
         }
         reset(false,inputs,setup);
         stop();close();
         if(state.warnings||inputs.some(f=>f.skipped))sourceInfo();
         else toast(t('日志已载入，请核对顺序','Logs loaded. Check segment order.'));
       }catch(e){error(e);}
     };
     worker.postMessage({list,room:I.limit.points-base.reduce((n,f)=>n+f.rows.length,0)});
   }catch(e){stop();report(e);}
 }
 function importLogs(preset){
   show(t('导入同一次实验的日志','Logs from one experiment'),para(t('一次最多 12 份，合计 96 MiB、20 万个数值。按实际训练顺序核对每段。','Up to 12 files, 96 MiB and 200,000 scalars in total. Verify training order.'))+
     (demo?'':field(t('载入方式','Import mode'),'<select id="addMode">'+opt('add',t('追加到本次实验','Append to this run'),true)+opt('replace',t('替换本次实验','Replace this run'))+'</select>'))+
     (preset?para(preset.map(f=>h(f.name)).join(' · '),'note')+cta('useDrop',t('载入这些文件','Load these files')):
      cta('browse',t('选择一个或多个日志','Choose one or more logs')))+
     field(t('或粘贴文本日志','Or paste a text log'),'<textarea id="paste" spellcheck="false" rows="5" placeholder="step,loss,acc&#10;0,1.4,0.23&#10;10,0.92,0.56"></textarea>')+
     btn('readPaste',t('载入粘贴内容','Read pasted text'),'soft')+
     '<details><summary>'+t('文件格式与限制','Formats and limits')+'</summary>'+formats()+'</details>');
   const append=()=>$('addMode')?.value==='add';
   on('browse',()=>{$('file').value='';$('file').click();});
   $('file').onchange=()=>{if($('file').files.length)load([...$('file').files],append());};
   on('useDrop',()=>load(preset,append()));
   on('readPaste',()=>load([new File([$('paste').value],'log.txt')],append()));
 }
 function formats(){
   return '<div class="stack">'+para(t('TensorBoard 事件文件最多 64 MiB，读取数值标量和 START。跳过图像与直方图等摘要。文本为 UTF-8，每份最多 24 MiB。','TensorBoard files up to 64 MiB. Reads numeric scalars and START. Skips images and histograms. UTF-8 text up to 24 MiB per file.'))+
     para(t('CSV、TSV 支持宽表和长表。时间默认按秒，timestamp_ms 按毫秒。JSON 接受 trainer_state.json 的 log_history、记录数组或每行一个对象。只读取顶层数字列。','Use wide or long CSV or TSV. Use seconds or timestamp_ms for milliseconds. JSON accepts trainer_state.json log_history, an array or one object per line. Only top-level numeric metrics are used.'))+
     '<code>step,train/loss,val/loss\nstep,tag,value,wall_time\n{"step":20,"eval_loss":0.83}</code>'+
     para(t('旧版 MLflow 本地指标文件每行三列。时间戳（毫秒）、数值、步数。默认指标名为 value。不同指标请在各段分别命名，再并列合入。','Legacy MLflow metric files use timestamp (ms), value and step. The name defaults to value. Rename different metrics separately before combining.'))+'</div>';
 }
 on('open',()=>importLogs());
 on('demo',()=>{
   show(t('载入示例','Load example'),para(t('这会替换页面中的日志和设置。请先导出需要保留的内容。','This replaces your logs and edits in memory. Export anything you want to keep first.'))+
     cta('replaceDemo',t('载入手写数字示例','Load digit example')));
   on('replaceDemo',()=>{close();sample();});
 });
 document.addEventListener('dragover',e=>{
   if(!e.dataTransfer.types.includes('Files'))return;
   e.preventDefault();if(!busy.open&&!modal.open)document.body.classList.add('drag');
 });
 document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag');});
 document.addEventListener('drop',e=>{
   e.preventDefault();document.body.classList.remove('drag');
   if(busy.open||modal.open||!e.dataTransfer.files.length)return;
   const list=[...e.dataTransfer.files];if(demo)load(list,false);else importLogs(list);
 });
 on('help',()=>{
   show(t('怎样接起一次实验','Reconnect one experiment'),para(t('用实验记录核实每次恢复的位置。同一张图不要混入不同随机种子或独立的实验。','Use your own run notes to confirm each restart. Keep separate seeds and independent experiments apart.'),'note')+
     para(t('先排顺序，再加偏移。从 180 继续但日志从 0 计数，就填 +180。按 START 重启时选「从 T 开始替换」。若检查点已记在旧段末尾，就选「保留 T 后续跑」。两种规则都作用于所有指标。','Order segments, then shift local counters. Add 180 if local step 0 resumes step 180. Replace from T to honor START, or resume after T if the checkpoint is already in the old segment. Both rules apply to every metric.'),'')+
     para(t('点选三项数值或用方向键逐步查看。虚线表示排除，紫色表示待核对。原始极值汇总所有未整段忽略的有限值，保留极值按选定分支计算。并列取较早步。最高分不代表对应的检查点文件还在。','Select a score or use arrow keys. Dashes mark exclusions, purple means pending. Input extrema include all finite points except disabled segments. Kept extrema use your selection. Ties use the earlier step. A peak does not guarantee that checkpoint still exists.'),'')+
     para(t('曲线不做平滑。不同片段只在边界值相同时接线。百分比仅用于将 0–1 的比例放大 100 倍。点击表格行可查阅精确值。','No smoothing. Separate segments connect only at a matching boundary observation. Percent display multiplies fractions by 100. Open any row for its exact value.'))+
     '<details><summary>'+t('输入示例','Input examples')+'</summary>'+formats()+'</details>');
 });
 async function hashes(){
   await Promise.all(files.map(f=>f.hashReady));
   if(files.some(f=>!f.hash))err('secure');
 }
 function saveGraph(){
   return P.draw(state,settings,series,{width:1080,exporting:true,en:t(false,true),start,end,ghost,percent}).svg;
 }
 function saveBook(){
   const value=E.recipe(files,settings,tag,high);
   value.view={start,end,ghost,percent};
   return JSON.stringify(value,null,2)+'\n';
 }
 function readme(){
   return [
     'CampusKit · Training Curves / 续跑曲线',
     'https://vince0120.github.io/campus-kit/curve/',
     'retained.csv  Original units, full range, all retained metrics. 保留的全部指标，未换算单位。',
     'audit.csv  All observations in segment order. All record numbers start at 1. 按片段顺序列出全部记录，编号从 1 开始。',
     'joins.json  Open the same logs in the original order, then load the recipe. 按原顺序载入相同日志，再恢复方案。',
     'curve.svg  Current metric and view only, if available. 当前所选指标的视图。',
     '',
     'keep = retained / 保留',
     'skip = segment disabled / 忽略整段',
     'prefix = before this join / 衔接前的前缀',
     'tail = superseded by reset segment / 被后续片段替换',
     'invalid = non-finite / 非有限值',
     'same = equal duplicate / 同值重复',
     'first, last = keep first or last by input order / 按顺序取先或后',
     'picked = a different observation was selected / 改用手选记录',
     'For tail the last column is a segment number. For duplicates it is an observation ID.',
     '最后一列在 tail 行为取代它的片段号，在重复行指向保留的 ID。',
     'Text cells resembling spreadsheet formulas are prefixed with an apostrophe. 疑似表格公式的文本前加单引号。',
     'Timestamps in seconds. 时间单位为秒。'
   ].join('\r\n');
 }
 async function output(kind){
   if(!state.ready)return;
   startBusy(t('正在导出','Exporting'),false);
   try{
     await new Promise(resolve=>setTimeout(resolve,20));
     if(kind==='csv')download('retained.csv',E.csv(state),'text/csv;charset=utf-8');
     if(kind==='svg')download('curve.svg',saveGraph(),'image/svg+xml;charset=utf-8');
     if(kind==='book'||kind==='zip'){
       await hashes();
       if(kind==='book')download('joins.json',saveBook(),'application/json');
       else{
         const items=[['retained.csv',E.csv(state)],['audit.csv',E.csv(state,true)],['joins.json',saveBook()],['README.txt',readme()]];
         if(chart.positions.length)items.push(['curve.svg',saveGraph()]);
         const blob=await Packet.archive(items.map(([name,body])=>({name,file:new Blob([body])})));
         download('CampusKit-curves.zip',blob,'application/zip');
       }
     }
     stop();close();
   }catch(e){stop();report(e);}
 }
 on('output',()=>{
   if(!state.ready)return;
   show(t('导出结果','Export results'),para(t('CSV 保留原始单位和全程。SVG 仅画当前指标在所选范围内的数值，沿用百分比与未采用点显示设置。','CSV keeps original units across the entire run. SVG uses the current metric, zoom, percentage and exclusion settings.'),'')+
     para(t('完整包包含全部记录、指标名、时间、接法和原文件摘要。分享前请检查内容。','The bundle includes every observation, metric names, times, joins and source digests. Review it before sharing.'),'note')+
     cta('zip',t('完整核对包 · ZIP','Full audit bundle · ZIP'))+
     '<div class="actions">'+btn('csv',t('保留值 CSV','Kept CSV'))+btn('svg',t('曲线 SVG','Chart SVG'),'',chart.positions.length?'':'disabled')+btn('book',t('方案 JSON','Recipe JSON'))+'</div>'+
     (chart.positions.length?'':para(t('当前区间无数值，包中会略过曲线图。','No values in view. The bundle will omit the SVG.'))));
   for(const id of ['zip','book','svg','csv'])on(id,()=>output(id));
 });
 on('restore',()=>{$('recipe').value='';$('recipe').click();});
 $('recipe').onchange=async()=>{
   const file=$('recipe').files[0];if(!file)return;
   startBusy(t('匹配原始日志','Matching source logs'),false);
   try{
     if(file.size>48*1024*1024)err('recipe');
     await hashes();
     let book;
     try{book=JSON.parse(await file.text());}catch{err('recipe');}
     const setup=E.restore(files,book);
     stop();
     if(!mutation(s=>Object.assign(s,setup)))return;
     choose(book.tag);high=book.high;
     const v=book.view;
     series=E.series(state,tag,high);
     if(v&&Number.isSafeInteger(v.start)&&Number.isSafeInteger(v.end)&&v.start>=series.start&&v.start<=v.end&&v.end<=series.end){
       start=v.start;end=v.end;ghost=v.ghost!==false;percent=v.percent===true;
     }else{start=series.start;end=series.end;}
     selected=series.best?.t;render();toast(t('已按同一批日志恢复方案','Recipe restored for matching logs'));
   }catch(e){stop();report(e);}
 };
 sample();
})();
