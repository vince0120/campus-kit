'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit,W=NotebookWords,{t,english,message}=W;
 const S=NotesSheet,M=NotePair,O=NoteOutput;
 const m=$('modal'),busy=$('working');
 let src,state,map=[],focus=0,results=[],page=0,dirty=false,readerUrl='',previewUrl='';
 let gen=0,frameId=0,job=null,queueId=0;
 const PAGE=40,delivery=()=>S.included(state);
 const slide=()=>src.slides[focus],current=()=>state.items[focus];
 const sample=()=>src.kind==='sample';
 const selected=i=>state.items[i].include;
 const issue=i=>M.reason(src.info,map,i);
 const fallback=s=>s.title||t('第 '+s.num+' 张','Slide '+s.num);
 const altered=(s,i)=>s.note!==state.items[i].note;
 const field=(id,html)=>{const node=$(id);node.innerHTML=html;node.hidden=!html;};
 const opt=(items,value)=>items.map(([v,k])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+k+'</option>').join('');
 const require=(ok,code)=>{if(!ok)throw Error(code);};
 function clear(){
   $('warning').hidden=$('notice').hidden=true;
 }
 function warn(e){
   const node=$(m.open?'warning':'notice');
   node.textContent=message(e);node.hidden=false;node.scrollIntoView({block:'nearest'});
 }
 function safe(fn){
   return async(...args)=>{
     clear();
     try{await fn(...args);}catch(e){if(e.name!=='AbortError')warn(e);}
   };
 }
 function dialog(title,body,wide=false){
   gen++;clear();
   m.classList.toggle('wide',wide);
   $('heading').textContent=title;$('body').innerHTML=body;
   if(!m.open)m.showModal();
   m.scrollTop=0;$('close').focus();
 }
 function close(printing=false){
   gen++;clear();m.close();$('body').replaceChildren();m.classList.remove('wide');
   if(previewUrl)URL.revokeObjectURL(previewUrl);
   previewUrl='';
   if(!printing)O.release();
 }
 $('close').onclick=()=>close();
 m.oncancel=e=>{e.preventDefault();close();};
 function tick(label,n,count){
   $('activity').textContent=label+(count>1?'  '+n+' / '+count:'');
   $('progress').max=count||1;$('progress').value=n||0;
 }
 async function run(label,fn){
   if(job)return;
   job=new AbortController();
   try{
     tick(label,0,1);busy.showModal();
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     job.signal.throwIfAborted();
     return await fn(tick,job.signal);
   }finally{job=null;busy.close();}
 }
 $('cancel').onclick=()=>job?.abort();
 busy.oncancel=e=>{e.preventDefault();job?.abort();};
 function saved(){
   $('saving').textContent=dirty?t('当前修改仅在本页，离开前记得存草稿。','Edits live on this page. Save a draft before leaving.'):'';
 }
 function pending(){
   dirty=true;saved();
 }
 function refresh(){
   const choose=delivery(),slides=src.slides;
   const hidden=slides.filter(x=>x.hidden).length;
   const n=state.items.filter(x=>x.note.trim()).length;
   const stars=state.items.filter(x=>x.star).length;
   const need=slides.filter((_,i)=>issue(i)).length;
   $('label').textContent=state.title.trim()||t('课件讲义','Lecture handout');
   $('demo').hidden=!sample();
   $('counts').textContent=[
     t('已选 '+choose.length+' / '+slides.length+' 张',choose.length+' / '+slides.length+' included'),
     t(n+' 张有备注',n+' with speaker notes'),t(hidden+' 张隐藏',hidden+' hidden')
   ].join(' · ');
   $('per').value=state.per;$('content').value=state.content;
   $('selection').textContent=state.paper+' · '+(state.mode==='image'?t('课件图','Slide images'):t('课件文字','Slide text'))+
    ' · '+(state.content==='blank'?t('留白','Writing space'):state.lines+t(' 条书写线',' writing lines'));
   $('md').disabled=false;
   $('search').placeholder=t('搜课件或笔记','Find text');
   $('filter').innerHTML=opt([
     ['all',t('全部','All')+' '+slides.length],['in',t('已选','Included')+' '+choose.length],
     ['note',t('有备注','Notes')+' '+n],['memo',t('有笔记','My notes')+' '+state.items.filter(x=>x.memo.trim()).length],
     ['pending',t('核对','Review')+' '+need],['hidden',t('隐藏','Hidden')+' '+hidden],['star',t('星标','Starred')+' '+stars]
   ],$('filter').value);
   const notes=[],left=O.pending(src,state,map);
   if(src.info?.sparse&&left.length){
     notes.push('<strong id="sparse">'+t('两份文件只有 '+src.info.anchors+' 处明确的文字对应。请先核实是否为同一讲，扫描件也可能没有文字。','Only '+src.info.anchors+' strong text matches across both files. Check that the lecture is the same. Scans may lack text.')+
       '</strong> <button id="swapPdf" class="link">'+t('换一份 PDF','Replace PDF')+'</button>');
   }
   if(left.length)notes.push('<button id="verify" class="link">'+t(left.length+' 张待核对 →',left.length+' to review →')+'</button>'+
     t('文字很少或相似时，请先看图再确认。','Check the image when text is sparse or repeated.'));
   if(src.kind==='ppt'&&!src.pdf)notes.push(t('已提取文字和讲者备注。要带上原图，请加一份同课件的逐页 PDF。','Text and speaker notes loaded. To include images, add a PDF with one slide per page.')+
     ' <button id="addPdf" class="link">'+t('加 PDF','Add PDF')+'</button>');
   if(src.info){
     const free=src.info.m-map.filter(x=>x.j>=0).length;
     notes.push(t('PDF 共 '+src.info.m+' 页，有 '+free+' 页未分配。',src.info.m+' PDF pages, '+free+' unassigned.')+
       ' <button id="manage" class="link">'+t('配页概览','Page mapping')+'</button>');
   }
   if(src.orphans||slides.some(x=>x.broken||x.ignored||x.alternatives))notes.push(
     '<button id="limits" class="link">'+t('部分备注有兼容分支、附加对象或失效引用，点此核对。','Review notes with compatibility markup, extra objects or broken references.')+'</button>');
   field('alerts',notes.join('<br>'));
   if($('verify'))$('verify').onclick=()=>{resetFilter();$('filter').value='pending';move(left[0],true);};
   if($('addPdf'))$('addPdf').onclick=addPdf;
   if($('swapPdf'))$('swapPdf').onclick=addPdf;
   if($('manage'))$('manage').onclick=manage;
   if($('limits'))$('limits').onclick=limits;
   $('footnote').innerHTML=t('默认不选隐藏页。图版使用逐页 PDF 的可见画面，文字版略去图形和原始排版。导出前请检查备注和配页。','Hidden slides start unchecked. Images come from a separate PDF. Text mode omits artwork and layout. Check the notes and page matches before sharing.')+
     ' <a target="_blank" rel="noopener noreferrer" href="'+Kit.toolLink('handout',english())+'">'+t('只需把 PDF 拼版打印？','Printing PDF handouts only?')+' ↗</a>';
   saved();
 }
 function filter(){
   const mode=$('filter').value,q=$('search').value.trim().normalize('NFKC').toLowerCase();
   return src.slides.flatMap((s,i)=>{
     const it=state.items[i];
     if(mode==='in'&&!it.include||mode==='note'&&!it.note.trim()||mode==='memo'&&!it.memo.trim()||
         mode==='pending'&&!issue(i)||mode==='hidden'&&!s.hidden||mode==='star'&&!it.star)return [];
     if(q&&!([s.title,s.text,it.note,it.memo].some(x=>x.normalize('NFKC').toLowerCase().includes(q))||q===String(i+1)))return [];
     return [i];
   });
 }
 function arrows(){
   $('prev').disabled=!results.some(i=>i<focus);$('next').disabled=!results.some(i=>i>focus);
 }
 function list(follow=false){
   results=filter();
   const idx=results.indexOf(focus);
   if(follow&&idx>=0)page=Math.floor(idx/PAGE);
   const max=Math.max(0,Math.ceil(results.length/PAGE)-1);page=Math.max(0,Math.min(page,max));
   const block=results.slice(page*PAGE,(page+1)*PAGE);
   $('list').innerHTML=block.map(i=>{
     const s=src.slides[i],it=state.items[i],note=it.note.trim(),tags=[];
     if(s.hidden)tags.push(t('隐藏页','Hidden'));
     if(issue(i))tags.push(t('待核对','Check'));
     if(it.memo.trim())tags.push(t('有笔记','My notes'));
     if(!tags.length)tags.push(note?t('有备注','Speaker notes'):t('无备注','No notes'));
     return '<button data-slide="'+i+'"'+(i===focus?' aria-current="true"':'')+'>'+
      '<b class="num'+(it.include?' yes':'')+'">'+s.num+'</b>'+
      '<span class="clip"><strong dir="auto">'+h(s.hidden&&!it.include&&i!==focus?t('隐藏内容','Hidden content'):fallback(s))+'</strong><small'+(s.hidden||issue(i)?' class="orange"':'')+'>'+
      tags.join(' · ')+'</small></span><span class="status">'+(it.star?'★':it.include?'✓':'')+'</span></button>';
   }).join('')||'<p class="hint">'+t('暂无符合的课件','No matching slides')+'</p>';
   $('hits').textContent=page*PAGE+1+'–'+(page*PAGE+block.length)+' / '+results.length;
   $('paging').hidden=max===0;$('prevSet').disabled=!page;$('nextSet').disabled=page===max;
   const target=$('list').querySelector('[aria-current]');
   if(follow&&target){
     const box=$('list'),r=target.getBoundingClientRect(),b=box.getBoundingClientRect();
     if(r.top<b.top||r.bottom>b.bottom)box.scrollTop+=r.top-b.top-(b.height-r.height)/2;
   }
   arrows();
 }
 function resetFilter(){$('search').value='';$('filter').value='all';page=0;}
 function details(){
   const it=current(),s=slide();
   $('star').textContent=it.star?'★':'☆';$('star').setAttribute('aria-pressed',it.star);
   $('include').checked=it.include;
   $('position').textContent=(focus+1)+' / '+src.slides.length;
   $('reset').disabled=!altered(s,focus);
   $('note').placeholder=t('这张没有讲者备注，可以补充文字。','No speaker notes yet. Add text here.');
   $('memo').placeholder=t('写下关键问题、例子或没听懂的地方…','Add a question or example…');
   $('speaker').classList.toggle('mutedBox',!S.noteOn(state));
   $('personal').classList.toggle('mutedBox',!S.memoOn(state));
   const tips=[];
   if(s.hidden)tips.push(t('这是隐藏页，检查内容后再选入讲义。','Hidden slide. Review it before including it.'));
   if(s.broken)tips.push(t('备注引用异常，未自动提取。','A broken notes link was skipped.'));
   if(s.ignored)tips.push(t('备注页上的额外对象、公式或隐藏文字未转入。','Additional objects, equations or hidden text on the notes page were skipped.'));
   if(s.alternatives)tips.push(t('此页有多个兼容版本，已选取一份正文。请与原件核对。','One compatibility branch was used. Check the original notes.'));
   if(issue(focus)&&state.mode==='image')tips.push(W.reason(issue(focus))+t('，请点「核对配页」。','. Use Review match.'));
   field('status',tips.join('<br>'));
   $('noteLimit').textContent=it.note.length>150||it.memo.length>150?t('较长的内容会拆成续行，请预览。','Long text may continue in another row. Check the preview.'):'';
   $('basis').textContent=state.mode==='image'&&src.info&&map[focus].j>=0?'PDF '+(map[focus].j+1)+(issue(focus)?t(' · 待核对',' · Check'):map[focus].manual?t(' · 手选',' · Manual'):t(' · 文字匹配',' · Text match')):
     sample()&&state.mode==='image'?t('示例图','Sample'):src.kind==='pdf'?'PDF '+s.num:t('课件文字','Slide text');
   $('pair').hidden=src.kind!=='ppt';
   $('pair').textContent=src.info?t('核对配页','Review match'):t('加 PDF 配图','Add PDF');
   $('pair').onclick=src.info?()=>pair(focus):addPdf;
 }
 function draw(){
   const s=slide(),node=$('stage'),id=++frameId;
   if(readerUrl)URL.revokeObjectURL(readerUrl);
   readerUrl='';node.replaceChildren();
   const raw=s.text||t('这页没有可提取文字。','This slide has no extractable text.');
   $('original').textContent=raw;
   $('transcript').open=false;
   $('transcript').hidden=src.kind==='pdf'||state.mode==='text';
   if(state.mode==='image'&&sample()){
     const canvas=NotesExample.draw(document.createElement('canvas'),s,src.en);
     canvas.setAttribute('aria-label',fallback(s));node.append(canvas);return;
   }
   const j=src.kind==='pdf'?focus:map[focus]?.j??-1;
   if(state.mode==='text'||!src.pdf||j<0){
     const txt=document.createElement('div');txt.className='plain';txt.dir='auto';txt.textContent=raw;
     node.append(txt);return;
   }
   node.textContent=t('读取页面…','Rendering…');
   SlidePages.picture(src.pdf,j).then(img=>{
     if(id!==frameId)return;
     const pic=document.createElement('img');pic.alt='PDF '+(j+1);
     pic.src=readerUrl=URL.createObjectURL(img.file);node.replaceChildren(pic);
   }).catch(()=>{if(id===frameId)node.textContent=message(Error('image'));});
 }
 function redraw(){
   clearTimeout(queueId);refresh();list(true);details();
   $('note').value=current().note;$('memo').value=current().memo;draw();
 }
 function move(i,scroll=false){
   if(!src.slides[i])return;
   focus=i;redraw();
   if(scroll&&matchMedia('(max-width:760px)').matches)$('desk').scrollIntoView({block:'start'});
 }
 function step(d){move(d>0?results.find(i=>i>focus):results.findLast(i=>i<focus));}
 function edit(){
   const it=current();
   it.note=$('note').value;it.memo=$('memo').value;
   pending();
   $('reset').disabled=!altered(slide(),focus);
   clearTimeout(queueId);queueId=setTimeout(()=>{refresh();list();details();},190);
 }
 function change(){
   pending();refresh();list();details();
 }
 function load(source){
   const prev=src;
   src=source;focus=Math.max(0,src.slides.findIndex(s=>!s.hidden));dirty=false;
   state=S.initial(src.slides,src.hasImages?'image':'text');
   if(sample()){
     state.title=src.label;
     src.slides.forEach((s,i)=>state.items[i].memo=s.memo);
   }
   map=src.info?M.mapping(src.info):[];
   resetFilter();close();redraw();window.scrollTo(0,0);
   if(prev&&prev.pdf!==src.pdf)O.dispose(prev).catch(()=>{});
 }
 $('note').oninput=$('memo').oninput=edit;
 $('star').onclick=()=>{current().star=!current().star;change();};
 $('include').onchange=()=>{current().include=$('include').checked;change();};
 $('reset').onclick=()=>{
   dialog(t('恢复讲者备注','Restore speaker notes'),
     '<p>'+t('用原备注替换这张的讲者备注。我的笔记会保留。','Replace the speaker notes on this slide with the original text. Your personal notes stay intact.')+'</p>'+
     '<button id="yesReset" class="primary">'+t('恢复这一张','Restore this slide')+'</button>');
   $('yesReset').onclick=()=>{current().note=slide().note;close();pending();redraw();};
 };
 $('per').onchange=()=>{state.per=+$('per').value;change();};
 $('content').onchange=()=>{state.content=$('content').value;change();};
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
 $('prevSet').onclick=()=>{page--;list();$('list').scrollTop=0;};
 $('nextSet').onclick=()=>{page++;list();$('list').scrollTop=0;};
 $('list').onclick=e=>{
   const btn=e.target.closest('[data-slide]');if(btn)move(+btn.dataset.slide,true);
 };
 $('filter').onchange=$('search').oninput=()=>{page=0;list();$('list').scrollTop=0;};
 $('jump').onclick=()=>$('queue').scrollIntoView({block:'start'});
 $('language').onclick=()=>{
   W.change();
   if(sample()&&!dirty){
     const i=focus;load(NotesExample.build(english()));move(i);
   }else redraw();
 };
 addEventListener('keydown',e=>{
   if(m.open||busy.open||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('textarea,input,select'))return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
 });
 const replacement=()=>dirty?'<label class="error"><input id="allow" type="checkbox"> '+t('确认替换本页未保存的修改。','Replace unsaved edits on this page.')+'</label>':'';
 function allowed(){require(!$('allow')||$('allow').checked,'replace');}
 const pdfField=()=>'<label class="field">'+t('逐页 PDF · 获得原图','PDF · one image per page')+
   '<input type="file" id="pdf" accept=".pdf"></label>';
 $('open').onclick=()=>{
   dialog(t('打开课件','Open slides'),
     '<div class="entry"><label class="field">'+t('PPTX · 提取文字和讲者备注','PPTX · slide text and speaker notes')+
      '<input type="file" id="ppt" accept=".pptx"></label>'+
     '<p class="hint">'+t('限 300 张、320 MiB，可单独做成文字版讲义。','Up to 300 slides and 320 MiB. A PPTX alone produces a text handout.')+'</p></div>'+
     '<div class="entry">'+pdfField()+
     '<p class="hint">'+t('可选同课件的 PDF 配图，也能只放 PDF 再手写笔记。每页一张，最多 320 页、100 MiB。请勿使用已拼版或带备注的 PDF。','Pair the PPTX with its PDF or annotate a PDF alone. Up to 320 pages and 100 MiB. Use one slide per page without notes.')+'</p></div>'+
     '<p class="hint">'+t('文件留在本机。两份一起打开时按文字尝试对应，重复或无文字的页需要核对。','Files stay on this device. Pairing uses text. Check repeated or image-only pages.')+'</p>'+
     replacement()+'<button id="read" class="primary">'+t('打开所选文件','Open selected files')+'</button>');
   $('read').onclick=safe(async()=>{
     allowed();
     const ppt=$('ppt').files[0],pdf=$('pdf').files[0];
     require(ppt||pdf,'file');
     const source=await run(t('读取课件','Reading slides'),async(tick,signal)=>{
       const x=await O.open(ppt,pdf,tick,signal);
       if(signal.aborted){await O.dispose(x);signal.throwIfAborted();}
       return x;
     });
     if(source)load(source);
   });
 };
 function addPdf(){
   dialog(t('添加逐页 PDF','Attach a PDF'),pdfField()+
    '<p>'+t('请从同一份 PPTX 导出普通 PDF。每页一张幻灯片。添加后保留文字和笔记，重新计算配页。','Choose a PDF exported from the same presentation, one slide per page. Text and notes stay in place. Page matching will start over.')+'</p>'+
    '<button class="primary" id="attach">'+t('添加并配页','Attach and match')+'</button>');
   $('attach').onclick=safe(async()=>{
     const file=$('pdf').files[0];require(file,'file');
     const next=await run('PDF',async(tick,signal)=>{
       const x=await O.withPdf(src,file,tick,signal);
       if(signal.aborted){await O.dispose(x);signal.throwIfAborted();}
       return x;
     });
     if(!next)return;
     const prev=src;src=next;map=M.mapping(src.info);state.mode='image';
     close();pending();redraw();await O.dispose(prev);
   });
 }
 function limits(){
   const suffix=src.orphans?t('另有 '+src.orphans+' 份没有关联到课件的备注，已忽略。',src.orphans+' unlinked notes parts were skipped.'):'';
   dialog(t('备注范围','Notes coverage'),
     '<p>'+t('只读取备注页的可见正文。附加文本框、页眉页脚、图片、公式及批注不转入。兼容版本取一个正文分支，建议对照原文件。','Only visible body placeholders are read. Extra text boxes, headers, footers, pictures, equations and comments are excluded. One markup compatibility branch is used when available. Check it against the original.')+suffix+'</p>'+
     '<div class="pills">'+src.slides.flatMap((s,i)=>s.ignored||s.alternatives||s.broken?
      ['<button data-fix="'+i+'">'+s.num+'</button>']:[]).join('')+'</div>');
   $('body').querySelectorAll('[data-fix]').forEach(b=>b.onclick=()=>{close();move(+b.dataset.fix,true);});
 }
 function manage(){
   const free=new Set(Array.from({length:src.info.m},(_,i)=>i+1));
   const proposal=M.ordered(src.slides,src.info,map);
   for(const x of map)free.delete(x.j+1);
   const rows=map.map((x,i)=>'<button class="mapping'+(issue(i)?' pending':'')+'" data-match="'+i+'"><b>'+ (i+1)+
     (src.slides[i].hidden?' ('+t('隐藏','hidden')+')':'')+' → '+(x.j>=0?'PDF '+(x.j+1):'—')+'</b><span>'+
     (issue(i)?W.reason(issue(i)):x.j<0?t('仅文字','Text only'):x.manual?t('已手选','Manual'):t('文字匹配','Matched'))+'</span></button>');
   dialog(t('配页概览','Page mapping'),
     '<p class="hint">'+t('左边是原幻灯片序号，右边是 PDF 页码。点任一行查看或改配。隐藏页也参与匹配，但默认不进讲义。','Slide number on the left, PDF page on the right. Select a row to review. Hidden slides participate in matching and start unchecked.')+'</p>'+
     '<div class="actions"><button id="replacePdf">'+t('换一份 PDF','Replace PDF')+'</button><button id="startAgain">'+t('重算配页','Reset matches')+'</button>'+
       (proposal?'<button class="soft" id="order">'+t('按页序补齐','Complete by order')+'</button>':'')+'</div>'+
     (free.size?'<p class="hint">'+t('未用 PDF 页 ','Unused PDF pages ')+[...free].join(', ')+'</p>':'')+
     '<div class="mappingRows">'+rows.join('')+'</div>');
   $('startAgain').onclick=()=>{
     dialog(t('重算配页','Reset matches'),
       '<p>'+t('这会撤销所有手动配页。讲者备注和个人笔记将保留。','This removes all manual matches. Speaker notes and your notes stay unchanged.')+'</p>'+
       '<button class="primary" id="resetMap">'+t('确认重算','Reset matches')+'</button>');
     $('resetMap').onclick=()=>{map=M.mapping(src.info);close();change();draw();};
   };
   $('replacePdf').onclick=addPdf;
   if(proposal)$('order').onclick=()=>{
     dialog(t('按页序补齐','Complete by order'),
      '<p>'+t('页数相符，已确认的配图也与顺序一致。以下页只有在两份文件顺序完全相同的情况下才能按序使用。','The page counts and resolved pairs agree. Use this list only if you know that both files are in the same order.')+'</p>'+
      '<p class="hint">'+proposal.rows.map(([i,j])=>(i+1)+' → PDF '+(j+1)).join(', ')+'</p>'+
      '<label class="error"><input type="checkbox" id="acceptOrder"> '+
      (proposal.full?t('我确认 PDF 保留全部幻灯片的顺序，包括隐藏页。','My PDF has every slide in order, including hidden slides.'):
        t('我确认 PDF 顺序不变，只省略了隐藏页。','My PDF is in order, with only hidden slides removed.'))+'</label>'+
      '<button class="primary" id="orderNow">'+t('使用这些页码','Use these page numbers')+'</button>');
     $('orderNow').onclick=safe(()=>{
       require($('acceptOrder').checked,'confirm');
       map=proposal.map;close();pending();redraw();
     });
   };
   $('body').querySelectorAll('[data-match]').forEach(b=>b.onclick=()=>{move(+b.dataset.match);pair(focus);});
 }
 function pair(i){
   const info=src.info,s=src.slides[i],j=map[i].j;
   const best=M.choices(info,i,4);
   const more=Array.from({length:info.m},(_,k)=>[k,'PDF '+(k+1)]);
   // If no text or position connects the two pages, start on an unassigned
   // page. Defaulting to i can silently point to another slide's suggestion
   // when the PDF skips a hidden slide. Confirmation is still required.
   const used=new Set(map.map(x=>x.j));
   const guess=Math.min(i,info.m-1);
   const free=used.has(guess)?more.find(([k])=>!used.has(k))?.[0]:guess;
   const num=j>=0?j:best[0]?.j??free??guess;
   dialog(t('核对配页','Review match')+' · '+(i+1),
    '<div class="entry"><b>'+h(fallback(s))+'</b><div class="raw" dir="auto">'+h(s.text||t('课件没有可提取的文字，请对照原件。','No slide text. Check the original presentation.'))+'</div></div>'+
    '<div class="between wrap"><div class="row"><button id="minus" aria-label="'+t('上一页','Previous page')+'">←</button>'+
    '<select id="page" aria-label="'+t('选择 PDF 页','Choose PDF page')+'">'+opt(more,num)+'</select>'+
    '<button id="plus" aria-label="'+t('下一页','Next page')+'">→</button></div><span class="hint" id="score"></span></div>'+
    '<div id="checkPic"></div>'+
    (best.length?'<div class="actions"><span class="hint">'+t('其他候选','Candidates')+'</span>'+
     best.map(({j})=>'<button data-page="'+j+'">'+(j+1)+'</button>').join('')+'</div>':'')+
    '<div class="error" id="occupied" hidden></div>'+
    '<div class="actions last"><button id="noPicture">'+t('这张只放文字','Use text only')+'</button>'+
    (O.pending(src,state,map).some(k=>k!==i)?'<button id="acceptNext">'+t('确认并看下一张','Accept & next')+'</button>':'')+
    '<button id="acceptPair" class="primary">'+t('确认配页','Use this page')+'</button></div>');
   const epoch=gen;let turn=0,owner=-1;
   async function show(k){
     if(epoch!==gen||k<0||k>=info.m)return;
     clear();
     const run=++turn;
     $('page').value=k;$('minus').disabled=k===0;$('plus').disabled=k===info.m-1;
     $('score').textContent=t('文字相似度 ','Text overlap ')+Math.round(info.scores[i][k]*100)+'%';
     $('checkPic').textContent=t('读取中…','Loading…');$('acceptPair').disabled=true;
     if($('acceptNext'))$('acceptNext').disabled=true;
     owner=map.findIndex(r=>r.j===k);
     const msg=owner<0||owner===i?'':'<label><input type="checkbox" id="replaceMap"> '+
      t('原第 '+(owner+1)+' 张正在使用这一页。允许改配，并让原位置重新核对。','Slide '+(owner+1)+' uses this page. Reassign it and flag the previous slide for review.')+'</label>';
     field('occupied',msg);
     if(previewUrl)URL.revokeObjectURL(previewUrl);
     previewUrl='';
     try{
       const pic=await SlidePages.picture(src.pdf,k,1000);
       if(epoch!==gen||turn!==run)return;
       const el=document.createElement('img');el.alt='PDF '+(k+1);
       el.src=previewUrl=URL.createObjectURL(pic.file);$('checkPic').replaceChildren(el);
       await el.decode();if(epoch===gen&&turn===run){
         $('acceptPair').disabled=false;
         if($('acceptNext'))$('acceptNext').disabled=false;
       }
     }catch{if(epoch===gen&&turn===run)$('checkPic').textContent=message(Error('image'));}
   }
   function choose(k){
     if(k>=0&&owner>=0&&owner!==i)require($('replaceMap')?.checked,'conflict');
     map=M.change(map,i,k,info.m);
     close();pending();redraw();
   }
   $('page').onchange=()=>show(+$('page').value);
   $('minus').onclick=()=>show(+$('page').value-1);$('plus').onclick=()=>show(+$('page').value+1);
   $('body').querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>show(+b.dataset.page));
   $('noPicture').onclick=safe(()=>choose(-1));$('acceptPair').onclick=safe(()=>choose(+$('page').value));
   if($('acceptNext'))$('acceptNext').onclick=safe(()=>{
     choose(+$('page').value);
     const left=O.pending(src,state,map),next=left.find(k=>k>i)??left[0];
     if(Number.isInteger(next)){move(next);pair(next);}
   });
   show(num);
 }
 $('layout').onclick=()=>{
   const images=src.hasImages,allowText=src.kind!=='pdf';
   dialog(t('讲义排版','Handout layout'),
    '<label class="field">'+t('讲义标题','Title')+'<input id="topic" maxlength="100" autocomplete="off" value="'+h(state.title)+'"></label>'+
    '<div class="pair"><label class="field">'+t('纸张','Paper')+'<select id="paperChoice">'+opt([['A4','A4'],['Letter','US Letter']],state.paper)+'</select></label>'+
    '<label class="field">'+t('手写横线','Writing lines')+'<select id="lines">'+opt([0,2,4].map(n=>[n,n]),state.lines)+'</select></label></div>'+
    '<label class="field">'+t('左栏','Left column')+'<select id="mode">'+
       opt([...(images?[['image',t('课件图','Slide image')]]:[]),...(allowText?[['text',t('课件文字','Slide text')]]:[])],state.mode)+'</select></label>'+
    '<p class="hint">'+t('横线按剩余空间添加。备注多时会另开续行，实际页数以打印预览为准。课件文字不含插图、公式排版和动画。','Writing lines use remaining space. Long notes continue in extra rows. Check final pagination in print preview. Text mode omits artwork, equation layout and animation.')+'</p>'+
    '<button id="apply" class="primary">'+t('应用设置','Apply layout')+'</button>');
   $('apply').onclick=safe(()=>{
     const next={...state,title:$('topic').value.trim(),lines:+$('lines').value,paper:$('paperChoice').value,mode:$('mode').value};
     S.dimensions(next,O.measure());state=next;close();pending();redraw();
   });
 };
 $('batch').onclick=()=>{
   dialog(t('批量选择','Select slides'),
     '<p class="hint">'+t('用以下条件替换当前选择。隐藏页不参与批量选择，需单独勾选。','Replace the selection below. Hidden slides are excluded from every batch. Include them one at a time.')+'</p>'+
     '<select id="pick" aria-label="'+t('选择条件','Selection')+'">'+opt([
       ['all',t('全部可见课件','All visible slides')],['note',t('有讲者备注','With speaker notes')],['memo',t('有我的笔记','With my notes')],
       ['star',t('已标星','Starred')],['filter',t('当前筛选结果','Current filter')],['range',t('自选序号','Slide numbers')]],'all')+'</select>'+
     '<label class="field" id="numbers" hidden>'+t('课件序号','Slide numbers')+'<input id="range" placeholder="1,3,6-9" autocomplete="off"></label>'+
     '<button class="primary" id="applyBatch">'+t('替换选择','Replace selection')+'</button>');
   $('pick').onchange=()=>$('numbers').hidden=$('pick').value!=='range';
   $('applyBatch').onclick=safe(()=>{
     const mode=$('pick').value,visible=new Set(filter()),nums=new Set();
     if(mode==='range'){
       for(const piece of $('range').value.trim().split(/[,，、]+/)){
         const hit=/^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(piece);
         require(hit,'range');const a=+hit[1],b=+(hit[2]||hit[1]);
         require(a>=1&&b>=a&&b<=src.slides.length,'range');
         for(let j=a;j<=b;j++)nums.add(j-1);
       }
     }
     const next=state.items.map((it,i)=>({
       ...it,include:!src.slides[i].hidden&&!!(mode==='all'||mode==='range'&&nums.has(i)||mode==='star'&&it.star||
         mode==='note'&&it.note.trim()||mode==='memo'&&it.memo.trim()||mode==='filter'&&visible.has(i))
     }));
     require(next.some(x=>x.include),'none');
     state.items=next;close();change();
   });
 };
 $('drafts').onclick=()=>{
   dialog(t('存取草稿','Drafts'),
    '<p>'+t('草稿记录修改过的备注、个人笔记、配页和排版，不打包原件。请妥善保管。恢复前先打开同一份课件，若用过 PDF 也请一并选中。隐藏页须重新勾选。','A draft includes edited notes, your writing, page matches and layout. Keep it private. Reopen the same files first, including the PDF if used. Hidden slides need a new opt-in.')+'</p>'+
    '<button class="primary" id="save">'+t('保存草稿','Save draft')+'</button><hr class="rule">'+
    replacement()+'<label class="field">'+t('打开 JSON 草稿','Open JSON draft')+'<input type="file" id="restore" accept=".json"></label>'+
    '<button id="example">'+t('恢复示例','Reset sample')+'</button>');
   $('save').onclick=safe(()=>{
     const data=S.serialize(src,state,map,focus);
     download('CampusKit-SlideNotes.json',data,'application/json');
     dirty=false;close();saved();toast(t('已生成草稿，请保留原件。','Draft ready. Keep the original files.'));
   });
   $('restore').onchange=safe(async e=>{
     const file=e.target.files[0],id=gen;e.target.value='';
     if(!file)return;
     allowed();require(file.size<=32000000,'size');
     const raw=await file.text();if(id!==gen||!m.open)return;
     const next=S.restore(raw,src,M);allowed();
     state=next.state;map=next.map;focus=next.focus;
     dirty=false;resetFilter();close();redraw();toast(t('已恢复，隐藏页默认不选。','Restored with hidden slides unchecked.'));
   });
   $('example').onclick=safe(()=>{allowed();load(NotesExample.build(english()));});
 };
 async function generate(kind){
   if(kind==='md'){
     download('CampusKit-SlideNotes.md',S.markdown(src.slides,state,english()),'text/markdown;charset=utf-8');
     toast(t('已导出文字，不含课件图。','Text exported without images.'));return;
   }
   const preview=kind==='preview';
   const result=await run(t('准备讲义','Preparing handout'),async(tick,signal)=>{
     const plan=await O.prepare(src,state,map,preview,tick,signal);
     if(preview)return plan;
     tick('Word',1,1);
     const blob=await HandoutWord.create(plan,signal);
     signal.throwIfAborted();
     return blob;
   });
   if(!result)return;
   if(preview)O.preview(result,dialog,close);
   else{
     download('CampusKit-SlideNotes.docx',result,result.type);
     toast(t('已生成 Word 讲义。原课件未修改。','Word handout ready. Your slides are unchanged.'));
   }
 }
 function output(kind){
   const ids=delivery(),hidden=ids.filter(i=>src.slides[i].hidden);
   require(ids.length,'none');
   if(kind!=='md'){
     const todo=O.pending(src,state,map);
     if(todo.length){
       dialog(t('还有课件图待核对','Check remaining page matches'),
         '<p>'+t('已选课件中有 '+todo.length+' 张配图待核对。可逐页确认，也可以把这次输出改为文字版。',
          todo.length+' selected slides need review. Check the matches or switch to text mode.')+'</p>'+
         '<div class="actions"><button id="plain">'+t('改用文字版','Use text mode')+'</button>'+
         '<button id="resolve" class="primary">'+t('去核对','Review')+'</button></div>');
       $('resolve').onclick=()=>{close();resetFilter();$('filter').value='pending';move(todo[0],true);pair(focus);};
       $('plain').onclick=safe(()=>{state.mode='text';close();pending();redraw();return output(kind);});return;
     }
   }
   if(!hidden.length&&!src.info&&kind!=='md')return generate(kind);
   const notes=ids.filter(i=>S.noteOn(state)&&state.items[i].note.trim()).length;
   const memos=ids.filter(i=>S.memoOn(state)&&state.items[i].memo.trim()).length;
   const images=kind==='md'||state.mode!=='image'?0:ids.filter(i=>O.visible(src,map,i)>=0).length;
   dialog(t('核对导出范围','Review output'),
     '<p>'+t('共 '+ids.length+' 张，配图 '+images+' 张。有讲者备注 '+notes+' 张，有个人笔记 '+memos+' 张。',
       ids.length+' slides, '+images+' pictures. Speaker notes on '+notes+', personal notes on '+memos+'.')+'</p>'+
     (kind==='md'?'<p class="hint">'+t('Markdown 仅含提取的课件文字和勾选的笔记，不附带图片。','Markdown includes slide text and selected notes without images.')+'</p>':'')+
     (src.info&&images?'<p class="hint">'+t('文字匹配也可能配错。请核对 PDF 是逐页课件，画面上没有不想分享的内容。','Text matches can be wrong. Verify the PDF is slide-only and contains no private annotations.')+'</p>':'')+
     (hidden.length?'<label class="error"><input type="checkbox" id="hiddenOK"> '+t('确认包含隐藏页 ','Include hidden slides ')+hidden.map(i=>i+1).join(', ')+'</label>':'')+
     '<button class="primary" id="go">'+t('继续','Continue')+'</button>');
   $('go').onclick=safe(()=>{require(!$('hiddenOK')||$('hiddenOK').checked,'confirm');close();return generate(kind);});
 }
 $('export').onclick=safe(()=>output('word'));$('md').onclick=safe(()=>output('md'));$('preview').onclick=safe(()=>output('preview'));
 $('help').onclick=()=>{
   dialog(t('随页笔记','Slide Notes'),
    '<p>'+t('选一份有备注的 PPTX，按演示顺序读取讲者备注和课件文字。隐藏页默认不选。只拿到 PDF 时，可以直接逐页写自己的笔记。','Open a PPTX to read speaker notes and slide text in presentation order. Hidden slides start unchecked. A PDF alone lets you write your own notes.')+'</p>'+
    '<p>'+t('要带上课件图，另存一份逐页 PDF 一起打开。文字相似度用于提供候选，每页只能分配一次。点「核对配页」可替换图片，或给这一张只放文字。','To include images, add a matching PDF with one slide per page. Each page can be used once. Use Review match to choose a picture or keep the slide as text.')+'</p>'+
    '<p>'+t('可以标星、写笔记，再用「批量选择」只打印重点。每页排两或三组。长备注会分续行，横线按空间添加。Word 里文字可以编辑，原图以静态图片放入。','Star slides and add notes. Select slides to print just your highlights. Fit two or three rows per page. Long notes continue in more rows. Word text is editable. Slide images are static.')+'</p>'+
    '<p class="hint">'+t('仅提取普通文本，略过动画、批注、页眉页脚和备注页额外图形。PDF 可见内容可能包含隐私，分享前核对。离开前请存草稿。','Only plain text is extracted. Animations, comments, headers, footers and extra graphics on notes pages are skipped. Check visible PDF content before sharing. Save a draft before leaving.')+'</p>');
 };
 addEventListener('pagehide',e=>{if(!e.persisted){if(readerUrl)URL.revokeObjectURL(readerUrl);O.release();O.dispose(src).catch(()=>{});}});
 load(NotesExample.build(english()));
})();
