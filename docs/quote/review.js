'use strict';
const QuoteReview=(()=>{
 const M=QuoteMap,F=QuoteFind,Q=QuoteRecords,V=QuoteViewer;
 const {$,h,pad,icon}=Kit,{t,en,btn,note,between,row,on,field}=QuoteUI;
 const word=k=>Q.word(k,en());
 const safe=s=>h(Q.clean(s));
 const badge=k=>'<span class="flag '+k+'">'+word(k)+'</span>';
 const mainFlag=r=>{
   const keys=F.flags(r);
   return ['source','page','omission','hyphen','near','numbers','cross','several','limit'].find(k=>keys.includes(k))||keys[0];
 };
 const highlighted=(s,kind)=>'<mark class="'+kind+'">'+h((s||'∅').replace(/\f/g,' '))+'</mark>';
 function context(doc,v){
   const x=F.inspect(doc,v),middle=x.slices.map(s=>highlighted(s,'match')).join(v.gap?highlighted(v.gap,'gap'):'');
   return '<p class="context">'+safe(x.before)+(x.before&&/\s$/u.test(x.before)?' ':'')+middle+
     (x.after&&/^\s/u.test(x.after)?' ':'')+safe(x.after)+'</p>';
 }
 function diff(v){
   if(!v.diff)return '';
   const {left,draft,source,right}=v.diff;
   const line=(s,k)=>h(left)+highlighted(s,k)+h(right);
   return '<div class="comparison"><div><small>'+t('稿件','Draft')+'</small><p>'+line(draft,'minus')+'</p></div>'+
     '<div><small>'+t('文献','Source')+'</small><p>'+line(source,'match')+'</p></div></div>'+
     ((draft===''||source==='')?note(t('∅ 表示在这一侧没有相应文字。','∅ means no corresponding text on that side.')):'');
 }
 function notes(doc,v,report){
   const lines=[];
   if(v.claim==='page')lines.push(t('这段文字出现的页码与所填页码不同。先核对印刷页码和文件页序。','This passage has a different page locator. Compare printed and PDF numbers.'));
   if(v.claim==='source')lines.push(t('这段文字来自另一份文献。先确认版本和研究对象。','These words occur in a different source. Check the edition and population.'));
   if(v.gap)lines.push(t('省略处 · ','Omitted · ')+safe(v.gap)+t('。请确认没有改变原意。',' — check the meaning in context.'));
   if(v.dehyphenated)lines.push(t('尝试接回了行末断词，请确认连字符能否去掉。','A line-end hyphen was removed. Check whether it belongs to the word.'));
   if(v.kind==='layout')lines.push(t('整理空白、换行或软连字符后相同，请对照原页。','Matches after spacing, line break or soft hyphen adjustments. Check the page.'));
   if(v.kind==='near')lines.push(t('相似片段只供查找，请逐字核实差异。','A similar passage is only a lead. Inspect the changes.'));
   if(report.direct>1)lines.push(t('有多个位置吻合，请选择真正引用的出处。','Several matches. Choose the source you actually used.'));
   if(v.first!==v.last)lines.push(t('跨两页，请两页都看。','The passage spans two pages. Check both.'));
   if(doc.omitted)lines.push(t('已忽略与页码一致的独立页边数字。','Isolated matching page numbers in the margins were ignored.'));
   return lines.map(s=>note(s,'attention')).join('');
 }
 function evidence(session,item,select){
   const {report:r,selected:i}=item,{hits,query:q}=r,x=hits[i];
   if(!x){
     const d=session.docs.find(s=>s.key===q.key)||session.docs[0];
     const j=q.pages?d.starts.findIndex((_,k)=>M.value(d,k)===q.pages[0]):-1;
     $('evidence').innerHTML='<h3>'+t('还没定位到这句话','No passage located')+'</h3>'+
       note(t('可能是改写、分栏、扫描页、公式或取字顺序问题。先拆出一句独特的短语，再看原文。','Paraphrasing, columns, scans, formulas or extraction order may matter. Try a shorter distinctive phrase and read the source.'),'attention')+
       (r.truncated||r.nearLimited?note(t('检索达到了候选上限。','Candidate search reached a limit.')):'')+
       row(btn('view',t('翻阅文献 ','Read source ')+d.key,'soft')+btn('short',t('修改引文','Edit quotes')));
     on('view',()=>V.view(d,null,Math.max(0,j)));on('short',()=>$('edit').click());return;
   }
   const doc=Q.source(session.docs,x);
   const related=hits.map((v,k)=>({v,k})).filter(z=>z.v.number);
   const special=related.find(z=>z.v.claim==='same')||related[0];
   const proof=special?'<button class="variant" id="number"><span>'+word('numbers')+'</span><b>'+
     safe(special.v.number[0])+'　/　'+safe(special.v.number[1])+'</b><strong>'+
     (i===special.k?t('正在查看','Shown'):t('对照文献 ','Compare ')+special.v.key+' '+icon('arrow',15))+'</strong></button>':'';
   const selector=hits.length>1?
     '<div id="hits"><label for="candidate">'+t('候选','Match')+' '+(i+1)+' / '+hits.length+'</label><select id="candidate">'+
     hits.map((v,k)=>'<option value="'+k+'" '+(i===k?'selected':'')+'>'+safe(Q.loc(Q.source(session.docs,v),v,en()))+' · '+word(v.kind)+'</option>').join('')+
     '</select></div>':'';
   $('evidence').innerHTML=proof+selector+between('<h3 id="sourceName">'+doc.key+'　'+safe(doc.src.name)+'</h3>'+row(badge(x.kind)+(x.claim==='any'?'':badge(x.claim))))+
     between('<span class="loc">'+safe(Q.loc(doc,x,en()))+'</span>'+btn('view',t(doc.src.doc?'打开原页':'查看全文',doc.src.doc?'Open page':'Read source')+' ↗','link'))+
     diff(x)+context(doc,x)+notes(doc,x,r)+
     (r.nearLimited||r.truncated?note(t('候选数量达到上限。用更长的原句或减少文件后重查。','Candidate search is limited. Narrow the sources or try a longer quote.')):'');
   on('candidate',()=>select(Number($('candidate').value)),'change');
   if(special)on('number',()=>select(special.k));
   on('view',()=>V.view(doc,x));
 }
 function decide(item,save,select,advance){
   const key=item.record?.state||'pending',k=item.record?.index;
   const prior=k!=null&&item.selected!==k;
   $('decide').innerHTML=(prior?row(note(t('当前标记属于候选 '+(k+1)+'。重新标记会更换出处。','The saved decision refers to match '+(k+1)+'. Mark again to change it.'))+
     btn('restore',t('回到已标记项','Return to marked match'),'link')):'')+
     between(row(btn('checked',icon('check')+word('checked'),key==='checked'&&!prior?'primary':'')+
       btn('revise',word('revise'),key==='revise'&&!prior?'orange':'')+
       (item.record?btn('undo',t('撤销','Undo'),'link'):''))+
       btn('forward',t('下一条','Next quote')+icon('right'),'soft'))+
     '<details id="notes" '+(item.memo?'open':'')+'><summary>'+t('本条备注','Notes on this quote')+'</summary>'+
     field(t('仅在选择详细导出时写入记录','Included only in the detailed log'),'<textarea rows="2" id="memo" maxlength="450"></textarea>')+'</details>';
   $('memo').value=item.memo;on('memo',()=>{item.memo=$('memo').value;},'input');
   on('checked',()=>save('checked'));on('revise',()=>save('revise'));on('undo',()=>save('pending'));
   on('forward',advance);on('restore',()=>select(k));
 }
 function draft(item,index){
   const {query:q}=item.report;
   $('draft').innerHTML=between('<span>'+t('稿件 ','Draft ')+pad(index+1)+'</span>'+
     '<b>'+t('所填出处　','Cited　')+h(M.address(q)||word('any'))+'</b>')+
     '<h2 id="sentence" tabindex="-1">'+h(q.q)+'</h2>';
 }
 function list(session,index,move){
   const rows=session.rows,done=rows.filter(r=>r.record).length;
   $('tally').innerHTML=note(t('人工标记 ','Marked ')+done+' / '+rows.length)+
     note(t('需修改 ','To revise ')+rows.filter(x=>x.record?.state==='revise').length);
   $('list').innerHTML=rows.map(({report:r,record},i)=>{
     const k=record?.state||mainFlag(r);
     return btn('row'+i,'<small>'+pad(i+1)+'</small><span class="excerpt">'+h(r.query.q)+'</span>'+badge(k),
       'entry','aria-current="'+(index===i)+'"');
   }).join('');
   for(let i=0;i<rows.length;i++)on('row'+i,()=>move(i));
   $('jump').innerHTML='<select id="select" aria-label="'+t('选择引文','Choose quote')+'">'+rows.map(({report:r,record},i)=>
     '<option value="'+i+'" '+(i===index?'selected':'')+'>'+pad(i+1)+' · '+word(record?.state||mainFlag(r))+' · '+h(r.query.q.slice(0,54))+'</option>').join('')+'</select>';
   on('select',()=>move(Number($('select').value)),'change');
   const node=$('row'+index),box=$('list');
   if(node&&box.clientHeight)box.scrollTop=Math.max(0,node.offsetTop-(box.clientHeight-node.clientHeight)/2);
 }
 return {draft,evidence,decide,list,mainFlag};
})();
