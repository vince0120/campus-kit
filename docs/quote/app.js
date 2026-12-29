'use strict';
(()=>{
 const {$,h,toolLink}=Kit,V=QuoteViewer,Q=QuoteRecords,W=QuoteReview;
 const {en,t,btn,note,row,on,show,close,language}=QuoteUI;
 let session,index=0;
 const example=()=>{
   const {raw,src}=QuoteDemo.data(en()),docs=Q.attach(src);
   return {docs,raw,demo:true,rows:Q.make(raw,docs).map(v=>Q.result(v,docs))};
 };
 function switchTo(next){
   session=next;index=0;draw();
 }
 function draw(){
   const {docs,rows,demo}=session,item=rows[index],n=docs.length;
   const overview=demo?t('示例 · 两份图书馆观察报告，数据虚构','Example · Two fictional library reports'):
     t(n+' 份资料 · '+rows.length+' 条引文',n+(n===1?' source':' sources')+' · '+rows.length+(rows.length===1?' quote':' quotes'));
   $('shelf').innerHTML='<span>'+overview+'</span>'+row(btn('sheets',t('文献与页码','Sources and pages')+' ↗','link')+
     btn('change',t('编辑','Edit'),'link'));
   $('scope').innerHTML=note(t('候选只帮助定位。请检查原页和上下文，刷新前导出记录。','Matches are leads. Check the page and context. Save the log before leaving.'))+
     '<a href="'+toolLink('folio',en())+'" target="_blank" rel="noreferrer noopener">'+t('按知识点找页码 ↗','Find topics across PDFs ↗')+'</a>';
   on('sheets',()=>V.browse(session));on('change',()=>$('edit').click());
   W.list(session,index,move);
   W.draft(item,index);
   W.evidence(session,item,select);
   W.decide(item,save,select,()=>move((index+1)%rows.length));
   $('work').dataset.ready='yes';
 }
 function move(i){
   if(!session.rows[i])return;
   index=i;draw();
   $('sentence').focus({preventScroll:true});
   $('work').scrollIntoView({block:'start'});
 }
 function save(k){
   const item=session.rows[index];Q.mark(item,k);draw();
   $('announce').textContent=Q.word(k,en());
   if(k!=='pending')$('forward').focus({preventScroll:true});
 }
 function select(i){
   const row=session.rows[index];if(!row.report.hits[i])return;
   row.selected=i;draw();
   $('announce').textContent=$('sourceName').textContent;
   $('evidence').scrollIntoView({block:'nearest'});
 }
 function sample(){
   const use=()=>{
     QuoteReader.dispose(session.docs.map(d=>d.src));
     switchTo(example());
   };
   if(!session.demo||session.rows.some(r=>r.record||r.memo)){
     show(t('打开示例','Open sample'),note(t('将关闭本轮资料、标记与备注。需要保留时请先导出。','This closes your current sources, decisions and notes. Save your log first if needed.'),'note'),
       btn('cancel',t('取消','Cancel'))+btn('use',t('打开示例','Open sample'),'primary'));
     on('cancel',close);on('use',()=>{close();use();});
   }else use();
 }
 on('language',()=>{
   language(true);
   if(session.demo){
     const next=example();
     for(const [i,r] of session.rows.entries())Object.assign(next.rows[i],{selected:r.selected,record:r.record,memo:r.memo});
     session=next;
   }
   draw();
 });
 on('open',()=>QuoteSources.edit(session,switchTo,'open'));
 on('edit',()=>QuoteSources.edit(session,switchTo,'edit'));
 on('export',()=>V.save(session));
 on('sample',sample);
 on('help',()=>{show(t('回查直接引文','Check a direct quotation'),
   '<h3>'+t('先试第一条','Start with the example')+'</h3>'+
   note(t('稿件引用工作日观察 A，说等候时间缩短了 18 分钟。点击数字版本，比较工作日的 1.8 和周末的 18。第二条里，省略号恰好遮住了否定词。','The draft cites weekday study A for an 18-minute change. Compare the 1.8 and 18 readings. In the next quote the omission hides a negation.'),'bodyText')+
   '<h3>'+t('放入自己的资料','Check your draft')+'</h3>'+
   note(t('导入 PDF 或粘贴原文，一行写一条直接引文。可先填 A:12 再插入 Tab，代表文献 A 的第 12 页。引文外侧的引号请手动删掉。','Add PDFs or plain text and enter one direct quote per line. To cite page 12 of A, put A:12 before a tab. Leave off the outer quotation marks.'),'bodyText')+
   note(t('位置优先用手动校正的连续页码，再用 PDF 标签，最后用文件页序。封面算作 PDF 第 1 页。标签不一定与页脚一致，请打开原页检查。','Locators use your manual page numbers first, then PDF labels, then physical order. The cover is PDF page 1. Check the original footer.'),'bodyText')+
   '<h3>'+t('文字相同也要看前后文','Check context even for identical words')+'</h3>'+
   note(t('只在同一文献的一页或相邻两页里找。程序会尝试整理空白和行末断词。相似片段仅供人工检查，数字提示只覆盖一部分常见格式。扫描、分栏和水印可能导致漏查。','Matches stay within one file and at most two consecutive pages. Spacing and hyphenation can affect results. Similar wording and number variants are limited checks. Scans, columns or watermarks can hide text.'),'bodyText')+
   note(t('请自行判断观点、含义和引用规范。工具不联网核验来源，也不会自动认定引文可靠。','Check meaning and citation style yourself. This tool does not verify a source online or certify a quotation.'),'note'),btn('ok',t('开始核对','Continue'),'primary'));
   on('ok',close);
 });
 switchTo(example());
})();
