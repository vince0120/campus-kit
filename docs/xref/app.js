'use strict';
(()=>{
 const X=Xref,W=WordCheck,L=XrefWords;
 const {$,h,icon,download,copy,toast}=Kit,{t,english,where,level,detail}=L;
 const modal=$('modal'),busy=$('busy'),btn=(id,s,cls='')=>'<button id="'+id+'" type="button" class="'+cls+'">'+s+'</button>';
 const bind=(id,fn)=>{if($(id))$(id).onclick=fn;};
 const press=(el,yes)=>el.setAttribute('aria-pressed',String(!!yes));
 const set=id=>$(id).value;
 const code=v=>'<code>'+h(v)+'</code>';
 const plain=(s,n=180)=>String(s??'').length>n?String(s).slice(0,n)+'…':String(s||'');
 const stamp=(s,i=2)=>'<span class="stamp tone'+i+'">'+h(s)+'</span>';
 const say=(n,z,s,p=s+'s')=>t(n+' '+z,n+' '+(n===1?s:p));
 const count=n=>say(n,'处引用','reference');
 const bookmarks=n=>say(n,'个书签','bookmark');
 const kinds={REF:['文字或编号','REF'],PAGEREF:['页码','PAGEREF'],NOTEREF:['注释编号','NOTEREF'],LINK:['文内链接','Link'],HYPERLINK:['链接域','Link field'],TEXT:['报错文字','Error text']};
 const kind=f=>t(...kinds[f.kind]);
 const glyph=(dir='down')=>'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+
  (dir==='down'?'M8 2v11m-4-4 4 4 4-4':dir==='mark'?'M3 2h10v12L8 10l-5 4z':'M2 8h12m-4-4 4 4-4 4')+'"/></svg>';
 const bad=(k)=>{throw Error(k);};
 let current=null,prior=null,name='',beforeName='',book=null,guesses=null,demo=false;
 let query='',type='',mode=-1,page=0,hits=[],selected=-1,queue=new Map(),history=[],working=false;
 let pendingOnly=false,exact='';
 const per=6;
 function clear(){for(const id of ['error','warning'])$(id).hidden=true;}
 function fail(e){
   const target=$(modal.open?'warning':'error');
   target.textContent=L.message(e);target.hidden=false;
   target.scrollIntoView({block:'nearest'});
 }
 function attempt(fn){
   clear();try{fn();}catch(e){fail(e);}
 }
 function show(title,html,actions=''){
   clear();$('heading').textContent=title;
   $('panel').innerHTML=html;$('actions').innerHTML=actions;$('actions').hidden=!actions;
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;
 }
 async function task(title,fn){
   if(working)return;
   working=true;clear();
   $('status').textContent=title;$('progress').removeAttribute('value');
   busy.showModal();
   try{await fn(v=>{$('progress').value=v;});}
   catch(e){busy.close();fail(e);}
   finally{if(busy.open)busy.close();working=false;}
 }
 busy.oncancel=e=>e.preventDefault();
 const specimen=which=>t('纸桥实验 · '+(which?'旧稿':'当前稿'),'Paper bridge · '+(which?'older draft':'current'));
 function install(a,b,label,older,isDemo,retain=false){
   current=a;prior=b;book=a.book;name=label;beforeName=older;demo=isDemo;
   guesses=X.proposal(book,prior?.book);
   if(!retain){
     mode=-1;type=query='';page=0;selected=-1;hits=[];pendingOnly=false;
     $('search').value='';queue=new Map();history=[];exact='';
   }
   $('work').hidden=false;
   if(modal.open)modal.close();
   render();$('work').dataset.ready='yes';
 }
 function sample(retain=false){
   return task(t('读取纸桥示例','Reading bridge demo'),async progress=>{
     const a=await W.read(XrefSample(english(),false),v=>progress(v*.6));
     const b=retain&&!prior?null:await W.read(XrefSample(english(),true),v=>progress(.6+.4*v));
     install(a,b,specimen(false),b?specimen(true):'',true,retain);
   });
 }
 function open(oldOnly=false){
   const addOnly=oldOnly&&current&&!demo;
   const picker=(id,label)=>'<label class="field">'+label+'<input type="file" id="'+id+'" accept=".docx"></label>';
   show(addOnly?t('对照旧稿','Compare an older draft'):t('检查 Word 文档','Check a Word document'),
    (queue.size?'<div class="warning">'+t('更换文件会清空当前修补选择。需要保留时请先下载副本。','Changing files clears the current choices. Download a copy first if needed.')+'</div>':'')+
    (addOnly?'<p>'+h(name)+'</p>':picker('draft',t('当前稿 · DOCX','Current draft · DOCX')))+
    picker('before',addOnly?t('旧稿 · DOCX','Older draft · DOCX'):t('旧稿 · 可选','Older draft · optional'))+
    '<p>'+t('旧稿用来找回丢失书签原来指向的内容。只有当前稿也能检查，查找目标时可以手动选书签。','Compare an earlier version to recover lost targets. A single file also works. Choose existing bookmarks by hand.')+'</p>'+
    '<p class="hint">'+t('每份文件最多 128 MiB。仅处理未加密的 .docx。文件在浏览器中读取，不会自动保存选择。','Up to 128 MiB per unencrypted .docx. Files are read in your browser. Choices are not saved automatically.')+'</p>',
    btn('sample',t('载入示例','Load demo'),'link')+btn('inspect',t('开始检查','Check references'),'primary'));
   bind('sample',()=>sample());
   bind('inspect',()=>attempt(()=>{
     const file=addOnly?null:$('draft').files[0],old=$('before').files[0];
     if(addOnly&&!old)bad('prior');
     if(!addOnly&&!file)bad('file');
     task(t('核对书签与引用','Matching bookmarks and references'),async progress=>{
       const a=addOnly?current:await W.read(file,v=>progress(v*(old ? .5 : 1)));
       const b=old?await W.read(old,v=>progress(.5+v*.5)):null;
       install(a,b,file?.name||name,old?.name||'',false);
     });
   }));
 }
 function documentBar(){
   $('demo').hidden=!demo;$('label').textContent=name;$('label').title=name;
   $('meta').textContent=[count(book.refs.length),bookmarks(book.marks.length),say(book.paras,'段','paragraph')].join(' · ');
   const counts=book.counts;
   $('metrics').innerHTML=counts.map((n,i)=>'<button data-level="'+i+'" aria-pressed="'+(!pendingOnly&&mode===i)+'">'+
    '<strong>'+n+'</strong><span>'+level(i)+'</span></button>').join('');
   $('compare').innerHTML=glyph('mark')+'<span>'+h(prior?t('对照旧稿 · ','Comparing · ')+beforeName:t('添加旧稿','Add an older draft'))+'</span>';
   $('forget').hidden=!prior;$('forget').textContent=t('移除旧稿','Remove');
   const warn=book.issues.length;
   $('scope').innerHTML=icon('info')+t('检查范围','Coverage')+(warn?' · '+t(warn+' 条提示',warn+' notes'):'');
   const flags=[...current.flags.block];
   $('blocked').hidden=!flags.length;
   $('blocked').innerHTML=flags.length?'<b>'+t('仅检查','Check only')+'</b>　'+h(flags.map(L.flag).join(t('、',', ')))+t('。请导出清单后在 Word 中处理。','. Export a list and make changes in Word.'):'';
   $('types').innerHTML='<option value="">'+t('全部类型','All types')+'</option>'+
     Object.keys(kinds).filter(k=>type===k||book.refs.some(f=>f.kind===k)).map(k=>'<option value="'+k+'">'+t(kinds[k][0],kinds[k][1])+'</option>').join('');
   $('types').value=type;
   $('report').disabled=!book.refs.length&&!book.issues.length;
 }
 const place=f=>where(book.stories[f.part],f.p);
 const locationOf=(m,b=book)=>where(b.stories[m.part],m.p);
 function quote(f){
   const st=book.stories[f.part],p=st.paragraphs[f.p];
   if(!p||f.from<p.start||f.from>=p.end||f.to<=f.from)return h(f.snippet||f.stored||t('没有已存结果','No stored result'));
   const left=Math.max(p.start,f.from-55),right=Math.min(p.end,f.to+60);
   const first=(left===p.start?'':'…')+st.text.slice(left,f.from);
   const end=st.text.slice(Math.min(f.to,p.end),right)+(right<p.end?'…':'');
   return h(first)+'<mark>'+h(plain(st.text.slice(f.from,Math.min(f.to,p.end)),88))+'</mark>'+h(end);
 }
 function list(recompute=true){
   if(recompute){
     const q=X.norm(query);
     hits=book.refs.filter(f=>(!exact||exact===f.key)&&(pendingOnly?queue.has(f.key):mode<0||mode===f.level)&&(!type||f.kind===type)&&
       (!q||X.norm([f.name,f.stored,f.snippet,f.kind,f.target?.snippet,detail(f.reason)].join(' ')).includes(q)));
     hits.sort((a,b)=>a.level-b.level||a.part-b.part||a.at-b.at||a.index-b.index);
     page=Math.min(page,Math.max(0,Math.ceil(hits.length/per)-1));
   }
   const all=mode<0&&!pendingOnly&&!type&&!query&&!exact;
   $('all').textContent=all?t('全部 ','All ')+hits.length:t('清除筛选','Clear filters')+' · '+hits.length;
   $('all').disabled=all;
   $('listTitle').textContent=pendingOnly?t('已选位置','Selected'):mode<0?t('引用位置','References'):level(mode);
   const shown=hits.slice(page*per,page*per+per);
   if(!shown.some(f=>f.index===selected))selected=shown[0]?.index??-1;
   $('items').innerHTML=shown.map(f=>{
     const planned=queue.has(f.key)&&f.reason==='missing';
     return '<button type="button" data-row="'+f.index+'" class="item tone'+f.level+'" aria-pressed="'+(f.index===selected)+'">'+
       '<span class="between wrap"><span class="hint">'+h(place(f))+'</span>'+
       stamp(planned?t('已选目标','Chosen'):detail(f.reason),planned?3:f.level)+'</span>'+
       '<span class="excerpt">'+quote(f)+'</span><span class="keys">'+h(f.kind)+(f.name?' · '+h(plain(f.name,65)):'')+'</span></button>';
   }).join('')||'<div class="empty">'+(book.refs.length?t('没有符合条件的引用。','No references match.'):
     t('没有读到支持的文内引用。手打编号和普通文献引文不在检查范围内。','No supported internal references found. Typed numbers and bibliography citations are outside the check.'))+'</div>';
   $('pager').hidden=hits.length<=per;
   if(hits.length>per){
     $('pager').innerHTML=btn('back',t('上一页','Previous'))+'<span class="hint">'+(page+1)+' / '+Math.ceil(hits.length/per)+'</span>'+btn('next',t('下一页','Next'));
     $('back').disabled=page===0;$('next').disabled=(page+1)*per>=hits.length;
     for(const [id,delta] of [['back',-1],['next',1]])bind(id,()=>{page+=delta;list(false);pane();goList();});
   }
 }
 function bookmark(m,b,who,cls=''){
   if(!m)return '';
   const st=b.stories[m.part],p=st.paragraphs[m.p];
   const label=m.valid&&m.text&&p&&m.single?quoteTarget(m,p,st):h(m.snippet||m.text||t('空范围','Empty range'));
   return '<div class="destination '+cls+'"><div class="between wrap"><span>'+who+'</span><small>'+h(locationOf(m,b))+'</small></div>'+
    '<p>'+label+'</p><span class="keys">'+glyph('mark')+h(plain(m.name,75))+'</span></div>';
 }
 function quoteTarget(m,p,st){
   const a=Math.max(m.start.offset,p.start),b=Math.min(m.stop.offset,p.end);
   const first=(a-p.start>45?'…':'')+st.text.slice(Math.max(p.start,a-45),a);
   const rest=st.text.slice(b,Math.min(p.end,b+90))+(p.end-b>90?'…':'');
   return h(first)+'<mark>'+h(plain(m.text,105))+'</mark>'+h(rest);
 }
 function pane(){
   const view=$('detail'),f=book.refs[selected];
   if(!f){
     view.innerHTML='<h2>'+t('核对方式','How to check')+'</h2><p class="muted">'+t('从列表选择一处引用，对照正文和它指向的内容。点上方「检查范围」查看结构提示。','Select a reference to compare it to its target. See Coverage for structural notes.')+'</p>';
     return;
   }
   const act=guesses.links.get(f.key),valid=act?.allowed&&!current.flags.block.size;
   const pin=guesses.byName.get(queue.get(f.key)),suggestion=act?.match.length===1?act.match[0]:null;
   const match=pin||suggestion,old=act?.old;
   const countHere=book.groups.get(f.key)?.length||0;
   let html='<div class="between wrap top"><h2>'+detail(f.reason)+'</h2>'+stamp(kind(f),f.level)+'</div>'+
    '<div class="source tone'+f.level+'"><div class="between wrap"><span class="hint">'+h(place(f))+'</span>'+
     btn('copyText',icon('copy',14)+t('复制原句','Copy text'),'link')+'</div>'+
     '<p>'+quote(f)+'</p>'+
     (f.name?'<div class="between wrap"><span class="keys">'+code(plain(f.name,96))+'</span>'+
       (countHere>1?btn('same',t('同一目标共 ','Same target · ')+count(countHere),'link'):'')+'</div>':'')+'</div>';
   if(f.reason==='missing'&&act){
     if(old)html+='<div class="lineName">'+t('对照书签位置','Compare targets')+'</div>'+bookmark(old,prior.book,t('原来指向','Previously'),'before');
     if(match){
       if(old)html+='<div class="arrow">'+glyph()+'<span>'+(match===suggestion?t('题注或标题相符','Caption or heading matches'):t('手动选定','Selected manually'))+'</span></div>';
       html+=bookmark(match,book,pin?t('已选择','Selected'):t('当前候选','Suggested'),'now');
     }
     if(!match)html+='<p class="explain">'+(act.ambiguous?
       t('旧稿中有多个书签对应相似内容，请手动选择当前目标。','Several bookmarks share this text in the older draft. Choose the current target manually.'):
       old&&act.match.length>1?
       t('当前稿有多处相似目标，请手动核对。','Several ranges look alike. Compare them manually.'):
       prior?t('旧稿未能唯一匹配。请在当前稿中手动选目标。','No unique match from the older draft. Choose a current bookmark by hand.'):
       t('可以添加旧稿来找原来的指向，也可以在当前稿手动选择。','Add an older draft or select a bookmark from this file.'))+'</p>';
     if(!valid||!guesses.choices.length){
       html+='<div class="warning">'+(!valid?t('这处只供核对，请在 Word 里重新插入引用。','This item needs manual review in Word.'):
        t('当前稿里没有可以安全复用的书签。请在 Word 中重新选择范围。','No suitable existing bookmark. Select the intended text in Word.'))+'</div>';
     }else{
       html+='<p class="explain">'+(match?
         t('请核对标出的范围。在这里补回书签名后，','Verify the highlighted range. Restoring the name here will reconnect '):
         t('补回同一书签名后，','Restoring the name will reconnect '))+
         count(act.count)+t(' 会一起指向它。',' to this target.')+'</p>';
       html+='<div class="actions decisions">'+(match?
         btn('choose',t('换个目标','Choose another'),'soft'):'')+
         (pin?btn('remove',t('撤销这个目标','Remove choice'),'link danger'):
           match?btn('accept',icon('check')+t('选用此处','Use target'),'primary'):btn('choose',t('手动选目标','Choose bookmark'),'primary'))+'</div>';
     }
   }else{
     if(f.target)html+=bookmark(f.target,book,t('当前指向','Current target'),'now');
     if(f.reason==='duplicate'){
       html+='<div class="marks">'+book.names.get(f.key).slice(0,4).map((m,i)=>bookmark(m,book,t('位置 ','Location ')+(i+1))).join('')+'</div>';
     }
     html+='<p class="explain">'+detail(f.reason,true)+'</p>';
     if(f.kind==='PAGEREF'||f.kind==='NOTEREF')html+='<p class="explain">'+t('页码和注释编号取决于排版，请在 Word 中更新后核对。','Page and note numbers depend on layout. Verify them after updating in Word.')+'</p>';
   }
   html+='<div class="between wrap bottom">'+btn('advice',t('在 Word 中处理','Fix in Word'),'link')+
    btn('returnList',t('返回列表','List'),'link')+
    (hits.length>1?btn('another',t('下一处','Next')+glyph('right'),'link'):'')+'</div>';
   view.className='card detail tone'+f.level;view.innerHTML=html;
   bind('copyText',()=>{
     const st=book.stories[f.part],p=st.paragraphs[f.p];
     const text=p?st.text.slice(p.start,p.end):f.snippet;
     copy(text||f.name,t('已复制原句','Copied text'));
   });
   bind('same',()=>{
     reset();exact=f.key;query=f.name;$('search').value=query;selected=f.index;
     list();pane();documentBar();goList();
   });
   bind('accept',()=>select(f.key,match.key));
   bind('remove',()=>select(f.key,null));
   bind('choose',()=>choose(f.key));
   bind('advice',steps);
   bind('returnList',()=>{goList();$('items').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});});
   bind('another',()=>{
     const i=(hits.findIndex(r=>r.index===selected)+1)%hits.length;
     selected=hits[i].index;page=Math.floor(i/per);
     list(false);pane();view.scrollIntoView({block:'nearest'});
   });
 }
 function selectedRefs(){
   let n=0;
   for(const key of queue.keys())n+=guesses.links.get(key).count;
   return n;
 }
 function planBar(){
   const n=selectedRefs();
   $('number').textContent=t('将补回 ','Restore ')+bookmarks(queue.size);
   $('planned').textContent=n?t('关联 ','Reconnect ')+count(n):t('先核对目标，再另存副本。','Check a target to start.');
   $('tools').hidden=!queue.size&&!history.length;
   $('save').innerHTML=icon('download')+t('另存副本','Save copy');$('save').disabled=!n;
   $('pending').disabled=!n;$('undo').disabled=!history.length;
 }
 function render(){documentBar();list();pane();planBar();}
 function reset(){
   mode=-1;type='';page=0;pendingOnly=false;query='';exact='';$('search').value='';
 }
 function goList(){document.querySelector('.queue').scrollIntoView({block:'start'});}
 function goDetail(){
   if(matchMedia('(max-width:810px)').matches)$('focusPane').scrollIntoView({block:'start'});
 }
 function select(key,target){
   attempt(()=>{
     const next=new Map(queue);
     if(target)next.set(key,target);else next.delete(key);
     if(next.size)X.plan(book,prior?.book,next,current.flags.block.size);
     history.push(queue);if(history.length>30)history.shift();queue=next;
     if(modal.open)modal.close();
     if(!queue.size&&pendingOnly)reset();
     render();goDetail();
     toast(target?t('已加入修补选择','Added to copy plan'):t('已移除','Removed'));
   });
 }
 function choose(key){
   const group=guesses.links.get(key),limit=5;
   let offset=0;
   show(t('选择现有书签','Choose an existing bookmark'),
     '<p>'+t('准备补回 ','Restore ')+code(group.name)+t('。只列出正文中范围明确、可以复用的文字书签。','. Only eligible text ranges in the main body are shown.')+'</p>'+
     (group.old?bookmark(group.old,prior.book,t('原来指向','Previously'),'before'):'')+
     '<input id="findMark" type="search" placeholder="'+t('按内容或书签名搜索','Target text or bookmark name')+'" aria-label="'+t('搜索目标','Find targets')+'">'+
     '<div id="choices"></div><div class="between" id="markPages"></div>');
   function fill(){
     const q=X.norm(set('findMark'));
     const choices=guesses.choices.filter(m=>!q||X.norm([m.name,m.text,m.snippet].join(' ')).includes(q));
     const total=Math.ceil(choices.length/limit);
     $('choices').innerHTML=choices.slice(offset*limit,offset*limit+limit).map(m=>
       '<button data-choose="'+m.index+'" type="button">'+
       '<span class="row wrap"><b>'+h(plain(m.text,69))+'</b><span class="hint">'+h(locationOf(m))+'</span></span>'+
       '<span>'+h(m.snippet)+'</span><span class="keys">'+h(plain(m.name,80))+'</span></button>').join('')||
       '<p class="hint">'+t('没有匹配的位置。','No matching ranges.')+'</p>';
     $('markPages').hidden=total<2;
     if(total>1){
       $('markPages').innerHTML=btn('prevMark',t('上一页','Previous'))+'<span class="hint">'+(offset+1)+' / '+total+'</span>'+btn('nextMark',t('下一页','Next'));
       $('prevMark').disabled=offset===0;$('nextMark').disabled=offset===total-1;
       for(const [id,move] of [['prevMark',-1],['nextMark',1]])bind(id,()=>{offset+=move;fill();$('findMark').scrollIntoView({block:'nearest'});});
     }
   }
   $('choices').onclick=e=>{
     const b=e.target.closest('button[data-choose]');
     if(b)select(key,book.marks[+b.dataset.choose].key);
   };
   $('findMark').oninput=()=>{offset=0;fill();};fill();$('findMark').focus();
 }
 function report(){
   show(t('导出检查清单','Export checklist'),
     '<p>'+t('导出全部检查结果，包括筛选隐藏的项目和结构提示。清单不包含文件名。','Export all references and structural notes, including items hidden by filters. File names are omitted.')+'</p>'+
     '<label class="agree"><input id="include" type="checkbox"><span>'+t('附上正文片段、书签名、已存文字和当前目标','Include snippets, bookmark names, stored values and targets')+'</span></label>'+
     '<p class="hint">'+t('默认只写位置、类型、检查结果、建议和所选目标的位置。正文与书签名可能含有个人信息，请核对后分享。','By default only locations, types, findings, guidance and selected target locations are included. Review private content before sharing.')+'</p>',
     btn('csv',icon('download')+t('下载 CSV','Download CSV'),'primary'));
   bind('csv',()=>{
     const full=$('include').checked;
     const header=t(['位置','类型','检查','建议','已选位置'],['Location','Type','Finding','Advice','Chosen location']);
     if(full)header.push(...t(['书签','正文片段','已存结果','当前目标','所选书签'],['Bookmark','Context','Stored result','Current target','Chosen bookmark']));
     const rows=[header];
     for(const f of book.refs){
       const chosen=guesses.byName.get(queue.get(f.key));
       const row=[place(f),f.kind,detail(f.reason),detail(f.reason,true),chosen?locationOf(chosen):''];
       if(full)row.push(f.name,f.snippet,f.stored,f.target?.snippet||'',chosen?.name||'');
       rows.push(row);
     }
     for(const it of book.issues){
       const row=[place(it),'XML',L.warn(it.reason),t('在 Word 中检查域代码或书签范围。','Inspect the field code or bookmark range in Word.'),''];
       if(full)row.push('',it.snippet,'','','');
       rows.push(row);
     }
     download('CampusKit-references.csv',X.csv(rows),'text/csv;charset=utf-8');modal.close();
   });
 }
 function save(){
   attempt(()=>{
     const ops=X.plan(book,prior?.book,queue,current.flags.block.size);
     show(t('另存修补副本','Save a repaired copy'),
       '<p>'+t('在当前稿中补回 ','Restore ')+bookmarks(ops.length)+t('，涉及 ','. This affects ')+count(selectedRefs())+t('。请核对每一个目标。','. Check every destination.')+'</p>'+
       '<div id="verifyList">'+ops.map(op=>'<div class="reviewRow"><div class="between wrap">'+code(op.name)+
        '<span class="hint">'+count(op.count)+'</span></div><div class="row">'+glyph('right')+
        '<b>'+h(plain(op.target.text,85))+'</b></div><p>'+h(op.target.snippet)+'</p><small>'+h(locationOf(op.target))+
        ' · '+h(op.target.name)+'</small></div>').join('')+'</div>'+
       '<div class="warning">'+t('只新增书签，不重算编号或页码。请用 Word 打开副本，更新域后核对。副本仍含原文档中的属性、批注及外链等内容。','Adds bookmarks only. Refresh numbers and page references in Word and verify the copy. It retains original metadata, comments and links.')+'</div>'+
       '<label class="agree"><input id="agree" type="checkbox"><span>'+t('我已核对目标，并会保留原件。','I checked the targets and will keep the original.')+'</span></label>',
       btn('revise',t('返回修改','Back'))+btn('confirm',icon('download')+t('下载 DOCX','Download DOCX'),'primary'));
     bind('revise',()=>modal.close());
     bind('confirm',()=>attempt(()=>{
       if(!$('agree').checked)bad('confirm');
       task(t('写入书签并重新打开核对','Adding and verifying bookmarks'),async progress=>{
         const {doc,after}=await W.copy(current,prior,queue,progress);
         const filename=demo?'CampusKit-bridge-repaired.docx':'CampusKit-repaired-copy.docx';
         download(filename,doc,W.MIME);
         busy.close();
         show(t('已生成副本','Copy generated'),
           '<div class="note"><b>'+h(filename)+'</b><p>'+t('重新检查后，仍找不到目标的引用数为 ', 'Still missing after rechecking · ')+after.counts[0]+
             t('，仍需核对的有 ','. To review · ')+after.counts[1]+t('。','.')+'</p></div>'+
           '<p>'+t('页面仍显示原稿。请在下载的副本中更新域并另存，然后再次打开副本检查。','The page still shows the original. Refresh fields in the downloaded copy, save and check it again.')+'</p>'+
           instructions(),btn('done',t('知道了','Done'),'primary'));
         bind('done',()=>modal.close());
       });
     }));
   });
 }
 function instructions(){
   return '<ol class="steps">'+
    '<li>'+t('用 Word 打开副本，右键单击引用，选择「更新域」。Windows 版可点入正文，按 Ctrl+A 后按 F9。','Open the copy in Word. Right-click a reference and choose Update Field. In Word for Windows, click in the body, then press Ctrl+A and F9.')+'</li>'+
    '<li>'+t('表格、页眉、页脚、脚注或文本框请分别核对，必要时在各处单独更新。目录有变化时更新整个目录。','Check tables, headers, footers, notes and text boxes separately and update fields in each as needed. Update the whole contents table if it changed.')+'</li>'+
    '<li>'+t('如果目标已删除，先找到正确题注或标题，再用「插入 → 交叉引用」重建。手打的编号需要自行改正。','If a target was deleted, locate the correct caption or heading and use Insert → Cross-reference. Correct hand-typed numbers separately.')+'</li>'+
    '<li>'+t('点开文内链接，看是否到了预期内容。保存后再检查，最后核对导出的 PDF。','Follow internal links to the intended text. Save, recheck the document and review the final PDF.')+'</li></ol>'+
    '<a target="_blank" rel="noopener noreferrer" href="https://support.microsoft.com/'+t('zh-cn','en-us')+'/word/update-fields">'+t('Microsoft 更新域说明','Microsoft guide to updating fields')+' ↗</a>';
 }
 function steps(){
   show(t('在 Word 中核对','Verify in Word'),instructions(),btn('done',t('知道了','Done'),'primary'));
   bind('done',()=>modal.close());
 }
 function coverage(){
   const s=book.stories;
   const flags=[...current.flags.block];
   show(t('本次检查范围','Coverage'),
     '<div class="note"><b>'+t('已读内容','Scanned')+'</b><p>'+
      [say(s.length,'个文本区域','text area'),say(book.paras,'段','paragraph'),say(book.fields,'个域','field'),bookmarks(book.marks.length)].join(' · ')+'</p></div>'+
     '<p>'+t('读取正文、表格、已引用的页眉页脚、脚注、尾注及可解析的文本框。段落编号按每个区域的 XML 顺序，含空段和表格单元格，不是页码。','Reads the body, tables, linked headers and footers, footnotes, endnotes and supported text boxes. Paragraphs follow XML order in each area, including empty paragraphs and table cells.')+'</p>'+
     '<p>'+t('检查 REF、PAGEREF、NOTEREF、文内链接和常见中英文报错。目录的一行可能同时有文内链接和页码域，分别计数。','Checks REF, PAGEREF, NOTEREF, local links and common Chinese or English error text. A contents entry may have both a link and a page field. Each is counted.')+'</p>'+
     '<p class="hint">'+t('不计算页码、公式、题注序号，不访问外部链接。普通文字中的图号、参考文献插件和批注不在范围内。对修订采用保留插入、忽略删除的读法。','No layout, formula or sequence evaluation. External links are never opened. Manually typed labels, bibliography add-ins and comments are not checked. Insertions are read and deletions skipped.')+'</p>'+
     (flags.length?'<p class="warning">'+t('只读原因包括 ','Read-only due to ')+h(flags.map(L.flag).join(t('、',', ')))+'</p>':'')+
     (book.issues.length?'<h3>'+t('结构提示','Structural notes')+'</h3><div id="issues">'+book.issues.slice(0,50).map(it=>
       '<div class="reviewRow"><b>'+h(L.warn(it.reason))+'</b> · '+h(place(it))+'<p>'+h(it.snippet)+'</p></div>').join('')+
       '</div><p class="hint">'+t('最多展示 50 条，完整结果见 CSV。','Up to 50 shown. See CSV for all notes.')+'</p>':''),
     btn('done',t('关闭','Close'),'primary'));
   bind('done',()=>modal.close());
 }
 function help(){
   show(t('从一处错误开始','Try a missing reference'),
     '<p>'+t('示例里加入了一张尺寸表。正文仍写「表 1」，原来记录首次弯曲读数的表格已经变成了「表 2」。对照两版的题注，看看为什么不能只凭编号选择。','The new dimensions table displaced the first-bend table. The text still says “Table 1”, yet the original target is now Table 2. Compare the captions before choosing.')+'</p>'+
     '<p>'+t('选择一处找不到书签的引用。核对旧稿和候选目标里标出的范围，选用此处，或自己在当前稿中选择。候选来自题注或标题文字的对照，可能重名或同名异义。','Pick a missing bookmark and compare the highlighted ranges. Use the suggestion or find a bookmark manually. Matching words can still have different meanings.')+'</p>'+
     '<p>'+t('另存副本只会把缺失的书签名加到一个已有文字范围。所有使用该名称的引用都会受到影响。仅支持部分书签，无法补回的请在 Word 中处理。','A copy adds the missing name to an existing text range. Every reference to that name is affected. Some bookmarks require a manual fix in Word.')+'</p>'+
     '<p class="note">'+t('这里只读文件里保存的内容，编号可能过期。请在 Word 中更新域，逐项核对后再交稿。','This check reads the stored results. Refresh fields in Word and verify the numbers before submitting.')+'</p>'+
     '<p class="hint">'+t('参考文献用的是 LaTeX 和 BibTeX？试试','Working in LaTeX and BibTeX? Try ')+
       '<a href="'+Kit.toolLink('cite',english())+'" target="_blank" rel="noopener">'+t('引文核对','Citation Check')+' ↗</a></p>',
      btn('sample',t('重新载入示例','Reload demo'),'link')+btn('done',t('明白了','Done'),'primary'));
   bind('done',()=>modal.close());bind('sample',()=>sample());
 }
 bind('help',help);bind('open',()=>open(false));bind('report',report);bind('compare',()=>open(true));
 bind('scope',coverage);bind('steps',steps);bind('save',save);bind('close',()=>modal.close());
 bind('forget',()=>{
   const remove=()=>{
     prior=null;beforeName='';guesses=X.proposal(book,null);queue=new Map();history=[];
     if(pendingOnly)reset();
     if(modal.open)modal.close();render();
   };
   if(!history.length&&!queue.size){remove();return;}
   show(t('移除旧稿','Remove older draft'),
     '<p>'+t('移除后会清空修补选择，当前文档不受影响。','Removing it clears choices. The current document stays open.')+'</p>',
     btn('dropOld',t('移除旧稿','Remove'),'soft'));
   bind('dropOld',remove);
 });
 bind('language',()=>{L.change();if(!current)return;if(demo)sample(true);else render();});
 $('metrics').onclick=e=>{
   const b=e.target.closest('[data-level]');if(!b)return;
   const v=+b.dataset.level,clear=mode===v;
   reset();mode=clear?-1:v;render();
   if(matchMedia('(max-width:810px)').matches)goList();
 };
 $('items').onclick=e=>{
   const b=e.target.closest('button[data-row]');if(!b)return;
   selected=+b.dataset.row;
   for(const x of $('items').querySelectorAll('[data-row]'))press(x,x===b);
   pane();goDetail();
 };
 bind('all',()=>{reset();render();});
 bind('undo',()=>{
   if(!history.length)return;
   queue=history.pop();if(pendingOnly&&!queue.size)reset();
   render();
 });
 bind('pending',()=>{reset();pendingOnly=true;render();goList();});
 $('search').oninput=()=>{exact='';query=set('search');page=0;list();pane();};
 $('types').onchange=()=>{type=set('types');page=0;list();pane();};
 for(const [id,k] of [['open','upload'],['report','download']])$(id).insertAdjacentHTML('afterbegin',icon(k));
 $('close').innerHTML=icon('close',20);
 sample();
})();
