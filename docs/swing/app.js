'use strict';
(()=>{
 const {$,h,icon,toast,download,copy}=Kit,{t,toggle,error,reason}=SwingWords;
 const L=SwingLog,M=SwingMeter,D=SwingDraw,{fmt,clip}=D;
 const modal=$('modal'),phone=window.matchMedia('(max-width:765px)');
 function dock(){
   const node=$('challenge');
   $('swing').querySelector('svg').setAttribute('viewBox',phone.matches?'78 0 136 144':'0 0 292 144');
   if(phone.matches)document.querySelector('.playback').after(node);
   else document.querySelector('.summary').prepend(node);
 }
 dock();phone.addEventListener('change',()=>{dock();if(state)redraw();});
 const on=(id,fn,type='click')=>{if($(id))$(id)['on'+type]=fn;};
 const row=(s,cls='row wrap')=>'<div class="'+cls+'">'+s+'</div>';
 const para=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const btn=(id,s,cls='',extra='')=>'<button id="'+id+'" class="'+cls+'" '+extra+'>'+s+'</button>';
 const link=(id,s)=>btn(id,s,'link');
 const en=()=>document.documentElement.lang==='en';
 const option=(value,text,selected)=>'<option value="'+value+'"'+(String(value)===String(selected)?' selected':'')+'>'+h(text)+'</option>';
 const field=(name,body)=>'<label class="field"><span>'+name+'</span>'+body+'</label>';
 const press=(id,state)=>$(id).setAttribute('aria-pressed',String(state));
 const long=v=>Number.isFinite(v)?v.toFixed(3)+' s':'—';
 const percent=v=>(v>0?'+':'')+(v*100).toFixed(1)+'%';
 let state,chart,mapTime,hitBar,pos=0,frameId=0,answer='',draft=null,guides=false;
 const now=()=>state.traces[state.channel];
 const focused=()=>now().m.intervals[now().selected]||null;
 const quiz=()=>state.source==='ideal'&&state.cfg.time===0&&state.cfg.a===1&&state.cfg.b===2&&
   state.cfg.unit==='s'&&state.direction===1&&state.channel==='A'&&!!focused()&&
   Math.abs(focused().span-SwingSample.T)<.002&&Math.abs(focused().a.at/SwingSample.T-Math.round(focused().a.at/SwingSample.T))<.001;
 function name(tab,j,source=state?.source){
   if(j==='abs')return t('A 的绝对值','Absolute value of A');
   if(j==='none')return t('关闭','Off');
   if(source==='ideal'||source==='gaps')return [t('时间 (s)','Time (s)'),t('角速度 (rad/s)','Angular velocity (rad/s)'),t('绝对值 (rad/s)','Magnitude (rad/s)')][j];
   return tab.names[j]||t('第 '+(j+1)+' 列','Column '+(j+1));
 }
 const title=key=>name(state.table,key==='A'?state.cfg.a:state.cfg.b);
 const choices=()=>state.data.B?['A','B']:['A'];
 function show(heading,body,wide=false){
   stop();$('title').textContent=heading;$('panel').innerHTML=body;
   $('warning').hidden=true;modal.classList.toggle('wide',wide);
   if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 function close(){modal.close();}
 modal.onclose=()=>{if(!modal.open){$('panel').replaceChildren();draft=null;}};
 function warn(e){
   if(!modal.open)show(t('请检查','Please check'),'');
   $('warning').textContent=typeof e==='string'?e:error(e);$('warning').hidden=false;
   $('warning').scrollIntoView({block:'nearest'});
 }
 function safe(fn){try{return fn();}catch(e){warn(e);return false;}}
 function calculate(table,cfg,source,range=null,direction=1,channel='A'){
   const data=L.timed(table,cfg);
   const from=range?.[0]??data.t[0],to=range?.[1]??data.t.at(-1);
   if(!Number.isFinite(from)||!Number.isFinite(to)||from>=to||from<data.t[0]-1e-7||to>data.t.at(-1)+1e-7)throw Error('range');
   const traces={};
   for(const k of data.B?['A','B']:['A']){
     const split=L.segment(data,k,from,to);
     if(k==='A'&&split.count<3)throw Error('range');
     const m=M.measure(split,direction);
     const selected=Math.max(0,m.intervals.findIndex(e=>!e.reason));
     traces[k]={split,m,stats:m.overall,selected,omit:new Set()};
   }
   return {table,cfg,source,data,from,to,direction,channel:traces[channel]?channel:'A',traces};
 }
 function activate(next){
   stop();state=next;answer='';pos=0;guides=false;close();render();
 }
 function dirty(){
   return choices().some(k=>state.traces[k].omit.size);
 }
 function confirmReset(){
   return !dirty()||window.confirm(t('重新计时将清除手动剔除标记。继续吗？','Remeasuring clears manual exclusions. Continue?'));
 }
 function install(text,source){
   const table=L.parse(text);
   if(source==='user'){settings(table,'user');return;}
   const next=calculate(table,table.motion?L.suggest(table):{time:0,unit:'s',a:1,b:2},source);
   if(source==='gaps'){
     const i=next.traces.A.m.intervals.findIndex(it=>it.reason);
     if(i>=0)next.traces.A.selected=i;
   }
   activate(next);
 }
 function sample(rough=false){
   if(state&&(state.source==='user'||dirty())&&!window.confirm(t('用示例替换本次分析？请先导出需要的结果。','Replace this analysis with a sample? Export anything you need first.')))return;
   if(rough==='tracker')install(SwingSample.video(Motion),'tracker');
   else install(SwingSample.source(rough,en()),rough?'gaps':'ideal');
 }
 function pauseLabel(){
   $('play').innerHTML=(frameId?'<svg width="14" height="14" viewBox="0 0 14 14"><path d="M4 1V13M10 1V13" stroke="currentColor" stroke-width="3"/></svg>':
     '<svg width="15" height="15" viewBox="0 0 16 16"><path d="M3 1L15 8 3 15Z" fill="currentColor"/></svg>')+
     (frameId?t('暂停','Pause'):t('播放','Play'));
 }
 function stop(){if(frameId){cancelAnimationFrame(frameId);frameId=0;pauseLabel();}}
 function scrub(value){
   pos=clip(value,0,1);if(!chart)return;
   D.marker(chart,state.data,pos);
 }
 function play(){
   if(frameId){stop();return;}
   if(!chart)return;
   if(pos>=.999)scrub(0);
   const duration=Math.max(.5,Math.min(12,chart.high-chart.low))*1000;
   const start=performance.now()-pos*duration;
   function tick(time){
     scrub((time-start)/duration);
     if(pos>=1)stop();else frameId=requestAnimationFrame(tick);
   }
   frameId=requestAnimationFrame(tick);pauseLabel();
 }
 function answerText(){
   if(!quiz())return;
   press('half',answer==='half');press('full',answer==='full');
   $('answer').textContent=answer==='full'?
     t('回到了左端。一次往返经过最低点两次。','Back on the left. One cycle passes the bottom twice.'):
     answer==='half'?t('只到了右端。角速度也为零，但位置不同。','Only halfway. The speed is zero at the opposite end.'):
       t('从左端静止出发，点一个时间看看。','Start at rest on the left. Pick a time.');
 }
 function choose(id){
   stop();answer=id;scrub(id==='half' ? .5 : 1);answerText();
 }
 function measureCard(key){
   const {stats:s}=state.traces[key],ok=s.ok;
   return '<div class="metric '+key+'"><span class="dot">'+key+'</span>'+
     '<div class="grow"><b>'+h(title(key))+'</b><small>'+t(s.n+' 段可用间隔',s.n+' intervals used')+'</small>'+
     (s.shifting?'<small class="shift">'+t('前后相差 ','Early to late ')+percent(s.change)+'</small>':'')+'</div>'+
     '<strong'+(ok?'':' class="unknown"')+'>'+(ok?s.period.toFixed(3)+' <em>s</em>':t('待核对','Review'))+'</strong></div>';
 }
 function relation(){
   if(!state.traces.B)return para(t('显示 A 的重复间隔。可在「换列」里选择 B 作对照。','Showing A only. Add a second trace under Channels.'),'tip');
   const result=M.compare(state.traces.A.stats,state.traces.B.stats);
   const labels={
     double:t('A 重复一次，B 大约重复两次','About two B cycles per A cycle'),
     half:t('B 重复一次，A 大约重复两次','About two A cycles per B cycle'),
     equal:t('两条曲线的重复间隔接近','The two intervals are similar'),
     different:t('两条曲线的重复间隔不同','The intervals differ'),
     unknown:t('至少一条曲线缺少稳定的重复','At least one trace lacks a clear repeat'),
     coverage:t('两列可计时的区间重叠太少','Too little overlap between the usable intervals')
   };
   const note=state.table.motion&&state.cfg.a===7&&state.cfg.b===8&&result.kind==='double'?
     t('一次往返两次经过最低点。检查画面里 x 是否水平、y 是否竖直。','A swing passes the bottom twice. Check that x is horizontal and y is vertical on screen.'):
     quiz()?t('取绝对值会丢掉方向，向左和向右的峰都朝上。','Absolute value loses direction. Peaks on both passes point up.'):
     result.ratio?t('先确认哪一列保留了方向。两个峰可能只算一次往返。','Check which trace retains direction. Two peaks can belong to one swing.'):
       t('核对时间单位、传感器轴和取样范围。','Check time units, sensor axes and the selected range.');
   return '<div class="tip"><strong>'+labels[result.kind]+'</strong>'+para(note)+'</div>';
 }

 function alternateText(s){
   const v=s.alternation;
   if(!v)return '';
   return t('从第 '+(v.id+1)+' 轮起，'+v.n+' 段间隔有长短交替。两组中位数为 '+long(v.short)+' 和 '+long(v.long)+'。',
     'Intervals alternate over '+v.n+' cycles starting at '+(v.id+1)+'. The two medians are '+long(v.short)+' and '+long(v.long)+'.');
 }
 function cautions(){
   const {stats:s,split,m}=now(),k=state.channel;
   const messages=[];
   if(state.table.motion){
     const n=state.data.dropped;
     messages.push(n?t('轨迹尺整表有 '+n+' 个未选点，已按断点处理。',n+' unchecked tracker points in the full table. These break the trace.'):
       t('已识别轨迹尺坐标表。','Recognized a Motion Lab CSV.'));
     if(state.table.estimated)messages.push(t('含近似定位的帧，请核对时间。','Contains estimated frame times. Check timing.'));
   }
   const gap=state.data.gaps.filter(g=>g.t<state.to&&g.end>state.from).length;
   if(gap)messages.push(t('发现 '+gap+' 处采样中断，计时已分段。',gap+' sampling gaps. Cycles stop at each gap.'));
   if(split.missing&&!state.data.dropped)messages.push(t(k+' 有 '+split.missing+' 个无效读数，已断开。',k+' has '+split.missing+' invalid readings. Each breaks the trace.'));
   if(state.data.jitter>.2)messages.push(t('采样时间不均，请查看原始时间列。','Samples are unevenly spaced. Inspect the original times.'));
   if(!s.ok)messages.push(!m.intervals.length?
     t('本段未找到可靠周期。检查列与单位，试选至少 6 轮规律摆动。','No reliable period here. Check columns and units, then select at least six regular cycles.'):
     t('保留的轮次过少或差异太大，暂不能汇总。','Too few retained intervals or too much variation to summarize.'));
   if(s.shifting)messages.push(t('末段相对前段变化 '+percent(s.change)+'。建议分段看。','Late intervals change by '+percent(s.change)+' from the early ones. Try separate windows.'));
   if(s.alternation)messages.push(alternateText(s));
   for(const other of choices())if(other!==k&&state.traces[other].stats.alternation)messages.push(t(other+' 有长短交替，切换列查看。','Check '+other+' for alternating intervals.'));
   if(split.groups.length>m.runs.length&&m.runs.length)messages.push(t('有 '+(split.groups.length-m.runs.length)+' 个片段未通过稳定性检查。',(split.groups.length-m.runs.length)+' runs failed the repeat check.'));
   if(state.source==='user'&&L.absolute(title(k)))messages.push(t('这一列可能只有大小，请对照保留方向的轴。','This column may show magnitude only. Compare with a signed axis.'));
   return messages.join(' ');
 }
 function redraw(){
   const {data,channel,from,to}=state;
   const item=focused(),isQuiz=quiz();
   const run=guides&&item&&now().m.runs.find(g=>g.idx===item.group);
   const group=run&&now().split.groups[item.group];
   const overlay=run?{...run,start:group.start,t:group.t,gapLimit:data.gapLimit}:null;
   chart=D.wave({data,channel,from,to,item,quiz:isQuiz,overlay});
   $('guide').disabled=!item;press('guide',!!run);
   $('guideInfo').hidden=!run;
   if(run)$('guideInfo').innerHTML='<b>'+channel+'</b> · '+t('灰线是原始读数。彩色实线是平滑结果，穿过紫色虚线时计时。','Gray shows raw readings. Time the solid colored curve crossing the dashed purple local mean.');
   mapTime=D.overview($('overview'),data,channel,from,to,item);
   scrub(pos);
   if($('periods'))hitBar=D.bars($('periods'),now().m.intervals,now().selected,channel,now().omit);
   if(draft&&$('selectWave'))drawSelection();
 }
 const status=(u,item)=>item.reason||(u.omit.has(item.id)?'manual':'kept');
 function stepBar(){
   const u=now(),n=u.m.intervals.length,it=focused();
   const bad=u.m.intervals.filter(i=>i.reason).length;
   $('bars').innerHTML=n?'<svg id="periods" xmlns="http://www.w3.org/2000/svg" role="img"></svg>':'';
   $('legend').innerHTML=n?[
     ['kept',u.stats.n,t('计入','Included')],
     ['bad',bad,t('自动搁置','Flagged')],
     ['omit',u.omit.size,t('手动剔除','Excluded')]
   ].map(([cls,v,label])=>'<span class="'+cls+'"><i></i>'+label+' '+v+'</span>').join('')+
     '<span class="hint">'+t('点一轮，看原始曲线','Select a dot to inspect the trace')+'</span>':'';
   if(it){
     const note=status(u,it);
     $('readout').innerHTML=row(btn('prev',icon('left'),'','aria-label="'+t('上一轮','Previous interval')+'" '+(it.id?'':'disabled'))+
       '<b>'+(it.id+1)+' / '+n+'</b>'+
       btn('next',icon('right'),'','aria-label="'+t('下一轮','Next interval')+'" '+(it.id===n-1?'disabled':'')),'row nav')+
       row('<strong>'+long(it.span)+'</strong><span>'+fmt(it.a.at)+' – '+fmt(it.b.at)+' s</span>'+
         '<span class="tag '+note+'">'+reason(note)+'</span>','row wrap delta')+
       row(link('rows',t('看原始行','Source rows'))+
         (it.reason?'':btn('exclude',u.omit.has(it.id)?t('恢复计入','Restore'):t('剔除此轮','Exclude'))),'row small');
     on('prev',()=>focus(it.id-1));on('next',()=>focus(it.id+1));on('rows',evidence);on('exclude',exclude);
     on('periods',e=>{
       const box=$('periods').getBoundingClientRect();focus(hitBar(e.clientX-box.left));
     });
   }else $('readout').innerHTML='';
   $('readout').hidden=!it;$('all').disabled=!n;$('propose').disabled=!u.split.count;
 }
 function statsText(k){
   const {stats:s}=state.traces[k];
   if(!s.ok)return t('未汇总','No summary');
   return t('中位数 '+long(s.period)+'　均值 '+long(s.mean)+'　标准差 '+long(s.sd)+'　频率 '+fmt(s.hz)+' Hz',
     'Median '+long(s.period)+' · Mean '+long(s.mean)+' · SD '+long(s.sd)+' · Frequency '+fmt(s.hz)+' Hz');
 }
 function render(){
   const {data,channel,from,to}=state;
   const u=now(),it=focused();
   $('subtitle').textContent=state.source==='ideal'?t('同一次摆动，为什么一条曲线有一个峰，另一条有两个？','One swing. Why does one trace have twice as many peaks?'):
     state.source==='gaps'?t('记录断了 2.7 秒，看看哪几轮还可以计时。','A 2.7 second gap. Which cycles can still be timed?'):
     state.source==='tracker'?t('模拟取点。单摆横向往返一次，高度会重复几次？','Simulated tracker. How often does the height repeat in one swing?'):
       t('对照传感器原始读数，逐轮核对重复间隔。','Inspect each measured interval against your sensor log.');
   $('labels').innerHTML=choices().map(k=>'<span class="label '+k+'"><b class="dot">'+k+'</b><span>'+h(title(k))+'</span></span>').join('');
   $('challenge').hidden=!quiz();
   if(quiz())answerText();
   $('relative').hidden=!quiz();
   $('metrics').innerHTML='<h2>'+t('重复间隔','Repeat interval')+' <small>'+t('中位数','median')+'</small></h2>'+choices().map(measureCard).join('');
   $('relation').innerHTML=relation();
   $('rangeLabel').textContent=t('分析时段','Window')+'　'+fmt(from)+' – '+fmt(to)+' s';
   $('dataInfo').innerHTML='<span>'+fmt(data.t[0])+' s</span><span>'+t('约 ','≈ ')+fmt(1/data.dt,2)+' Hz · '+u.split.count+t(' 点',' points')+'</span><span>'+fmt(data.t.at(-1))+' s</span>';
   $('channels').hidden=!data.B;press('chooseA',channel==='A');press('chooseB',channel==='B');
   $('sense').textContent=state.direction===1?t('向上穿过 ↑','Rising ↑'):t('向下穿过 ↓','Falling ↓');
   const msg=cautions();
   $('cautions').textContent=msg;$('cautions').hidden=!msg;
   $('stats').innerHTML=statsText(channel).split(/　| · /u).map(v=>'<span>'+h(v)+'</span>').join('');
   $('work').dataset.active=channel;
   $('zoom').title=it?t('所选一轮及附近读数','Selected interval and neighboring readings'):t('选定范围','Selected range');
   $('whole').title=t('点曲线，跳到附近的一轮','Click to inspect a nearby cycle');
   $('cursor').disabled=!it;$('play').disabled=!it;$('reset').disabled=!it;
   pauseLabel();stepBar();redraw();
   $('work').dataset.ready='yes';
 }
 function focus(i,key=state.channel){
   const u=state.traces[key];
   if(!u)return;
   stop();pos=0;answer='';state.channel=key;
   u.selected=clip(i,0,Math.max(0,u.m.intervals.length-1));render();
 }
 function exclude(){
   const u=now(),it=focused();
   if(!it||it.reason)return;
   stop();
   if(u.omit.has(it.id))u.omit.delete(it.id);else u.omit.add(it.id);
   u.stats=M.stats(u.m.intervals,u.omit);
   render();
 }
 function evidence(){
   const it=focused();if(!it)return;
   const data=state.data,k=state.channel;
   function pair(e){
     const one=i=>'<tr><td>'+data.rows[i]+'</td><td>'+fmt(data.t[i],7)+'</td><td>'+fmt(data[k][i],7)+'</td></tr>';
     return '<tr><th colspan="3">'+long(e.at)+'</th></tr>'+one(e.index)+one(e.index+1);
   }
   show(t('定位到原始行','Locate original rows'),
     para(k+' · '+h(title(k))+'　'+long(it.span),'note')+
     '<table><thead><tr><th>'+t('行号','Row')+'</th><th>'+t('时间','Time')+' (s)</th><th>'+t('信号','Reading')+'</th></tr></thead><tbody>'+
     pair(it.a)+pair(it.b)+'</tbody></table>'+
     para(t('行号含表头。每对读数夹住平滑信号越过局部均值的时刻。原始读数本身未必跨过零。','Rows include the header. Each pair brackets a crossing of the smoothed trace and its local mean. The raw values need not straddle zero.'))+
     para(t('按此段的参考周期 '+fmt(it.period)+' s 筛选。','Reference for this run · '+fmt(it.period)+' s.'))+
     btn('goWave',t('回到曲线','See trace'),'primary'));
   on('goWave',()=>{close();$('zoom').scrollIntoView({block:'center'});});
 }

 function settings(table=state.table,source=state.source){
   const isCurrent=table===state?.table;
   let cfg;
   if(isCurrent)cfg=state.cfg;
   else try{cfg=M.choose(table,L);}catch{cfg=L.suggest(table);}
   const col=(id,v,more='')=>'<select id="'+id+'">'+table.valid.map(i=>option(i,(i+1)+' · '+name(table,i,source),v)).join('')+more+'</select>';
   const unit='<select id="unit">'+['s','ms','us','ns'].map((k,i)=>option(k,[t('秒','Seconds'),t('毫秒','Milliseconds'),t('微秒','Microseconds'),t('纳秒','Nanoseconds')][i],cfg.unit)).join('')+'</select>';
   show(t('核对读数列','Check the columns'),
     para(t(table.rows.length+' 行读数。先确认时间和单位。A 选有方向的轴，B 可以用另一列或 A 的绝对值。',
       table.rows.length+' readings. Check time and unit. Use a signed axis for A. For B try another column or the magnitude of A.'))+
     row(field(t('时间列','Time'),col('time',cfg.time))+field(t('单位','Unit'),unit),'timePair')+
     field(t('A · 主信号','A · Primary'),col('colA',cfg.a))+
     field(t('B · 对照','B · Compare'),col('colB',cfg.b,option('abs',t('A 的绝对值 |A|','Magnitude |A|'),cfg.b)+option('none',t('关闭 B','Disable B'),cfg.b)))+
     (table.motion?'<label class="check"><input type="checkbox" id="skip" '+(cfg.skip===false?'':'checked')+'>'+
       t('把轨迹尺未勾选的点作为断点','Break at unchecked Motion Lab points')+'</label>':'')+
     '<div id="columnHint" class="note"></div>'+
     para(t('时间必须严格递增。缺失的数值与较大采样间断会分开计时。','Time must increase strictly. Missing readings and large gaps separate runs.'))+
     btn('use',t('按这些列计时','Use these columns'),'primary'),true);
   const read=()=>{
     const b=$('colB').value;
     return {time:+$('time').value,unit:$('unit').value,a:+$('colA').value,b:['none','abs'].includes(b)?b:+b,skip:$('skip')?.checked??true};
   };
   const preview=()=>{
     $('warning').hidden=true;$('columnHint').textContent='';$('use').disabled=true;
     safe(()=>{
       const d=L.timed(table,read()),n=d.t.length;
       $('columnHint').textContent=t('共 '+fmt(d.t[n-1]-d.t[0])+' 秒，约 '+fmt(1/d.dt,2)+' Hz。'+
         (d.origin?'大时间戳已从首行算起。':'')+'发现 '+d.gaps.length+' 处采样中断。',
         fmt(d.t[n-1]-d.t[0])+' s at about '+fmt(1/d.dt,2)+' Hz. '+(d.origin?'Timestamps start at the first row. ':'')+d.gaps.length+' gaps.');
       $('use').disabled=false;
     });
   };
   for(const id of ['time','unit','colA','colB','skip'])on(id,preview,'change');
   preview();
   on('use',()=>safe(()=>{
     if(!confirmReset())return;
     const config=read();
     const reuse=isCurrent&&config.time===state.cfg.time&&config.unit===state.cfg.unit;
     activate(calculate(table,config,source,reuse?[state.from,state.to]:null,isCurrent?state.direction:1));
   }));
 }
 async function openFile(file){
   if(!file)return;
   if(!/\.(csv|tsv|txt)$/i.test(file.name))return warn(Error('file'));
   if(file.size>L.limits.size)return warn(Error('size'));
   if(!file.size)return warn(Error('data'));
   try{
     const bytes=await file.arrayBuffer();
     const data=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
     safe(()=>install(data,'user'));
   }catch{warn(Error('encoding'));}
 }
 function paste(){
   show(t('粘贴读数表','Paste readings'),
     para(t('从表格复制时间和至少一列读数，可带一行表头。支持逗号、分号和制表符。小数逗号请配分号或制表符。','Include time and at least one signal, optionally with one header row. For decimal commas, separate fields with semicolons or tabs.'))+
     field(t('表格','Table'),'<textarea spellcheck="false" id="pasted" autocomplete="off" rows="10" placeholder="Time (s)&#9;Angle (rad)&#10;0.00&#9;0.25&#10;0.01&#9;0.26"></textarea>')+
     btn('read',t('核对列','Check columns'),'primary'),true);
   on('read',()=>safe(()=>install($('pasted').value,'user')));
 }
 function examples(){
   show(t('试一段模拟记录','Try a simulated recording'),
     btn('ideal',t('同一只摆，两个周期？','One swing, two periods?'),'soft full')+
     para(t('在小角度近似下，比较角速度与绝对值。点 0.90 s 和 1.80 s 看摆球的位置。','Compare signed angular velocity with its magnitude under a small-angle model. See where the bob is after 0.90 s and 1.80 s.'))+
     btn('gaps',t('有中断和额外脉冲的记录','A gap and an extra pulse'),'soft full')+
     para(t('中间漏采了 2.7 秒，后面又多出一个尖峰。找出两轮被自动搁置的短间隔。','A 2.7 s gap and a later spike. Inspect the two short A intervals flagged by the timer.'))+
     btn('tracker',t('轨迹尺的横纵坐标','Video tracking in x and y'),'soft full')+
     para(t('模拟 480 帧，故意取消一个取错的点。可用<a id="motion" target="_blank" rel="noopener">轨迹尺 ↗</a>在自己的视频上取点。',
       '480 simulated frames with one unchecked point. Use <a id="motion" target="_blank" rel="noopener">Motion Lab ↗</a> (Chinese) to mark your own video.'))+
     row(link('downloadSample',t('下载第一段模拟 CSV','First sample CSV'))+link('downloadVideo',t('下载取点 CSV','Tracker CSV'))));
   on('ideal',()=>sample());on('gaps',()=>sample(true));
   $('motion').href=Kit.toolLink('motion',en());on('tracker',()=>sample('tracker'));
   on('downloadVideo',()=>download('CampusKit-swing-tracker.csv',SwingSample.video(Motion),'text/csv;charset=utf-8'));
   on('downloadSample',()=>download('CampusKit-swing-example.csv','\ufeff'+SwingSample.source(false,en()),'text/csv;charset=utf-8'));
 }
 function drawSelection(){
   if(!draft||!$('selectWave'))return;
   const {data,channel}=state;
   const map=D.overview($('selectWave'),data,channel,draft.from,draft.to,null,true);
   draft.map=map;
   for(const k of ['from','to']){
     const node=$('grip'+k);node.style.left=map.x(draft[k])+'px';
     node.setAttribute('aria-valuenow',String(draft[k]));
     node.setAttribute('aria-valuetext',fmt(draft[k],5)+' s');
   }
 }
 function updateDraft(){
   for(const k of ['from','to'])$(k).value=String(Number(draft[k].toFixed(8)));
   drawSelection();
 }
 function adjust(k,value){
   if(!Number.isFinite(value))return;
   const {data}=state;
   const i=clip(D.startAt(data.t,value),0,data.t.length-1);
   if(k==='from')draft.from=data.t[clip(i,0,Math.max(0,D.startAt(data.t,draft.to)-2))];
   else draft.to=data.t[clip(i,Math.min(data.t.length-1,D.startAt(data.t,draft.from)+2),data.t.length-1)];
   updateDraft();
 }
 function proposal(){
   const best=M.steady(L.segment(state.data,state.channel),state.direction);
   if(!best){warn(t('全段中未找到连续五轮接近参考周期的间隔。请自己选时段。','Could not find five consecutive intervals near the estimated period. Pick a range manually.'));return;}
   draft.from=best.from;draft.to=best.to;
   $('warning').hidden=true;
   $('proposal').hidden=false;
   $('proposal').textContent=t('建议范围含连续 '+best.n+' 个接近参考周期的间隔。应用后会重算，边界处的计数可能变化。',
     'Suggested window around '+best.n+' consecutive intervals near the reference. Counts may change at the boundaries after remeasurement.');
   updateDraft();
 }
 function windows(suggest=false){
   const {from,to,data}=state;
   const begin=data.t[0],end=data.t.at(-1);
   draft={from,to};
   const drag=k=>btn('grip'+k,'↔','grip','role="slider" aria-label="'+(k==='from'?t('开始','Start'):t('结束','End'))+
     '" aria-valuemin="'+begin+'" aria-valuemax="'+end+'"');
   const number=k=>'<input type="number" id="'+k+'" step="any" inputmode="decimal">';
   show(t('选取分析时段','Select an analysis window'),
     para(t('拖动两端，或直接输入起止秒数。灰色竖带是采样中断。','Drag the ends or enter seconds. Gray bands mark gaps.'))+
     '<div class="selection"><svg id="selectWave" role="img" xmlns="http://www.w3.org/2000/svg"></svg>'+drag('from')+drag('to')+'</div>'+
     row(field(t('开始 (s)','Start (s)'),number('from'))+field(t('结束 (s)','End (s)'),number('to')),'timePair even')+
     row(link('resetWindow',t('整段','Full record'))+btn('steady',t('找稳定段','Find a steady stretch'),'soft'),'between wrap')+
     '<p class="note" id="proposal" hidden></p>'+
     para(t('在全记录的 '+state.channel+' 列找最长连续段。至少五轮，每轮与该段参考周期相差不超过 9%。请核对这段是否符合实验目的。',
       'Search all of '+state.channel+' for the longest run of at least five cycles within 9% of the reference. Check the choice against your experiment.'))+
     btn('applyRange',t('应用并重新计时','Apply and remeasure'),'primary'),true);
   updateDraft();if(suggest)proposal();
   on('resetWindow',()=>{draft.from=begin;draft.to=end;$('proposal').hidden=true;$('warning').hidden=true;updateDraft();});
   on('steady',proposal);
   for(const k of ['from','to']){
     const handle='grip'+k;
     on(k,()=>{
       const x=$('from').valueAsNumber,y=$('to').valueAsNumber;
       $('proposal').hidden=true;
       if(x<y&&x>=begin-1e-7&&y<=end+1e-7){
         draft.from=clip(x,begin,end);draft.to=clip(y,begin,end);drawSelection();
       }
     },'input');
     on(handle,e=>{e.preventDefault();$(handle).setPointerCapture(e.pointerId);},'pointerdown');
     on(handle,e=>{
       if(!$(handle).hasPointerCapture(e.pointerId))return;
       const r=$('selectWave').getBoundingClientRect();
       $('proposal').hidden=true;adjust(k,draft.map.time(e.clientX-r.left));
     },'pointermove');
     on(handle,e=>{
       if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
       e.preventDefault();$('proposal').hidden=true;
       const delta=e.key==='ArrowLeft'?-1:1;
       const i=clip(D.startAt(data.t,draft[k])+delta*(e.shiftKey?10:1),0,data.t.length-1);
       adjust(k,e.key==='Home'?begin:e.key==='End'?end:data.t[i]);
     },'keydown');
   }
   on('applyRange',()=>safe(()=>{
     const low=$('from').valueAsNumber,high=$('to').valueAsNumber;
     const a=Math.abs(low-begin)<1e-7?begin:low,b=Math.abs(high-end)<1e-7?end:high;
     if(!confirmReset())return;
     activate(calculate(state.table,state.cfg,state.source,[a,b],state.direction,state.channel));
   }));
 }

 function list(offset=0){
   const u=now(),all=u.m.intervals;
   const n=all.length,last=Math.min(offset+20,n);
   const entries=all.slice(offset,last).map(it=>{
     const code=status(u,it);
     return '<button class="record" data-index="'+it.id+'"><b>'+(it.id+1)+'</b><span>'+fmt(it.a.at,2)+' – '+
       fmt(it.b.at,2)+' s</span><strong>'+long(it.span)+'</strong><span class="tag '+code+'">'+reason(code)+'</span></button>';
   }).join('');
   show(t('按轮次查找','Find an interval')+' · '+state.channel,
     row(btn('older',icon('left'),'','aria-label="'+t('前一页','Previous page')+'" '+(offset?'':'disabled'))+
       '<b>'+(offset+1)+' – '+last+' / '+n+'</b>'+
       btn('newer',icon('right'),'','aria-label="'+t('下一页','Next page')+'" '+(last<n?'':'disabled')),'between')+
     '<div id="entries">'+entries+'</div>',true);
   on('entries',e=>{
     const b=e.target.closest('[data-index]');if(!b)return;
     close();focus(+b.dataset.index);$('zoom').scrollIntoView({block:'center'});
   });
   on('older',()=>list(offset-20));on('newer',()=>list(last));
 }
 function summary(){
   const {data,from,to,direction,source,cfg}=state;
   const ref=k=>cfg[k]==='abs'?'|A|':t('第 '+(cfg[k]+1)+' 列','column '+(cfg[k]+1));
   const lines=[
     'CampusKit · '+t('单摆周期','Swing Check')+' · '+(source==='user'?t('本地表格','Local table'):t('模拟记录','Simulation')),
     t('取样范围 ','Window ')+fmt(from,7)+' – '+fmt(to,7)+' s',
     t('时间 ','Time ')+ref('time')+' ('+data.unit+')'+(data.origin?t('，相对首行',' relative to first row'):''),
     t('方向 ','Crossing ')+(direction===1?t('向上','rising'):t('向下','falling'))
   ];
   if(state.table.motion)lines.push(t('未选点形成的断点数 ','Breaks at unchecked tracker points ')+data.dropped);
   for(const k of choices()){
     const u=state.traces[k];
     lines.push(k+' · '+ref(k.toLowerCase())+' · '+statsText(k));
     lines.push(t('计入 '+u.stats.n+' 轮，自动搁置 '+u.m.intervals.filter(v=>v.reason).length+' 轮，手动剔除 '+u.omit.size+' 轮。',
       u.stats.n+' used, '+u.m.intervals.filter(v=>v.reason).length+' flagged, '+u.omit.size+' excluded by hand.'));
     lines.push(t('有效读数 '+u.split.count+' 个，完整片段 '+u.m.runs.length+' / '+u.split.groups.length+'。',u.split.count+' readings, '+u.m.runs.length+' of '+u.split.groups.length+' runs measured.'));
     if(u.stats.shifting)lines.push(t('前后段变化 ','Early to late change ')+percent(u.stats.change));
     if(u.stats.alternation)lines.push(alternateText(u.stats));
   }
   if(data.B)lines.push($('relation').innerText);
   lines.push(t('用时间戳计算平滑信号同向穿过局部均值的间隔，未跨越采样断点。请从有方向的量确认完整周期。',
     'Durations use successive same-direction crossings of the local mean after smoothing. Timing stops at gaps. Check a signed signal for a full swing.'));
   return lines.join('\n');
 }
 function csv(){
   const {data,cfg,direction,from,to,source}=state;
   const keys=['source','time_column','time_unit','relative_to_first','from_s','to_s','channel','signal_column','crossing','run','interval',
     'start_s','end_s','duration_s','reference_s','first_row_lo','first_row_hi','last_row_lo','last_row_hi','samples_between','decision'];
   const out=[keys.join(',')];
   for(const k of choices()){
     const u=state.traces[k],col=cfg[k.toLowerCase()];
     for(const e of u.m.intervals){
       const line=[source==='user'?'local':'model_'+source,cfg.time+1,data.unit,Number(!!data.origin),fmt(from,9),fmt(to,9),k,col==='abs'?'abs_A':col+1,
         direction===1?'up':'down',e.group+1,e.id+1,fmt(e.a.at,9),fmt(e.b.at,9),fmt(e.span,9),fmt(e.period,9),
         e.a.row1,e.a.row2,e.b.row1,e.b.row2,e.samples,status(u,e)];
       out.push(line.join(','));
     }
   }
   return out.join('\r\n')+'\r\n';
 }
 function exportPanel(){
   const note=summary(),n=choices().reduce((v,k)=>v+state.traces[k].m.intervals.length,0);
   show(t('保存计时记录','Export the analysis'),
     para(t('计时表含两端的原始行号、时刻和去留原因。下面的摘要和 CSV 只用列号，不写入文件名或原始列名。',
       'The table includes bracketing row numbers, times and decisions. Both outputs use column numbers, omitting filenames and headers.'))+
     '<pre class="report">'+h(note)+'</pre>'+
     row(btn('copy',icon('copy')+t('复制摘要','Copy summary'),'grow')+
       btn('text',t('下载 TXT','Save TXT'),'grow'))+
     btn('csv',icon('download')+t('下载 '+n+' 条计时记录 CSV','Save '+n+' intervals as CSV'),'primary',n?'':'disabled')+
     para(t('图中会保留当前曲线和读数，使用 A、B 代号。请检查后再分享。','The chart contains the visible traces and readings under A and B. Review before sharing.'))+
     btn('chart',t('导出当前曲线 SVG','Save current chart as SVG'),'soft'),true);
   on('copy',()=>{close();copy(note,t('摘要已复制','Summary copied'));});
   on('text',()=>{download('CampusKit-swing.txt',note+'\n');close();});
   on('csv',()=>{download('CampusKit-swing.csv',csv(),'text/csv;charset=utf-8');close();});
   on('chart',()=>{
     const picture=$('wave').cloneNode(true);
     for(const node of picture.querySelectorAll('#ruler,#dotA,#dotB'))node.remove();
     const w=chart.w,H=Number(picture.getAttribute('height'))+116+(chart.overlay?23:0);
     const legend=chart.overlay?'<text x="8" y="'+(H-56)+'" font-size="11">'+state.channel+' · '+
       '<tspan fill="#62746d">'+t('原始','Raw')+'</tspan> / <tspan fill="'+D.cols[state.channel]+'">'+t('平滑','Smoothed')+
       '</tspan> / <tspan fill="#53447c">'+t('虚线为局部均值','Dashed local mean')+'</tspan></text>':'';
     const time=quiz()?t('相对起点','Elapsed time'):t('记录时间','Record time');
     const col=k=>k==='B'&&state.cfg.b==='abs'?'|A|':t('第 '+(state.cfg[k.toLowerCase()]+1)+' 列','col '+(state.cfg[k.toLowerCase()]+1));
     const details=choices().map(k=>k+' · '+col(k)).join('   /   ');
     const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+H+'" viewBox="0 0 '+w+' '+H+'" font-family="sans-serif">'+
       '<rect width="100%" height="100%" fill="white"/><g fill="#164d40"><text x="8" y="21" font-size="14" font-weight="bold">CampusKit · '+t('单摆周期','Swing Check')+'</text>'+
       '<text x="8" y="45" font-size="12">'+h(details)+'</text>'+legend+'</g>'+
       '<g transform="translate(0 57)">'+picture.innerHTML+'</g><g font-size="12" fill="#305548"><text x="8" y="'+(H-33)+'">'+time+' (s) · '+
       (state.source==='user'?t('本机数据','Local readings'):t('模拟记录','Simulation'))+'</text><text x="8" y="'+(H-12)+'">'+state.channel+
       ' · '+fmt(chart.low,4)+' – '+fmt(chart.high,4)+' s</text></g></svg>';
     download('CampusKit-swing.svg',svg,'image/svg+xml');close();
   });
 }
 function help(){
   show(t('一轮从哪里开始','Finding one full swing'),
     '<h3>'+t('先观察方向','Check direction')+'</h3>'+
     para(t('理想示例采用小角度简谐近似。摆球从左端出发，向右再回来才是一轮。向左和向右的角速度符号相反，取绝对值后两次通过最低点都会出现正峰。',
       'The small-angle example starts at rest on the left. A full cycle returns there. Taking the magnitude of angular velocity makes both passes through the bottom appear as positive peaks.'))+
     para(t('只统计能找到前后两个同向穿越点的完整间隔。记录两端的零头不计入。示例的横轴从选中这一轮开始，原始时间见下方的逐轮记录。','Only intervals between two detected crossings count. Partial intervals at the edges are omitted. The example axis starts at the selected cycle. Check the list for source times.'))+
     '<h3>'+t('用自己的记录','Use a recording')+'</h3>'+
     para(t('解压传感器 CSV，选一份读数表，核对时间单位、方向轴与对照列。每份最多 16 MiB 和 16 万行。也可粘贴两列以上的数字。表头可选，时间必须严格递增。',
       'Extract one sensor CSV. Check the unit, signed axis and comparison column. Limit 16 MiB and 160,000 records per file. You can also paste a numeric table with increasing times. The header is optional.'))+
     para(t('中断与无效读数会把记录分开。支持约 0.2 到 12 秒的信号周期，每轮需至少约 10 个采样点。请尽量选 6 轮以上。彩色带标出当前间隔，黑线是播放位置。',
       'Gaps and invalid readings split a recording. Target signal periods of 0.2–12 s with at least about 10 samples per cycle. Select six or more cycles when possible. The shaded band marks an interval. The dark line shows playback.'))+
     '<h3>'+t('读数怎么算','How it works')+'</h3>'+
     para(t('先从频谱估计时间尺度，用局部平滑信号同向穿过移动均值的时间差计时。点某一轮，可查原表行号。信号间隔与参考值相差超过 28% 或采样不足会搁置。手动剔除可以恢复。更换列、范围或方向会重算。',
       'A spectral estimate sets the time scale. Timing uses same-direction crossings of a moving mean after smoothing. Inspect a cycle to see original row numbers. Durations more than 28% from the reference or too sparsely sampled are flagged. Remeasuring clears manual exclusions.'))+
     para(t('中位数代表信号的重复间隔，频率取它的倒数。标准差按样本计算。手机可能晃动或扭转，单凭峰数无法确定运动周期。','The median is the repeat interval. Its reciprocal gives the frequency. SD is the sample standard deviation. Wobble can add extra peaks. Verify motion using a signed signal.')),true);
 }

 on('help',help);on('done',close);on('language',()=>{stop();toggle();render();});
 on('guide',()=>{stop();guides=!guides;redraw();});
 for(const [id,k] of [['upload','upload'],['save','download']])$(id).insertAdjacentHTML('afterbegin',icon(k,16));
 on('paste',paste);on('examples',examples);on('fields',()=>settings());on('save',exportPanel);
 on('upload',()=>{stop();$('file').click();});
 on('file',()=>{const f=$('file').files[0];$('file').value='';openFile(f);},'change');
 for(const type of ['drop','dragover'])window.addEventListener(type,e=>{
   if(!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;
   e.preventDefault();if(type!=='drop'||modal.open)return;
   const f=e.dataTransfer.files;if(f.length===1)openFile(f[0]);else toast(t('每次选一个文件','Use one file at a time'));
 });
 on('cursor',()=>{stop();answer='';answerText();scrub(Number($('cursor').value)/1000);},'input');
 on('play',()=>{if(!frameId){answer='';answerText();}play();});
 on('reset',()=>{stop();answer='';answerText();scrub(0);});
 on('half',()=>choose('half'));on('full',()=>choose('full'));
 on('window',()=>windows());on('propose',()=>windows(true));on('all',()=>list(20*Math.floor(now().selected/20)));
 for(const k of ['A','B'])on('choose'+k,()=>{if(state.traces[k])focus(state.traces[k].selected,k);});
 on('sense',()=>safe(()=>{
   if(confirmReset())activate(calculate(state.table,state.cfg,state.source,[state.from,state.to],-state.direction,state.channel));
 }));
 function setCursor(e){
   if(!focused())return;
   const r=$('wave').getBoundingClientRect(),x=e.clientX-r.left;
   const v=chart.a+(x-chart.left)/(chart.right-chart.left)*(chart.b-chart.a);
   stop();answer='';answerText();scrub((v-chart.low)/(chart.high-chart.low));
 }
 on('wave',e=>{if(e.button!==0)return;$('wave').setPointerCapture(e.pointerId);setCursor(e);},'pointerdown');
 on('wave',e=>{if($('wave').hasPointerCapture(e.pointerId))setCursor(e);},'pointermove');
 on('overview',e=>{
   const p=mapTime.time(e.clientX-$('overview').getBoundingClientRect().left);
   const next=now().m.intervals.reduce((best,it)=>{
     const diff=Math.abs(p-(it.a.at+it.b.at)/2);
     return !best||diff<best.diff?{id:it.id,diff}:best;
   },null);
   if(next)focus(next.id);
 });
 let scheduled=0;
 window.addEventListener('resize',()=>{
   cancelAnimationFrame(scheduled);scheduled=requestAnimationFrame(()=>{if(state)redraw();});
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 sample();
})();
