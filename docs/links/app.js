'use strict';
(()=>{
 const {$,icon,h,toast}=Kit,C=LinkCards,A=LinkArt,T=LinkCopy,{tr}=T;
 const clone=o=>JSON.parse(JSON.stringify(o));
 const btn=(id,name,cls='')=>'<button id="'+id+'" class="'+cls+'">'+name+'</button>';
 const previous=[],future=[];
 const paper=LinkPaper(tr,navigate),scanner=LinkScanner(()=>({data,index}));
 const cache=new Map();
 let deck,index=0,kind='demo',timer,editing=null,mode='slide',data=null,codes=[],working=false;
 const fields={course:'course',name:'title',url:'url',note:'note'};
 const active=()=>deck.cards[index];
 const navigateTo=slug=>Directory.base+slug+'/'+(T.en()?'?lang=en':'');
 function example(){
   return {type:'ck-links-1',course:tr('实验方法 · 第 3 周','Lab methods · Week 3'),cards:[
     {title:tr('从图表读数据','Read the graph'),url:navigateTo('plot'),note:tr('选中 2 号点，读出上下界，再和同桌核对。','Read the bounds for point 2. Compare them with a partner.')},
     {title:tr('实验不确定度','Measurement uncertainty'),url:navigateTo('uncertainty')+'#example=gum',note:tr('换一种计算顺序，看看结果有什么不同。','Compare the results of two calculation orders.')},
     {title:tr('补全板书笔记','Recover class notes'),url:navigateTo('board'),note:tr('框出遮挡，查看两张照片各补了哪些笔迹。','Mark an obstruction. Check which photo supplied each part.')}
   ]};
 }
 function kitDeck(){
   const keys=Directory.decode(location.hash,new Set(Object.keys(CampusEnglish.cards)));
   if(!keys)return null;
   const url=Directory.base+(T.en()?'?lang=en':'')+Directory.encode(keys,new Set(keys));
   return {type:'ck-links-1',course:'CampusKit',cards:[{title:Directory.title(keys,T.en()),
     note:tr('扫码打开 '+keys.length+' 款课程工具，按需要选择。','Scan to open a collection of '+keys.length+' student tools.'),url}]};
 }
 function message(e,batch=false){
   const label=batch?tr('行','Line'):tr('卡','Card');
   return (e.row?label+' '+e.row+' · ':'')+T.explain(e);
 }
 function resetError(){ $('error').hidden=true; }
 function fail(e,batch=false){
   const el=$('dialog').open?$('modalError'):$('error');
   el.textContent=typeof e==='string'?e:message(e,batch);el.hidden=false;
 }
 function popup(title,body){
   $('heading').textContent=title;$('content').innerHTML=body+'<div id="modalError" class="error" role="alert" hidden></div>';
   $('dialog').showModal();
 }
 const close=()=>$('dialog').close();
 function snapshot(){return {deck:clone(deck),index,kind};}
 function remember(){
   previous.push(snapshot());if(previous.length>60)previous.shift();
   future.length=0;
 }
 function change(fn){
   if(working)return;
   editing=null;remember();kind='custom';fn();fill();
 }
 function undo(a,b){
   if(!a.length||working)return;
   editing=null;b.push(snapshot());
   ({deck,index,kind}=a.pop());
   fill();
 }
 function load(newDeck,source,save=true){
   if(save)remember();
   kind=source;deck=newDeck;index=0;mode='slide';editing=null;cache.clear();
   scanner.clear();fill();
 }
 function fill(){
   $('course').value=deck.course;$('name').value=active().title;$('url').value=active().url;$('note').value=active().note;
   render();
 }
 function controls(){
   const n=deck.cards.length;
   $('demo').hidden=kind!=='demo';
   $('badge').textContent=A.digits(index+1);
   $('n').textContent=n+' / '+C.limits.count;
   $('undo').disabled=!previous.length;$('redo').disabled=!future.length;
   $('dupe').disabled=$('add').disabled=n>=C.limits.count;
   $('delete').disabled=n<=1;
   $('list').innerHTML=deck.cards.map((card,i)=>{
     let host,invalid=false;
     try{host=C.address(card.url).host;C.clean(card.title,'title');C.clean(card.note,'note',true);}
     catch(e){host=T.explain(e);invalid=true;}
     const title=card.title.trim()||tr('未命名','Untitled');
     return '<article class="'+(index===i?'active ':'')+(invalid?'invalid':'')+'"><button data-index="'+i+'" class="pick" aria-pressed="'+(index===i)+'">'+
       '<span class="idx">'+A.digits(i+1)+'</span><span class="grow"><b dir="auto">'+h(title)+'</b><small>'+h(host)+'</small></span></button>'+
       '<div class="arrows">'+[-1,1].map(d=>'<button data-offset="'+d+'" data-index="'+i+'" aria-label="'+
       h((d<0?tr('前移','Move earlier'):tr('后移','Move later'))+' '+title)+'" '+(i+d<0||i+d>=n?'disabled':'')+'>'+(d<0?'←':'→')+'</button>').join('')+'</div></article>';
   }).join('');
 }
 function navigate(i,total){
   $('position').textContent=total?(i+1)+' / '+total:'—';
   $('prev').disabled=i<1;$('next').disabled=i+1>=total;
 }
 function getCode(url){
   if(!cache.has(url)){
     const code=C.make(url);C.verify(code,url);
     if(cache.size>=64)cache.delete(cache.keys().next().value);
     cache.set(url,code);
   }
   return cache.get(url);
 }
 function destination(c){
   const duplicate=c.duplicate==null?'':'<p class="caution">'+tr('与卡片 ','Same address as card ')+A.digits(c.duplicate+1)+tr(' 的网址相同。','.')+'</p>';
   $('destination').innerHTML='<b>'+h(c.host)+'</b> · '+c.url.length+' / '+C.limits.url+' B'+duplicate+
     (c.url!==active().url.trim()?'<p class="actual">'+h(c.url)+'</p>':'')+
     c.flags.map(k=>'<p class="'+(k==='encoded'?'hint':'caution')+'">'+T.flag(k)+'</p>').join('');
 }
 function visible(){
   for(const id of ['slide','print','scan'])$(id+'Panel').hidden=mode!==id||!data;
   for(const b of $('modes').children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
   $('copy').disabled=$('export').disabled=!data;
   $('nav').hidden=mode==='print'&&!data;
   if(mode!=='print')navigate(index,deck.cards.length);
 }
 function render(keepPage=false){
   clearTimeout(timer);resetError();controls();$('broken').hidden=true;
   let candidate;
   try{
     candidate=C.validate(deck);
     codes=candidate.cards.map((c,i)=>{
       try{return getCode(c.url);}catch(e){e.row=i+1;throw e;}
     });
     data=candidate;
     const c=data.cards[index];
     destination(c);visible();
     if(mode==='slide'){
       A.slide($('slide'),data,index,codes[index],T.en());
       $('slide').ariaLabel=[c.title,c.note,c.url].join(' ');
       $('status').className='hint ok';
       $('status').innerHTML=icon('check',16)+tr('已回读码内网址','QR bytes verified')+' · '+(codes[index].side-8)+' × '+(codes[index].side-8);
     }
     if(mode==='print')paper.layout(data,codes,index,keepPage);else paper.clear();
     if(mode==='scan'){scanner.paint();scanner.refresh();}
   }catch(e){
     data=null;codes=[];visible();paper.clear();$('destination').textContent='';
     $('broken').hidden=false;$('broken').textContent=message(e);
   }
 }
 function select(i,show=true){
   if(working||i<0||i>=deck.cards.length)return;
   index=i;editing=null;fill();
   if(show&&$('view').closest('.preview').getBoundingClientRect().bottom<100)
     document.querySelector('.preview').scrollIntoView({block:'start'});
 }
 function turn(step){if(mode==='print')paper.move(step);else select(index+step,false);}
 for(const [id,k] of Object.entries(fields)){
   $(id).oninput=e=>{
     if(editing!==id){remember();editing=id;}
     kind='custom';
     if(k==='course')deck.course=e.target.value;else active()[k]=e.target.value;
     clearTimeout(timer);
     if(id==='url'){data=null;codes=[];paper.clear();visible();$('broken').hidden=false;$('broken').textContent=tr('检查网址…','Checking URL…');}
     timer=setTimeout(render,145);
   };
   $(id).onblur=()=>{editing=null;};
   $(id).onchange=()=>render();
 }

 $('list').onclick=e=>{
   const b=e.target.closest('[data-index]');if(!b)return;
   const i=Number(b.dataset.index),d=Number(b.dataset.offset||0);
   if(!d){select(i);return;}
   if(i+d<0||i+d>=deck.cards.length)return;
   change(()=>{
     const card=active();
     [deck.cards[i],deck.cards[i+d]]=[deck.cards[i+d],deck.cards[i]];
     index=deck.cards.indexOf(card);
   });
 };
 $('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);
 $('count').onchange=()=>render();
 $('repeat').oninput=()=>render();
 $('erasePhoto').onclick=()=>scanner.clear();
 $('modes').onclick=e=>{
   const b=e.target.closest('[data-mode]');if(!b)return;
   mode=b.dataset.mode;render();
 };
 $('undo').onclick=()=>undo(previous,future);$('redo').onclick=()=>undo(future,previous);
 $('delete').onclick=()=>change(()=>{
   deck.cards.splice(index,1);index=Math.min(index,deck.cards.length-1);
 });
 $('dupe').onclick=()=>change(()=>{
   deck.cards.splice(index+1,0,clone(active()));index++;
 });
 $('add').onclick=()=>{change(()=>{deck.cards.push({title:'',url:'',note:''});index=deck.cards.length-1;});$('name').focus();};
 $('reset').onclick=()=>load(example(),'demo');
 $('copy').onclick=()=>{render();if(data)Kit.copy(data.cards[index].url,tr('已复制码内网址','Copied encoded URL'));};
 $('close').onclick=close;
 function bulk(){
   popup(tr('批量录入','Batch input'),
     '<p class="hint">'+tr('从表格粘贴三列，依次是标题、网址和说明，最后一列可省略。也可每行只放一个网址，标题会用域名。','Paste columns for the title, URL and optional instructions. Or use one URL per line to use host names as titles.')+'</p>'+
     '<textarea id="batch" aria-label="'+tr('批量网址','Links')+'" rows="7" spellcheck="false"></textarea>'+
     '<div class="between wrap">'+btn('exampleRows',tr('填入示例','Sample rows'),'link')+btn('jsonOpen',tr('打开卡组 JSON','Open deck JSON'),'link')+'</div>'+
     '<div class="actions">'+btn('replace',tr('替换卡组','Replace deck'),'primary')+btn('append',tr('追加到末尾','Append'))+'</div>'+
     '<p class="hint">'+tr('每组最多 32 张。替换后可以撤销。','Up to 32 cards. Replacements can be undone.')+'</p>');
   $('exampleRows').onclick=()=>{
     $('batch').value=example().cards.map(c=>[c.title,c.url,c.note].join('\t')).join('\n');
   };
   $('jsonOpen').onclick=()=>$('json').click();
   const apply=add=>{
     try{
       const rows=C.parseRows($('batch').value);
       const cards=add?[...deck.cards,...rows]:rows;
       if(cards.length>C.limits.count)throw Error('count');
       close();change(()=>{index=add?deck.cards.length:0;deck.cards=cards;if(!add)deck.course='';});
     }catch(e){fail(e,true);}
   };
   $('replace').onclick=()=>apply(false);$('append').onclick=()=>apply(true);
 }
 $('import').onclick=bulk;
 $('json').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';
   if(!file)return;
   const button=$('jsonOpen');
   try{
     if(file.size>240000)throw Error('file');
     const d=C.restore(await file.text());
     if($('dialog').open&&button===$('jsonOpen')){close();load(d,'custom');}
   }catch(e){fail(e);}
 };

 let requestedScreen=false;
 function showStage(i){
   if(!data||i<0||i>=data.cards.length)return;
   const card=data.cards[i];
   const poster=$('show');
   A.slide(poster,data,i,codes[i],T.en());
   poster.ariaLabel=[card.title,card.note,card.url].join(' ');
   $('page').textContent=A.digits(i+1)+' / '+A.digits(data.cards.length);
   $('back').disabled=!i;$('forward').disabled=i===data.cards.length-1;
   index=i;
 }
 $('present').onclick=()=>{
   render();if(!data)return;
   try{
     showStage(index);$('stage').showModal();
     requestedScreen=!document.fullscreenElement;
     if(requestedScreen)document.documentElement.requestFullscreen?.().catch(()=>{});
   }catch(e){fail(e);}
 };
 $('stage').onclose=()=>{
   if(requestedScreen&&document.fullscreenElement===document.documentElement)document.exitFullscreen?.().catch(()=>{});
   requestedScreen=false;
   fill();
 };
 $('leave').onclick=()=>$('stage').close();
 $('back').onclick=()=>showStage(index-1);$('forward').onclick=()=>showStage(index+1);
 document.addEventListener('keydown',e=>{
   if(!$('stage').open)return;
   if(['ArrowLeft','ArrowRight','PageUp','PageDown'].includes(e.key)){
     e.preventDefault();showStage(index+(['ArrowRight','PageDown'].includes(e.key)?1:-1));
   }
 });

 const dl=(name,body,type)=>Kit.download(name,body,type);
 async function saveCurrent(){
   render();if(!data)return;
   const i=index;
   try{
     const c=document.createElement('canvas');
     A.slide(c,data,i,codes[i],T.en());dl(A.digits(i+1)+'-slide.png',await A.png(c),'image/png');
   }catch(e){fail(e);}
 }
 $('png').onclick=saveCurrent;
 async function zip(){
   const packed=[];
   const add=(name,content)=>packed.push({name,file:new Blob([content])});
   const canvas=document.createElement('canvas');
   add('links.txt','\uFEFF'+A.text(data));
   add('link-cards.json',C.serialize(deck));
   for(let i=0;i<data.cards.length;i++){
     $('progress').textContent=tr('正在生成 ','Preparing ')+(i+1)+' / '+data.cards.length;
     const stem=A.digits(i+1),code=codes[i];
     const r=A.slide(canvas,data,i,code,T.en());
     const pixels=canvas.getContext('2d',{willReadFrequently:true}).getImageData(r.x,r.y,r.n,r.n).data;
     if(!C.matches(C.decode({rgba:pixels,w:r.n,h:r.n}),data.cards[i].url))throw Object.assign(Error('verify'),{row:i+1});
     add(stem+'-slide.png',await A.png(canvas));
     add(stem+'-qr.svg',C.svg(code));
     add(stem+'-qr.png',await A.png(A.picture(code)));
   }
   canvas.width=canvas.height=1;
   const file=await Packet.archive(packed);
   dl('campuskit-link-cards.zip',file,'application/zip');
 }
 function exports(){
   render();if(!data)return;
   const flagged=data.cards.filter(c=>c.flags.some(f=>f!=='encoded'));
   popup(tr('导出卡片','Export cards'),
     '<p class="hint">'+tr('整组 ZIP 含每张投屏图、独立二维码 PNG 和 SVG、文字链接清单、可恢复卡组 JSON。','The ZIP includes slide PNGs, individual QR codes as PNG and SVG, a text list and a restorable deck JSON.')+'</p>'+
     (flagged.length?'<p class="warning">'+tr('有 '+flagged.length+' 个地址含参数、片段、HTTP 或特殊主机名。请核对再分享。','Review '+flagged.length+' address(es) containing a query, fragment, HTTP or a special host before sharing.')+'</p>':'')+
     '<div class="three">'+btn('zip',tr('导出整组 ZIP','Download entire ZIP'),'primary')+
     btn('allPrint',tr('A4 打印 / PDF','Print / PDF'))+btn('allText',tr('网址清单 TXT','Text links'))+
     btn('save',tr('保存卡组 JSON','Save deck JSON'))+btn('onePNG',tr('当前投屏图','Current slide'))+
     btn('markPNG',tr('当前二维码 PNG','Current QR PNG'))+btn('markSVG',tr('当前二维码 SVG','Current QR SVG'))+'</div>'+
     '<p id="progress" class="hint" role="status">'+tr('打印后可点回扫核对，检查实际纸卡。','Verify a photo of a test print before handing cards out.')+'</p>');
   const jobs={
     zip,
     allPrint:()=>{mode='print';render();document.querySelector('.preview').scrollIntoView({block:'start'});},
     allText:()=>dl('links.txt','\uFEFF'+A.text(data),'text/plain;charset=utf-8'),
     save:()=>dl('link-cards.json',C.serialize(deck),'application/json'),
     onePNG:saveCurrent,
     markPNG:async()=>dl(A.digits(index+1)+'-qr.png',await A.png(A.picture(codes[index])),'image/png'),
     markSVG:()=>dl(A.digits(index+1)+'-qr.svg',C.svg(codes[index]),'image/svg+xml')
   };
   for(const [key,fn] of Object.entries(jobs))$(key).onclick=async()=>{
     if(working)return;
     working=true;$('modalError').hidden=true;
     const buttons=Array.from($('dialog').querySelectorAll('button'));
     buttons.forEach(b=>b.disabled=true);
     try{await fn();close();}
     catch(e){fail(e);}
     finally{buttons.forEach(b=>b.disabled=false);working=false;}
   };
 }
 $('dialog').oncancel=e=>{if(working)e.preventDefault();};
 $('export').onclick=exports;
 $('help').onclick=()=>{
   const tips=tr([
     '填写可公开给受众的网页链接。批量输入时，从表格复制标题、网址、可选说明三列，或每行一个网址。每组 1 至 32 张。',
     '每张卡显示写入二维码的完整地址。中文域名和路径会转换为浏览器的网址格式。链接不会被缩短，网页若失效请重新制卡。',
     '二维码使用 M 级纠错，四边保留 4 格白边。已回读表示生成的码和显示的网址一致。工具不会联网测试页面是否能打开。',
     '投屏时用方向键或翻页键切换。打印时用 A4 纵向、原始比例。先试印，再在回扫核对里打开照片，对准一个码框选。每次只识别一个。',
     '照片和网址只在本机处理。刷新前保存卡组。ZIP、JSON、图片和打印件包含完整网址，请检查授权参数以及链接是否会过期。'
   ],[
     'Use public web links for your audience. Paste spreadsheet columns for title, URL and optional instructions or one URL per line. Each deck holds 1–32 cards.',
     'Each slide shows the full QR payload. Non-ASCII hosts and paths use browser URL serialization. There is no shortener. If an address changes, make a new card.',
     'Codes use level M and four blank modules per side. QR verification compares encoded bytes only. The web page itself is never checked.',
     'Use arrow keys or Page Up and Page Down while presenting. Print A4 portrait at 100%. Open a photo of a test print in Verify. Drag around one code at a time.',
     'Photos and links stay on this device. Save a deck before refreshing. Files and printouts include full URLs. Review access parameters and expiration dates.'
   ]);
   popup(tr('使用说明','Using Link Cards'),'<ol>'+tips.map(v=>'<li>'+v+'</li>').join('')+'</ol>');
 };
 window.addEventListener('beforeprint',()=>{
   if(mode!=='print'&&data)paper.layout(data,codes,index);
 });
 window.addEventListener('afterprint',()=>{if(mode!=='print')paper.clear();});
 T.header();
 $('lang').onclick=()=>{
   T.toggle();
   if(kind==='demo')deck=example();
   if(kind==='kit')deck=kitDeck()||deck;
   fill();scanner.refresh();
 };
 try{
   const kit=kitDeck();
   load(kit||example(),kit?'kit':'demo',false);
 }catch{
   load(example(),'demo',false);
   fail(tr('工具单无法识别，当前显示示例。','Invalid kit. Showing the sample deck.'));
 }
})();
