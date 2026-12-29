'use strict';
const QuoteViewer=(()=>{
 const {$,h,icon,toolLink}=Kit,{en,t,btn,row,between,note,on,show,close,ready}=QuoteUI;
 const M=QuoteMap,R=QuoteReader,Q=QuoteRecords;
 function view(d,hit,begin=0){
   const n=d.starts.length,real=!!d.src.doc;
   let zoom=1,marks=true,page=hit?hit.first:begin,version=0;
   const stop=()=>{version++;const c=$('paper')?.querySelector('canvas');if(c)c.width=c.height=1;};
   show(Q.clean(d.src.name),between(row(btn('prev',icon('left')+t('上页','Back'))+
     '<label>PDF <input id="goPage" type="number" min="1" max="'+n+'" value="'+(page+1)+'"> / '+n+'</label>'+
     btn('next',t('下页','Next')+icon('right')))+
     (real?row(btn('zoom',t('放大','Enlarge'))+btn('ink',t('去标记','Hide marks'))):''))+
     '<div class="between wrap" id="address"></div><div id="paper"></div><div id="viewNote"></div>',
     btn('exit',t('回到稿件','Back to quotes'),'primary'),'viewer',stop);
   function text(){
     const s=d.src.pages[page].text,start=d.starts[page];
     let before=0,out='';
     for(const [a,b] of hit?.spans||[]){
       const i=Math.max(a-start,0),j=Math.min(b-start,s.length);
       if(j<=i)continue;
       out+=h(s.slice(before,i))+'<mark>'+h(s.slice(i,j))+'</mark>';before=j;
     }
     return '<div class="typed">'+out+h(s.slice(before))+'</div>';
   }
   async function draw(){
     const id=++version;
     $('prev').disabled=!page;$('next').disabled=page===n-1;
     $('goPage').value=page+1;
     const box=$('paper'),label=Q.loc(d,{first:page,last:page},en());
     const targets=hit&&hit.first!==hit.last?[hit.first,hit.last]:hit?[hit.first]:[];
     $('address').innerHTML='<b>'+h(label)+'</b>'+row(targets.map(j=>
       btn('jump'+j,(en()?'Hit ':'命中页 ')+(j+1),j===page?'soft':'')).join(''));
     for(const j of targets)on('jump'+j,()=>{page=j;return draw();});
     $('viewNote').textContent='';
     box.className=zoom>1?'zoom':'';
     box.innerHTML=note(t('正在绘制…','Loading page…'));
     if(!real){
       box.innerHTML=text();
       box.scrollTo(0,Math.max(0,(box.querySelector('mark')?.offsetTop||0)-45));return;
     }
     $('zoom').textContent=zoom>1?t('适宽','Fit'):t('放大','Enlarge');
     $('ink').textContent=marks?t('去标记','Hide marks'):t('标记','Show marks');
     try{
       const frame=await R.paint(d,hit||{spans:[]},page,marks,zoom);
       if(id!==version){frame.canvas.width=1;return;}
       const {rects,canvas}=frame;
       box.replaceChildren(canvas);
       const first=rects[0];
       box.scrollTo(Math.max(0,(first?.x||0)*canvas.clientWidth-35),Math.max(0,(first?.y||0)*canvas.clientHeight-65));
       $('viewNote').innerHTML=note(first?t('标记覆盖相交的整段文字块，可能比引文宽。对照原页检查。','Marks cover whole text runs and can extend beyond the quote. Check the original.'):
         t('此页没有能标出的位置。请直接检查原页。','No marks on this page. Inspect the original.'));
     }catch(e){
       if(id!==version)return;
       box.innerHTML=text();$('viewNote').innerHTML=note(t('原页无法渲染，暂时显示提取文字。','Could not draw this page. Showing the text layer.'),'error');
     }
   }
   on('prev',()=>{page--;return draw();});on('next',()=>{page++;return draw();});
   on('zoom',()=>{zoom=zoom===1?1.6:1;return draw();});on('ink',()=>{marks=!marks;return draw();});
   on('goPage',()=>{
     const j=$('goPage').valueAsNumber;
     if(!Number.isInteger(j)||j<1||j>n){$('goPage').value=page+1;throw Error('offset');}
     page=j-1;return draw();
   },'change');
   on('exit',close);ready(draw)();
 }
 function browse(session){
   show(t('文献与页码','Sources and pages'),session.docs.map((d,i)=>{
     const blank=d.blank?t(' · '+d.blank+' 页没有文字',' · '+d.blank+(d.blank===1?' page':' pages')+' without text'):'';
     const removed=d.omitted?t(' · 已忽略 '+d.omitted+' 个独立页码',' · '+d.omitted+' page numbers skipped'):'';
     return '<div class="source"><b>'+d.key+'　'+h(Q.clean(d.src.name))+'</b>'+
       note(h(Q.loc(d,{first:0,last:d.starts.length-1},en()))+blank+removed)+
       btn('read'+i,t('翻阅','Browse'),'soft')+'</div>';
   }).join('')+note(t('核对印刷页码与文件页序。扫描页缺少文字时，先做 OCR 并校对。','Compare printed page numbers to PDF order. Use OCR and check the results before searching scanned pages.'))+
     '<a href="'+toolLink('ocr',en())+'" target="_blank" rel="noopener noreferrer">'+t('扫页找词 ↗','Scan Finder ↗')+'</a>',
     btn('configure',t('设置页码','Set page labels'),'primary'));
   session.docs.forEach((d,i)=>on('read'+i,()=>view(d)));
   on('configure',()=>{close();$('edit').click();$('library')?.scrollIntoView({block:'start'});});
 }
 function save(session){
   const {rows,docs}=session;
   show(t('导出核对记录','Save a review log'),note(t('简版只写序号、文献代号、页码、匹配类型和人工标记。分享前请检查。','The short report includes row numbers, source letters, page locators, match types and review decisions. Check before sharing.'),'note')+
     '<label><input id="full" type="checkbox"> '+t('另附文件名、引文、选定原文和备注','Include file names, quotes, selected passages and notes')+'</label>'+
     '<pre id="receipt"></pre>',
     btn('copy',icon('copy')+t('复制','Copy'))+btn('txt',icon('download')+t('保存 TXT','Save TXT'),'primary'),'wide');
   const update=()=>$('receipt').textContent=Q.text(rows,docs,en(),$('full').checked);
   on('full',update,'change');on('copy',()=>Kit.copy($('receipt').textContent,t('已复制','Copied')));
   on('txt',()=>Kit.download('Quote-check.txt',$('receipt').textContent));update();
 }
 return {view,browse,save};
})();
