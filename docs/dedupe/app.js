'use strict';
(()=>{
 const {h,$,icon,toast,download}=Kit,I=BibInput,M=BibMatch,D=BibDesk,W=BibOutput;
 const dlg=$('dialog'),label=D.label,keys=Object.keys(I.fields),set=(id,v)=>$(id).textContent=v;
 const btn=(id,v,c='')=>'<button id="'+id+'" class="'+c+'">'+v+'</button>';
 const tag=(s,c='')=>'<span class="tag '+c+'">'+h(s)+'</span>';
 const opt=(v,s)=>'<option value="'+h(v)+'">'+h(s)+'</option>';
 const shorten=(s,n=90)=>s.length>n?s.slice(0,n)+'…':s;
 const fold=s=>s.normalize('NFKC').toLowerCase();
 const kind=r=>Object.hasOwn(I.kinds,r.type)?I.kinds[r.type]:r.type;
 let lib=null,example=false,dirty=false,mode='g',gId=0,rId=0,page=0,offset=0,words=[];
 let chosen=new Set(),base=-1,picks={},bulkLog=[];
 const groups=()=>lib.groups,current=()=>groups()[gId];
 const title=r=>r.title||'（缺题名）',ref=i=>lib.records[i];
 function message(msg=''){
   const node=dlg.open?$('modalError'):$('error');
   node.hidden=!msg;node.textContent=msg;
   if(msg)node.scrollIntoView({block:'nearest'});
 }
 function run(fn){try{message();fn();}catch(e){message(e.message);}}
 function show(title,body){
   dlg.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2>'+
     '<button id="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+body+
     '<p class="error" role="alert" hidden id="modalError"></p></div>';
   dlg.setAttribute('aria-labelledby','dialogTitle');
   $('close').onclick=()=>dlg.close();
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 function confirmBox(title,body,action,ok='确认'){
   show(title,body+'<div class="actions">'+btn('ok',ok,'primary')+btn('cancel','返回')+'</div>');
   $('cancel').onclick=()=>dlg.close();
   $('ok').onclick=()=>run(()=>{dlg.close();action();});
 }
 const touch=()=>{if(!example)dirty=true;};
 function start(next,demo=false,initial){
   lib=next;example=demo;dirty=false;gId=initial??groups().findIndex(g=>!g.closed);rId=0;
   if(gId<0&&groups().length)gId=0;
   mode=groups().length?'g':'r';bulkLog=[];page=0;
   words=lib.records.map(r=>fold([label(r.id),r.title,r.authors.join(' '),r.doi,r.key,lib.sources[r.file].name,r.venue,r.year].join(' ')));
   resetList();select();render(true);message();
 }
 function clear(){
   lib=null;example=false;dirty=false;words=[];bulkLog=[];picks={};chosen.clear();
   for(const id of ['list','desk','filter'])$(id).replaceChildren();
   $('search').value='';dlg.replaceChildren();message();render();
 }
 function browsing(yes){
   $('layout').classList.toggle('browsing',yes);
   set('browse',yes?'收起列表':'选择记录');
   $('browse').setAttribute('aria-expanded',String(yes));
 }
 function resetList(){
   page=0;$('search').value='';browsing(false);
   const rows=mode==='g'?[['all','全部候选组'],['todo','待核对'],['risk','待核对的差异组'],['identical','可整组并入'],['done','已核对'],['folded','已合并过']]:
     [['all','所有原始记录'],['missing','缺题名'],['summary','缺摘要'],['alert','有读取提醒'],['solo','未找到匹配']];
   $('filter').innerHTML=rows.map(([v,s])=>opt(v,s)).join('');
 }
 function select(){
   chosen=new Set();picks={};base=-1;offset=0;
   if(mode!=='g')return;
   const g=current();if(!g||g.closed)return;
   base=M.best(lib.sig,g.remaining);chosen.add(base);
   if(g.remaining.length<=12&&!M.risks(lib.sig,g.remaining).length)chosen=new Set(g.remaining);
   fill();
 }
 function fill(){
   picks=D.options(lib,Array.from(chosen),base).fill;
 }
 function switchTo(next,i,reset=true,focus=true){
   mode=next;
   if(mode==='g')gId=i;else rId=i;
   if(reset)resetList();
   select();browsing(false);render(true);
   if(focus)$('desk').scrollIntoView({block:matchMedia('(max-width:900px)').matches?'start':'nearest'});
 }
 function matches(){
   const f=$('filter').value,terms=fold($('search').value.trim()).split(/\s+/).filter(Boolean);
   const includes=i=>terms.every(t=>words[i].includes(t));
   if(mode==='r')return lib.records.filter(r=>
     (f==='all'||f==='missing'&&!r.title||f==='summary'&&!r.abstract||f==='alert'&&r.alerts.length||f==='solo'&&lib.which[r.id]<0)&&includes(r.id));
   return groups().filter(g=>
     (f==='all'||f==='todo'&&!g.closed||f==='risk'&&!g.closed&&g.risks.length||f==='done'&&g.closed||
      f==='identical'&&g.exact&&!g.actions.length||f==='folded'&&g.folded)&&g.ids.some(includes));
 }
 function list(locate=false){
   $('tabG').setAttribute('aria-pressed',String(mode==='g'));
   $('tabR').setAttribute('aria-pressed',String(mode==='r'));
   const all=matches(),id=mode==='g'?gId:rId,N=12;
   const index=all.findIndex(x=>x.id===id);
   if(locate&&index!==-1)page=Math.floor(index/N);
   const count=Math.ceil(all.length/N);
   page=Math.max(0,Math.min(count-1,page));
   $('list').innerHTML=all.slice(page*N,page*N+N).map(x=>{
     const group=mode==='g',sample=group?ref(x.ids[0]):x;
     const lead=group?'第 '+(x.id+1)+' 组 · '+x.ids.length+' 条':label(x.id);
     const badge=group?x.closed?tag('已核对','good'):x.exact?tag('字段一致','good'):x.risks.length?tag('有差异','amber'):
       lib.sig[sample.id].doi&&x.ids.every(i=>lib.sig[i].doi===lib.sig[sample.id].doi)?tag('相同 DOI'):tag('同题名'):
       x.alerts.length?tag('有提醒','amber'):tag('来源 '+(x.file+1),'grey');
     const details=group?x.closed?(x.folded?'并入 '+x.folded+' 条':'分开保留'):
       (x.risks.length?x.risks.slice(0,2).join(' · '):[sample.authors[0],sample.year].filter(Boolean).join(' · ')):
       lib.sources[x.file].name+' · 第 '+x.at+' 条';
     return '<button data-target="'+x.id+'" aria-current="'+(x.id===id)+'"><span class="top between">'+lead+badge+'</span>'+
       '<span class="name">'+h(title(sample))+'</span><span class="caption">'+h(details)+'</span></button>';
   }).join('')||'<p class="note">没有匹配项。可更换筛选条件或查看「全部记录」。</p>';
   const active=$('list').querySelector('[aria-current=true]');
   if(active&&locate){
     const box=$('list').getBoundingClientRect(),card=active.getBoundingClientRect();
     if(card.top<box.top||card.bottom>box.bottom)$('list').scrollTop+=card.top-box.top-5;
   }else if(!active)$('list').scrollTop=0;
   $('back').disabled=!page;$('more').disabled=page+1>=count;
   set('pages',all.length+' 项 · '+(count?page+1:0)+' / '+count);
 }
 function summary(){
   const z=D.counts(lib);
   set('totalText','原始记录');set('total',z.total);set('todo',z.remaining);set('kept',z.kept);set('folded',z.folded);
   const missing=lib.records.filter(r=>!r.title).length,notes=lib.records.filter(r=>r.alerts.length).length;
   set('issues',lib.sources.length+' 份书目 · '+(missing?missing+' 条缺题名':notes?notes+' 条有提醒':'查看导入情况'));
   $('issues').classList.toggle('clear',!missing);
   $('bulk').hidden=!z.identical&&!bulkLog.length;
   set('bulk',bulkLog.length?'撤回批量合并':'可批量合并 '+z.identical+' 组');
 }
 function where(r){
   return '<div class="source"><div class="row"><b>'+label(r.id)+'</b><span>'+h(lib.sources[r.file].name)+' · 第 '+r.at+' 条</span></div></div>';
 }
 function reading(r,full=false){
   const warning=r.alerts.filter(a=>!['缺摘要','缺题名','缺年份'].includes(a));
   const data=keys.filter(k=>r[k].length).map(k=>'<p><b>'+I.fields[k]+'</b>'+h(W.display(r[k]))+'</p>').join('');
   const source=r.key?'<p><b>引用键或源 ID</b>'+h(r.key)+'</p>':'';
   return (warning.length?'<p class="notice amber">'+h(warning.join('。'))+'</p>':'')+
   (full?'<div class="data">'+source+data+'</div>':
     '<h3>'+h(shorten(title(r),210))+'</h3><div class="who"><p>'+h(shorten(r.authors.join('、')||'作者未提供',100))+'</p>'+
     '<p>'+h([r.year||'年份未提供',kind(r),shorten(r.venue,54)].filter(Boolean).join(' · '))+'</p>'+
     '<p class="doi">'+(r.doi?h(shorten(r.doi,95)):'无 DOI')+'</p></div>'+
     (r.abstract?'<details><summary>查看摘要</summary><p class="abstract">'+h(r.abstract)+'</p></details>':'<small>无摘要</small>')+
     '<details><summary>全部字段</summary><div class="data">'+source+data+'</div></details>');
 }
 function entry(i){
   const r=ref(i),main=i===base;
   const relation=main?[]:M.reason(lib.sig[base],lib.sig[i]);
   const info=main?tag('主记录'):relation.length?relation.map(reason=>tag(reason,'good')).join(''):tag('间接或手动关联','amber');
   const select=main?'<span class="muted">保留这条记录的编号</span>':
     '<label class="row"><input type="checkbox" data-select="'+i+'" '+(chosen.has(i)?'checked':'')+'>并入本次</label>'+
     '<button class="link" data-main="'+i+'">设为主记录</button>';
   return '<div class="entry '+(main?'base':chosen.has(i)?'selected':'')+'">'+where(r)+'<div class="reason">'+info+'</div>'+
    '<div class="between selection wrap">'+select+'</div>'+reading(r)+'</div>';
 }

 function preview(){
   const ids=Array.from(chosen),g=current();
   const {risks,choices}=D.options(lib,ids,base);
   const cols=Object.keys(choices);
   const rows=cols.map(k=>{
     const values=choices[k].slice();
     if(!values.includes(base))values.unshift(base);
     return '<label>'+I.fields[k]+'<select data-field="'+k+'">'+values.map(i=>
       opt(i,label(i)+' · '+shorten(W.display(ref(i)[k])||'保留空白',62))).join('')+'</select></label>';
   }).join('');
   const caution=ids.length>1&&risks.length;
   const retained=g.remaining.length-ids.length;
   const above=ids.length<2?'<p class="notice '+(g.risks.length?'amber':'grey')+'">'+
     (g.risks.length?h(g.risks.join(' · '))+'。':'')+'要合并时，请勾选另一条记录。也可直接分开保留。</p>':
     '<div class="retain"><div class="between wrap"><b id="combine"></b><span class="hint">'+label(base)+' 将保留</span></div>'+
     '<p id="from"></p>'+(cols.length?'<details id="pickList"><summary>调整 '+cols.length+' 个字段的来源</summary><div id="choiceRows">'+rows+'</div></details>':'')+
     (retained?'<small>另外 '+retained+' 条'+(retained===1?'独立保留':'留到下一步核对')+'。</small>':'')+'</div>'+
     (caution?'<div class="notice amber">'+h(risks.join(' · '))+'。同题名的预印本和期刊版可能需要分别保留。'+
       '<label><input id="ack" type="checkbox">我核对过这些差异，确定将所选条目合并。</label></div>':'');
   $('preview').innerHTML=above+'<div class="between wrap previewActions"><small>仅影响导出副本</small><div class="actions">'+
     btn('keep','剩余条目分开保留')+btn('merge','合并所选','primary')+'</div></div>';
   set('keep',g.actions.length?'余下 '+g.remaining.length+' 条分开保留':'本组分开保留');
   const caption=()=>{
     const keys=Object.keys(picks);
     set('combine',ids.length+' 条合为 1 条');
     if(!keys.length)set('from','使用主记录的字段。');
     else{
       const map=new Map();
       for(const k of keys){
         const i=picks[k];
         if(!map.has(i))map.set(i,[]);
         map.get(i).push(I.fields[k]);
       }
       set('from',Array.from(map,([i,a])=>'从 '+label(i)+' 取'+a.join('、')).join('。')+'。');
     }
   };
   if(ids.length>1)caption();
   for(const sel of document.querySelectorAll('#choiceRows select')){
     const k=sel.dataset.field;
     sel.value=String(picks[k]??base);
     sel.onchange=()=>{
       const i=Number(sel.value);
       if(i===base)delete picks[k];else picks[k]=i;
       if($('ack')){$('ack').checked=false;$('merge').disabled=true;}
       caption();
     };
   }
   $('merge').disabled=ids.length<2||!!caution;
   if(caution)$('ack').onchange=()=>$('merge').disabled=!$('ack').checked;
   $('merge').onclick=()=>run(()=>decide({kind:'merge',base,ids,picks,confirmed:!!$('ack')?.checked}));
   $('keep').onclick=()=>run(()=>decide({kind:'keep'}));
 }
 function compare(){
   const g=current(),rest=g.remaining.filter(i=>i!==base),limit=7;
   if(offset>=rest.length)offset=0;
   const visible=[base,...rest.slice(offset,offset+limit)];
   $('pairs').innerHTML=visible.map(entry).join('');
   if($('slice')){
     set('slice',Math.floor(offset/limit)+1+' / '+Math.ceil(rest.length/limit));
     $('earlier').disabled=!offset;$('later').disabled=offset+limit>=rest.length;
     $('earlier').onclick=()=>{offset-=limit;compare();};
     $('later').onclick=()=>{offset+=limit;compare();};
   }
   for(const e of document.querySelectorAll('[data-select]'))e.onchange=()=>{
     const i=Number(e.dataset.select);
     if(e.checked)chosen.add(i);else chosen.delete(i);
     e.closest('.entry').classList.toggle('selected',e.checked);
     fill();preview();
   };
   for(const e of document.querySelectorAll('[data-main]'))e.onclick=()=>{
     base=Number(e.dataset.main);chosen.add(base);offset=0;
     fill();compare();preview();
   };
 }
 function member(i){return '<button data-record="'+i+'" class="link">'+label(i)+'</button>';}
 function history(g){
   return g.actions.map(a=>{
     if(a.kind==='keep')return '<div class="fold">'+tag('分别保留','good')+' '+g.remaining.map(member).join('')+'</div>';
     return '<div class="fold">'+tag('合并','good')+' '+a.ids.map(member).join('')+' → <b>'+label(a.base)+'</b>'+
       '<details><summary>检查合并结果</summary><div class="entry">'+reading(D.assemble(lib,a),true)+'</div></details></div>';
   }).join('');
 }
 function groupPanel(){
   const g=current();
   if(!g){$('desk').innerHTML='<h2>没有找到候选组</h2><p class="hint">可以检索全部记录，手动关联漏掉的同一篇文献。</p>';return;}
   const progress=g.closed?'已核对':g.remaining.length+' 条待比对';
   const navigation='<div class="between wrap"><div class="row"><h2>第 '+(g.id+1)+' 组</h2>'+tag(progress,g.closed?'good':'')+'</div>'+
     '<div class="actions">'+(g.actions.length?btn('undo','撤回上一步','link'):'')+
     '<div class="row pager"><button id="prev" aria-label="上一组">‹</button><button id="next" aria-label="下一组">›</button></div></div></div>';
   const paging=g.remaining.length>8?'<div class="between"><small>主记录固定显示，换页保留勾选。</small><div class="row pager">'+
     btn('earlier','‹')+'<span id="slice"></span>'+btn('later','›')+'</div></div>':'';
   $('desk').innerHTML=navigation+
     (g.closed?'<div class="closed"><div class="notice good">本组保留 '+(g.ids.length-g.folded)+' 条，已并入 '+g.folded+' 条。</div>'+
      history(g)+(g.remaining.length===1?'<div class="fold">另一条独立保留 '+member(g.remaining[0])+'</div>':'')+'</div>'+
      '<div class="actions">'+(D.counts(lib).remaining?btn('go','下一待核对组','primary'):btn('ready','核对完毕，导出结果','primary'))+'</div>':
      (g.risks.length?'<div class="reason">'+g.risks.map(x=>tag(x,'amber')).join('')+'</div>':'')+paging+
       '<div id="pairs" class="compare"></div><div id="preview"></div>'+
       (g.actions.length?'<details><summary>本组已处理的条目</summary>'+history(g)+'</details>':''));
   $('prev').disabled=!g.id;$('next').disabled=g.id===groups().length-1;
   $('prev').onclick=()=>switchTo('g',g.id-1);
   $('next').onclick=()=>switchTo('g',g.id+1);
   if($('undo'))$('undo').onclick=()=>run(()=>{
     D.change(lib,g.id,null);touch();bulkLog=[];select();resetList();render(true);
   });
   if(g.closed){
     if($('go'))$('go').onclick=()=>advance();
     if($('ready'))$('ready').onclick=exportDialog;
   }else{compare();preview();}
   for(const e of $('desk').querySelectorAll('[data-record]'))e.onclick=()=>switchTo('r',Number(e.dataset.record));
 }
 function advance(){
   const g=groups().find(t=>t.id>gId&&!t.closed)||groups().find(t=>!t.closed);
   switchTo('g',g?.id??gId);
 }
 function decide(action){
   const g=current();
   D.change(lib,gId,action);
   bulkLog=[];touch();
   if(g.closed)advance();
   else{select();render(true);}
   toast('第 '+(g.id+1)+' 组'+(action.kind==='merge'?'合并了 '+action.ids.length+' 条':'已分开保留')+' · 可回到该组撤回');
 }
 function recordPanel(){
   const r=ref(rId),j=lib.which[rId],a=D.collect(lib).audit[rId];
   $('desk').innerHTML='<div class="between wrap"><div class="row"><h2>原始记录</h2>'+tag(a.decision)+'</div>'+
    (j<0?btn('relate','手动关联','soft'):btn('returnGroup','查看第 '+(j+1)+' 组','soft'))+'</div>'+
    '<div class="entry">'+where(r)+'<h3>'+h(title(r))+'</h3>'+
    (r.alerts.length?'<div class="reason">'+r.alerts.map(t=>tag(t,'amber')).join('')+'</div>':'')+reading(r,true)+'</div>'+
    '<p class="note">导出编号 '+label(a.base)+'。'+(a.fields.length?'从本条采用'+a.fields.map(k=>I.fields[k]).join('、')+'。':'没有采用本条字段。')+'</p>';
   if($('returnGroup'))$('returnGroup').onclick=()=>switchTo('g',j);
   if($('relate'))$('relate').onclick=()=>linkDialog(rId);
 }
 function render(locate=false){
   $('workspace').hidden=!lib;$('empty').hidden=!!lib;$('demo').hidden=!example;
   for(const id of ['save','export','clear'])$(id).disabled=!lib;
   if(!lib)return;
   summary();list(locate);
   if(mode==='g')groupPanel();else recordPanel();
 }

 function filterBy(m,f){
   if(dlg.open)dlg.close();
   mode=m;resetList();$('filter').value=f;
   const first=matches()[0];
   if(first){
     if(mode==='g')gId=first.id;else rId=first.id;
     select();render(true);
   }else{
     resetList();select();list(true);
     if(mode==='g'&&!groups().length)switchTo('r',0);
     else if(mode==='g')groupPanel();else recordPanel();
     toast('当前没有符合这一条件的记录');return;
   }
   browsing(true);
   $('layout').scrollIntoView({block:'start'});
 }
 function info(){
   const missing=lib.records.filter(r=>!r.title).length,empty=lib.records.filter(r=>!r.abstract).length;
   const sources=lib.sources.map((f,i)=>'<div class="between"><span>'+(i+1)+' · '+h(f.name)+'</span><b>'+f.count+' 条</b></div>').join('');
   show('导入情况','<div class="sourceList">'+sources+'</div><p>共 '+lib.records.length+' 条，缺题名 '+missing+' 条，缺摘要 '+empty+' 条。</p>'+
    '<p class="hint">题名或摘要为空的记录仍会保留。导出前可在全部记录里核对缺失字段、宏、同条目内的不同写法和 DOI 提醒。</p>'+
    '<p>按 DOI、规范化题名、作者和年份找候选。同一组内的条目也可能只间接相关。</p>'+
    (lib.recurring?'<p class="note">有 '+lib.recurring+' 个题名跨年反复出现。这些题名至少出现 4 次，仅靠题名时按相同年份归组，缺年份的需要手动检查。</p>':'')+
    (lib.skipped?'<p class="error">有 '+lib.skipped+' 个作者词在同年对应超过 64 个不同题名。已跳过这些词的近似查找，仍用其他作者词、DOI 和题名核对。</p>':'')+
    '<div class="actions">'+btn('allRows','查看全部','primary')+btn('alertRows','读取提醒')+(missing?btn('noTitle','缺题名'):'')+
    (empty?btn('noAbstract','缺摘要'):'')+'</div>');
   $('allRows').onclick=()=>filterBy('r','all');
   $('alertRows').onclick=()=>filterBy('r','alert');
   if(missing)$('noTitle').onclick=()=>filterBy('r','missing');
   if(empty)$('noAbstract').onclick=()=>filterBy('r','summary');
 }
 function linkDialog(first){
   const latest=lib.links.at(-1);
   show('手动关联记录','<p>知道是同一篇、却没有被分到一起的条目，可以填入两个原始记录号。关联后先比对，再决定是否合并。</p>'+
     '<div class="pairFields"><label class="field">记录一<input type="text" id="linkA" maxlength="6" placeholder="K0001"></label>'+
     '<label class="field">记录二<input type="text" id="linkB" maxlength="6" placeholder="K0002"></label></div>'+
     '<div id="linkPreview" class="note"></div><div class="actions">'+btn('addLink','加入候选组','primary')+btn('lookup','先查编号')+'</div>'+
     (latest?'<p>最近一次关联 '+latest.map(label).join(' 和 ')+btn('unlink','撤回关联','link')+'</p>':''));
   const parse=name=>{
     const raw=$(name).value.trim();
     return /^K?\d{1,4}$/i.test(raw)?Number(raw.replace(/^k/i,''))-1:-1;
   };
   const ids=()=>['linkA','linkB'].map(parse);
   function hint(){
     $('linkPreview').innerHTML=ids().map(i=>'<p>'+(ref(i)?label(i)+' · '+h(shorten(title(ref(i)),90)):'请输入已有的 K 编号')+'</p>').join('');
   }
   if(first!==undefined)$('linkA').value=label(first);
   $('linkA').oninput=$('linkB').oninput=hint;hint();
   $('lookup').onclick=()=>filterBy('r','all');
   function done(pair){
     const next=D.relink(lib,pair);
     const i=pair?next.which[pair[0]]:undefined;
     dlg.close();start(next,example,i);touch();
   }
   $('addLink').onclick=()=>run(()=>done(ids()));
   if(latest)$('unlink').onclick=()=>run(()=>done());
 }
 function bulk(){
   if(bulkLog.length){
     const first=bulkLog[0];for(const i of bulkLog)D.change(lib,i,null);
     bulkLog=[];touch();switchTo('g',first);return;
   }
   const {identical}=D.counts(lib);
   show('核对完全相同的记录','<p>有 '+identical+' 组的 DOI、题名、作者和年份齐全，所有提取字段逐项相同，可逐组查看或一次并入。</p>'+
     '<p class="note">每组保留第一条的编号。文件名、源编号、原始引文键和未提取的附加字段不参与比较。请保留原件。</p>'+
     '<div class="actions">'+btn('reviewBulk','先逐组看','soft')+btn('applyBulk','并入这 '+identical+' 组','primary')+'</div>');
   $('reviewBulk').onclick=()=>filterBy('g','identical');
   $('applyBulk').onclick=()=>run(()=>{
     const ids=D.bulk(lib);
     dlg.close();bulkLog=ids;touch();switchTo('g',ids[0]);
   });
 }
 function exportDialog(){
   const z=D.counts(lib),titleMiss=D.collect(lib).output.filter(v=>!v.record.title).length;
   show('导出核对结果','<p>原始 '+z.total+' 条，已并入 '+z.folded+' 条。本次输出 <b>'+z.kept+' 条</b>。</p>'+
     (z.remaining?'<p class="notice amber">还有 '+z.remaining+' 组没有核对完。未确认的条目将各自保留。</p>':'')+
     (titleMiss?'<p class="notice amber">输出中有 '+titleMiss+' 条缺题名，请回到源文件核对。</p>':'')+
     '<p>ZIP 内有整理后的 RIS、书目 CSV 和来源 CSV。来源表可追溯每条原始记录的文件名、行次、字段去向及保留编号。</p>'+
     '<p class="hint">输出为常用书目字段，日期只保留年份。原始文件中的自定义字段、附件和批注不能完整还原。CSV 中可能被表格当作公式的值会添加单引号。分享前请检查摘要和文件名。</p>'+
     '<div class="actions">'+btn('bundle','下载三份文件 ZIP','primary')+btn('ris','仅 RIS')+btn('csv','仅书目 CSV')+btn('audit','仅来源 CSV')+'</div>');
   const read=()=>D.collect(lib);
   $('ris').onclick=()=>run(()=>download('references.ris',W.ris(read().output),'application/x-research-info-systems;charset=utf-8'));
   $('csv').onclick=()=>run(()=>download('references.csv',W.table(read().output),'text/csv;charset=utf-8'));
   $('audit').onclick=()=>run(()=>download('sources.csv',W.trace(lib,read().audit),'text/csv;charset=utf-8'));
   $('bundle').onclick=async e=>{
     const b=e.currentTarget;b.disabled=true;
     try{
       const data=W.bundle(lib);
       const archive=await Packet.archive(Object.entries(data).map(([name,v])=>({name,file:new Blob([v])})));
       if(b.isConnected&&dlg.open)download('文献去重.zip',archive,'application/zip');
     }catch(e){message(e.message);}
     finally{b.disabled=false;}
   };
 }
 function importDialog(){
   const chosen=[];
   show('导入书目','<div id="importBox"><button id="drop">选择或拖入 RIS、BibTeX、CSL JSON、CSV 或 TSV</button>'+
    '<input type="file" multiple id="files" accept=".ris,.bib,.json,.csv,.tsv" hidden>'+
    '<p class="hint">最多 30 份 UTF-8 文本，合计 24 MiB、1,000 万字符、8,000 条。表格至少要有题名或 DOI 列。多位作者之间使用分号。</p>'+
    '<details id="paste"><summary>直接粘贴书目</summary><textarea id="fileText" maxlength="6000000" rows="5" aria-label="粘贴书目" spellcheck="false"></textarea>'+
     '<div class="actions"><select id="format" aria-label="粘贴格式">'+['ris','bib','json','csv','tsv'].map(v=>opt(v,v.toUpperCase())).join('')+
     '</select>'+btn('addText','加入列表')+'</div></details><div id="queue"></div>'+
     btn('process','开始核对','primary full')+'<hr class="rule"><div class="between wrap"><small>之前保存过进度</small>'+btn('restore','打开进度 JSON')+
     '<input type="file" id="resume" accept=".json" hidden></div></div>'+
     (lib&&!example?'<p class="notice amber">成功导入后将替换当前工作区。请先保存需要的进度。</p>':''));
   const process=$('process');
   let serial=0,busy=false;
   function queue(){
     $('queue').innerHTML=chosen.map((f,i)=>'<div class="between"><span>'+(i+1)+' · '+h(f.name)+'</span><button class="link" data-drop="'+i+'">移除</button></div>').join('');
     for(const b of $('queue').querySelectorAll('button'))b.onclick=()=>{chosen.splice(Number(b.dataset.drop),1);queue();};
     process.disabled=!chosen.length;
     process.textContent=chosen.length?'核对这 '+chosen.length+' 份书目':'请先加入书目';
   }
   function add(files){
     const items=[...chosen,...files];
     if(items.length>30||items.reduce((n,f)=>n+f.size,0)>I.maxBytes)throw Error('最多 30 份且合计不超过 24 MiB');
     chosen.push(...files);queue();
   }
   const view=$('importBox');
   async function execute(file){
     if(busy)return;
     busy=true;view.inert=true;
     try{
       message();
       let next;
       const decode=async f=>new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
       if(file){
         if(file.size>40*1024*1024)throw Error('进度文件过大');
         next=D.load(await decode(file));
       }else{
         if($('fileText').value.trim())throw Error('还有粘贴内容未加入列表，请先点击加入列表或清空粘贴框');
         const docs=[];
         for(const f of chosen)docs.push({name:f.name,source:await decode(f)});
         next=D.open(docs);
       }
       if(!process.isConnected||!dlg.open)return;
       dlg.close();start(next);toast('已读取 '+lib.records.length+' 条记录');
     }catch(e){
       if(process.isConnected&&dlg.open)message(e instanceof TypeError?'文件无法解码，请检查是否为 UTF-8 纯文本':e.message);
     }finally{busy=false;view.inert=false;}
   }
   const drop=$('drop');
   drop.onclick=()=>$('files').click();
   drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
   drop.ondragleave=()=>drop.classList.remove('over');
   drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');run(()=>add(e.dataTransfer.files));};
   $('files').onchange=e=>{run(()=>add(e.target.files));e.target.value='';};
   $('addText').onclick=()=>run(()=>{
     const s=$('fileText').value;
     if(!s.trim())throw Error('请先粘贴书目文本');
     add([new File([s],'粘贴-'+(++serial)+'.'+$('format').value)]);
     $('fileText').value='';$('paste').open=false;
   });
   process.onclick=()=>execute();
   $('restore').onclick=()=>$('resume').click();
   $('resume').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)execute(f);};
   queue();
 }

 $('tabG').onclick=()=>filterBy('g','all');$('tabR').onclick=()=>filterBy('r','all');
 $('filter').onchange=$('search').oninput=()=>{page=0;list();$('list').scrollTop=0;};
 $('back').onclick=()=>{page--;list();$('list').scrollTop=0;};
 $('more').onclick=()=>{page++;list();$('list').scrollTop=0;};
 $('list').onclick=e=>{
   const b=e.target.closest('[data-target]');
   if(b)switchTo(mode,Number(b.dataset.target),false);
 };
 $('browse').onclick=()=>{
   const show=!$('layout').classList.contains('browsing');
   browsing(show);
   if(show){list(true);$('layout').scrollIntoView({block:'start'});}
 };
 $('pending').onclick=()=>filterBy('g','todo');
 $('reviewed').onclick=()=>filterBy('g','folded');
 $('link').onclick=()=>linkDialog();
 $('bulk').onclick=bulk;
 $('open').onclick=$('again').onclick=importDialog;
 $('issues').onclick=$('sources').onclick=info;
 $('output').onclick=$('export').onclick=exportDialog;
 $('save').onclick=()=>confirmBox('保存进度','<p>进度文件包含原始文件名、完整文本、手动关联和已提交的核对决定。尚未点「合并所选」的勾选不保存。请妥善保管。</p><p class="hint">下次点「导入书目」中的「打开进度 JSON」继续。</p>',()=>{
   download('文献去重进度.json',JSON.stringify(D.stored(lib)),'application/json;charset=utf-8');
 },'下载进度 JSON');
 function leave(fn){
   if(lib&&!example)confirmBox('替换当前书目？','<p>当前书目和处理记录会清空，请先保存需要的进度。</p>',fn);
   else fn();
 }
 $('example').onclick=()=>leave(()=>start(D.open(BookSample),true));
 $('clear').onclick=()=>leave(clear);
 $('help').onclick=()=>show('如何核对文献','<ul>'+
   '<li>把各数据库导出的书目放在同一批。缺字段的记录也会导入，点上方的来源数量可查读取提醒。</li>'+
   '<li>使用相同 DOI、规范化题名寻找候选。跨年反复出现的同题记录会按年份分开。相似题名还要参考作者与年份。间接关联和自动匹配都可能有误，漏掉时可以手动关联两个编号。</li>'+
   '<li>勾选属于同一条的记录，确认保留哪个编号。若没有明显差异，可从其他条目预填主记录的空字段。展开「调整字段」可以更换来源。选项变化后请重新核对。</li>'+
   '<li>预印本、正式版和同一研究的不同报告可能需要分开保留。每次只合并选中的记录，可以在原组撤回。</li>'+
   '<li>要继续处理请保存进度。要去文献管理器或表格里查看，请导出结果，另存原文件。未提交的勾选不会改变结果。</li>'+
   '</ul><p class="note">书目在浏览器内处理，不联网补充文献。导出的 RIS 及 CSV 仅含常用字段。保留原始文献库和附件。</p>');
 dlg.addEventListener('close',()=>{if(!dlg.open)dlg.replaceChildren();});
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
 start(D.open(BookSample),true);
})();
