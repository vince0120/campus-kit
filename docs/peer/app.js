'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit,P=Peer,L=Ledger;
 const dlg=$('dialog'),set=(id,value)=>$(id).textContent=value;
 const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
 const message0='请写出一个具体优点和一条可操作的建议，注明对应段落或页码。';
 let z=null,message=message0,example=false,tab='out',page=0,changed=false,draft=false;
 let history=[],selectedSeed=seed(),scope='open';
 const size=12;
 const selectOptions=(n)=>Array.from({length:n+1},(_,i)=>'<option>'+i+'</option>').join('');
 $('need').innerHTML=selectOptions(P.limits.need);$('cap').innerHTML=selectOptions(P.limits.cap);
 const btn=(id,title,css='')=>'<button class="'+css+'" id="'+id+'">'+title+'</button>';
 const heading=(name,control)=>'<div class="between wrap"><h3>'+name+'</h3>'+control+'</div>';
 function error(msg=''){
   const el=dlg.open?$('modalError'):$('error');
   el.hidden=!msg;el.textContent=msg;
   if(msg)el.scrollIntoView({block:'nearest'});
 }
 function safe(fn){
   try{return fn();}catch(e){error(e.message);}
 }
 function show(title,content){
   dlg.innerHTML='<div class="body"><div class="between"><h2 id="heading">'+h(title)+'</h2>'+
     btn('close',icon('close'),'close')+'</div>'+content+'<div class="error" role="alert" id="modalError" hidden></div></div>';
   $('close').setAttribute('aria-label','关闭');$('close').onclick=()=>dlg.close();
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 function confirm(title,body,action,yes='确认',no=()=>dlg.close()){
   show(title,body+'<div class="actions">'+btn('accept',yes,'primary')+btn('decline','返回')+'</div>');
   $('accept').onclick=()=>safe(()=>{dlg.close();action();});$('decline').onclick=no;
 }
 function replace(fn){
   if((z&&!example)||(draft&&(z||$('roster').value||$('rules').value))||changed)confirm('替换当前进度？','<p>当前名单、进度和撤销记录都会被替换。请先保存需要保留的进度。</p>',fn,'替换');
   else fn();
 }
 function config(){
   return {roster:$('roster').value,rules:$('rules').value,need:+$('need').value,cap:+$('cap').value,groups:$('groups').checked,seed:selectedSeed};
 }
 function dirty(){
   draft=!z||['roster','rules','need','cap','groups'].some(k=>config()[k]!==z.cfg[k]);
   $('grid').classList.toggle('editing',!z);
   $('results').inert=draft;
   $('save').disabled=$('dispatch').disabled=$('reshuffle').disabled=draft;
   $('undo').disabled=draft||!history.length;
   $('discard').hidden=!z||!draft;
   $('editHint').hidden=!z||!draft;
   const newClass=example&&z&&config().roster!==z.cfg.roster;
   set('editHint',newClass?'替换示例名单后按新班级排，不带入示例记录。未修改的示例回避表也会清空。':'输入已修改，请先试排或撤销输入。');
   set('solve',!z||newClass?'生成分配':'试排补位');
   error();
 }
 function fill(c){
   for(const id of ['roster','rules','need','cap'])$(id).value=c[id];
   $('groups').checked=c.groups;
   selectedSeed=c.seed;
 }
 function selectTab(value){
   tab=value;page=0;$('filter').value='all';$('find').value='';list();
 }
 function saveStep(){
   if(!z)return;
   history.push({data:L.record(z,message),example});
   if(history.length>20)history.shift();
 }
 function setPlan(next,title='',sample=example,track=true){
   if(track)saveStep();
   z=next;example=sample;
   fill(z.cfg);changed=changed||track;
   $('demo').hidden=!example;$('results').hidden=false;$('empty').hidden=true;
   $('change').hidden=!title;set('change',title);
   dirty();summary();list();
 }
 function start(next=null,description=message0,sample=false){
   dlg.replaceChildren();
   history=[];page=0;tab='out';scope='open';message=description;changed=false;
   $('filter').value='all';$('find').value='';
   if(next)setPlan(next,'',sample,false);
   else{
     z=null;example=false;
     fill({roster:'',rules:'',need:2,cap:2,groups:true,seed:seed()});
     $('demo').hidden=true;$('results').hidden=true;$('empty').hidden=false;
     $('list').replaceChildren();$('summary').replaceChildren();$('alert').replaceChildren();
     set('change','');dirty();$('roster').focus();
   }
 }
 function summary(){
   const n=z.links.length,k=z.need,w=z.rows.filter(p=>p.need).length;
   $('summary').innerHTML='<div class="dial" style="--pct:'+(k?100*n/k:0)+'%"><div><strong>'+n+'<em> / '+k+'</em></strong><span>已分配</span></div></div>'+
     '<div class="meters"><div class="between wrap"><h2>'+(k?'已覆盖 '+z.covered+' / '+w+' 份作品':'暂无待评作品')+'</h2>'+
     '<span class="tag">'+z.rows.length+' 人</span></div>'+
     '<div class="bar">'+L.phases.map(v=>'<i class="'+v+'" style="width:'+(k?100*z.totals[v]/k:0)+'%"></i>').join('')+'</div>'+
     '<div class="legend">'+L.phases.map(v=>'<span class="'+v+'">'+L.state[v]+' <b>'+z.totals[v]+'</b></span>').join('')+'</div></div>';
   $('alert').hidden=!z.gap;
   if(z.gap){
     $('alert').innerHTML='<b>还缺 '+(k-n)+' 条评阅</b>　'+(z.uncovered.length?z.uncovered.length+' 份作品还没有人评。':'所有需评作品均有人评。')+
       btn('showGap',z.gap.improvable?'查看补派':'查看原因与补位人选','link');
     $('showGap').onclick=()=>selectTab('audit');
   }
 }
 function task(t){
   const i=z.links.indexOf(t),name=tab==='out'?t.work:t.by;
   return '<button class="'+t.state+'" data-task="'+i+'" aria-label="'+h(P.label(t))+'，'+L.state[t.state]+'，修改进度">'+
     '<span>'+h(name)+'</span><em>'+L.state[t.state]+'</em></button>';
 }
 function row(p){
   const out=tab==='out',items=p[tab],missing=p.need-p.incoming.length,remain=p.cap-p.out.length;
   const suffix=out?btn('adjust-'+p.line,'调整','link'):'<b>'+p.incoming.length+' / '+p.need+'</b>';
   const hint=out?(remain?'余 '+remain+' 份':'上限 '+p.cap):'完成 '+p.incoming.filter(t=>t.state==='done').length;
   const body=items.map(task).join('')+(!out&&missing?'<span class="openSlot">缺 '+missing+' 条</span>':'');
   return '<div class="entry" data-person="'+h(p.id)+'"><div class="who"><b>'+h(p.id)+'</b>'+
     '<small>'+h(p.group||'未分组')+'</small></div><div class="pieces">'+(body||'<small>'+(out?'未分派':'无需评阅')+'</small>')+'</div>'+
     '<div class="end">'+suffix+'<small>'+hint+'</small></div></div>';
 }
 function audit(){
   const gap=z.gap;
   let result='<section><h3>分配情况</h3><p>'+
     (gap?'仍缺 '+(z.need-z.links.length)+' 条评阅。':'每份作品的评阅名额都已分配。')+
     ' 已保留 '+(z.totals.done+z.totals.sent)+' 项已发或已完成的任务。'+(z.cfg.groups?'已排除同组。':'允许同组评阅。')+'</p>'+
     '<p class="hint">无自评，无重复任务，无超额评阅。两人相互评阅会在下方单列。</p></section>';
   if(gap){
     const short=z.rows.filter(p=>p.incoming.length<p.need);
     result+='<section><h3>还需补评的作品</h3><p>'+short.map(p=>h(p.id)+' 缺 '+(p.need-p.incoming.length)+' 条').join('，')+'</p>';
     if(gap.improvable)result+='<p>部分任务解除锁定后已有补派空间，请点击「试排补位」。</p>';
     else{
       result+='<p>扣除已发和完成的任务后，下列 '+gap.works.length+' 份作品合计还需 '+gap.want+' 条评阅。'+
         '可调配的评阅人还有 '+gap.capacity+' 个名额，其他人最多能提供 '+gap.outside+' 个符合条件且不重复的名额。共缺 '+gap.missing+' 条。</p>'+
         '<details><summary>查看这组作品和评阅人</summary><p>作品　'+h(gap.works.join('、'))+'</p><p>可调配的评阅人　'+h(gap.reviewers.join('、')||'无')+'</p></details>';
       if(gap.options.length){
         result+='<p>以下同学中任意一位把可评上限加 1，就能再补一条。请先确认对方有空。</p>'+
         '<div class="row"><select id="offer" class="grow" aria-label="可补位的人">'+gap.options.map(id=>{
           const p=z.rows.find(r=>r.id===id);
           return '<option value="'+h(id)+'">'+h(id)+' · '+p.cap+' → '+(p.cap+1)+'</option>';
         }).join('')+'</select>'+btn('addOne','试排 +1','primary')+'</div>';
       }else result+='<p>现在单靠增加某个人的可评上限不能补齐一条。请检查同组与回避限制，或添加新的评阅人。</p>';
     }
     result+='</section>';
   }
   result+='<section><h3>双向互评 · '+z.mutual.length+' 对</h3>'+
    (z.mutual.length?'<p>'+z.mutual.map(([a,b])=>h(a)+' ↔ '+h(b)).join('，')+'</p><p>如需错开，请将其中一个方向填入回避表，重新试排。已发或完成的任务需要先核实并解锁。</p>':'<p>当前没有两人互相评阅。</p>')+
    '</section><section><h3>分配顺序</h3><p>先保证已发和已完成的任务不动，尽量分满。名额不足时优先让更多作品有人评，再保留原来的待发任务，最后平衡每人评出和收到的数量。</p>'+
    '<p class="hint">重抽时仅略过保留待发任务这一步。抽签编号 '+z.cfg.seed+' 用于同分方案的排序，无法保证所有合法方案等概率。</p></section>';
   $('list').innerHTML='<div class="review">'+result+'</div>';
   if($('addOne'))$('addOne').onclick=()=>safe(()=>{
     const id=$('offer').value;
     preview(L.limit(z,id,z.rows.find(p=>p.id===id).cap+1),'增加 '+id+' 的可评上限');
   });
 }
 function list(){
   if(!z)return;
   const review=tab==='audit';
   for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
   $('filters').hidden=review;$('pager').hidden=true;
   $('notice').hidden=review;
   if(review)return audit();
   const q=$('find').value.normalize('NFKC').trim().toUpperCase(),f=$('filter').value;
   const rows=z.rows.filter(p=>(!q||[p.id,p.group].some(s=>s.toUpperCase().includes(q)))&&
     (f==='all'||(f==='short'?p.need>p.incoming.length:p[tab].some(t=>t.state===f))));
   page=Math.max(0,Math.min(Math.ceil(rows.length/size)-1,page));
   const first=page*size,part=rows.slice(first,first+size);
   $('list').innerHTML=part.map(row).join('')||'<p class="emptymsg">没有符合条件的记录</p>';
   for(const p of part)if(tab==='out')$('adjust-'+p.line).onclick=()=>adjust(p);
   for(const b of $('list').querySelectorAll('[data-task]'))b.onclick=()=>edit(z.links[Number(b.dataset.task)]);
   $('pager').hidden=rows.length<=size;
   set('range',(first+1)+'–'+(first+part.length)+' / '+rows.length);
   $('prev').disabled=page===0;$('next').disabled=first+part.length===rows.length;
   set('notice',tab==='out'?'左边是评阅人，彩色标签是作品代号。点标签改进度，点「调整」处理临时缺席。':
     '左边是作品代号，彩色标签是评阅人。状态筛选保留整行，便于核对。');
 }

 function preview(next,title,sample=example,newClass=false){
   const {delta:d}=next;
   const describe=(name,items)=>items?.length?'<div><b>'+name+' · '+items.length+'</b><p>'+items.map(t=>h(P.label(t))).join('，')+'</p></div>':'';
   const result=newClass?'新分配 '+next.links.length+' 项':'保留 '+d.kept.length+' 项，新增 '+d.added.length+' 项，撤下 '+d.removed.length+' 项';
   const content='<p>'+result+'。'+(next.updated?'已核对 '+next.updated.length+' 项补录记录。':'')+'</p>'+
    (next.gap?'<p class="warn">还缺 '+(next.need-next.links.length)+' 条评阅。采用后可在「分配检查」中查看原因。</p>':'<p class="note">已覆盖全部需要的评阅名额。</p>')+
    (d.added.length||d.removed.length||next.updated?'<div class="scroll">'+describe('补录',next.updated)+describe('新增',d.added)+describe('撤下的待发任务',d.removed)+'</div>':'')+
    '<p class="hint">'+(newClass?'按新名单开始，不带入示例记录。':'已发和完成的任务会保持不变。这里只更新本地进度。')+'</p>';
   confirm(title,content,()=>{
     if(newClass){
       start(next,'',false);changed=true;
       set('change',result);$('change').hidden=false;
     }else setPlan(next,result,sample);
     if(next.gap)selectTab('audit');
     $('summary').scrollIntoView({block:'nearest'});
   },'采用分配');
 }
 function arrange(randomize){
   safe(()=>{
     const c=config();
     const fresh=!z||(example&&z.cfg.roster!==c.roster);
     if(fresh&&example&&c.rules===z.cfg.rules)c.rules='';
     if(randomize||fresh)c.seed=seed();
     const next=P.solve(c,fresh?[]:z.links,!randomize);
     preview(next,fresh?'生成分配':randomize?'重抽待发任务':'核对补位',fresh?false:example,fresh);
   });
 }
 function edit(t){
   const content='<div class="tag">'+L.state[t.state]+'</div><p>「已发」和「完成」都会锁定这项任务。确认对方还没收到或已撤回，才可改回待发。</p>'+
     '<div class="actions">'+L.phases.map(s=>btn('phase-'+s,L.state[s],s===t.state?'selected':'')).join('')+'</div>';
   show(P.label(t),content);
   for(const s of L.phases){
     const b=$('phase-'+s);
     b.disabled=t.state===s;
     b.onclick=()=>safe(()=>{
       const commit=()=>{
         const next=L.progress(z,t.by,t.work,s);
         dlg.close();setPlan(next,P.label(t)+' 已改为「'+L.state[s]+'」');
       };
       if(s==='open'||t.state==='done')confirm('回退任务进度？','<p>'+h(P.label(t))+' 将改为「'+L.state[s]+'」。'+
         (s==='open'?'试排时这项任务可以被撤下。':'')+'</p>',commit,'确认回退',()=>edit(t));
       else commit();
     });
   }
 }
 function adjust(p){
   const fixed=p.out.filter(P.locked).length;
   const jobs=L.tickets(z,message,'open').find(t=>t.id===p.id);
   show('调整 '+p.id,'<p>当前分配 '+p.out.length+' 项，已发或完成 '+fixed+' 项。临时缺席时，保留这些任务，把其余待发任务交给别人。</p>'+
     '<label class="field">可评上限<select id="limit">'+selectOptions(P.limits.cap)+'</select></label>'+
     '<div class="actions">'+btn('resize','试排新上限','primary')+btn('absent','免派剩余任务')+'</div>'+
     (jobs?'<hr class="rule">'+heading('个人待发单',btn('copyOne','复制','link'))+'<pre id="one"></pre>'+
       btn('markOne','将这 '+jobs.tasks+' 项标记为已发'):''));
   $('limit').value=p.cap;
   $('resize').onclick=()=>safe(()=>preview(L.limit(z,p.id,Number($('limit').value)),'核对 '+p.id+' 的新上限'));
   $('absent').disabled=p.cap<=fixed;
   $('absent').onclick=()=>safe(()=>preview(L.limit(z,p.id,fixed),'免派 '+p.id+' 的剩余任务'));
   if(jobs){
     set('one',jobs.body);
     $('copyOne').onclick=()=>Kit.copy(jobs.body,'已复制一人的待发单');
     $('markOne').onclick=()=>{dlg.close();setPlan(L.sent(z,p.id),p.id+' 的 '+jobs.tasks+' 项任务已标记为已发');};
   }
 }
 function pin(content=''){
   show('补录已有任务','<p>每行依次填评阅人、作品、进度。空进度按已发处理，可填「已发」或「完成」。请只补录已经派出的任务。</p>'+
     '<textarea id="pins" aria-label="已有任务" rows="6" spellcheck="false" maxlength="60000" placeholder="P01 P04 完成&#10;P02 P03 已发"></textarea>'+
     '<p class="hint">补录会先锁住这些关系，再试排剩余名额。与既有锁定任务冲突时，会保留原表并提示修正。</p>'+
     btn('pinApply','核对补录','primary'));
   $('pins').value=content;
   $('pinApply').onclick=()=>safe(()=>preview(L.pin(z,$('pins').value),'核对补录结果'));
 }
 function dispatch(){
   show('分发个人任务单','<p class="hint">一个评阅人一份 TXT。请单独分发对应文件，整包和总表仅供组织者留存。工具不会发送消息或更改进度。</p>'+
     '<label class="field">导出范围<select id="scope"><option value="open">仅待发</option><option value="active">全部未完成</option><option value="all">全部任务，附进度</option></select></label>'+
     '<label class="field">给所有评阅人的说明（可不填）<textarea id="instructions" maxlength="500" rows="3" placeholder="例如截止时间、提交方式、反馈要求"></textarea></label>'+
     '<div class="between"><b id="quantity"></b><button id="storeNote" class="link">保留说明</button></div>'+
     '<div id="party"><div class="row"><select id="recipient" aria-label="预览一位评阅人" class="grow"></select>'+btn('copyTicket','复制这份')+'</div>'+
     '<pre id="partyPreview"></pre></div><div class="actions">'+btn('zip','下载个人单 ZIP','primary')+btn('markAll','全部待发标为已发')+'</div>'+
     '<p class="warn">作品和评阅人的代号可能暴露身份。请用约定的代号，并检查说明里是否有不宜公开的信息。</p>');
   $('scope').value=scope;$('instructions').value=message;
   let tickets=[];
   function showTicket(){
     const t=tickets.find(t=>t.id===$('recipient').value);
     set('partyPreview',t?.body||'');
   }
   function previewAll(){
     scope=$('scope').value;
     const last=$('recipient').value;
     tickets=L.tickets(z,$('instructions').value,scope);
     $('recipient').innerHTML=tickets.map(t=>'<option value="'+h(t.id)+'">'+h(t.id)+' · '+t.tasks+' 项</option>').join('');
     if(tickets.some(t=>t.id===last))$('recipient').value=last;
     $('party').hidden=!tickets.length;$('zip').disabled=!tickets.length;
     $('markAll').hidden=scope!=='open'||!tickets.length;
     set('quantity',tickets.length?tickets.length+' 人 · '+tickets.reduce((s,t)=>s+t.tasks,0)+' 项任务':'此范围没有任务');
     showTicket();
   }
   function store(){
     const next=$('instructions').value.trim();
     if(next!==message){saveStep();message=next;changed=true;$('undo').disabled=false;}
   }
   $('scope').onchange=previewAll;
   $('instructions').oninput=()=>{set('storeNote','保留说明');previewAll();};
   $('recipient').onchange=showTicket;
   $('storeNote').onclick=()=>{store();set('storeNote','本页已保留');};
   $('copyTicket').onclick=()=>Kit.copy($('partyPreview').textContent,'已复制个人单');
   $('markAll').onclick=()=>{
     store();
     confirm('已向所有人分发待发单？','<p>这会把当前全部 '+z.totals.open+' 项待发任务标记为已发，后续试排将锁定它们。若只发给了部分同学，请返回，按人调整进度。</p>',
       ()=>setPlan(L.sent(z),'全部待发任务已标记为已发'),'确认已发',dispatch);
   };
   $('zip').onclick=async()=>{
     const button=$('zip');
     try{
       button.disabled=true;store();
       const out=await Packet.archive(tickets.map(t=>({name:t.name,file:new Blob(['\uFEFF',t.body])})));
       if(dlg.open&&button===$('zip'))download('互评-个人任务单.zip',out,'application/zip');
     }catch(e){if(dlg.open&&button===$('zip'))error(e.message);}
     finally{button.disabled=!tickets.length;}
   };
   previewAll();
 }
 function save(){
   const data=L.record(z,message);
   download('互评进度-'+Kit.date()+'.json',data,'application/json');
   changed=false;toast('已生成进度文件，请留存下载的 JSON');
 }
 $('csv').onclick=()=>confirm('导出组织者总表','<p>总表包含所有评阅人与作品的对应关系和进度，请自行保管。要恢复当前分配，请另存 JSON 进度文件。</p>',
   ()=>download('互评-组织者总表.csv',L.csv(z),'text/csv;charset=utf-8'),'下载 CSV');
 $('save').onclick=()=>safe(save);
 $('new').onclick=()=>replace(()=>start());
 $('restore').onclick=()=>$('json').click();
 $('json').onchange=async()=>{
   const file=$('json').files[0];$('json').value='';if(!file)return;
   try{
     if(file.size>1024*1024)throw Error('进度文件过大');
     const data=L.restore(await file.text());
     replace(()=>{start(data.plan,data.message);toast('进度已恢复，未重新抽签');});
   }catch(e){error(e.message);}
 };
 $('read').onclick=()=>$('file').click();
 $('file').onchange=async()=>{
   const file=$('file').files[0];$('file').value='';if(!file)return;
   try{
     if(file.size>120000)throw Error('请使用 UTF-8 文本名单，最多 150 人');
     const roster=await file.text();
     const c={...config(),roster,rules:'',seed:seed()};
     P.parse(c);
     const apply=()=>{start();fill(c);dirty();toast('已读入名单，请核对默认数量和分组');};
     if(z&&!example||changed||draft&&($('roster').value||$('rules').value))confirm('按导入名单新建？','<p>将替换当前班级和所有进度。只想增减成员时，请直接编辑名单。</p>',apply,'导入');
     else apply();
   }catch(e){error(e.message);}
 };
 $('sample').onclick=()=>replace(()=>start(L.sample(),message0,true));
 $('undo').onclick=()=>safe(()=>{
   const last=history.pop();if(!last)return;
   const data=L.restore(last.data);message=data.message;
   setPlan(data.plan,'已撤销上一步',last.example,false);changed=true;
 });
 $('discard').onclick=()=>{fill(z.cfg);dirty();};
 $('solve').onclick=()=>arrange(false);$('reshuffle').onclick=()=>arrange(true);
 $('pin').onclick=()=>pin();$('dispatch').onclick=dispatch;
 for(const el of document.querySelectorAll('aside.panel textarea, aside.panel select, #groups'))el.addEventListener('input',dirty);
 for(const el of document.querySelectorAll('[data-tab]'))el.onclick=()=>selectTab(el.dataset.tab);
 $('find').oninput=$('filter').onchange=()=>{page=0;list();};
 $('prev').onclick=()=>{page--;list();$('tasks').scrollIntoView({block:'start'});};
 $('next').onclick=()=>{page++;list();$('tasks').scrollIntoView({block:'start'});};
 $('help').onclick=()=>show('从名单到补位','<ol><li>每人一个唯一代号，也用它命名作品。点「新建」粘贴名单，或导入 UTF-8 CSV、TSV 或纯文本。最多 150 人。需收 0–5 条，可评 0–8 份。未填组别的同学之间可以互评。</li>'+
   '<li>生成分配并检查。已有已发或完成的任务，可以点「补录已发」再试排。「分配检查」列出缺口和双向互评。回避表每行只限制一个方向。</li>'+
   '<li>下载个人单并自行分发，逐人标为已发。点任务标签更新进度。临时缺席时点「调整」免派剩余任务。先核对新增与撤下的条目，确认后才替换。</li>'+
   '<li>离开前保存 JSON 进度。恢复时原样读入，避免重新抽签。已发和完成的任务一直锁定，如有错误可以先核实，再回退进度。</li></ol>'+
   '<p class="warn">此处只提供本地分配。代号不能保证匿名，工具不收作业、不代发消息。总表、ZIP 和进度文件仅供组织者保管。</p>');
 window.addEventListener('beforeunload',e=>{
   if(!example&&(changed||(draft&&($('roster').value||z)))){e.preventDefault();e.returnValue=true;}
 });
 start(L.sample(),message0,true);
})();
