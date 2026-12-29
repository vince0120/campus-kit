'use strict';
const RowStage=(()=>{
 const {$,icon}=Kit;
 const {t,fmt,metres,percent,btn,show,close,on,field,note,ready}=RowUI;
 const G=RowGeometry,M=RowMedia;
 function locate(el,area){
   const style=el.style;
   style.left=area.x*100+'%';style.top=area.y*100+'%';
   style.width=area.w*100+'%';style.height=area.h*100+'%';
 }
 function position(page,area,s){
   locate($('area'),area);
   const v=G.project(page,s,area);
   $('gain').textContent='× '+fmt(v.gain,2);
   $('in').disabled=area.w<=.01251&&area.h<=.01251;
   $('out').disabled=area.w>=.99999&&area.h>=.99999;
   $('sharpness').textContent=page.kind==='image'&&v.scale>1.01?
     t('原图选区只有 '+Math.round(area.w*page.w)+' × '+Math.round(area.h*page.h)+' 像素，放大后可能模糊。','This crop has '+Math.round(area.w*page.w)+' × '+Math.round(area.h*page.h)+' source pixels. Enlargement may look soft.'):
     t('放大后宽约 '+metres(v.physicalW)+'，请核对单位和图例是否还在框内。','About '+metres(v.physicalW)+' wide when projected. Keep the units and legend in view.');
 }
 function size(options,host,canvas){
   const s=G.screen(options,Math.max(1,host.clientWidth),Math.max(1,host.clientHeight));
   canvas.style.width=s.width+'px';canvas.style.height=s.height+'px';
   return s;
 }
 function sizeNote(s){
   const warn=!s.calibrated?t('未校准 · 仅估算','Estimated · not calibrated'):t('已用尺校准','Ruler set');
   if(s.fraction<.99999)return warn+t(' · 空间不足，缩为 ',' · Reduced to ')+percent(s.fraction,0);
   return s.exact?t('标尺已校准 · 请在离屏幕 '+fmt(s.desk)+' 厘米处试读','Ruler set · Try reading at '+fmt(s.desk)+' cm'):warn;
 }
 function refresh(options){
   const s=size(options,$('view'),$('projection'));
   $('seat').max=Math.max(30,Math.ceil(s.seat));
   $('seat').min=.5;$('seat').step=.01;$('seat').value=s.seat;
   $('distance').textContent=metres(s.seat);
   $('seat').setAttribute('aria-valuetext',metres(s.seat));
   $('seats').innerHTML=[3,6,12,18,24].map(v=>btn('',metres(v),'link',
     'data-seat="'+v+'" aria-pressed="'+(v===s.seat)+'"')).join('');
   $('ratio').innerHTML='<span>'+t('画面宽 ','Width ')+metres(s.screen)+' · '+s.w+' × '+s.h+'</span><span>'+
     t('水平视角 ','Horizontal angle ')+fmt(s.angle)+'°</span>';
   $('calibration').innerHTML='<span>'+sizeNote(s)+'</span>'+btn('ruler',t('调标尺','Set ruler')+icon('right',14),'link');
   $('calibration').classList.toggle('shrink',s.fraction<.99999);
   return s;
 }
 function trial(options,view,swap){
   let observer,actual=false;
   function adjust(){
     if(!$('large')||!$('modal').open)return;
     const host=$('large'),image=$('trialImage');
     const fit=G.screen(options,Math.max(1,host.clientWidth),Math.max(1,host.clientHeight));
     if(fit.fraction>=.99999)actual=false;
     const s=actual?G.screen(options,8192,8192):fit;
     host.classList.toggle('pan',actual);
     image.style.width=s.width+'px';image.style.height=s.height+'px';
     $('fitMode').hidden=fit.fraction>=.99999;
     $('fitMode').setAttribute('aria-pressed',actual);
     $('fitMode').textContent=actual?t('适应窗口','Fit view'):t('按标尺显示','Use ruler scale');
     $('trialText').textContent=sizeNote(s)+(actual?t(' · 滑动画面看两侧。',' · Pan to see the edges.'):
       fit.fraction<.99999?t(' · 可切换到标尺尺寸。',' · Switch to ruler scale to pan.'):'');
     host.scrollLeft=Math.max(0,(host.scrollWidth-host.clientWidth)/2);
     host.scrollTop=Math.max(0,(host.scrollHeight-host.clientHeight)/2);
   }
   show(t('试读模式','Reading view'),'<div id="large" tabindex="0"><canvas id="trialImage"></canvas></div>'+
     note('','hint').replace('<p','<p id="trialText"'),
     btn('fitMode',t('按标尺显示','Use ruler scale'))+
     btn('flip',view?t('对照整页','Show whole slide'):t('看放大页','Show close-up'),'primary')+
     btn('back',t('完成','Done')),'cinema',()=>observer?.disconnect());
   const update=()=>{
     $('trialImage').setAttribute('aria-label',t('投影预览','Projector preview'));
     M.put($('trialImage'),$('projection'));
     $('flip').textContent=view?t('对照整页','Show whole slide'):t('看放大页','Show close-up');
     adjust();
   };
   update();observer=new ResizeObserver(adjust);observer.observe($('large'));
   on('back',close);on('fitMode',()=>{actual=!actual;adjust();});
   on('flip',async()=>{
     const current=$('flip');
     current.disabled=true;
     try{
       if(await swap(!view)&&current===$('flip')){view=!view;update();}
     }finally{current.disabled=false;}
   });
 }
 function bind(get,apply){
   const map=$('map');
   let gesture;
   const coords=e=>{
     const r=map.getBoundingClientRect();
     return [G.clamp((e.clientX-r.left)/r.width,0,1),G.clamp((e.clientY-r.top)/r.height,0,1)];
   };
   const valid=e=>gesture&&gesture.id===e.pointerId;
   const moved=e=>Math.hypot(e.clientX-gesture.px,e.clientY-gesture.py)>4;
   map.onpointerdown=e=>{
     if(gesture||e.button!==0||!e.isPrimary||!get())return;
     map.setPointerCapture(e.pointerId);
     gesture={id:e.pointerId,first:coords(e),px:e.clientX,py:e.clientY,start:get()};
   };
   map.onpointermove=e=>{
     if(!valid(e)||!moved(e))return;
     locate($('area'),G.corners(...gesture.first,...coords(e)));
   };
   map.onpointerup=ready(async e=>{
     if(!valid(e))return;
     const [x,y]=coords(e),a=gesture.start;
     const next=moved(e)?G.corners(...gesture.first,x,y):G.box(x-a.w/2,y-a.h/2,a.w,a.h);
     gesture=null;await apply(next);
   });
   map.onpointercancel=map.onlostpointercapture=e=>{
     if(valid(e)){locate($('area'),gesture.start);gesture=null;}
   };
   map.onkeydown=ready(e=>{
     const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
     if(!Object.hasOwn(m,e.key))return;
     e.preventDefault();const a=get(),step=e.shiftKey ? .05 : .01,[x,y]=m[e.key];
     return apply(G.box(a.x+x*step,a.y+y*step,a.w,a.h));
   });
   map.tabIndex=0;map.setAttribute('role','group');
   on('in',()=>apply(G.resize(get(),.8)));on('out',()=>apply(G.resize(get(),1.25)));
 }
 function precise(current,apply){
   const names={x:t('左边位置','Left'),y:t('顶边位置','Top'),w:t('选区宽度','Width'),h:t('选区高度','Height')};
   show(t('微调选框','Fine-tune the box'),
     note(t('按原页宽度和高度的百分比填写。左边位置加宽度、顶边位置加高度都应不超过 100%。','Use percentages of the original page. Left plus width and top plus height must stay within 100%.'))+
     '<div class="cols">'+Object.entries(names).map(([k,label])=>field(label+' (%)',
       '<input type="number" id="box'+k+'" min="0" max="100" step="any" value="'+fmt(current[k]*100,5)+'">')).join('')+'</div>',
     btn('resetBox',t('整页','Full page'))+btn('applyBox',t('放大选区','Show detail'),'primary'));
   on('resetBox',()=>{for(const [k,v] of Object.entries(G.full()))$('box'+k).value=v*100;});
   on('applyBox',()=>{
     const [x,y,w,h]=['x','y','w','h'].map(k=>$('box'+k).valueAsNumber/100);
     G.guard(x>=0&&y>=0&&w>=.0125&&h>=.0125&&x+w<=1.000001&&y+h<=1.000001,'box');
     close();return apply(G.box(x,y,w,h));
   });
 }
 return {bind,precise,refresh,trial,position};
})();
