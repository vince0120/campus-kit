'use strict';
(()=>{
 const {h,$,toast,download,icon}=Kit,D=ScreenDesk,I=BibInput,S=ScreenSample;
 const dlg=$('dialog'),set=(id,v)=>$(id).textContent=v;
 const btn=(id,title,css='')=>'<button id="'+id+'" class="'+css+'">'+title+'</button>';
 const tag=(v,css)=>'<span class="tag '+css+'">'+h(v)+'</span>';
 const opt=(v,title)=>'<option value="'+h(v)+'">'+h(title)+'</option>';
 const short=(s,n)=>s.length>n?s.slice(0,n)+'…':s;
 const folded=s=>s.normalize('NFKC').toLowerCase();
 const jsonType='application/json;charset=utf-8';
 const cls=v=>v?.value||'neutral',word=v=>v?D.wording[v.value]:'未判断';
 const meta=(name,value)=>value?'<p><b>'+h(name)+'</b>'+h(value)+'</p>':'';
 const joint=()=>work?.phase==='joint',plan=()=>work?.phase==='plan';
 const selected=()=>joint()?work.final:work.votes;
 const lookup=()=>work.batch.records;
 const id=()=>work.batch.id.slice(0,8);
 let work=null,i=0,example=false,dirty=false,stats=null,pending=[],undo=[],choice='',draft=false,search=[];
 function error(txt=''){
   const node=dlg.open?$('modalError'):$('error');node.textContent=txt;node.hidden=!txt;
   if(txt)node.scrollIntoView({block:'nearest'});
 }
 function safe(fn){try{error();fn();}catch(e){error(e.message);}}
 function show(title,body){
   dlg.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2>'+
      '<button id="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+body+
      '<p class="error" role="alert" hidden id="modalError"></p></div>';
   dlg.setAttribute('aria-labelledby','dialogTitle');
   $('close').onclick=()=>dlg.close();
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 function confirmBox(title,message,go,caption='确认'){
   show(title,'<p>'+h(message)+'</p><div class="actions">'+btn('ok',caption,'primary')+btn('stay','返回')+'</div>');
   $('stay').onclick=()=>dlg.close();
   $('ok').onclick=()=>{dlg.close();safe(go);};
 }
 function replace(fn){
   if(work&&!example&&(dirty||draft||plan()))confirmBox('替换当前任务？','打开另一份任务会清空当前页面。请先下载需要的进度文件或分发包。',fn);
   else fn();
 }
 function withoutDraft(fn){
   if(draft)confirmBox('放弃本条未确认的修改？','已确认的记录都会保留。',fn,'放弃修改');
   else fn();
 }
 function locked(){
   if(!draft)return false;
   warning('本条还有未确认的变更，请先点「确认并继续」或「取消修改」。');return true;
 }
 function warning(s=''){
   $('warning').textContent=s;$('warning').hidden=!s;
   if(s)$('warning').scrollIntoView({block:'nearest'});
 }
 function update(){
   pending=[];stats=null;
   if(joint()){
     stats=D.compare(work);
     if(stats.missing.length)throw Error('请先补齐漏筛');
     pending=stats.entries.filter(x=>!x.result).map(x=>x.id);
   }else if(!plan()){
     stats={read:0,exclude:0,discuss:0};
     for(const [j,v] of work.votes.entries())if(v)stats[v.value]++;else pending.push(j);
   }
 }
 function open(next,demo=false){
   if(dlg.open)dlg.close();
   work=next;example=demo;draft=false;dirty=false;undo=[];choice='';search=[];
   $('empty').hidden=!!work;$('work').hidden=!work;$('demo').hidden=!example;$('clear').disabled=!work;
   $('assignment').replaceChildren();$('votes').replaceChildren();$('extra').replaceChildren();
   for(const key of ['subject','criteria','title','summaryText','citation','source','hint','current','badge','status','numbers'])set(key,'');
   $('note').value='';$('reason').replaceChildren();
   dlg.replaceChildren();error();warning();
   if(!work){pending=[];stats=null;return;}
   const {rules,records}=work.batch;
   set('subject',rules.name);set('criteria',rules.goal);
   set('role',plan()?'分发任务':joint()?'两人对表':D.roles[work.role]+' · 独立初筛');
   set('rules','完整标准 · '+id());
   $('assignment').hidden=!plan();$('review').hidden=plan();$('resultBar').hidden=plan();
   $('reason').innerHTML=opt('','请选择理由')+rules.reasons.map((s,k)=>opt(k,s)).join('');
   update();i=pending[0]??0;
   if(!plan())search=records.map(r=>folded([D.code(r.id),r.key,r.title,r.authors.join(' '),r.doi,r.year].join(' ')));
   render();
 }
 function header(){
   const n=lookup().length,done=plan()?0:n-pending.length;
   $('ready').style.width=(100*done/n)+'%';
   set('status',plan()?n+' 条书目待分发':joint()?'已确定 '+done+' / '+n:'已初筛 '+done+' / '+n);
   $('summary').hidden=plan();
   const chip=(key,s)=>'<span class="'+key+'">'+h(s)+'</span>';
   if(plan())$('numbers').innerHTML=chip('discuss','缺摘要 '+lookup().filter(r=>!r.abstract).length)+chip('neutral','缺题名 '+lookup().filter(r=>!r.title).length);
   else{
     const tally=joint()?stats.tally:stats;
     $('numbers').innerHTML=chip('read','查全文 '+tally.read)+chip('exclude','排除 '+tally.exclude)+
       chip('discuss','待讨论 '+(joint()?tally.pending:tally.discuss))+(!joint()?chip('neutral','未判断 '+pending.length):'');
   }
 }
 function setup(){
   const z=BibMatch.find(lookup().map(r=>({...r,alerts:[]})));
   const alerts=z.groups.length?'<p class="note">发现 '+z.groups.length+' 组可能相同的记录。本次任务会逐条保留。如需去重，请先用文献去重整理书目，然后重新建任务。</p>':'';
   $('assignment').innerHTML='<h2>把两份任务分别交给甲、乙</h2>'+alerts+
    '<p>下载后解压 ZIP，只将甲的 JSON 给甲，乙的 JSON 给乙。各自在本页点「打开进度」，阅读同一批文献。两人完成后，收回两份个人判断文件，点「两人对表」。</p>'+
    '<p class="hint">两份文件都含完整标准和规范化书目，初始判断为空。请遵守文献数据的使用和分享约定。</p>'+
    '<div class="actions">'+btn('pack','下载甲乙任务 ZIP','primary')+btn('taskA','仅下载甲')+btn('taskB','仅下载乙')+'</div>'+
    '<div class="actions">'+btn('startA','本机开始甲的任务','soft')+btn('startB','本机开始乙的任务','soft')+'</div>'+
    '<small>开始作答前请保存分发包。重新建任务会生成新的批次号。</small>';
   $('pack').onclick=e=>archive(e.currentTarget,'双人初筛-'+id()+'.zip',{
     ['甲-任务-'+id()+'.json']:JSON.stringify(D.sheet(work.batch,'A')),
     ['乙-任务-'+id()+'.json']:JSON.stringify(D.sheet(work.batch,'B')),
     'README.txt':'两人分别使用甲、乙各自的 JSON。\r\n在「双人初筛」中点「打开进度」导入任务。全部确认后，下载各自的个人判断文件交给同一名汇总人。\r\n文件包含文献元数据，请妥善保管。\r\nhttps://vince0120.github.io/campus-kit/screen/\r\n'
   });
   for(const role of ['A','B']){
     $('task'+role).onclick=()=>download(D.roles[role]+'-任务-'+id()+'.json',JSON.stringify(D.sheet(work.batch,role)),jsonType);
     $('start'+role).onclick=()=>open(D.sheet(work.batch,role));
   }
 }

 function reading(){
   const r=lookup()[i],e=joint()?stats.entries[i]:null,v=e?e.result:work.votes[i];
   set('source',D.code(i)+' / '+lookup().length);
   set('badge',e?(e.resolved?'已确认':D.states[e.kind]):word(v));
   $('badge').className='tag '+(v?cls(v):joint()?'discuss':'neutral');
   set('title',r.title||'这条记录没有题名');
   set('citation',[short(r.authors.join('、'),120)||'未提供作者',r.year||'年份不详',short(r.venue,84)].filter(Boolean).join(' · '));
   set('summaryText',r.abstract||'这条记录缺摘要。建议回到来源核实，或先列入查全文清单。');
   $('summaryText').classList.toggle('note',!r.abstract);
   $('more').open=false;
   $('extra').innerHTML=meta('来源','第 '+(r.file+1)+' 份，第 '+r.at+' 条')+meta('源编号',r.key)+meta('作者',r.authors.join('、'))+
     meta('刊名或会议',r.venue)+meta('类型',r.type)+meta('卷期',[r.volume,r.issue].filter(Boolean).join(' / '))+
     meta('页码',r.pages)+meta('DOI',r.doi)+meta('网址',r.url)+meta('关键词',r.keywords.join('、'));
   $('prev').disabled=!i;$('next').disabled=i===lookup().length-1;
   $('todo').disabled=!pending.length||pending.length===1&&i===pending[0];
   set('todo',joint()?'下一待讨论':'下一未判断');
 }
 function voteBlock(key,v){
   const why=D.why(work.batch,v);
   return '<div class="vote '+v.value+'"><div class="row"><strong>'+D.roles[key]+'</strong>'+tag(word(v),v.value)+
     (why?'<span class="hint">'+h(why)+'</span>':'')+'</div><p>'+h(v.note||'未留备注')+'</p></div>';
 }
 function controls(){
   const old=selected()[i],review=joint();
   $('undo').disabled=!undo.length;
   set('mode',review?'核对两人判断':D.roles[work.role]+'的判断');
   $('votes').hidden=!review;
   $('votes').innerHTML=review?voteBlock('A',work.A[i])+voteBlock('B',work.B[i]):'';
   set('prompt',review?'共同决定':'本条怎么处理？');
   const e=review?stats.entries[i]:null;
   set('current',old?'已记录 · '+word(old):e?.result?'已一致 · '+word(e.result):'');
   document.querySelector('.choices').classList.toggle('solo',!review);
   document.querySelector('[data-action="discuss"]').hidden=review;
   set('noteLabel',review?'共同备注（可选）':'个人备注（可选）');
   choice=old?.value||'';
   $('reason').value=old?.value==='exclude'?String(old.reason):'';
   $('note').value=old?.note||'';
   $('note').placeholder=review?'简要说明讨论依据':'可记下要去全文核实的内容';
   edited();
 }
 function candidate(){
   return {id:i,value:choice,reason:choice==='exclude'&&$('reason').value!==''?Number($('reason').value):null,note:$('note').value.trim()};
 }
 function edited(){
   warning();
   $('why').hidden=choice!=='exclude';
   if(choice!=='exclude')$('reason').value='';
   for(const b of document.querySelectorAll('[data-action]'))b.setAttribute('aria-pressed',String(b.dataset.action===choice));
   const v=candidate(),old=selected()[i];
   draft=old?choice!==old.value||old.reason!==v.reason||v.note!==old.note:!!choice||!!v.note;
   $('remove').disabled=!old&&!draft;
   set('remove',draft?'取消修改':joint()?'撤回共同决定':'清除本条');
   set('commit',old&&!draft?'保留并继续':'确认并继续');
   $('commit').disabled=!choice;
 }
 function render(){
   header();
   if(plan())return setup();
   reading();controls();
   $('export').hidden=!joint();
   set('save',joint()?'保存进度':pending.length?'保存个人进度':'下载个人判断');
   set('hint',joint()?pending.length?'还有 '+pending.length+' 条需要共同决定。两人的原始选择始终保留。':
     '全部记录已确定。可下载查全文清单和逐条初筛记录。':pending.length?'只显示你自己的判断。中途离开请先下载进度。':
     '个人初筛已完成。请将个人判断 JSON 交给汇总人。');
 }
 function jump(j){
   if(j===undefined||j<0||j>=lookup().length)return;
   i=j;render();
   if(matchMedia('(max-width:810px)').matches||$('reading').getBoundingClientRect().top<0)
     $('reading').scrollIntoView({block:'start'});
 }
 function change(v){
   const before=selected()[i];
   D.record(work,i,v);
   undo.push({i,before});
   if(undo.length>300)undo.shift();
   dirty=true;update();
 }
 const nextPending=()=>pending.find(n=>n>i)??pending[0];
 function confirmChoice(){
   if(!choice)return;
   try{
     if(draft)change(candidate());
     if(pending.length)jump(nextPending());
     else{render();if(joint())exportDialog();else saveDialog();}
   }catch(e){warning(e.message);}
 }
 function saveDialog(){
   if(locked())return;
   const role=joint()?'对表':D.roles[work.role];
   const done=!pending.length;
   const kind=joint()?'对表进度':role+(done?'的个人判断':'的个人进度');
   const info=joint()?'包含完整标准、书目、两人原始判断及已确认的共同决定。点「打开进度」可以继续。':
    done?'已完成全部 '+lookup().length+' 条。文件包含本批书目和你的判断。请把它交给汇总人，由对方收齐甲乙文件后点「两人对表」。':
    '尚有 '+pending.length+' 条未判断。进度文件包含任务与已确认的判断。点「打开进度」可继续。';
   confirmBox(kind,info,()=>{
     download(role+'-'+(joint()?'对表进度':done?'判断':'进度')+'-'+id()+'.json',JSON.stringify(work),jsonType);
   },'下载 JSON');
 }
 async function archive(b,name,files){
   b.disabled=true;
   const current=work;
   try{
     const data=await Packet.archive(Object.entries(files).map(([name,s])=>({name,file:new Blob([s])})));
     if(current===work&&b.isConnected)download(name,data,'application/zip');
   }catch(e){error(e.message);}finally{b.disabled=false;}
 }
 function exportDialog(){
   if(locked())return;
   if(pending.length){
     show('还有 '+pending.length+' 条待讨论','<p>将不同方向、不同排除理由和待讨论的记录核对完毕后，再导出初筛结果。</p>'+
       '<div class="actions">'+btn('resolve','继续讨论','primary')+btn('partial','保存对表进度')+'</div>');
     $('resolve').onclick=()=>{dlg.close();jump(pending[0]);};
     $('partial').onclick=saveDialog;
     return;
   }
   const r=stats.tally.read;
   show('初筛完成','<p class="note">查全文 '+r+' 条，排除 '+stats.tally.exclude+' 条。这份清单仍需核对全文。</p>'+
     '<p>ZIP 包含逐条判断、查全文清单和统计摘要。'+(r?'另附可导入文献工具的 RIS。':'没有待查全文记录，本次不生成空 RIS。')+'</p>'+
     '<p class="hint">逐条判断含双方备注，请在分享前检查内容。如需继续修改，请另存对表进度。</p>'+
     '<div class="actions">'+btn('finishZip','下载结果 ZIP','primary')+(r?btn('onlyRis','仅查全文 RIS'):'')+btn('onlyCsv','逐条 CSV')+btn('partial','保存进度')+'</div>');
   $('finishZip').onclick=e=>safe(()=>archive(e.currentTarget,'初筛结果-'+id()+'.zip',D.resultFiles(work)));
   if(r)$('onlyRis').onclick=()=>safe(()=>download('full-text.ris',D.resultFiles(work)['full-text.ris'],'application/x-research-info-systems;charset=utf-8'));
   $('onlyCsv').onclick=()=>safe(()=>download('screening.csv',D.resultFiles(work)['screening.csv'],'text/csv;charset=utf-8'));
   $('partial').onclick=saveDialog;
 }

 function countsDialog(){
   if(!joint()){
     show('个人初筛记录','<div class="report"><p>已确认 '+(lookup().length-pending.length)+' / '+lookup().length+'</p>'+
       '<p>查全文 '+stats.read+' 条，排除 '+stats.exclude+' 条，待讨论 '+stats.discuss+' 条。</p></div>'+
       '<p class="hint">「待讨论」已经记为本人判断。「未判断」需要先补齐，才能两人对表。</p>'+
       btn('openTodo','查看目录','soft'));
     $('openTodo').onclick=directory;
     return;
   }
   const {tally:t,stats:s,reasons}=stats;
   const words=D.answers.map(k=>D.wording[k]);
   const headers=words.map(k=>'<th>'+k+'</th>').join('');
   const rows=s.matrix.map((r,k)=>'<tr><th>'+words[k]+'</th>'+r.map(n=>'<td>'+n+'</td>').join('')+'</tr>').join('');
   show('初筛统计','<div class="report"><p><b>已确定 '+(s.n-t.pending)+' / '+s.n+'</b>　查全文 '+t.read+' · 排除 '+t.exclude+' · 待讨论 '+t.pending+'</p>'+
      '<p>原始判断中，两人一致 '+t.agree+' 条，方向不同 '+t.conflict+' 条，理由不同 '+t.reason+' 条，有人待讨论 '+t.unsure+' 条。</p>'+
      '<small>其中已有 '+t.manual+' 条经过人工确认。人工决定不修改下面的原始分布。</small></div>'+
      '<h3>初始判断 · 行为甲，列为乙</h3>'+
      '<table><thead><tr><th>甲 ＼ 乙</th>'+headers+'</tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p>类别一致 '+s.same+' / '+s.n+'（'+(s.same*100/s.n).toFixed(1)+'%）<br>未加权 Cohen κ　'+
      (s.kappa===null?'未定义，两人始终选择同一类别':s.kappa.toFixed(3))+'</p>'+
      '<p class="hint">类别一致包括两人都选待讨论或都排除但理由不同的记录。这两种情况仍要核对。κ 的计算只使用原始三类判断。</p>'+
      '<details><summary>查看最终排除理由</summary>'+reasons.map((n,k)=>'<p class="between"><span>'+h(work.batch.rules.reasons[k])+'</span><b>'+n+'</b></p>').join('')+'</details>');
 }
 function directory(){
   show('目录与搜索','<input type="search" id="query" maxlength="150" placeholder="题名、作者、年份、编号或 DOI" aria-label="搜索书目">'+
     '<select id="filter" aria-label="按状态筛选"></select><div class="compact" id="list"></div>'+
     '<div class="between" id="pager">'+btn('back','上一页')+'<small id="page"></small>'+btn('morePage','下一页')+'</div>');
   const items=joint()?['agree','conflict','reason','unsure','manual']:['discuss'];
   const labels={...D.states,...D.wording,all:'全部记录',pending:joint()?'待共同决定':'未判断',manual:'已人工确认',empty:'缺摘要'};
   $('filter').innerHTML=['all','pending','read','exclude',...items,'empty'].map(k=>opt(k,labels[k])).join('');
   const limit=16;
   let page=Math.floor(i/limit);
   function list(){
     const f=$('filter').value,parts=folded($('query').value.trim()).split(/\s+/).filter(Boolean);
     const results=[];
     for(const [j,r] of lookup().entries()){
       const e=joint()?stats.entries[j]:null,v=e?e.result:work.votes[j];
       if(f!=='all'&&!(f==='pending'&&!v)&&v?.value!==f&&e?.kind!==f&&!(f==='manual'&&e?.resolved)&&!(f==='empty'&&!r.abstract))continue;
       if(!parts.every(s=>search[j].includes(s)))continue;
       results.push({j,r,v,e});
     }
     const pages=Math.ceil(results.length/limit);
     page=Math.max(0,Math.min(pages-1,page));
     $('list').innerHTML=results.slice(page*limit,(page+1)*limit).map(({j,r,v,e})=>'<button data-id="'+j+'" aria-current="'+(i===j)+'"><span><b>'+
       D.code(j)+'</b>'+h(short(r.title||'缺题名',110))+'</span>'+tag(v?word(v):e?D.states[e.kind]:'未判断',cls(v))+'</button>').join('')||
       '<p class="hint">没有符合条件的条目。</p>';
     $('list').scrollTop=0;
     set('page',results.length+' 条 · '+(pages?page+1:0)+' / '+pages);
     $('back').disabled=!page;$('morePage').disabled=page+1>=pages;
   }
   $('back').onclick=()=>{page--;list();};$('morePage').onclick=()=>{page++;list();};
   $('query').oninput=$('filter').onchange=()=>{page=0;list();};
   $('list').onclick=e=>{
     const item=e.target.closest('[data-id]');
     if(item)withoutDraft(()=>{const j=Number(item.dataset.id);dlg.close();jump(j);});
   };
   list();
 }
 function gapsDialog(j,missing){
   const side=key=>missing.filter(e=>e[key]).map(e=>D.code(e.id));
   const [a,b]=[side('A'),side('B')];
   show('先补齐两人的判断','<p>甲还有 '+a.length+' 条，乙还有 '+b.length+' 条。这里只列未判断的编号。两人分别打开自己的进度补齐，再重新对表。</p>'+
     '<div class="report scroller">'+(a.length?'<p>甲　'+a.join('、')+'</p>':'')+(b.length?'<p>乙　'+b.join('、')+'</p>':'')+'</div>'+
     btn('missing','下载补筛清单 CSV','primary')+'<p class="hint">清单包含题名和未判断的角色，不含任何个人选择或备注。</p>');
   $('missing').onclick=()=>download('补筛清单.csv',D.missingCsv(j),'text/csv;charset=utf-8');
 }

 function fileDialog(type){
   const create=type==='create',pair=type==='match';
   const heading=create?'新建初筛任务':pair?'两人对表':'打开任务或进度';
   const help=create?'可直接选择文献去重导出的 references.ris。也支持 BibTeX、CSL JSON、CSV 或 TSV。合计最多 30 份 UTF-8 文本、24 MiB、8,000 条。':
     pair?'同时选择甲、乙两份个人判断 JSON。顺序不限。两人需使用同一批书目和标准，未完成时仅列出需要补筛的编号。':
     '选择分配给你的甲或乙任务、个人进度或共同进度 JSON。已有进度会随文件一起带入。';
   const picker='<label id="fileLabel">'+(create?'选择一份或多份书目':pair?'选择甲乙两份 JSON':'选择任务或进度 JSON')+
    '<input class="sr-only" type="file" id="files" '+(create||pair?'multiple ':'')+'accept="'+(create?'.ris,.bib,.csv,.tsv,.json':'.json')+'"></label>';
   const form=create?'<label class="field">综述主题<input id="name" maxlength="120" placeholder="如 到期提醒与逾期还书"></label>'+
    '<label class="field">哪些记录值得查全文？<textarea id="goal" rows="3" maxlength="3000" placeholder="写清对象、比较条件和要看的结果"></textarea></label>'+
    '<label class="field">排除理由，每行一条（最多 15 条）<textarea id="reasons" rows="4" maxlength="1500">研究对象不符\n研究主题不符\n结果指标不符\n文献类型不符</textarea></label>':'';
   show(heading,'<p class="hint">'+help+'</p>'+picker+'<div id="loader" class="hint">尚未选择文件</div>'+form+
      btn('apply',create?'创建分发包':pair?'核对两个文件':'打开文件','primary full'));
   const button=$('apply'),pickerEl=$('files');
   button.disabled=true;
   pickerEl.onchange=()=>{
     const files=Array.from(pickerEl.files);button.disabled=!files.length;
     set('loader',files.length?files.map(f=>f.name).join('、'):'尚未选择文件');
     error();
   };
   button.onclick=async()=>{
     const files=Array.from(pickerEl.files),initial=button.textContent;
     button.disabled=true;pickerEl.disabled=true;button.textContent='正在读取…';
     const active=()=>button.isConnected&&dlg.open;
     try{
       error();
       if(create){
         if(files.length>30||files.reduce((s,f)=>s+f.size,0)>I.maxBytes)throw Error('最多 30 份，合计不超过 24 MiB');
       }else{
         if(files.length!==(pair?2:1))throw Error(pair?'请同时选中两份个人判断 JSON':'请选择一份进度文件');
         if(files.some(f=>f.size>108*1024*1024))throw Error('单份文件超过 108 MiB，请检查格式');
       }
       const docs=[];
       for(const f of files){
         const source=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
         if(!active())return;
         docs.push({name:f.name,source});
       }
       if(create){
         const rules={name:$('name').value,goal:$('goal').value,reasons:$('reasons').value.split(/\n/).map(s=>s.trim()).filter(Boolean)};
         const batch=D.create(docs,rules);
         open({phase:'plan',batch});
       }else if(pair){
         const j=D.combine(D.parse(docs[0].source),D.parse(docs[1].source)),missing=D.gaps(j);
         if(missing.length)return gapsDialog(j,missing);
         open(j);
         if(!pending.length)toast('两人的判断一致，可查看统计和导出结果');
       }else open(D.parse(docs[0].source));
     }catch(e){if(active())error(e instanceof TypeError?'无法读取文件，请检查 UTF-8 编码和格式':e.message);}
     finally{button.disabled=false;pickerEl.disabled=false;button.textContent=initial;}
   };
 }
 for(const b of document.querySelectorAll('[data-action]'))b.onclick=()=>{
   choice=b.dataset.action;edited();
 };
 $('reason').onchange=$('note').oninput=edited;
 $('remove').onclick=()=>safe(()=>{
   if(!draft&&selected()[i])change(null);
   render();
 });
 $('commit').onclick=confirmChoice;
 $('prev').onclick=()=>withoutDraft(()=>jump(i-1));
 $('next').onclick=()=>withoutDraft(()=>jump(i+1));
 $('todo').onclick=()=>withoutDraft(()=>jump(nextPending()));
 $('undo').onclick=()=>withoutDraft(()=>safe(()=>{
    const step=undo.pop();
    if(!step)return;
    D.record(work,step.i,step.before);dirty=true;update();jump(step.i);toast('已撤回 '+D.code(step.i)+' 的修改');
 }));
 $('rules').onclick=()=>{
   const {name,goal,reasons}=work.batch.rules;
   show('筛选标准','<h3>'+h(name)+'</h3><p class="dialogInfo">'+h(goal)+'</p><h3>排除理由</h3><ol>'+reasons.map(s=>'<li>'+h(s)+'</li>').join('')+
    '</ol><p class="hint">批次号 '+work.batch.id+'<br>共 '+lookup().length+' 条题录。批次号用于匹配文件，不提供身份验证。</p>');
 };
 $('index').onclick=directory;
 $('summary').onclick=countsDialog;
 $('save').onclick=saveDialog;
 $('export').onclick=exportDialog;
 for(const key of ['create','open','match'])$(key).onclick=()=>replace(()=>fileDialog(key));
 $('solo').onclick=()=>replace(()=>open(S.solo(),true));
 $('joint').onclick=()=>replace(()=>open(S.joint(),true));
 $('clear').onclick=()=>replace(()=>open(null));
 $('help').onclick=()=>show('如何做双人初筛','<ol>'+
  '<li>新建任务，选择同一批书目并写清筛选标准。可先用文献去重整理。任务一旦分发，变更标准时需重新创建。</li>'+
  '<li>两人分别通过「打开进度」读自己的 JSON。判断后点确认并继续。数字 1、2、3 选查全文、排除、待讨论，回车确认。中途离开、全部完成时都要下载个人文件。</li>'+
  '<li>收齐两人的个人文件，点「两人对表」。没筛完时可导出补筛清单。两人都完成时才能对照判断。文件本身可直接读取，各自完成前请勿互看。</li>'+
  '<li>方向不同、排除理由不同或任何人选待讨论，都需共同确认。原先一致的条目也可以再次讨论。确认后导出逐条记录和需查全文的文献。</li>'+
  '</ol><p class="note">不自动评价论文，不发送文件。题名与摘要初筛只是选出需要查全文的记录。请保管好个人记录和共享包。</p>');
 window.addEventListener('keydown',e=>{
   if(!work||plan()||dlg.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.target.matches('input,textarea,select'))return;
   if(/^[123]$/.test(e.key)){
     const value=D.answers[Number(e.key)-1];
     if(joint()&&value==='discuss')return;
     e.preventDefault();choice=value;edited();$('commit').focus({preventScroll:true});
   }else if(e.key==='Enter'&&!e.target.closest('button,summary,a')){
     e.preventDefault();confirmChoice();
   }
 });
 dlg.addEventListener('close',()=>{if(!dlg.open)dlg.replaceChildren();});
 window.addEventListener('beforeunload',e=>{if(!example&&(dirty||draft||plan())){e.preventDefault();e.returnValue=true;}});
 open(S.joint(),true);
})();
