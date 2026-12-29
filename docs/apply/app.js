'use strict';
(()=>{
 const {$,h,icon,toast,download,randomId}=Kit;
 const A=ApplyBook,{t,toggle,name,key,reason,err}=ApplyText;
 const modal=$('modal'),busy=$('busy');
 const on=(id,fn,ev='click')=>{if($(id))$(id)['on'+ev]=fn;};
 const btn=(id,text,cls='',state='')=>'<button type="button" id="'+id+'" class="'+cls+'" '+state+'>'+text+'</button>';
 const line=(s,cls='hint')=>'<p class="'+cls+'">'+s+'</p>';
 const flex=(s,cls='row wrap')=>'<div class="'+cls+'">'+s+'</div>';
 const sub=(s,cls='')=>'<small class="'+cls+'">'+s+'</small>';
 const tag=(s,cls='')=>'<span class="tag '+cls+'">'+s+'</span>';
 const input=(id,label,value='',size=90,type='text',hint='')=>'<label class="field"><span>'+label+'</span><input type="'+type+'" autocomplete="off" id="'+id+'" maxlength="'+size+'" value="'+h(value)+'" placeholder="'+h(hint)+'"></label>';
 const check=(id,text,yes=false)=>'<label class="choice"><input type="checkbox" id="'+id+'"'+(yes?' checked':'')+'><span>'+text+'</span></label>';
 const option=(value,label,selected)=>'<option value="'+h(value)+'"'+(value===selected?' selected':'')+'>'+h(label)+'</option>';
 const select=(id,label,options)=>'<label class="field"><span>'+label+'</span><select id="'+id+'">'+options+'</select></label>';
 const get=id=>A.clean($(id).value);
 const local=dt=>new Date(dt.getTime()-dt.getTimezoneOffset()*60000).toISOString().slice(0,16);
 const now=()=>local(new Date());
 const stamp=s=>s.replace('T',' · ');
 const short=d=>d.slice(5).replace('-','/');
 let book,queue,index=0,sample=true,undo=null,dirty=false,initial=true;
 // A draft follows the specific message through navigation and a single
 // undo. Only explicit choices are restored. Suggested roles are recomputed.
 let drafts=new WeakMap();
 const today=()=>sample?'2026-11-08':now().slice(0,10);
 const job=id=>book.jobs.find(j=>j.id===id);
 const full=j=>j.company+' · '+j.role+(j.code?' · '+j.code:'');
 const pill=kind=>tag(name(kind),'stage '+kind);
 const logo=j=>'<b class="logo c'+(book.jobs.findIndex(k=>k.company===j.company)%4)+'" aria-hidden="true">'+h(Array.from(j.company)[0]?.toUpperCase())+'</b>';
 const ids=items=>items.map(j=>j.id);
 const env='<svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="2" y="7" width="28" height="20" rx="4" stroke="currentColor" stroke-width="2"/><path d="M4 10l10 8a3 3 0 0 0 4 0l10-8M4 25l8-8m16 8-8-8" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="26" cy="7" r="5" stroke="white" stroke-width="2" fill="#ffb354"/></svg>';
 function show(title,html){
   $('title').textContent=title;$('warning').hidden=true;$('panel').innerHTML=html;
   if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 const close=()=>{modal.close();$('panel').replaceChildren();};
 function warn(e){
   if(!modal.open)show(t('请核对','Check details'),'');
   $('warning').textContent=typeof e==='string'?e:err(e);$('warning').hidden=false;
   $('warning').scrollIntoView({block:'nearest'});
 }
 function confirmAction(title,text,button,fn){
   show(title,line(text)+btn('yes',button,'primary full'));on('yes',fn);
 }
 function reset(state,example=false){
   book=A.valid(state.book);queue=state.queue||[];index=0;sample=example;undo=null;initial=example;
   drafts=new WeakMap();
   dirty=false;$('search').value='';close();render();
 }
 function remember(){
   undo={book,queue,index,dirty,initial};dirty=true;initial=false;
 }
 function setBook(next,remove=-1){
   A.valid(next);remember();book=next;
   if(remove>=0)queue=queue.filter((_,k)=>k!==remove);
   index=Math.min(index,Math.max(0,queue.length-1));
   close();render();
 }
 const save=(next,after)=>{try{setBook(next);if(after)after();}catch(e){warn(e);}};
 const modified=(array,entry)=>array.some(e=>e.id===entry.id)?array.map(e=>e.id===entry.id?entry:e):[...array,entry];
 function render(){
   $('sample').hidden=!sample;
   $('queue').textContent=t('待核对','For review');
   $('counter').textContent=queue.length?(index+1)+' / '+queue.length:'0';
   $('prev').disabled=$('next').disabled=queue.length<2;
   $('clear').textContent=queue.length?t('清空待核对','Clear queue'):t('清除撤销记录','Clear undo');
   $('clear').disabled=!queue.length&&!undo;
   $('undo').disabled=!undo;
   $('empty').textContent=sample?t('开始自己的投递本','Start my log'):t('新建或看示例','New or example');
   $('task').disabled=!book.jobs.length;
   drawJobs();drawTasks();drawReview();
 }
 function drawJobs(){
   $('total').textContent=book.jobs.length;
   $('search').hidden=book.jobs.length<=5;
   if($('search').hidden)$('search').value='';
   const query=get('search').toLowerCase();
   const list=book.jobs.filter(j=>full(j).toLowerCase().includes(query));
   $('jobs').innerHTML=list.map(j=>btn('job'+j.id,logo(j)+'<span class="grow"><b>'+h(j.role)+'</b><small>'+h(j.company)+(j.code?' · '+h(j.code):'')+'</small></span>'+pill(A.status(book,j.id)),'position')).join('')||
     line(book.jobs.length?t('没有符合的岗位','No match'):t('填公司名、岗位和投递日期。可选填申请编号。','Add a company, role and application date. An application ID is optional.'));
   for(const j of list)on('job'+j.id,()=>timeline(j));
 }
 function drawTasks(){
   const open=A.pending(book),done=book.tasks.filter(x=>x.done);
   const date=today();
   $('count').textContent=open.length;
   const one=a=>flex(btn('check'+a.id,icon('check',14),'tick '+(a.done?'done':''),'aria-label="'+h((a.done?t('重开','Reopen'):t('完成','Complete'))+' '+a.title)+'"')+
     btn('edit'+a.id,'<span class="grow"><b>'+h(a.title)+'</b><small>'+h(job(a.job).role)+' · '+h(job(a.job).company)+'</small></span><span class="date '+(a.date<date&&!a.done?'late':'')+'">'+
     (a.date.slice(0,4)===date.slice(0,4)?short(a.date):a.date)+'</span>','task grow'),'taskRow');
   $('tasks').innerHTML=(open.map(one).join('')||line(t('当前没有待办','No open tasks.')))+
     (done.length?'<details><summary>'+t('已完成','Completed')+' · '+done.length+'</summary>'+done.map(one).join('')+'</details>':'')+
     (sample?line(t('示例日期 11 月 8 日','Example date · Nov 8'),'hint sampleDate'):'');
   for(const a of book.tasks){
     on('check'+a.id,()=>setBook({...book,tasks:modified(book.tasks,{...a,done:!a.done})}));
     on('edit'+a.id,()=>taskForm(a));
   }
 }
 function jobField(id,selected){
   return select(id,t('对应投递','Application'),option('',t('手动选择一份投递','Choose an application'),selected)+book.jobs.map(j=>option(j.id,full(j),selected)).join(''));
 }
 const stageField=(id='stage')=>select(id,t('记录为','Record as'),option('',t('请核对进度','Choose an event'))+A.stages.map(k=>option(k,name(k))).join(''));
 const noteField=(id='note')=>input(id,t('简短备注，可不填','Optional note'),'',180);
 const timeField=(when,id='when')=>input(id,t('记录时间 · 本地','Local time'),when,16,'datetime-local');
 const newTaskFields=(a={},prefix='')=>flex(input(prefix+'todo',t('要做什么','Task'),a.title||'',160,'text',t('例如，回复可面试的时间','e.g. Send available times'))+
   input(prefix+'due',t('跟进日期','Follow up on'),a.date||'',10,'date'),'fields');
 function taskForm(a){
   show(a?t('修改待办','Edit task'):t('新待办','New task'),
     jobField('which',a?.job||'')+newTaskFields(a,'solo')+
     flex((a?btn('deleteTask',t('移除','Remove'),'link danger'):'')+btn('saveTask',t('保存待办','Save task'),'primary grow')));
   on('saveTask',()=>{
     const entry={id:a?.id||randomId(),job:$('which').value,title:get('solotodo'),date:$('solodue').value,done:a?.done||false};
     save({...book,tasks:modified(book.tasks,entry)});
   });
   on('deleteTask',()=>setBook({...book,tasks:book.tasks.filter(x=>x.id!==a.id)}));
 }

 function jobForm(j,fields={},personal=false){
   const newLog=sample&&personal&&!j;
   const company=fields.companies?.length===1?fields.companies[0]:'';
   const role=fields.roles?.length===1?fields.roles[0]:'';
   const code=fields.codes?.length===1?fields.codes[0]:'';
   show(j?t('修改投递','Edit application'):t('添加岗位','Add application'),
     (newLog?line(t('保存后将切换到空白投递本，示例不会混入。','Saving starts a personal log without any examples.')):'')+
     input('company',key('company'),j?.company??company)+input('role',key('role'),j?.role??role,110)+
     flex(input('code',t('申请编号，可选','Application ID, optional'),j?.code??code,40)+
       input('applied',t('投递日','Applied on'),j?.applied||(fields.mail?'':newLog?now().slice(0,10):today()),10,'date'),'fields')+
     line(t('填写属于你这次投递的编号。招聘方的职位编号可能多人共用。请核对实际投递日。','Use your own application number. Job IDs may be shared by many applicants. Check the actual application date.'))+
     flex((j?btn('deleteJob',t('删除投递','Delete role'),'link danger'):'')+btn('saveJob',t('保存投递','Save role'),'primary grow')));
   on('saveJob',()=>{
     const entry={id:j?.id||randomId(),company:get('company'),role:get('role'),code:get('code').normalize('NFKC'),applied:$('applied').value};
     if(newLog){
       try{reset({book:{...A.blank(),jobs:[entry]}});dirty=true;}
       catch(e){warn(e);}
     }else{
       save({...book,jobs:modified(book.jobs,entry)},()=>{
         $('search').value='';drawJobs();if(j)timeline(entry);
       });
     }
   });
   on('deleteJob',()=>confirmAction(t('删除整份投递','Delete application'),
     h(full(j))+'<br>'+t('这份投递的进度和待办将一起移除。','Removes its history and tasks as well.'),
     t('确认删除','Delete'),()=>setBook({...book,jobs:book.jobs.filter(x=>x.id!==j.id),events:book.events.filter(e=>e.job!==j.id),tasks:book.tasks.filter(x=>x.job!==j.id)})));
 }
 function timeline(j){
   const list=A.log(book,j.id);
   const each=e=>'<li>'+flex(pill(e.kind)+sub(stamp(e.when))+
     btn('remove'+e.id,icon('trash',15),'link danger','aria-label="'+t('移除记录','Remove entry')+'"'))+
     (e.note?line(h(e.note),'memo'):'')+'</li>';
   show(j.role,flex(logo(j)+flex('<b>'+h(j.company)+'</b>'+sub(h(j.code)),'grow')+
     btn('editJob',icon('edit',15)+t('编辑','Edit'),'link'))+
     '<ol class="history"><li>'+flex(pill('applied')+sub(j.applied))+'</li>'+list.map(each).join('')+'</ol>'+
     btn('event',icon('plus')+t('手动记录进度','Add an event'),'soft full'));
   on('editJob',()=>jobForm(j));
   on('event',()=>{
     show(j.role,line(h(j.company))+flex(stageField('manualStage')+timeField(sample?'2026-11-08T11:00':now(),'manualTime'),'fields')+
       noteField('manualNote')+btn('nextManual',t('核对记录','Review entry'),'primary full'));
     on('nextManual',()=>preview(j.id,null));
   });
   for(const e of list)on('remove'+e.id,()=>{
     const next={...book,events:book.events.filter(x=>x.id!==e.id)};
     confirmAction(t('移除这条记录','Remove entry'),h(full(j))+'<br>'+stamp(e.when)+' · '+name(e.kind)+'<br>'+
       t('移除后岗位进度为 ','Status after removal · ')+name(A.status(next,j.id))+'<br>'+
       t('相应邮件可重新导入，待办保持不变。','You can reimport the email. Tasks stay as they are.'),
       t('移除','Remove'),()=>{setBook(next);timeline(j);});
   });
 }
 function messageCard(m){
   const flags=[m.quoted&&t('已截去引用','Quote trimmed'),m.htmlOnly&&t('网页转文字','HTML as text'),
     m.attached&&t('已忽略 '+m.attached+' 个附件','Attachments skipped · '+m.attached),
     m.clipped&&t('仅显示开头','Excerpt only'),m.forwarded&&t('转发','Forwarded')].filter(Boolean);
   const subhead=[m.sender&&h(m.sender),m.local?stamp(m.local):t('核对时间','Check time'),...flags].filter(Boolean);
   return '<article class="letter">'+flex('<span class="envelope">'+env+'</span><div class="grow"><h3>'+
     h(m.subject||t('无主题','No subject'))+'</h3>'+sub(subhead.join(' · '))+'</div>','row letterHead')+
     '<p class="snippet" dir="auto">'+h(m.body||t('没有可读正文','No readable body'))+'</p></article>';
 }
 function drawReview(){
   const m=queue[index],node=$('review');
   if(!m){
     node.innerHTML='<div class="blank">'+env+'<h3>'+t('没有待核对的回信','No messages to review')+'</h3>'+
       line(t('可导入邮件、粘贴文字，或点已有岗位手动记录进度。','Import files, paste text or open an application to log an event.'))+
       flex(btn('again',t('粘贴回信','Paste a message'),'soft')+btn('againFile',t('导入 .eml','Open .eml'),'primary'),'actions center')+'</div>';
     on('again',paste);on('againFile',()=>$('file').click());return;
   }
   const result=A.match(book,m,queue),{hits,best,blockers,signals}=result;
   const display=hits.slice(0,4).map(r=>{
     const j=job(r.job);
     return btn('pick'+j.id,'<span class="radio"></span><span class="grow"><b>'+h(j.role)+'</b><small>'+h(j.company)+(j.code?' · '+h(j.code):'')+'</small></span>'+
       flex(r.keys.map(k=>tag(key(k))).join('')+(r.closed?pill(A.status(book,j.id)):''),'badges'),'match','aria-pressed="'+(j.id===best)+'"');
   }).join('');
   node.innerHTML=messageCard(m)+
     '<div class="proof">'+flex('<h3>'+t('投递线索','Matching evidence')+'</h3>'+
       (best?tag(t('建议第一项','First match suggested'),'ok'):tag(t('需要确认','Check manually'),'ask'))+
       btn('from',icon('plus',14)+t('补录岗位','Add role'),'link push'))+
       (blockers.length?line(blockers.map(reason).join(' · '),'alert'):'')+
       (display?'<div class="matches">'+display+'</div>':'')+
       (hits.length>4?line(t('下拉框中可选全部投递。','Use the list below to select any application.')):'')+'</div>'+
     (book.jobs.length?'<div class="entry">'+jobField('target',best)+
       flex(stageField()+timeField(m.local||''),'fields')+
       (signals.length?line(t('文字提到 ','Mentions ')+signals.map(name).join(' / ')+t('，请对照原信选择。','. Check before choosing.')):'')+
       '<div class="opt">'+check('more',t('加备注或跟进日期','Add a note or follow-up'))+
       '<div id="extra" hidden>'+noteField()+newTaskFields()+line(t('待办标题与日期一起填，全天日程可单独导出。','Fill both task fields for an all-day calendar entry.'))+'</div></div></div>':
       line(t('先补录一份投递，再把回信记进去。','First add an application, then review this message.'),'askFirst'))+
     flex(btn('skip',t('移出队列','Discard'),'link')+
       btn('fileEvent',t('核对并记录','Review entry')+icon('arrow'),'primary',book.jobs.length?'':'disabled'),'between record');
   on('from',()=>jobForm(null,{...result.labels,mail:m}));
   function sync(){
     for(const r of hits.slice(0,4))$('pick'+r.job).setAttribute('aria-pressed',String(r.job===$('target').value));
   }
   const draft=drafts.get(m)||{};
   function track(id,value){
     draft[id]=value;drafts.set(m,draft);initial=false;
   }
   if($('target')){
     if('target' in draft)$('target').value=job(draft.target)?draft.target:'';
     sync();
     for(const id of ['stage','when','note','todo','due']){
       if(id in draft)$(id).value=draft[id];
       on(id,()=>track(id,$(id).value),'input');
     }
     $('more').checked=!!draft.more;$('extra').hidden=!draft.more;
   }
   function changeTarget(){sync();track('target',$('target').value);}
   on('target',changeTarget,'change');
   for(const r of hits.slice(0,4))on('pick'+r.job,()=>{$('target').value=r.job;changeTarget();});
   on('more',()=>{track('more',$('more').checked);$('extra').hidden=!draft.more;},'change');
   on('skip',()=>{setBook(book,index);toast(t('已移出，可撤销','Discarded. Undo is available.'));});
   on('fileEvent',()=>preview($('target').value,result));
 }

 function preview(target,result){
   const j=job(target),m=result?queue[index]:null,kind=$(m?'stage':'manualStage').value;
   if(!j)return warn(t('请先选择对应投递','Choose an application first.'));
   if(!kind)return warn(t('请选择要记录的进度。如只想归档，可选「仅记一笔」。','Choose an event or use Note only to leave the status unchanged.'));
   const more=!m||$('more').checked;
   const e={id:randomId(),job:j.id,kind,when:$(m?'when':'manualTime').value,note:more?get(m?'note':'manualNote'):'',mid:m?.mid||'',digest:m?.digest||''};
   const hasTask=m&&more&&(get('todo')||get('due'));
   const a=hasTask?{id:randomId(),job:j.id,date:get('due'),title:get('todo'),done:false}:null;
   const next={...book,events:[...book.events,e],tasks:a?[...book.tasks,a]:book.tasks};
   try{A.valid(next);}catch(error){return warn(error);}
   const impact=A.changes(book,e);
   const notes=[];
   if(m&&result.best!==target)notes.push(t('没有一致线索指向此投递，正在手动指定。','This choice overrides or lacks matching evidence.'));
   if(impact.earlier)notes.push(t('已有更晚的进度。按本次填写的时间插入历史。','A later event exists. The log will keep its chronological order.'));
   if(impact.tie)notes.push(t('同一分钟有多条记录，后记入的排在后面。','Same-minute events use the order they were filed.'));
   if(impact.unusual)notes.push(t('记录可能重开已结束的投递或退回之前的阶段。','This may reopen a closed application or move it to an earlier stage.'));
   if(A.closed(kind))notes.push(t('这是最终结果，已有待办会保留。','This closes the application. Existing tasks are kept.'));
   show(t('确认这一次变更','Confirm this entry'),
     '<div class="reviewBox">'+flex(logo(j)+'<div class="grow"><b>'+h(j.role)+'</b>'+line(h(j.company)+(j.code?' · '+h(j.code):''))+'</div>')+
       line(stamp(e.when)+' · '+name(kind),'whenLine')+flex(pill(impact.before)+icon('arrow')+pill(impact.after))+
       (e.note?line(h(e.note)):'')+(a?line(icon('calendar',15)+' '+a.date+' · '+h(a.title),'whenLine'):'')+'</div>'+
     (notes.length?line(notes.join(' '),'alert')+check('sure',t('已核对岗位与进度','I checked the role and the status')):'')+
     (m?line(t('保留用于查重和找回会话的指纹。记录中不保存邮件主题、正文、发件人或附件。','Keeps fingerprints for duplicate and thread checks. Subject, body, sender and attachments stay out of the log.')):'')+
     flex(btn('back',t('返回','Back'))+btn('confirm',t('确认记录','Confirm entry'),'primary grow',notes.length?'disabled':'')));
   on('sure',()=>{$('confirm').disabled=!$('sure').checked;},'change');
   on('back',()=>{
     close();
     if(!m){
       timeline(j);$('event').click();$('manualTime').value=e.when;$('manualStage').value=e.kind;$('manualNote').value=e.note;
     }
   });
   on('confirm',()=>{
     setBook(next,m?index:-1);toast(t('已记录，可撤销','Entry saved. Undo is available.'));
     if(m)focusInbox();else timeline(j);
   });
 }
 function focusInbox(){
   const inbox=$('inbox');inbox.focus({preventScroll:true});
   if(inbox.getBoundingClientRect().top<0)inbox.scrollIntoView({block:'start'});
 }
 function addQueue(batch,failed=0){
   const destination=sample?A.blank():book;
   const current=sample?[]:queue;
   const known=new Set([...current,...destination.events].map(m=>m.digest).filter(Boolean));
   const fresh=batch.filter(m=>{
     if(!m.digest)return true;
     if(known.has(m.digest))return false;
     known.add(m.digest);return true;
   });
   if(fresh.length+current.length>100)return warn(t('队列最多 100 封，请先处理已有回信。','The queue holds 100 messages. File some before adding more.'));
   if(fresh.length&&sample&&!initial){
     confirmAction(t('切换到自己的投递本','Start a personal log'),
       t('将移除示例及示例中的修改，开始核对新回信。','Replace the example and your practice edits with the new messages.'),
       t('替换示例','Replace example'),()=>{initial=true;addQueue(batch,failed);});
     return;
   }
   if(fresh.length){
     if(sample)reset({book:destination});
     undo=null;queue=[...current,...fresh];index=current.length;
     close();render();focusInbox();
   }
   const duplicates=batch.length-fresh.length;
   if(duplicates||failed){
     show(t('导入报告','Import report'),line(t('新增 '+fresh.length+' 封，完全相同 '+duplicates+' 封，读取失败 '+failed+' 封。',
       'Added '+fresh.length+' · Identical files '+duplicates+' · Unreadable '+failed))+
       (failed?line(t('请检查文件大小与格式，也可复制文字补录。未读取的文件请单独核对。','Check format and size or paste the text. Check unread files separately.')):''));
   }else toast(t('已加入待核对','Added for review'));
 }
 function paste(){
   show(t('粘贴一封回信','Paste one message'),
     (sample?line(t('加入后开始自己的投递本，移除示例。','Adding your first message removes the sample log.')):'')+
     input('subject',t('邮件主题','Subject'),'',320)+
     '<label class="field">'+t('本次回复','Latest reply')+'<textarea id="body" rows="6" maxlength="6000"></textarea></label>'+
     line(t('只粘贴本次回复，先去掉引文、签名、地址和私有链接。粘贴的文字无法按文件查重。','Remove old replies, signatures, addresses and private links. Pasted text has no file fingerprint.'))+
     timeField(now(),'pasteTime')+btn('insert',t('加入待核对','Add for review'),'primary full'));
   on('insert',()=>{
     const subject=get('subject'),parsed=campusLetters(campusMime).trimQuote($('body').value);
     if(!subject&&!parsed.body)return warn(t('请填入主题或正文','Enter a subject or message.'));
     addQueue([{subject,...parsed,local:get('pasteTime'),forwarded:/^(?:fwd?|转发|轉寄)\s*[:：]/i.test(subject)}]);
   });
 }
 // Parse in a fresh, cancellable worker. No URLs or raw content from the
 // message enter the DOM or the worker source.
 let worker=null,stopRead=null;
 function readFile(file){
   const code="'use strict';\n"+campusMime.toString()+'\n'+campusLetters.toString()+
     '\nonmessage=async event=>{try{postMessage(await campusLetters(campusMime).read(await event.data.arrayBuffer()));}catch{postMessage(null);}};';
   const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   return new Promise(resolve=>{
     let timer;
     function finish(data){
       worker?.terminate();worker=null;clearTimeout(timer);URL.revokeObjectURL(url);stopRead=null;resolve(data);
     }
     try{
       worker=new Worker(url);
       timer=setTimeout(()=>finish(null),9000);
       worker.onmessage=e=>finish(e.data);
       worker.onerror=e=>{e.preventDefault();finish(null);};
       stopRead=()=>finish(null);worker.postMessage(file);
     }catch{finish(null);}
   });
 }
 async function importFiles(files){
   if(!files.length||busy.open)return;
   if(files.length>32||files.reduce((n,f)=>n+f.size,0)>16*1024*1024)return warn(t('每批至多 32 封，合计不超过 16 MiB。','Up to 32 messages and 16 MiB per batch.'));
   let cancelled=false,failed=0;
   const batch=[];
   function cancel(){cancelled=true;stopRead?.();}
   on('stop',cancel);busy.oncancel=e=>{e.preventDefault();cancel();};
   $('progress').max=files.length;$('progress').value=0;
   busy.showModal();
   for(const file of files){
     $('busyLabel').textContent=t('本机读取 ','Reading locally · ')+($('progress').value+1)+' / '+files.length;
     const m=file.size<=4194304&&/\.eml$/i.test(file.name)&&await readFile(file);
     if(cancelled)break;
     if(m)batch.push({...m,local:m.date?local(new Date(m.date)):''});else failed++;
     $('progress').value++;
   }
   busy.close();
   if(!cancelled)addQueue(batch,failed);
 }

 function files(){
   const tasks=A.pending(book);
   show(t('存档与导出','Files and exports'),
     (sample?line(t('当前是虚构示例，导出的是示例数据。','This log contains fictional sample data.'),'alert'):'')+
     flex(btn('json',icon('download')+t('存档 JSON','Save JSON'),'primary grow')+
          btn('restore',icon('upload')+t('打开存档','Open log'),'grow'))+
     check('keep',t('保留查重与会话指纹','Keep duplicate and thread fingerprints'),true)+
     line(t('JSON 包含投递信息、进度、手写备注与待办，不含待核对邮件。指纹可关联再次导入的文件和回信。请妥善保管。','The log contains roles, history, your notes and tasks. Unfiled messages are excluded. Fingerprints link later files and replies. Keep the file private.'))+
     '<hr>'+btn('csv',t('投递一览 CSV','Application summary CSV'),'full')+
     line(t('每个岗位一行，含公司、申请编号、当前进度和最近一项未完成的待办。','One row per role with employer, application ID, current status and next open task.'))+
     '<hr>'+check('private',t('日历只写「投递跟进」，隐藏公司、岗位与任务内容','Use the generic calendar title “Application follow-up”'),true)+
     btn('ics',t('全天待办','All-day tasks')+' · '+tasks.length+' · ICS','full',tasks.length?'':'disabled')+
     line(t('只导出未完成的待办，按日历日期全天显示。重复导入可能产生副本。','Exports open tasks as all-day events. Reimporting may create duplicates.')));
   on('restore',()=>$('backup').click());
   on('json',()=>{
     const keep=$('keep').checked;
     const data=keep?book:{...book,events:book.events.map(e=>({...e,digest:'',mid:''}))};
     download('CampusKit-applications.json',JSON.stringify(data,null,2),'application/json');
     dirty=false;close();
   });
   on('csv',()=>{
     const rows=book.jobs.map(j=>{
       const task=tasks.find(a=>a.job===j.id);
       return [j.company,j.role,j.code,j.applied,name(A.status(book,j.id)),task?.date||'',task?.title||''];
     });
     rows.unshift([key('company'),key('role'),key('code'),t('投递日期','Applied on'),t('当前进度','Status'),t('跟进日期','Follow-up date'),t('待办','Task')]);
     download('CampusKit-applications.csv',A.csv(rows),'text/csv;charset=utf-8');close();
   });
   on('ics',()=>{
     const title=$('private').checked?t('投递跟进','Application follow-up'):'';
     download('CampusKit-followups.ics',A.agenda(book,title),'text/calendar;charset=utf-8');close();
   });
 }
 function help(){
   show(t('使用说明','How to use'),
     '<h3>'+t('先记下投过的岗位','Start a log')+'</h3>'+
     line(t('点「添加岗位」开始自己的投递本。同一公司的不同岗位分开记。申请编号可选，保留原来的字母和符号。点左侧岗位可以手工更新进度。','Add a role to start your log. Keep roles at the same employer separate. Copy the exact application ID if known. Open any role to add events manually.'))+
     '<h3>'+t('只选你要核对的回信','Choose a few messages')+'</h3>'+
     line(t('从邮箱下载 .eml，或直接粘贴本次正文。每批 32 封、总计 16 MiB，每封最多 4 MiB。粘贴或导入会替换示例。本页不连接邮箱，也不发信。','Download .eml files or paste the latest reply. Limit 32 files per batch, 16 MiB total and 4 MiB each. Personal imports replace the example. No inbox connection or sending.'))+
     '<h3>'+t('核对线索与进度','Check the evidence')+'</h3>'+
     line(t('尝试匹配带标签的申请编号、已归档邮件的回复关系、公司和岗位全称。引用可能残留，正文可能被截断。不验证来源或真伪。日期按本设备时区显示。文字提示可能包含否定或过往阶段。','Looks for labelled application IDs, replies to filed messages, and company and role names. Quotes may remain, text can be clipped, and senders are unverified. Timestamps use this device’s time zone. Mentions may be negative or refer to past events.'))+
     line(t('线索不足时可暂放队列。核对原信后选择进度，需要时自己填跟进日期。已归档正文不写入投递本。移除记录后可再导入同一文件。','Leave uncertain messages in the queue. Check the original, choose an event and optionally enter a follow-up date. Message text stays out of the log. Removing an entry allows its file to be imported again.'))+
     '<h3>'+t('关页前保存','Before closing')+'</h3>'+
     line(t('在「存档与导出」中保存或打开本地 JSON。不会自动保存。清空队列会同时清除撤销记录。例子为虚构数据。','Use Files to save or open a local JSON log. No auto-save. Clearing the queue also clears Undo. Examples are fictional.'))+
     sub('postal-mime 4.3.1 · MIT-0 · Andris Reinman'));
 }
 on('done',close);modal.addEventListener('cancel',e=>{e.preventDefault();close();});
 for(const [id,sym] of [['add','plus'],['task','plus'],['output','download'],['import','upload'],['paste','edit']])$(id).insertAdjacentHTML('afterbegin',icon(sym,16));
 for(const [id,sym] of [['prev','left'],['next','right'],['done','close']])$(id).innerHTML=icon(sym,18);
 on('output',files);on('help',help);on('paste',paste);on('import',()=>$('file').click());
 on('file',()=>{const list=[...$('file').files];$('file').value='';importFiles(list);},'change');
 on('backup',async()=>{
   const file=$('backup').files[0];$('backup').value='';if(!file)return;
   try{
     if(file.size>5*1024*1024)throw Error('format');
     const next=A.valid(JSON.parse(await file.text()));
     confirmAction(t('打开投递本','Open log'),t('确认用这 '+next.jobs.length+' 份投递替换当前记录？未归档回信也会清空。','Replace this log with '+next.jobs.length+' applications? The review queue will also be cleared.'),
       t('替换当前内容','Replace log'),()=>reset({book:next}));
   }catch{warn(t('存档格式不正确或超过 5 MiB，原数据未改动。','Invalid backup or larger than 5 MiB. Original log unchanged.'));}
 },'change');
 on('add',()=>jobForm(null,{},true));on('task',()=>taskForm());on('search',drawJobs,'input');
 on('empty',()=>{
   if(sample){reset({book:A.blank()});return;}
   show(t('更换投递本','Switch log'),line(t('会替换当前记录、待核对回信和撤销记录。请先保存投递本。','This replaces your log, queue and undo history. Save a copy first.'))+
     btn('newBook',t('清空并新建','Clear and start over'),'danger')+btn('example',t('切换为示例','Replace with example')));
   on('newBook',()=>reset({book:A.blank()}));on('example',()=>reset(ApplicationExample(t(false,true)),true));
 });
 on('clear',()=>confirmAction(t('清空待核对','Clear queue'),t('移除所有待核对回信与撤销记录，保留已记录的投递。','Remove all unfiled messages and undo history. Filed entries stay in the log.'),
   t('确认清除','Clear'),()=>{queue=[];undo=null;drafts=new WeakMap();index=0;initial=false;close();render();}));
 on('undo',()=>{
   if(!undo)return;
   ({book,queue,index,dirty,initial}=undo);undo=null;render();
 });
 for(const [id,delta] of [['prev',-1],['next',1]])on(id,()=>{index=(index+delta+queue.length)%queue.length;drawReview();});
 on('language',()=>{
   toggle();
   if(sample&&initial)({book,queue}=ApplicationExample(t(false,true)));
   render();
 });
 window.addEventListener('beforeunload',e=>{
   if(!sample&&(dirty||queue.length)){e.preventDefault();e.returnValue=true;}
 });
 reset(ApplicationExample(t(false,true)),true);
})();
