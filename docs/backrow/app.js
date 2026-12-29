'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit;
 const G=RowGeometry,M=RowMedia,L=RowMenus,V=RowStage;
 const {t,en,language,btn,row,between,note,state,disabled,text,on,show,close,ready,error,fmt,metres}=RowUI;
 const page=()=>book.pages[index];
 let options={...G.base},book,index=0,area,view=false,s,info,start=0,active=-1,answer=null;
 let saved=[],marks=new Map(),positions=new Map(),controller=null;
 const per=5;
 const stamp=()=>[options.screen,options.seat,options.format,options.limit,options.rule,options.desk,options.calibrated].join('|');
 const currentMarks=()=>new Map([...marks].filter(([,v])=>v.context===stamp()).map(([i,v])=>[i,v.status]));
 const initial=p=>p.supplied||G.box(.25,.25,.5,.5);
 const label=()=>L.title(index)+' / '+book.pages.length;
 function stop(){controller?.abort();controller=null;}
 function portrait(){
   return book.kind==='demo'?t('校车练习','Bus exercise'):book.kind==='image'?t('图片','Image'):'PDF';
 }
 function bar(){
   $('prev').disabled=index===0;$('next').disabled=index+1===book.pages.length;
   for(const [id,title,key] of [['prev',t('上一页','Previous slide'),'left'],['next',t('下一页','Next slide'),'right']]){
     $(id).setAttribute('aria-label',title);$(id).innerHTML=icon(key);
   }
   $('pages').innerHTML=icon('grids')+label();
   $('pages').setAttribute('aria-label',t('逐页试读','Review slides')+' · '+label());
   $('projection').setAttribute('aria-label',t('投影预览','Projection preview'));
   $('thumb').setAttribute('aria-hidden','true');
   $('map').setAttribute('aria-label',t('框选区域。方向键移动，按住 Shift 移得更远。','Select a region. Move with arrow keys. Hold Shift for larger steps.'));
   $('in').setAttribute('aria-label',t('缩小选框，放大内容','Smaller box, closer view'));
   $('out').setAttribute('aria-label',t('扩大选框，缩小内容','Larger box, wider view'));
   $('store').innerHTML=icon('plus')+t('存选框','Save box')+(saved.length?' · '+saved.length:'');
   $('limit').innerHTML=t('参考线 ','Review line ')+L.pct(s.limit)+icon('edit',14);
   $('whole').setAttribute('aria-pressed',!view);$('detail').setAttribute('aria-pressed',view);
   $('badge').textContent=portrait()+'　/　'+(view?t('放大','Detail')+' × '+fmt(G.project(page(),s,area).gain,2):t('整页','Full slide'));
   $('tips').innerHTML=note(icon('lock',14)+' '+t('文件只在本机处理。试读不模拟亮度、对焦或个人视力，请到现场复核。','Files stay here. Lighting, focus and individual vision vary. Try the venue too.'))+
     btn('explain',t('换算说明','How it works')+icon('right',14),'link');
   on('explain',L.help);
 }
 function exercise(){
   const q=$('quiz');
   q.hidden=book.kind!=='demo';q.replaceChildren();
   if(q.hidden)return;
   q.innerHTML=between('<b>'+t('后排挑战','Back-row challenge')+'</b><small>'+t('虚构班次','Practice data')+'</small>')+
     '<h2>'+t('21:50 前到东门，最晚坐哪班？','At East Gate before 21:50. Which is the last bus you can take?')+'</h2>'+
     (answer===null?row(RowDemo.bus.map(([id])=>btn('bus'+id,id,'','aria-label="'+t('线路 ','Route ')+id+'"')).join('')+
       btn('closer',t('放大时刻表','See timetable'),'soft')):
     note('<b>'+(answer==='B'?t('答对了。','Correct. '):t('再看一眼。','Look again. '))+'</b>'+
       t('B 线 21:30 发车，21:48 到。C 线要到 21:52。','B leaves at 21:30 and arrives at 21:48. C arrives at 21:52.'))+
       btn('again',t('再试一次','Try again'),'link'));
   for(const [id] of RowDemo.bus)on('bus'+id,async()=>{answer=id;exercise();await change(RowDemo.region());});
   on('closer',()=>change(RowDemo.region()));
   on('again',async()=>{answer=null;exercise();await change(RowDemo.region(),false);});
 }
 function progress(){
   const done=currentMarks(),mark=done.get(index);
   const all=book.pages.length;
   $('progress').innerHTML=between('<h2>'+t('试读记录','Reading notes')+'</h2><b class="tag">'+done.size+' / '+all+'</b>')+
     note(t('在当前设置下，这页的内容够清楚吗？','Can you read this slide at the current settings?'),'question')+
     row(btn('read',icon('check')+t('看得清','Readable'),'',state(mark==='read'))+
       btn('revise',t('还要改','Revise'),'',state(mark==='revise')))+
     note(t('记录对应当时的座位和设置。改变参数后，请重新确认。','Reviews are tied to the seat and settings. Recheck after changing them.'))+
     row(btn('allPages',t('选页','Slides'))+btn('report',t('下载记录 CSV','Report CSV'))+
       (book.kind==='demo'?'':btn('leave',t('移除课件','Remove file'),'link')));
   for(const status of ['read','revise'])on(status,()=>{
     if(status===mark)marks.delete(index);else marks.set(index,{status,context:stamp()});
     progress();$(status).focus({preventScroll:true});
   });
   on('report',()=>download('BackRow-review.csv','\uFEFF'+G.csv(book,s,saved,currentMarks()),'text/csv;charset=utf-8'));
   on('allPages',choosePage);on('leave',()=>discard(()=>changeBook(M.demo(en()))));
 }
 function describe(r){
   const item=page().runs[r.i],inside=area.x<=item.x+1e-6&&area.y<=item.y+1e-6&&
     area.x+area.w>=item.x+item.w-1e-6&&area.y+area.h>=item.y+item.h-1e-6;
   const scale=G.project(page(),s,area).gain;
   const after=r.pc*scale;
   return '<span class="figures">'+L.pct(r.pc)+' · '+fmt(r.px)+' px · '+fmt(r.mm)+' mm</span>'+
     (active===r.i&&inside?'<small class="'+(after+1e-7<s.limit?'flag':'ok')+'">'+t('放大后 ','Close-up ')+L.pct(after)+
       (after+1e-7<s.limit?t(' · 仍低于参考线',' · Still below the line'):'')+'</small>':'');
 }
 function list(){
   const p=page();
   const items=info.list.slice(start,start+per);
   $('metric').textContent=!info.total?t('本页没有可测的文字段，请看原图。','No measurable text. Inspect this slide visually.'):
     t('共 '+info.total+' 段文字，'+info.count+' 段低于参考线。点一段试着放大。',info.count+' of '+info.total+' runs below the line. Select one to try a close-up.');
   $('runs').innerHTML=items.map(r=>{
     const item=p.runs[r.i];
     return btn('run'+r.i,'<bdi>'+text(item.text)+'</bdi><span>'+describe(r)+'</span>'+icon('right',16),
       'run'+(r.small?' flagged':''),'data-run="'+r.i+'" '+state(active===r.i));
   }).join('')||note(t('图片、转成轮廓的字和扫描件可直接在原图上框选。空列表不能说明页面读得清。','Select the detail manually for screenshots, outlined text or scans. An empty list cannot establish readability.'),'note');
   $('range').hidden=info.total<=per;
   $('earlier').disabled=start===0;$('later').disabled=start+per>=info.total;
   $('offset').textContent=start+1+'–'+Math.min(info.total,start+per)+' / '+info.total;
   $('ruleNote').textContent=(p.skipped?t('另有 '+p.skipped+' 段未测。',p.skipped+' runs skipped. '):'')+
     t('从小到大显示估计字号，占含黑边的整幅高度、投影像素和幕布上的毫米数。只看文字层。图里的字、上标和页脚请另行核对。','Sorted by nominal em height. Values show share of total projection height including bars, projector pixels and millimetres on screen. Check images, footers and superscripts manually.');
 }
 async function paint(detail){
   stop();
   const c=new AbortController();controller=c;
   $('theatre').setAttribute('aria-busy','true');
   $('trial').disabled=true;
   let src;
   try{
     src=detail?await M.surface(page(),s,area,c.signal):$('thumb');
     M.check(c.signal);
     const frame=M.frame(src,s);M.put($('projection'),frame);M.release(frame);
     view=detail;bar();$('theatre').dataset.view=detail?'detail':'whole';
     return true;
   }catch(e){
     if(c.signal.aborted)return false;
     if(detail){
       const fallback=M.frame($('thumb'),s);M.put($('projection'),fallback);M.release(fallback);
       view=false;bar();$('theatre').dataset.view='whole';
     }
     throw e;
   }finally{
     if(detail)M.release(src);
     if(controller===c){
       $('theatre').removeAttribute('aria-busy');$('trial').disabled=false;
       controller=null;
     }
   }
 }
 async function change(next,detail=true,id=-1){
   area=next;active=id;positions.set(index,area);V.position(page(),area,s);list();
   return paint(detail);
 }
 const refresh=()=>{
   s=V.refresh(options);on('ruler',settings);
 };
 async function draw(){
   refresh();info=G.measure(page(),s);
   bar();exercise();progress();list();
   V.position(page(),area,s);
   await paint(view);
   $('work').dataset.ready='yes';
 }
 function accept(raw,i,n=positions.get(i)||initial(book.pages[i])){
   stop();index=i;M.put($('thumb'),raw);M.release(raw);
   area=n;start=0;active=-1;view=false;answer=null;
   $('map').style.aspectRatio=page().w+' / '+page().h;
   $('map').style.maxWidth=Math.max(5,Math.min(900,244*page().w/page().h))+'px';
 }
 async function changeBook(next,first){
   const raw=first||await M.surface(next.pages[0],G.screen(options));
   const old=book;book=next;
   saved=[];positions=new Map();marks=new Map();
   accept(raw,0);await draw();await M.dispose(old);
 }
 async function jump(i,region){
   if(i===index&&!region)return;
   const p=book.pages[i];G.guard(p,'page');
   const raw=await L.busy(t('正在绘制','Drawing slide'),signal=>M.surface(p,s,G.full(),signal));
   accept(raw,i,region);if(region){view=true;positions.set(i,area);}
   await draw();$('theatre').scrollIntoView({block:'nearest'});
 }
 function choosePage(){L.pagePicker(book,s,index,currentMarks(),jump);}
 function settings(){
   L.room(options,async next=>{
     if(next.format!==options.format){
       const image=await L.busy(t('重绘课件','Redrawing'),signal=>M.surface(page(),G.screen(next),G.full(),signal));
       M.put($('thumb'),image);M.release(image);
     }
     options=next;await draw();
   });
 }
 function moveSeat(n){
   options={...options,seat:n};refresh();progress();
 }
 function discard(fn){
   if(book.kind==='demo'&&!saved.length&&!marks.size)return fn();
   show(t('移除当前试读？','Clear this session?'),
     note(t('当前课件、选框和试读记录会从页面移除，不影响原文件。','The slide, saved areas and reviews will be cleared. The source file stays unchanged.')),
     btn('keep',t('保留','Keep'))+btn('clear',t('继续','Continue'),'primary'));
   on('keep',close);on('clear',()=>{close();return fn();});
 }
 function examples(){
   show(t('换个练习','Practice slides'),
     btn('demoText',t('校车时刻表 · 有文字层','Bus timetable · with text'),'option')+
     btn('demoImage',t('同一页的截图 · 无文字层','Same slide · screenshot only'),'option')+
     note(t('这两份练习来自同一份虚构时刻表。第二份只有图片，试着自己框选时间。','Both show the same fictional timetable. The second is a flat image. Try drawing the box yourself.')));
   for(const image of [false,true])on(image?'demoImage':'demoText',()=>{
     close();return discard(()=>changeBook(M.demo(en(),image)));
   });
 }
 async function open(file){
   if(!file)return;
   let next,first;
   try{
     await L.busy(t('正在读取课件','Reading slides'),async(signal,step)=>{
       next=await M.load(file,{signal,step});
       first=await M.surface(next.pages[0],G.screen(options),G.full(),signal);
     });
   }catch(e){await M.dispose(next);M.release(first);throw e;}
   return changeBook(next,first);
 }
 function store(){
   if(saved.some(v=>v.index===index&&['x','y','w','h'].every(k=>Math.abs(v.area[k]-area[k])<.00001))){
     toast(t('这个选框已保存。','This box is already saved.'));return;
   }
   G.guard(saved.length<M.caps.areas,'areas');
   saved.push({index,area:{...area}});bar();toast(t('已存到本次试读，点「导出」查看。','Saved for this session. Select Export to review.'));
 }
 function exportMenu(){
   const list=saved.length?saved:[{index,area}];
   const explain=saved.length?t('PDF 只用已存选框，按保存顺序排列。','The PDF uses saved boxes in the order you added them.'):
     t('还没存选框，PDF 将使用当前选框。','No saved boxes. The PDF will use the current box.');
   show(t('导出讲解页','Export close-ups'),
     note(explain+' '+t('每个选框先给一张带框整页，再给一张放大图。','Each box produces a marked overview followed by a close-up.'),'note')+
     '<div class="pageList" id="saved">'+list.map((v,i)=>row(
       btn('',(i+1)+' · '+L.title(v.index)+'　× '+fmt(G.project(book.pages[v.index],s,v.area).gain,2),'soft grow','data-jump="'+i+'"')+
       (saved.length?btn('',t('移除','Remove'),'link','data-drop="'+i+'"'):''))).join('')+'</div>'+
     note(t('另存图片版 PDF，包含所选页的全部可见内容。没有可搜索的文字、动画或批注。请留好原稿并检查导出结果。','The new raster PDF includes the entire rendered slide for each box. No searchable text, animation or annotations. Keep your originals and review the result.'))+
     note(t('PNG 只导出当前框内的放大画面，分辨率与投影设置一致。','PNG saves the current close-up at the selected projector resolution.')),
     btn('png',t('当前放大图 PNG','Current PNG'))+btn('pdf',icon('download')+'PDF · '+list.length*2+t(' 页',' pages'),'primary'),'wide');
   on('saved',e=>{
     const drop=e.target.closest('[data-drop]'),to=e.target.closest('[data-jump]');
     if(drop){saved.splice(+drop.dataset.drop,1);bar();exportMenu();}
     if(to){const v=list[+to.dataset.jump];close();return jump(v.index,v.area);}
   });
   on('png',async()=>{
     const data=await L.busy(t('导出放大图','Saving close-up'),signal=>M.png(page(),s,area,signal));
     download('BackRow-'+(index+1)+'.png',data,'image/png');
   });
   on('pdf',async()=>{
     const data=await L.busy(t('生成讲解页','Preparing slides'),(signal,step)=>M.pdf(book,list,s,{signal,step}));
     download('BackRow-slides.pdf',data,'application/pdf');
   });
 }
 on('export',exportMenu);on('store',store);on('open',()=>$('source').click());
 on('source',e=>{
   const f=e.target.files[0];e.target.value='';
   if(!f)return;
   if(saved.length||marks.size)return discard(()=>open(f));
   return open(f);
 },'change');
 on('practice',examples);on('pages',choosePage);
 on('prev',()=>jump(index-1));on('next',()=>jump(index+1));
 on('limit',settings);on('room',settings);
 on('whole',()=>paint(false));on('detail',()=>paint(true));
 on('trial',()=>V.trial(options,view,paint));
 on('suggest',()=>change(initial(page())));
 on('precise',()=>V.precise(area,change));
 on('seat',e=>moveSeat(e.target.valueAsNumber),'input');
 on('seats',e=>{
   const b=e.target.closest('[data-seat]');if(!b)return;
   const v=b.dataset.seat;moveSeat(+v);
   $('seats').querySelector('[data-seat="'+v+'"]').focus({preventScroll:true});
 });
 on('earlier',()=>{start-=per;list();});
 on('later',()=>{start+=per;list();});
 on('runs',async e=>{
   const item=e.target.closest('[data-run]');if(!item)return;
   const n=+item.dataset.run;
   await change(G.focus(page(),s,page().runs[n]),true,n);
   $('theatre').scrollIntoView({block:'nearest'});
 });
 on('help',L.help);
 on('language',async()=>{
   language(true);
   if(book.kind==='demo'){
     const next=M.demo(en(),book.image),raw=await M.surface(next.pages[0],s);
     const old=book;book=next;M.put($('thumb'),raw);M.release(raw);active=-1;start=0;await M.dispose(old);
   }
   await draw();
 });
 V.bind(()=>area,change);
 const observer=new ResizeObserver(()=>{if(book)refresh();});
 observer.observe($('view'));
 changeBook(M.demo(en())).catch(error);
})();
