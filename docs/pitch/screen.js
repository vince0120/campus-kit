'use strict';
const PitchScreen=(()=>{
 const {$}=Kit;
 let audience=null,screen=null,blackout=false,ready=false,serial=0,queue=Promise.resolve(),notify=()=>{},last=null;
 function isOpen(){return !!audience&&!audience.closed;}
 function sync(){
   $('cast').textContent=isOpen()?'关闭投屏':'独立投屏 ↗';
   $('black').hidden=!isOpen();
   $('black').textContent=blackout?'恢复画面':'黑屏';
   $('black').setAttribute('aria-pressed',String(blackout));
 }
 function send(){
   if(!isOpen())return;
   try{
     screen.hidden=blackout||!ready;
     if(screen.hidden){screen.width=1;screen.height=1;return;}
     const original=$('slide');
     screen.width=original.width;screen.height=original.height;
     screen.getContext('2d').drawImage(original,0,0);
   }catch{close();}
 }
 function close(){
   if(isOpen())try{audience.close();}catch{}
   audience=null;screen=null;blackout=false;sync();
 }
 function blank(){
   if(!isOpen())return;
   blackout=!blackout;send();sync();
 }
 function open(control){
   if(isOpen()){close();return;}
   const w=window.open('about:blank','_blank','popup,width=1024,height=640');
   if(!w||w.closed)throw Error('未能打开投屏窗口。请允许此页面打开弹窗。');
   try{
     const d=w.document;
     w.opener=null;
     d.title='CampusKit · 放映';
     d.documentElement.lang='zh-CN';
     d.documentElement.style.cssText='background:black;height:100%;overflow:hidden';
     d.body.style.cssText='display:grid;place-items:center;margin:0;inset:0;position:fixed;background:black';
     const canvas=d.createElement('canvas');
     canvas.setAttribute('aria-label','放映画面');
     canvas.style.cssText='max-width:100vw;max-height:100vh;object-fit:contain;width:100%;height:100%';
     d.body.replaceChildren(canvas);
     d.body.ondblclick=()=>{try{
       const f=d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen();
       f.catch(()=>{});
     }catch{}};
     w.addEventListener('keydown',e=>{
       if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
       if(control(e.code))e.preventDefault();
     });
     w.addEventListener('pagehide',()=>{if(audience===w){audience=null;screen=null;blackout=false;sync();}});
     audience=w;screen=canvas;blackout=false;send();sync();
   }catch{
     try{w.close();}catch{}
     throw Error('当前浏览器无法独立放映，请尝试桌面浏览器');
   }
 }
 function fill(ctx,x,y,width,height,r,paint){
   ctx.beginPath();ctx.fillStyle=paint;ctx.roundRect(x,y,width,height,r);ctx.fill();
 }
 const face=' "Segoe UI","Microsoft Yahei","PingFang SC",sans-serif';
 function text(ctx,value,x,y,size,color='#173d3a',weight=600,limit=1180){
   ctx.fillStyle=color;ctx.font=weight+' '+size+'px'+face;ctx.fillText(value,x,y,limit);
 }
 function draw(canvas,part,page,total,demo){
   canvas.width=1440;canvas.height=810;
   const c=canvas.getContext('2d');
   c.fillStyle='#e8eee0';c.fillRect(0,0,1440,810);
   text(c,demo?'校园观察    /    课堂示例':'课堂汇报',78,81,27);
   text(c,String(page).padStart(2,'0')+'    /    '+String(total).padStart(2,'0'),1197,81,26);
   c.fillStyle='#b3c5b7';c.fillRect(78,116,1284,2);
   if(!demo){
     text(c,part.name,78,431,89,'#173d3a',680,1270);
     return;
   }
   const labels=[
     ['哪里还有','自习空位？','从一天的座位使用，看自习空间的选择。'],
     ['先选定','观察时段','在固定的时刻记录座位有没有人使用。'],
     ['午后空位','集中在哪里？','先比较不同自习区，再回看时段差异。'],
     ['让找座位','少绕一道弯','入口处显示分区空位，给同学多一个选择。'],
     ['下次还要','记录什么？','加入不同日期，看看考试周情况是否相同。']
   ][page-1];
   text(c,labels[0],74,323,93,'#143c36',700,660);
   text(c,labels[1],74,437,93,'#143c36',700,660);
   text(c,labels[2],82,525,30,'#385c50',450,645);
   fill(c,80,649,287,61,30,'#173d3a');
   text(c,'课程小组   /   示例数据',108,689,22,'#f3f9e7',500,238);
   fill(c,803,175,555,526,35,'#16453f');
   text(c,'阅览室  A',851,251,32,'#f5fbeb');
   text(c,['14:00','09:00','15:00','17:00','19:00'][page-1],1193,251,33,'#d7e6d6');
   let free=0;
   for(let i=0;i<30;i++){
     const col=i%6,row=Math.floor(i/6),on=(i*13+page*11)%31<9+page;
     free+=on;
     const x=854+col*75+(col>2?28:0),y=299+row*57;
     fill(c,x,y,53,37,10,on?'#ddf497':'#58807b');
     if(on)fill(c,x+11,y+41,31,5,2,'#ddf497');
   }
   fill(c,856,635,20,20,5,'#ddf497');text(c,'空位  '+free,889,654,25,'#e6f7bf');
   fill(c,1109,635,20,20,5,'#58807b');text(c,'已使用  '+(30-free),1143,654,25,'#e2f0ea');
 }
 function clear(){
   serial++;ready=false;last=null;send();
   $('slide').width=1;$('slide').height=1;$('waiting').hidden=true;
 }
 function show({doc,page,count,part,demo}){
   if(ready&&last&&last.doc===doc&&last.page===page&&last.count===count&&last.name===part.name&&last.demo===demo)return queue;
   clear();const token=serial;
   $('waiting').textContent='正在准备页面…';$('waiting').hidden=false;
   const run=async()=>{
     if(token!==serial)return;
     try{
       const temp=document.createElement('canvas');
       if(doc)await Reader.render(doc,page,temp,1.5);
       else draw(temp,part,page,count,demo);
       if(token!==serial)return;
       const live=$('slide');live.width=temp.width;live.height=temp.height;
       live.getContext('2d').drawImage(temp,0,0);temp.width=1;temp.height=1;
       $('waiting').hidden=true;last={doc,page,count,name:part.name,demo};ready=true;send();
     }catch{
       if(token!==serial)return;
       $('waiting').textContent='第 '+page+' 页未能渲染，放映已黑屏。请检查原文件。';
       notify('第 '+page+' 页渲染失败');
     }
   };
   queue=queue.then(run,run);return queue;
 }
 function dispose(doc){
   clear();close();if(doc)queue.then(()=>Reader.close(doc)).catch(()=>{});
 }
 function init(fn){notify=fn;}
 window.addEventListener('pagehide',close);
 return {open,blank,close,show,dispose,init,isOpen};
})();
