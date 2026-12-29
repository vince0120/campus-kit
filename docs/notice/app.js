'use strict';
(()=>{
 const {$,h}=Kit,U=NoticeUI,N=NoticeMenus,B=NoticeBook,F=NoticeVerify;
 const {btn,row,between,note,on,show,close,en,t,choices,state,text}=U;
 let s,answer=-1,tab='diff',tag='',page=0,files=null,undo=[];
 const count=10;
 const kinds={edit:['修改','Edited'],add:['新增','Added'],drop:['移除','Removed'],move:['移位','Moved'],same:['未变','Same']};
 const tags={time:['时间','Time'],place:['地点','Place'],file:['材料','Files'],link:['链接','Link'],who:['要求','Rules'],else:['其他','Other']};
 const badge=(s,cls='tag')=>'<span class="'+cls+'">'+s+'</span>';
 const fmt=(k,kind)=>badge(t(...kinds[k]),'pill '+k)+(kind?badge(t('顺序变化','Also moved'),'pill mild'):'');
 const resetFilters=()=>{tab='diff';tag='';page=0;};
 function load(book,mode){
   if($('modal').open)close();
   s={book,mode,sample:['studio','fair'].includes(mode)};
   files=null;answer=-1;undo=[];resetFilters();
   if(!book.report.total)tab='all';
   render();
 }
 function sample(id){load(B.start(...NoticeDemo[id](en())),id);}
 function examples(){
   show(t('换个例子','Examples'),
     btn('studio',t('设计课 · 两份作业互换日期','Studio · swapped deadlines'),'case')+
     btn('fair',t('社团值班 · 两行签到要求相同','Club fair · repeated check-in lines'),'case')+
     note(t('选择后会替换当前内容。请先保存自己的核对记录。','An example will replace the current review. Save your work first.')));
   for(const id of ['studio','fair'])on(id,()=>sample(id));
 }
 function quiz(){
   const el=$('quiz');
   el.hidden=!s.sample;
   if(!s.sample){el.replaceChildren();return;}
   const studio=s.mode==='studio';
   const question=studio?t('哪份作业要提前交？','Which task is due earlier now?'):
     t('换教室的是哪一班？','Which shift changed rooms?');
   const options=studio?[t('展示海报','Poster'),t('原型报告','Report')]:[t('上午班','Morning'),t('下午班','Afternoon')];
   const solution=studio?1:0;
   const hint=studio?t('6 月 10 日和 12 日在两版里都出现了。按作业名看。','Both notices list June 10 and 12. Follow the task names.'):
     t('两次签到原来都在 305。打开「上下文」看紧跟着的班次。','Both shifts used Room 305. Check the line after each one under Context.');
   const why=studio?t('报告从 12 日提前到 10 日。海报反而多了两天。','The report moves from June 12 to June 10. The poster gains two days.'):
     t('第一处签到后面是上午班，改去 302。下午班仍在 305。','The first line applies to the morning shift, now in Room 302. The afternoon stays in 305.');
   el.innerHTML=between('<b class="kicker">'+t('读通知小测','QUICK CHECK')+'</b>'+
     (answer<0?'':btn('again',t('重试','Retry'),'link mini')))+
     '<h2>'+question+'</h2>'+note(answer<0?hint:(answer===solution?t('答对了。','Correct. '):t('再看一眼。','Check again. '))+why,'feedback')+
     row(options.map((label,i)=>btn('pick'+i,label,i===answer?'primary':'',state(answer===i))).join(''));
   options.forEach((_,i)=>on('pick'+i,()=>{
     answer=i;quiz();$('pick'+i).focus({preventScroll:true});
     if(studio){tag='time';tab='diff';}else{tag='place';tab='diff';}
     page=0;list();
   }));
   on('again',()=>{answer=-1;resetFilters();quiz();list();$('pick0').focus({preventScroll:true});});
 }
 function fileMenu(){F.open(check=>{files=check;fileCard();});}
 function fileCard(){
   const el=$('fileCard');
   const title=files?(files.sample?t('示例 · ','Demo · '):t('上次核对 · ','Last check · '))+F.result(files.test)[0]:t('名字没变，附件也没变吗？','Same name, same file?');
   const detail=files?F.result(files.test)[1]:t('把两次下载的文件放在一起，逐字节核对。','Compare two downloaded copies byte for byte.');
   el.innerHTML='<h2>'+title+'</h2>'+note(h(detail))+
     btn('verify',files?t('再比一份','Check another pair'):t('核对附件','Check files'),'soft');
   on('verify',fileMenu);
 }
 function steps(){
   const {report:z,done,notes}=s.book;
   const html=between('<h2>'+t('核对进度','Review')+'</h2><strong>'+done.size+' / '+z.total+'</strong>')+
     '<progress value="'+done.size+'" max="'+Math.max(1,z.total)+'" aria-label="'+t('核对进度','Reviewed rows')+'"></progress>';
   const actions=z.rows.filter(r=>notes.has(r.id)&&done.has(r.id));
   const hints=[];
   if(z.fast)hints.push(t('变化较多，已采用双方都最相似的行配对。其余分开列出。','Many edits. Only mutually closest matches are paired. Other rows are shown separately.'));
   if(z.old.invisible||z.now.invisible)hints.push(t('文中有隐藏字符，已用 ⟦U+…⟧ 标出。','Hidden characters appear as ⟦U+…⟧.'));
   if(z.counts.review)hints.push(t('有 '+z.counts.review+' 项配对需要留意，可在上下文中调整。','Check '+z.counts.review+' tentative pairing(s) under Context.'));
   $('steps').innerHTML=html+
     (hints.length?note(hints.join(' '),'caution'):'')+
     (actions.length?'<ul class="accents">'+actions.slice(0,4).map(r=>'<li>'+text(notes.get(r.id))+'</li>').join('')+'</ul>'+
       (actions.length>4?note(t('另有 '+(actions.length-4)+' 项提醒。',(actions.length-4)+' more actions.')):''):
       note(t('点「记下一步」写提醒。核对过的内容才会进入清单。','Write an action on a change. Only reviewed items enter your checklist.')))+
     btn('export',t('清单与保存','Checklist & save'),'primary full')+
     (undo.length?btn('undo',t('撤销上次配对','Undo pairing'),'link full'):'');
   on('export',()=>N.exportMenu(s.book));
   on('undo',()=>{
     const prev=undo.pop(),book=s.book;
     const keep=new Set(prev.report.rows.filter(r=>r.kind!=='same').map(r=>r.id));
     for(const r of book.report.rows){
       const k=r.id;if(r.kind==='same'||!keep.has(k))continue;
       if(book.done.has(k))prev.done.add(k);else prev.done.delete(k);
       if(book.notes.has(k))prev.notes.set(k,book.notes.get(k));else prev.notes.delete(k);
     }
     s.book=prev;resetFilters();list();steps();
   });
   $('tips').innerHTML=note(t('配对和内容分类只帮你定位。遇到重复条款或整段移位，结合前后文核对。内容仅保留在当前页。','Pairing and topics are suggestions. Read nearby lines for repeated or moved text. Data stays on this page until saved.'));
 }
 function key(id,kind){return kind+id.replace('-','_');}
 function card(r){
   const done=s.book.done.has(r.id),memo=s.book.notes.get(r.id);
   const refs=r.tags.filter(k=>k!=='else').map(k=>badge(t(...tags[k]),'topic')).join('');
   const head=between(row(fmt(r.kind,r.kind==='edit'&&r.cross)+refs+
      (r.review?badge(t('核对配对','Check pair'),'warning'):r.manual?badge(t('手动配对','Manual'),'topic'):''),
      'badges')+btn(key(r.id,'ctx'),t('上下文','Context'),'link mini','data-id="'+r.id+'" data-op="ctx"'));
   const source=side=>{
     const earlier=side==='a',p=r[side];
     if(!p)return '';
     const label=r.kind==='same'?t('两版','Both'):earlier?t('原','Old'):t('新','New');
     const tag=earlier?'del':'ins';
     const content=r.spans?r.spans.map(span=>span.same||!span[side]?text(span[side]):'<'+tag+'>'+text(span[side])+'</'+tag+'>').join(''):text(p.value);
     const number=B.number(p,s.book.sentence);
     return '<div class="evidence '+side+'"><span class="ref">'+label+' '+number+'</span><div class="phrase" dir="auto">'+content+'</div></div>';
   };
   const body=r.kind==='same'?source('b'):source('a')+source('b');
   const controls=r.kind==='same'?'':row(
     btn(key(r.id,'memo'),memo?t('修改提醒','Edit action'):t('记下一步','Add action'),'link mini','data-id="'+r.id+'" data-op="memo"')+
     btn(key(r.id,'done'),done?t('✓ 已核对','✓ Reviewed'):t('标为已核对','Mark reviewed'),done?'soft mini':'mini',state(done)+' data-id="'+r.id+'" data-op="done"'),'controls');
   return '<article data-key="'+r.id+'" class="change '+(done?'seen ':'')+r.kind+'">'+head+
     '<div class="diffs">'+body+'</div>'+(memo?note(text(memo),'memo'):'')+controls+'</article>';
 }
 function list(){
   const {book,mode,sample}=s,z=book.report;
   const n=z.total,pending=n-book.done.size;
   const review=z.rows.filter(r=>r.review);
   $('origin').textContent=sample?t('练习','Demo'):mode==='restored'?t('已恢复','Restored'):t('本地','Local');
   $('caption').textContent=sample?z.old.rows[0].value:t('两版核对','Comparison');
   const buttons=[['diff',t('变化','Changes'),n],['pending',t('待核对','To review'),pending],
     ['all',t('全部','All'),z.rows.length]];
   if(review.length)buttons.push(['maybe',t('查配对','Check pairs'),review.length]);
   $('tabs').innerHTML=buttons.map(([key,label,num])=>btn('tab'+key,label+' '+num,'mini',state(tab===key))).join('');
   for(const [k] of buttons)on('tab'+k,()=>{tab=k;page=0;list();$('tab'+k).focus({preventScroll:true});});
   $('tag').innerHTML=choices(tag,[['',t('所有内容','Any topic')],...Object.keys(tags).map(k=>[k,t(...tags[k])])]);
   const filtered=z.rows.filter(r=>(tab==='all'||tab==='maybe'&&r.review||tab==='diff'&&r.kind!=='same'||
     tab==='pending'&&r.kind!=='same'&&!book.done.has(r.id))&&(!tag||r.tags.includes(tag)));
   const max=Math.max(1,Math.ceil(filtered.length/count));
   page=Math.min(page,max-1);
   const counts=Object.keys(kinds).filter(k=>z.counts[k]).map(k=>t(...kinds[k])+' '+z.counts[k]).join('  ·  ');
   $('counts').textContent=(tag?t('筛出 '+filtered.length+' 项。','Showing '+filtered.length+'. '):'')+counts;
   $('list').innerHTML=(!n?note(t('按当前规则，两版没有正文变化。文件要另外核对。','No text changes under these settings. Check files separately.'),'note noChanges'):'')+
     (filtered.length?filtered.slice(page*count,(page+1)*count).map(card).join(''):
     row(note(tab==='pending'&&!pending?t('全部变化都核对过了。','All changes reviewed.'):t('筛选下没有结果。','No matches for this filter.'))+
     btn('reset',t('显示全部','Show all'),'soft'),'empty'));
   on('reset',()=>{resetFilters();tab='all';list();});
   $('pages').hidden=max<=1;$('page').textContent=(page+1)+' / '+max;
   $('prev').disabled=page===0;$('next').disabled=page+1===max;
 }
 function render(){quiz();list();steps();fileCard();$('work').dataset.ready='yes';}
 function refresh(id,op){
   list();steps();
   ($(key(id,op))||$('tab'+tab))?.focus({preventScroll:true});
 }
 on('list',e=>{
   const target=e.target.closest('button[data-id]');
   if(!target)return;
   const {id,op}=target.dataset;
   const {book}=s,r=book.report.rows.find(r=>r.id===id);
   if(!r)return;
   if(op==='done'){
     if(book.done.has(id))book.done.delete(id);else book.done.add(id);
     refresh(id,op);
   }
   if(op==='memo')N.mark(book,r,()=>refresh(id,op));
   if(op==='ctx')N.context(book,r,changed=>{
     if(undo.length===8)undo.shift();
     undo.push(book);s.book=changed;
     close();resetFilters();if(!changed.report.total)tab='all';list();steps();
   });
 });
 on('tag',e=>{tag=e.target.value;page=0;list();},'change');
 for(const [id,inc] of [['prev',-1],['next',1]])on(id,()=>{
   page+=inc;list();$('board').scrollIntoView({block:'start'});$('tab'+tab).focus({preventScroll:true});
 });
 on('open',()=>N.source(s,load,true));on('source',()=>N.source(s,load,false));
 on('attachments',fileMenu);
 on('examples',examples);
 on('language',()=>{
   U.language(true);
   if(s.sample&&!s.book.done.size&&!s.book.notes.size&&!undo.length){
     s.book=B.start(...NoticeDemo[s.mode](en()));
   }
   render();
 });
 on('help',()=>show(t('怎样查两版通知','Compare two notices'),
   note(t('先保存原通知，再放入最新正文。每条要求单独一行。按句拆分也会切开部分英文缩写，必要时关闭。','Save the old notice and add the new text. One rule per line works well. Sentence splitting may split abbreviations.'))+
   note(t('网页粘贴会展开普通链接。若浏览器仅给纯文本，需另贴地址。相对地址取决于原网站。工具不会打开链接，无法判断网站是否换了文件。','Rich paste may include link targets. Paste the address separately for plain text. Relative paths depend on the source page. Links are never visited.'))+
   note(t('忽略空行和行首行尾空白。先找相同行，再按文字相似程度配对。移位是一种可行解释。分类看整行提到的内容，不代表该字段一定变了。','Blank lines and outer spaces are ignored. Exact matches come first, then similar text. Reordering can have several explanations. Topics indicate mentions anywhere in a row.'))+
   note(t('每版最多 12 万字符、900 个非空段落。HTML 会略去图片内容和部分组件。请在「查看两版原文」核对提取结果。','Each side supports 120,000 characters and 900 nonempty rows. HTML omits image contents and some page elements. Check extracted text under View sources.'))+
   note(t('核对附件只比较字节。元数据或排版变化也会使文件不同。哪版有效、是否另发勘误，需在发布方确认。','Compare files by bytes. A metadata change can change the file. Verify the applicable version and corrections with the publisher.')),
   '','medium'));
 sample(new URL(location.href).searchParams.get('example')==='fair'?'fair':'studio');
})();
