'use strict';
(()=>{
 const {$,h,icon,toast,download,copy}=Kit;
 const C=LabCircuit,P=LabPlan,W=LabWords,{t}=W;
 const {key,name,range,fixed,rounds}=P;
 const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
 let p=P.sample(),result,stamp,tab='teams',historyList=[],shared=null,reader=false;
 let payload='',printing=false;
 const label=s=>p.labels[s]||t(['光学','测距','转速','称量'][s]||'工位 '+key(s),['Optics','Distance','RPM','Mass'][s]||'Station '+key(s));
 const group=g=>name(g)+(p.groups[g]?' · '+p.groups[g]:'');
 const station=s=>s<0?t('整理','Break'):key(s)+' · '+label(s);
 const round=r=>t('第 '+(r+1)+' 轮','Round '+(r+1));
 const amount=n=>t(n+' 组',n+(n===1?' team':' teams'));
 const span=n=>t(n+' 轮',n+(n===1?' round':' rounds'));
 const visits=(s,r)=>seq(p.g).filter(g=>result.table[g][r]===s);
 const action=(a,caption,style='',value='',extra='')=>'<button data-do="'+a+'" data-value="'+value+'" class="'+style+'" '+extra+'>'+caption+'</button>';
 const badge=s=>s<0?'<b class="ident pause">–</b>':'<b class="ident c'+s%8+'">'+key(s)+'</b>';
 const cancel=()=>action('close',t('返回','Back'));
 const popup=(title,html,style='')=>{
   $('boxTitle').textContent=title;$('box').className=style;
   $('notice').hidden=true;$('pane').innerHTML=html;
   if(!$('box').open)$('box').showModal();
   $('box').scrollTop=0;
 };
 function close(){$('box').close();}
 function error(text){
   const target=$($('box').open?'notice':'error');
   target.textContent=text;target.hidden=!text;
   if(text)target.scrollIntoView({block:'nearest'});
 }
 function apply(next,notify='',remember=true,budget){
   const answer=P.solve(next,budget);
   const version=answer.status==='ok'?P.token(next,answer.table):null;
   if(remember){historyList.push(p);if(historyList.length>25)historyList.shift();}
   p=next;result=answer;stamp=version;
   close();error('');render();
   if(notify)toast(notify);
 }
 function panel(){
   const n=rounds(p);
   const values=[
     [t('实验安排','Session'),amount(p.g)+' × '+t(p.c.length+' 站',p.c.length+(p.c.length===1?' station':' stations'))],
     [t('上课时间','Class time'),P.clock(p.start)+' – '+P.clock(P.end(p,n))],
     [t('每轮时长','Per round'),span(n)+' × '+t(p.run+' 分钟',p.run+' min')],
     [t('换站间隔','Transition'),t(p.gap+' 分钟',p.gap+' min')]
   ];
   $('banner').innerHTML=values.map(([a,b])=>'<div><span>'+a+'</span><b>'+b+'</b></div>').join('')+
     '<div class="version"><span>'+t('班表号','Version')+'</span><b>'+(stamp?stamp.id:'—')+'</b></div>';
 }
 function devices(){
   const n=rounds(p),lock=fixed(p);
   const tr='<tr><th>'+t('工位','Station')+'</th>'+seq(n,r=>'<th>'+(r+1)+'</th>').join('')+'</tr>';
   const rows=p.c.map((row,s)=>'<tr><th scope="row">'+
     '<span>'+badge(s)+'<span>'+h(label(s))+'</span></span></th>'+row.map((v,r)=>{
       const cls=!v?'down':v<p.base[s]?'low':v>p.base[s]?'high':'';
       return '<td>'+action('cell',v?v:'×',cls,s+'-'+r,(r<lock?'disabled ':'')+'aria-label="'+h(round(r)+' · '+station(s)+' · '+amount(v))+'"')+'</td>';
     }).join('')+'</tr>');
   $('devices').innerHTML='<table aria-label="'+t('各站每轮容量','Teams per station per round')+'"><thead>'+tr+'</thead><tbody>'+rows.join('')+'</tbody></table>';
   $('limits').innerHTML='<div class="legend"><span>× '+t('停用','Closed')+'</span><span>'+t('下调','Reduced')+'</span><span>'+t('增开','Extra')+'</span></div>'+
     (p.demo?action('demo',t('模拟第 2 轮 B 站少一台','Lose one rig at B in round 2'),'try'):'')+
     (n<C.MAX_R?action('more',icon('plus',14)+t('再排一轮','Add one round'),'link','1'):'');
   $('freeze').innerHTML=seq(n+1,i=>'<option value="'+i+'" '+(i!==0&&!stamp&&i!==lock?'disabled':'')+'>'+
     (i?t('前 '+i+' 轮','First '+i):t('未锁定','None'))+'</option>').join('');
   $('freeze').value=lock;
   $('locked').textContent=lock?t('前 '+lock+' 轮保持不动。其余轮次可能重排，记得重发新表。','First '+lock+' frozen. Future rounds may change. Share the updated routes.') :
     t('开课后先锁定，再调整剩余轮次。','Freeze completed rounds before making changes.');
   $('undo').disabled=!historyList.length;
 }
 function cell(s){
   return '<span class="stop '+(s<0?'rest':'c'+s%8)+'">'+badge(s)+'<span>'+h(s<0?t('整理','Break'):label(s))+'</span></span>';
 }
 const groupTitle=g=>'<b>'+name(g)+'</b>'+(p.groups[g]?'<small>'+h(p.groups[g])+'</small>':'');
 function grid(view,from=0,to=rounds(p),first=0,last=Infinity,printed=false){
   const teams=view==='teams',n=teams?p.g:p.c.length;
   const rs=seq(to-from,i=>i+from);
   const heading=rs.map(r=>{
     const text=round(r)+(fixed(p)>r?' ✓':'')+'<small>'+range(p,r)+'</small>';
     return '<th scope="col">'+(printed?text:action('show',text,'time',r))+'</th>';
   }).join('');
   const body=seq(Math.min(last,n)-first,i=>{
     const id=first+i;
     const title=teams?groupTitle(id):badge(id)+'<small>'+h(label(id))+'</small>';
     return '<tr><th scope="row">'+(printed?title:action(teams?'team':'station',title,'rowName',id))+'</th>'+
       rs.map(r=>{
         const s=teams?result.table[id][r]:id;
         const who=teams?[]:visits(id,r);
         const field=teams?cell(s):!p.c[id][r]?'<span class="off">'+t('停用','Closed')+'</span>':
           '<span class="seat c'+s%8+'"><b>'+(who.map(name).join(' · ')||'—')+'</b><small>'+who.length+' / '+p.c[id][r]+'</small></span>';
         return '<td class="'+(r<fixed(p)?'frozen':'')+'">'+field+'</td>';
       }).join('')+'</tr>';
   }).join('');
   return '<table class="schedule"><thead><tr><th>'+t(teams?'小组':'工位',teams?'Team':'Station')+'</th>'+heading+'</tr></thead><tbody>'+body+'</tbody></table>';
 }
 function showAnswer(){
   for(const id of ['bar','actions','schedule'])$(id).hidden=!stamp;
   $('issue').hidden=!!stamp;
   $('resultHint')?.remove();
   if(!stamp){$('schedule').replaceChildren();conflict();return;}
   $('issue').replaceChildren();
   const n=p.g*p.c.length;
   $('flag').innerHTML='<span>'+icon('check',16)+t(n+' 次到站全部排好',n+(n===1?' visit scheduled':' visits scheduled'))+'</span>';
   for(const k of ['teams','stations'])$(k).setAttribute('aria-pressed',tab===k);
   $('schedule').innerHTML=grid(tab);
   $('schedule').insertAdjacentHTML('afterend','<p id="resultHint" class="hint">'+
     (tab==='teams'?t('点组号看路线，点轮次看全班。','Select a team for its route or a round for the class.'):
     t('格内显示组号及已用 / 可用组数。点工位看各轮名单。','Each cell shows team IDs and used / available slots. Select a station for its roster.'))+'</p>');
 }
 function render(){
   $('demo').hidden=!p.demo||reader;
   $('planner').hidden=reader;$('routes').hidden=!reader;$('create').hidden=!reader;
   for(const id of ['reset','files','edit','lead'])$(id).hidden=reader;
   if(reader){readRoutes();return;}
   panel();devices();showAnswer();
 }

 const endOK=delta=>rounds(p)+delta<=C.MAX_R&&P.end(p,rounds(p)+delta)<=1440;
 function conflict(){
   const {status,conflict:c,missing,advice,shortGroup}=result;
   const lock=fixed(p),limited=status==='limit';
   let out='<h2>'+t(limited?'搜索还没确定结果':'这份计划排不满',limited?'Search limit reached':'Not enough available slots')+'</h2>';
   if(c){
     const all=c.set.length===p.c.length;
     const part=all?t('所有工位','All stations'):c.set.map(key).join(' · ')+t(' 站','');
     const total=c.required-missing;
     out+='<p><strong>'+part+'</strong>'+t('还需安排 '+c.required+' 次到站，同一组不能分身，最多只有 '+total+' 个有效位置。',' need '+c.required+' visits. At one station per team per round, at most '+total+' slots are usable.')+'</p>'+
       '<div class="bounds">'+c.bound.map((v,i)=>{
         const r=lock+i;
         return '<div class="'+(v<p.g?'tight':'')+'"><b>'+round(r)+'</b><div><i style="width:'+Math.ceil(v/p.g*100)+'%"></i></div><span>'+v+' / '+p.g+'</span></div>';
       }).join('')+'</div>'+
       '<p class="hint">'+t('上图只算列出的工位，每轮最多计 '+p.g+' 个位置。其他时段再多的设备，也不能让同组同时去两处。',
         'Only the listed stations count. The class can use at most '+p.g+' slots in each round. Spare rigs at other times may not help.')+'</p>';
   }else if(shortGroup){
     out+='<p>'+h(group(shortGroup.group))+t(' 还有 '+shortGroup.need+' 站未去，只剩 '+shortGroup.rounds+' 轮。',' still needs '+shortGroup.need+' stations with '+shortGroup.rounds+' rounds left.')+'</p>';
   }else out+='<p>'+(limited?t('已完成的轮次不动，剩余安排达到搜索上限。暂时不能判断是否可行。','The frozen routes are unchanged. The work limit was reached before feasibility could be determined.'):
      t('保留已完成的轮次后，各组剩余工位和可用时段冲突。','The remaining visits conflict with the available time slots after freezing the past.'))+'</p>';
   if(advice){
     const {edits,extra,maxGroups}=advice;
     out+='<p class="maxGroups">'+t('按现有安排，最多能让 '+maxGroups+' 组走完所有站。','At most '+maxGroups+' teams could finish with these limits.')+'</p>';
     if(edits)out+='<div class="repair"><div><strong>'+t('原时段至少补 '+missing+' 个位置','Add at least '+missing+(missing===1?' slot':' slots')+' within these rounds')+'</strong><p>'+
       edits.slice(0,3).map(e=>round(e.r)+' · '+key(e.s)+'　'+e.old+' → '+e.cap).join('，')+(edits.length>3?' …':'')+'</p></div>'+
       action('preview',t('查看调整','Review changes'),'primary')+'</div>';
     if(extra&&endOK(extra))out+='<div class="repair"><div><strong>'+t('按常规容量至少加 '+extra+' 轮','Add '+extra+(extra===1?' round':' rounds')+' at regular capacity')+'</strong><p>'+
       t('将于 ','Finish at ')+P.clock(P.end(p,rounds(p)+extra))+'</p></div>'+action('more',t('延长课时','Extend session'),'',extra)+'</div>';
     else out+='<p class="hint">'+t('在当日和轮次上限内，无法只靠延长课时解决。','Extra rounds at regular capacity would exceed the daily or round limit.')+'</p>';
   }else{
     out+='<p>'+t('可以调整未锁定格子的容量，或增加轮次后再核对。','Try changing future capacities or adding another round.')+'</p><div class="actions">'+
       (limited?action('retry',t('加大搜索范围','Search longer'),'primary'):'')+
       (endOK(1)?action('more',t('增开一轮','Add a round'),'',1):'')+'</div>';
   }
   $('issue').innerHTML=out;
 }
 function review(){
   const edits=result.advice.edits;
   popup(t('确认补位条件','Check added capacity'),
     '<p>'+t('下面是一种总补位数最少的方案。先确认这些时段确实能增加设备或恢复开放，再应用。','This is one plan with the fewest added slots. Confirm that the lab can actually offer each change before applying it.')+'</p>'+
     '<ul class="edits">'+edits.map(x=>'<li>'+round(x.r)+' · '+range(p,x.r)+'　'+h(station(x.s))+'　<b>'+x.old+' → '+x.cap+'</b></li>').join('')+'</ul>'+
     '<div class="actions">'+action('repair',t('已确认，应用调整','Confirm and apply'),'primary')+cancel()+'</div>');
 }
 function editCell(s,r){
   const val=p.c[s][r];
   const title=round(r)+' · '+station(s);
   popup(title,'<p>'+range(p,r)+'　'+t('常规容量 ','Default ')+amount(p.base[s])+'</p>'+
     '<label class="field">'+t('本轮可接待组数','Teams in this round')+'<input id="cap" type="number" min="0" max="48" value="'+val+'" inputmode="numeric"></label>'+
     '<div class="actions">'+action('cap',t('本轮停用','Close this round'),'danger','0')+action('cap',t('恢复常规容量','Use default'),'',p.base[s])+'</div>'+
     '<div class="actions">'+action('capacity',t('应用','Apply'),'primary',s+'-'+r)+cancel()+'</div>');
   $('cap').select();
   $('cap').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('pane').querySelector('[data-do=capacity]').click();}};
 }
 const field=(label,id,value,type='number',extra='')=>'<label class="field">'+label+'<input id="'+id+'" type="'+type+'" value="'+h(value)+'" '+extra+'></label>';
 function stationLine(i,text,base){
   return '<div class="line">'+badge(i)+'<input aria-label="'+t('工位名 ','Station name ')+key(i)+'" class="label" maxlength="56" placeholder="'+h(label(i))+'" value="'+h(text)+'">'+
   '<input type="number" inputmode="numeric" aria-label="'+t('常规组数 ','Default capacity ')+key(i)+'" class="base" min="1" max="48" value="'+base+'"></div>';
 }
 function edit(){
   const lock=fixed(p),held=lock?'disabled':'';
   popup(t('设置班级','Set up class'),
     (lock?'<p class="note">'+t('已锁定前 '+lock+' 轮。要调整组数、站数和时间，请先解除锁定。','First '+lock+' frozen. Unlock first to change team count, station count or time settings.')+'</p>':'')+
     '<div class="config">'+field(t('小组数','Teams'),'count',p.g,'number','min="1" max="48" '+held)+
       field(t('总轮数','Rounds'),'rounds',rounds(p),'number','min="'+Math.max(1,lock)+'" max="24"')+
       field(t('开始','Start'),'start',P.clock(p.start),'time',held)+
       field(t('每轮 / 分','Min / round'),'run',p.run,'number','min="1" max="180" '+held)+
       field(t('换站 / 分','Gap (min)'),'gap',p.gap,'number','min="0" max="60" '+held)+'</div>'+
     '<div class="setup"><div class="between wrap"><h3>'+t('工位','Stations')+'</h3><div class="actions">'+
       action('remove',t('减末站','Remove last'),'',0,held)+action('add',t('增加工位','Add station'),'soft',0,held)+'</div></div>'+
     '<div class="line hint"><span></span><span>'+t('名称','Label')+'</span><span>'+t('组 / 轮','Teams / rd')+'</span></div>'+
     '<div id="lines">'+p.c.map((_,i)=>stationLine(i,p.labels[i],p.base[i])).join('')+'</div></div>'+
     (p.demo?'<label class="hint"><input id="keep" type="checkbox"> '+t('保留示例中第 2 轮 A 站停用的设置','Keep the example closure of A in round 2')+'</label>':
       '<p class="hint">'+t('改常规容量会保留单独调整过的格子和已锁定轮次。','Default capacity changes keep existing overrides and frozen rounds.')+'</p>')+
     '<label class="field">'+t('小组别名，可选，每行一个','Team aliases, optional, one per line')+
     '<textarea id="groups" rows="3" placeholder="'+t('留空使用 G1、G2…','Leave blank for G1, G2…')+'">'+h(p.groups.join('\n'))+'</textarea></label>'+
     '<p class="hint">'+t('名称最多 28 字。使用代号，避免在投屏和文件中泄露姓名。','At most 28 characters. Use aliases to keep names off screens and files.')+'</p>'+
     '<div class="actions">'+action('submit',t('生成轮转表','Build schedule'),'primary')+cancel()+'</div>','wide');
   rowButtons();
 }
 function rowButtons(){
   const n=$('lines').children.length;
   $('pane').querySelector('[data-do=remove]').disabled=!!fixed(p)||n<=1;
   $('pane').querySelector('[data-do=add]').disabled=!!fixed(p)||n>=C.MAX_S;
 }
 function submit(){
   const raw=$('groups').value.trim(),g=$('count').valueAsNumber;
   const groups=raw?raw.split(/\r?\n/).map(x=>x.trim()):[];
   if(groups.length&&groups.length!==g)throw {code:'groups'};
   const all=sel=>Array.from($('lines').querySelectorAll(sel));
   const vals={g,r:$('rounds').valueAsNumber,groups,labels:all('.label').map(el=>el.value),base:all('.base').map(el=>el.valueAsNumber),
     start:$('start').valueAsNumber/60000,run:$('run').valueAsNumber,gap:$('gap').valueAsNumber};
   const src=p.demo&&!$('keep').checked?{...p,c:p.c.map((row,s)=>row.map(()=>p.base[s]))}:p;
   apply(P.settings(src,vals));
 }

 function teamCard(data,g,anon){
   const row=data.table[g];
   return '<ol class="routeList">'+row.map((s,r)=>'<li>'+
     '<div class="when"><b>'+round(r)+'</b><span>'+range(data,r)+'</span></div>'+badge(s)+
     '<strong>'+h(s<0?t('整理记录','Break'):anon?t('工位 ','Station ')+key(s):label(s))+'</strong></li>').join('')+'</ol>';
 }
 function routeText(g,anon=false){
   const data=anon?shared:{...p,table:result.table,id:stamp.id};
   return [(anon?name(g):group(g))+'　'+t('班表号 ','Class ')+data.id,...data.table[g].map((s,r)=>
     round(r)+'　'+range(data,r)+'　'+(s<0?t('整理记录','Break'):anon?t('工位 ','Station ')+key(s):station(s)))].join('\n');
 }
 function team(g){
   payload=routeText(g);
   popup(group(g)+' · '+stamp.id,teamCard({...p,table:result.table},g,false)+
     '<div class="actions">'+action('copy',icon('copy')+t('复制路线','Copy route'),'primary')+cancel()+'</div>');
 }
 function roster(s){
   const groups=seq(rounds(p),r=>visits(s,r));
   payload=[station(s)+' · '+stamp.id,...groups.map((gs,r)=>round(r)+' '+range(p,r)+'　'+
     (p.c[s][r]?gs.map(group).join(', ')||'—':t('停用','Closed')))].join('\n');
   popup(station(s)+' · '+stamp.id,'<ol class="routeList">'+groups.map((gs,r)=>'<li><div class="when"><b>'+round(r)+'</b><span>'+range(p,r)+'</span></div>'+
     '<strong>'+h(p.c[s][r]?gs.map(group).join(' · ')||'—':t('停用','Closed'))+'</strong></li>').join('')+'</ol>'+
     '<div class="actions">'+action('copy',icon('copy')+t('复制名单','Copy roster'),'primary')+cancel()+'</div>');
 }
 const uri=()=>P.link(stamp.code,W.en());
 function codeImage(){
   const target=$('code');
   const item=qrcode(0,'M');
   item.addData(uri(),'Byte');item.make();
   const n=item.getModuleCount(),scale=Math.max(5,Math.ceil(660/(n+8)));
   target.width=target.height=(n+8)*scale;
   const ctx=target.getContext('2d');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,target.width,target.height);
   ctx.fillStyle='#102325';
   for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(item.isDark(i,j))ctx.fillRect((j+4)*scale,(i+4)*scale,scale,scale);
 }
 const qrHtml=()=>'<canvas id="code" role="img" aria-label="'+t('班表二维码','Route QR')+'"></canvas>';
 function share(){
   payload=uri();
   popup(t('扫码查路线','Scan for routes'),'<div class="center">'+qrHtml()+
     '<p class="idTitle">'+t('班表号 ','Version ')+stamp.id+'</p></div>'+
     '<p>'+t('扫码后选 G1 至 G'+p.g+'。QR 和链接包含全班的组号、工位字母、轮次和时间。不含自定义名称。','Scan and select G1–G'+p.g+'. This QR and link include all team numbers, station letters, rounds and times. Custom labels are omitted.')+'</p>'+
     '<p class="hint">'+t('打开链接需要联网。这是当前快照，调整后请重新分享，按班表号核对。','Opening the link requires a connection. Share a new snapshot after changes and compare version codes.')+'</p>'+
     '<input id="url" readonly aria-label="'+t('班表链接','Class link')+'" value="'+h(payload)+'">'+
     '<div class="actions">'+action('copy',icon('copy')+t('复制班表链接','Copy route link'),'primary')+action('png',t('保存二维码','Save QR'))+'</div>','shareBox');
   codeImage();
 }
 function saveQR(){
   const id=stamp.id;
   $('code').toBlob(blob=>{
     if(blob)download('CampusKit-routes-'+id+'.png',blob,'image/png');
   },'image/png');
 }
 function routeSource(){
   const value=location.hash;
   reader=value.startsWith('#route=');
   shared=null;
   if(reader)try{shared=P.decode(value.slice(7));}catch{}
 }
 function readRoutes(){
   if(!shared){
     $('routes').innerHTML='<div class="card invalid" role="alert">'+W.reason({code:'route'})+'</div>';return;
   }
   const prev=Number($('choose')?.value)||0;
   $('routes').innerHTML='<div class="card reader">'+
     '<div class="between wrap"><div><h2>'+t('查看本组路线','Your team route')+'</h2><p class="hint">'+t('班表号 ','Version ')+shared.id+'</p></div>'+
     '<label class="field">'+t('组号','Team')+'<select id="choose">'+seq(shared.g,g=>'<option value="'+g+'">'+name(g)+'</option>').join('')+'</select></label></div>'+
     '<p class="note">'+t('对照老师投屏的班表号和工位字母。改表后请重新扫码。','Match the projected version and station letters. Scan again for updates.')+'</p>'+
     '<div id="mine"></div><div class="actions">'+action('copy',icon('copy')+t('复制本组路线','Copy route'),'primary')+'</div></div>';
   $('choose').value=String(Math.min(shared.g-1,prev));
   const change=()=>{
     const g=Number($('choose').value);
     $('mine').innerHTML='<h3>'+name(g)+'</h3>'+teamCard(shared,g,true);
     payload=routeText(g,true);
   };
   $('choose').onchange=change;change();
 }
 function project(r){
   const chosen=seq(p.g).filter(g=>result.table[g][r]===-1);
   const list=(s,ids)=>'<div class="roster '+(s<0?'rest':'c'+s%8)+'">'+badge(s)+'<span>'+h(s<0?t('整理','Break'):label(s))+'</span><strong>'+
     ((s<0||p.c[s][r])?ids.map(name).join('　')||'—':t('停用','Closed'))+'</strong></div>';
   popup(round(r)+'　'+range(p,r),
     '<div class="projectBody"><div class="rosters">'+p.c.map((_,s)=>list(s,visits(s,r))).join('')+
       (chosen.length?list(-1,chosen):'')+'</div><div class="center">'+qrHtml()+
       '<h3>'+t('扫码，查本组路线','Scan for your route')+'</h3><p>'+t('班表号 ','Version ')+stamp.id+'</p>'+
       '<p class="hint">'+t('链接为当前快照，只含编号和时间。','Snapshot with IDs and times only.')+'</p></div></div>'+
     '<div class="between wrap turn"><div class="actions">'+action('show',t('上一轮','Previous'),'',r-1,r?'':'disabled')+
       action('show',t('下一轮','Next'),'primary',r+1,r+1<rounds(p)?'':'disabled')+'</div>'+
       '<b>'+(r+1<rounds(p)?t('下一轮 ','Next ')+P.clock(P.time(p,r+1)):t('最后一轮','Last round'))+'</b></div>','projector');
   codeImage();
 }
 function files(){
   popup(t('存取方案','Save or open a plan'),
     '<p>'+t('JSON 文件包含分组、别名、容量和锁定内容。只在本地打开，请勿把含姓名或课程隐私的文件传给无关人员。','The local JSON includes team aliases, capacities and frozen rounds. Keep it private if you use personal details.')+'</p>'+
     action('json',icon('download')+t('保存为 JSON','Save as JSON'),'primary')+action('read',t('打开之前的方案','Open saved JSON')));
 }
 async function openFile(f){
   if(!f)return;
   try{
     if(f.size>262144||!f.name.toLowerCase().endsWith('.json'))throw {code:'file'};
     const data=P.read(JSON.parse(await f.text()));
     const demo=JSON.stringify(data)===JSON.stringify(P.read(P.sample()));
     apply({...data,demo},t('已更新班级，可撤销。','Class loaded. Undo is available.'));
   }catch{error(W.reason({code:'file'}));}
 }
 function exportOptions(){
   popup(t('导出与打印','Export and print'),'<p>'+t('导出包含自定义名称和班表号。分组表按组列路线，工位表列实际组号。打印时在浏览器中选 A4 横向。','Exports include labels and the version code. Team sheets give routes and station sheets show team IDs. Choose A4 landscape for printing.')+'</p>'+
     '<div class="exportRows">'+['teams','stations'].map((k,i)=>'<div><b>'+t(i?'工位表':'分组表',i?'Stations':'Teams')+'</b>'+
      action('csv','CSV','',k)+action('print',t('打印 / PDF','Print / PDF'),'soft',k)+'</div>').join('')+'</div>'+
     '<p class="hint">'+t('想让每组在手机上查自己的路线，可改用「扫码查路线」。','Choose Share routes to let teams check their own routes on a phone.')+'</p>');
 }
 function saveCSV(view){
   const out=[[t('班表号','Version'),t('轮次','Round'),t('开始','Start'),t('结束','End'),t('已锁定','Frozen'),
      t('工位','Station'),t('工位名','Station label'),t('组号','Teams'),t('组名','Team aliases'),t('使用','Used'),t('容量','Capacity')]];
   const put=(s,r,groups)=>out.push([stamp.id,r+1,P.clock(P.time(p,r)),P.clock(P.time(p,r)+p.run),
     r<fixed(p)?1:0,s<0?'–':key(s),s<0?t('整理','Break'):label(s),
     groups.map(name).join(' / '),groups.map(g=>p.groups[g]||'').join(' / '),
     s<0?'':visits(s,r).length,s<0?'':p.c[s][r]]);
   if(view==='teams')result.table.forEach((row,g)=>row.forEach((s,r)=>put(s,r,[g])));
   else p.c.forEach((row,s)=>row.forEach((_,r)=>put(s,r,visits(s,r))));
   download('CampusKit-'+view+'-'+stamp.id+'.csv',P.csv(out),'text/csv;charset=utf-8');
 }

 function compose(view){
   if(reader||!stamp)return;
   const teams=view==='teams',n=teams?p.g:p.c.length,host=$('paper');
   host.replaceChildren();document.body.classList.add('hasPaper');
   for(let start=0;start<rounds(p);start+=6){
     const stop=Math.min(rounds(p),start+6);
     let begin=0;
     while(begin<n){
       const page=document.createElement('section');page.className='sheet';
       const title='<div class="between"><h2>'+t(teams?'分组轮转表':'工位名单',teams?'Team routes':'Station rosters')+' · '+stamp.id+
         '</h2><b>CampusKit · '+t('实验转站','Lab Circuit')+'　<span class="pageNo"></span></b></div>'+
         '<p>'+amount(p.g)+'　'+span(rounds(p))+'　'+t('每轮 ','Round ')+p.run+' min　'+t('换站 ','Transition ')+p.gap+' min　'+
         t('✓ 表示已锁定','✓ marks frozen rounds')+'</p>';
       host.append(page);
       page.innerHTML=title+grid(view,start,stop,begin,n,true);
       const steps=Array.from(page.querySelectorAll('tbody tr'));
       const top=page.getBoundingClientRect().top;
       // Use actual wrapped row heights so a long team list stays together.
       const at=steps.findIndex(row=>row.getBoundingClientRect().bottom-top>652);
       const take=at===-1?steps.length:Math.max(1,at);
       for(const row of steps.slice(take))row.remove();
       begin+=take;
     }
   }
   host.querySelectorAll('.pageNo').forEach((el,i)=>el.textContent=(i+1)+' / '+host.children.length);
 }
 const cleanup=()=>{printing=false;document.body.classList.remove('hasPaper');$('paper').replaceChildren();};
 window.addEventListener('beforeprint',()=>{if(!printing)compose(tab);});
 window.addEventListener('afterprint',cleanup);
 function print(view){
   close();printing=true;compose(view);window.print();
 }
 function dispatch(a,value){
   const k=Number(value);
   switch(a){
     case 'close':close();return;
     case 'add':{
       const n=$('lines').children.length;
       $('lines').insertAdjacentHTML('beforeend',stationLine(n,'',1));rowButtons();
       $('lines').lastElementChild.querySelector('input').focus();return;
     }
     case 'remove':$('lines').lastElementChild.remove();rowButtons();return;
     case 'submit':submit();return;
     case 'cell':editCell(...value.split('-').map(Number));return;
     case 'capacity':{
       const [s,r]=value.split('-').map(Number);apply(P.amend(p,[{s,r,cap:$('cap').valueAsNumber}]));return;
     }
     case 'cap':$('cap').value=k;$('cap').select();return;
     case 'more':apply(P.more(p,k));return;
     case 'demo':apply(P.amend(p,[{s:1,r:1,cap:1}]));break;
     case 'preview':review();return;
     case 'repair':apply(P.amend(p,result.advice.edits));return;
     case 'retry':apply(p,'',false,18000000);break;
     case 'team':team(k);return;
     case 'station':roster(k);return;
     case 'copy':close();copy(payload,t('已复制','Copied'));return;
     case 'show':project(k);return;
     case 'png':saveQR();return;
     case 'read':$('file').value='';$('file').click();return;
     case 'json':download('CampusKit-circuit.json',JSON.stringify(p,null,2),'application/json');return;
     case 'csv':saveCSV(value);return;
     case 'print':print(value);return;
   }
   if(!stamp)$('issue').scrollIntoView({block:'nearest'});
 }
 const safe=fn=>e=>{try{error('');fn(e);}catch(err){error(W.reason(err));}};
 document.addEventListener('click',safe(e=>{
   const target=e.target.closest('[data-do]');
   if(target&&!target.disabled)dispatch(target.dataset.do,target.dataset.value);
 }));
 $('close').onclick=close;
 $('box').onclose=()=>{if(!$('box').open)$('pane').replaceChildren();};
 $('language').onclick=()=>{W.toggle();render();};
 $('edit').onclick=edit;
 $('help').onclick=()=>popup(t('实验转站使用说明','Lab Circuit guide'),W.guide(),'wide');
 $('reset').onclick=safe(()=>apply(P.sample()));
 $('freeze').onchange=safe(()=>apply(P.freeze(p,result.table,Number($('freeze').value))));
 $('undo').onclick=safe(()=>{if(historyList.length)apply(historyList.pop(),t('已撤销','Undone'),false);});
 for(const k of ['teams','stations'])$(k).onclick=()=>{tab=k;showAnswer();};
 $('files').onclick=files;
 $('file').onchange=()=>openFile($('file').files[0]);
 $('project').onclick=()=>project(Math.min(fixed(p),rounds(p)-1));
 $('qr').onclick=share;
 $('export').onclick=exportOptions;
 $('create').onclick=()=>{
   try{const url=new URL(location.href);url.hash='';history.replaceState(null,'',url);}catch{}
   reader=false;shared=null;render();
 };
 window.addEventListener('hashchange',()=>{close();routeSource();render();});
 W.header();routeSource();apply(p,'',false);
})();
