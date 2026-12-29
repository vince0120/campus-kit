'use strict';
((U,G,V,D,R,W)=>{
 const {$,icon}=Kit,{t,en,on,btn,ready,show,note,close,row,language}=U;
 function help(){
   const sub=(h,b)=>'<h3>'+h+'</h3><p>'+b+'</p>';
   show(t('仓库查链怎么用','Using README Check'),sub(t('先试这张图','Try the chart'),
     t('第 3 行里的 lunch.PNG 和文件夹里的 Lunch.png 大小写不同。对照内容后点「采用修改」。第 7 行有两个同名文件，第二周数据在 week2 里。','Line 3 says lunch.PNG but the folder contains Lunch.png. Compare them, then use the edit. At line 7, week2 holds the second set of observations.'))+
     sub(t('换成自己的项目','Check your own files'),
     t('选文件夹或提交用的 ZIP。设置根目录，选要查的 Markdown。可另贴 Git 清单。每次查一份，切换、刷新前先保存。每份最多 256 KiB，最多 900 个地址。','Use a folder or submission ZIP. Set the root and choose one Markdown document. Optionally add a Git list. Save before switching or refreshing. Up to 256 KiB and 900 destinations per document.'))+
     sub(t('能查到什么','What is checked'),
     t('检查相对路径、根目录路径、常用 Markdown 链接、图片、引用定义及部分 HTML。重复标题按出现顺序编号。跨文件章节最多读 36 份文档、共 4 MiB。','Local paths, common Markdown links, images, reference definitions and some HTML. Repeated headings are numbered in order. Up to 36 documents and 4 MiB for linked sections.'))+
     sub(t('保留人工核对','Check the result'),
     t('不请求任何外部目标。动态模板、复杂 HTML、Wiki 写法和特殊转义可能漏查或误报。能定位不保证附件正确、Git 已推送或 GitHub 一定能显示。请再打开最终提交包。','No external targets are visited. Templates, unusual escapes, wiki links or complex HTML can be missed. A matching path cannot prove that a file is correct, pushed or rendered. Check the final submission.'))+
     note(t('「采用修改」只改变内存里的副本。导出时会重新解析，原文件留在原处。','Selected edits change a copy in memory. Export checks it again and leaves the original in place.'),'note'),btn('ok',t('知道了','Got it'),'primary'),'wide');
   on('ok',close);
 }
 const S={
   data:null,list:'',edits:new Map(),active:0,group:'check',
   use({data,list}){
     S.data=data;S.list=list;S.edits=new Map();
     const first=['check','ok','skip'].map(k=>data.rows.find(r=>r.group===k)).find(Boolean);
     S.go(first?.id??0);
   },
   go:ready(async id=>{
     S.active=id;S.group=S.data.rows[id]?.group||'check';
     G.header(S);
     $('export').textContent=t('预览与导出','Review & save')+(S.edits.size?' · '+S.edits.size:'');
     $('scope').innerHTML='<span>'+t('只改 Markdown 副本。外部网址未访问。','Only a Markdown copy is edited. External links stay offline.')+'</span>'+
       row(btn('tips',t('检查范围','What is checked')+icon('info',15),'link'));
     on('tips',help);
     $('action').replaceChildren();
     await V.draw(S);
     $('work').dataset.ready='yes';
     $('announce').textContent=$('heading').textContent+' · '+W.count(S.edits.size);
   }),
   next(r){
     const a=S.data.rows.filter(x=>x.group===r.group);
     return a.length===1?(r.id+1)%S.data.rows.length:a[(a.indexOf(r)+1)%a.length].id;
   },
   save:()=>ShelfSave.open(S),
   async example(){
     const demo=await D.source(en());
     const result=await G.connect(R.select(demo),'README.md',demo.tracked);
     close();S.use(result);
   }
 };
 G.bind(S);on('export',S.save);on('help',help);
 on('language',async()=>{
   language(true);
   if(!S.data)return;
   if(!S.edits.size&&S.data.work.project.source.type==='demo'&&S.data.work.file==='README.md'&&S.list===S.data.work.project.source.tracked){
     const active=S.active,demo=await D.source(en());
     const result=await G.connect(R.select(demo),'README.md',demo.tracked);
     S.data=result.data;
     return S.go(active);
   }
   S.go(S.active);
 });
 ready(S.example)();
})(ShelfUI,ShelfProject,ShelfPanel,ShelfDemo,ShelfReader,ShelfWords);
