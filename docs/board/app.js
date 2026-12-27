'use strict';
(()=>{
 const {$,h,toast,icon,download}=Kit;
 const B=BoardPixels,E=BoardEdges,L=BoardLanguage,{tr,t,lang}=L;
 const modal=$('modal'),source=$('sourceCanvas'),output=$('output');
 const action=(id,label,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+label+'</button>';
 const buttons=(...items)=>'<div class="buttons">'+items.join('')+'</div>';
 const hint=value=>'<p class="hint">'+value+'</p>';
 const opt=(value,label,selected=false)=>'<option value="'+value+'"'+(selected?' selected':'')+'>'+h(label)+'</option>';
 const show=(id,value)=>{$(id).textContent=value;$(id).hidden=!value;};
 const frameId=f=>String.fromCharCode(65+f.id);
 const label=f=>t('photo')+' '+frameId(f);
 const pixelLimit=22000000;
 let frames=[],index=0,edit='mask',view='merged',ratio=0,style='color',demo=false;
 let undo=[],redo=[],currentCorner=0,drag=null,result=null,diffData=null;
 let original=null,rectified=null,busy=false,session=0,drawHandle=0;
 const active=()=>frames[index];
 const moveStep=()=>Math.max(1,Math.min(3,Math.round(Math.max(active().width,active().height)/1700)));
 function dialog(title,body,wide=false){
   session++;$('dialogTitle').textContent=title;$('details').innerHTML=body;
   modal.classList.toggle('wide',wide);show('warn','');
   if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 function close(){session++;modal.close();$('details').replaceChildren();}
 function fail(error){show(modal.open?'warn':'error',L.describe(error));}
 function clearNotices(){show('error','');show('status','');}
 function withBusy(flag){
   busy=flag;document.body.classList.toggle('busy',flag);
   $('upload').disabled=flag;$('add').disabled=flag;
   if('inert' in $('desk'))$('desk').inert=flag;
 }
 const cloneFrames=()=>frames.map(f=>({...f,quad:f.quad.map(v=>[...v]),masks:f.masks.map(v=>[...v])}));
 const state=()=>({frames:cloneFrames(),index,edit,ratio,style,corner:currentCorner});
 function remember(snapshot=state()){
   undo.push(snapshot);if(undo.length>60)undo.shift();redo=[];
 }
 function restore(stack,reverse){
   if(busy||drag||!stack.length)return;
   reverse.push(state());
   const data=stack.pop();frames=data.frames;index=data.index;edit=data.edit;
   ratio=data.ratio;style=data.style;currentCorner=data.corner;clearNotices();draw();
 }
 function selectAt(i){
   if(i<0||i>=frames.length||busy||drag)return;
   index=i;currentCorner=0;edit=active().reviewed?'mask':'corners';show('error','');draw();
 }
 function loadDemo(){
   frames=BoardDemo.frames().map((f,id)=>({...f,id}));ratio=2;style='color';index=0;
   demo=true;currentCorner=0;edit='mask';view='merged';undo=[];redo=[];clearNotices();draw();
 }
 async function readFrame(file,id){
   if(file.size>24*1048576)throw Error('image');
   let bmp;
   try{
     const info=PhotoFields.parse(new Uint8Array(await file.arrayBuffer()));
     bmp=await PhotoRender.bitmap(file,info);
   }catch{throw Error('image');}
   const tmp=document.createElement('canvas');
   try{
     if(Math.min(bmp.width,bmp.height)<24)throw Error('image');
     const factor=Math.min(1,3072/Math.max(bmp.width,bmp.height),Math.sqrt(5100000/(bmp.width*bmp.height)));
     const width=tmp.width=Math.round(factor*bmp.width),height=tmp.height=Math.round(factor*bmp.height);
     const c=tmp.getContext('2d',{willReadFrequently:true});
     c.fillStyle='#fff';c.fillRect(0,0,width,height);
     c.imageSmoothingQuality='high';c.drawImage(bmp,0,0,width,height);
     const data=c.getImageData(0,0,width,height).data;
     const f={id,width,height,data,quad:B.whole(),masks:[],reviewed:false};
     const q=E.suggest(f);if(q){f.quad=q;f.suggested=true;}
     return f;
   }finally{bmp.close();tmp.width=tmp.height=1;}
 }
 async function load(files){
   if(busy||drag||modal.open||!files.length)return;
   const base=demo?[]:frames;
   clearNotices();withBusy(true);
   try{
     if(base.length+files.length>6)throw Error('count');
     if(files.reduce((n,f)=>n+f.size,0)>96*1048576)throw Error('batch');
     const next=base.slice();
     let pixels=next.reduce((n,f)=>n+f.width*f.height,0);
     for(const [i,file] of files.entries()){
       show('status',tr('在本机读取 ','Reading locally ')+(i+1)+' / '+files.length);
       const id=[0,1,2,3,4,5].find(v=>!next.some(f=>f.id===v));
       const f=await readFrame(file,id);
       pixels+=f.width*f.height;if(pixels>pixelLimit)throw Error('memory');
       next.push(f);
     }
     frames=next;index=base.length;demo=false;undo=[];redo=[];
     if(!base.length){ratio=0;style='color';}
     currentCorner=0;edit='corners';view='merged';show('status','');draw();
   }catch(e){show('status','');fail(e);}
   finally{withBusy(false);}
 }
 function raster(data,width,height,target=document.createElement('canvas')){
   target.width=width;target.height=height;
   target.getContext('2d').putImageData(new ImageData(data,width,height),0,0);
   return target;
 }
 function fit(target,box,w,h,limit=1440){
   const scale=Math.min(1,limit/Math.max(w,h));
   target.width=Math.max(2,Math.round(w*scale));target.height=Math.max(2,Math.round(h*scale));
   box.style.maxWidth='min(100%, '+Math.round(440*w/h)+'px)';
 }
 const thumbs=new WeakMap();
 function film(){
   $('film').innerHTML=frames.map((f,i)=>'<button class="frame" data-frame="'+i+'" aria-pressed="'+(i===index)+'"><canvas aria-hidden="true" width="200" height="118"></canvas><span><strong>'+label(f)+'</strong>'+
     '<small class="'+(f.reviewed?'':'pending')+'">'+(f.reviewed?icon('check',13)+t('ready'):t('review'))+'</small></span></button>').join('');
   $('film').querySelectorAll('canvas').forEach((el,i)=>{
     const f=frames[i],c=el.getContext('2d'),r=Math.min(el.width/f.width,el.height/f.height);
     if(thumbs.has(f.data)){c.putImageData(thumbs.get(f.data),0,0);return;}
     const tmp=raster(f.data,f.width,f.height);
     c.fillStyle='#e1e6e2';c.fillRect(0,0,el.width,el.height);
     c.drawImage(tmp,(el.width-f.width*r)/2,(el.height-f.height*r)/2,f.width*r,f.height*r);
     thumbs.set(f.data,c.getImageData(0,0,el.width,el.height));
     tmp.width=tmp.height=1;
   });
   const strip=$('film'),item=strip.children[index];
   if(item){
     const a=item.getBoundingClientRect(),b=strip.getBoundingClientRect();
     if(a.left<b.left)strip.scrollLeft+=a.left-b.left-2;
     if(a.right>b.right)strip.scrollLeft+=a.right-b.right+2;
   }
   $('prev').disabled=index===0;$('next').disabled=index===frames.length-1;
 }
 function options(){
   const ratios=[[0,tr('跟随首张','Auto')],[2,'2 ∶ 1'],[16/9,'16 ∶ 9'],[4/3,'4 ∶ 3'],[3,'3 ∶ 1'],[1,'1 ∶ 1'],[3/4,'3 ∶ 4'],[1/Math.SQRT2,'A4 ↕']];
   $('ratio').innerHTML=ratios.map(([k,v])=>opt(k,v,k===ratio)).join('');
   $('mode').innerHTML=['color','white','chalk'].map((k,i)=>opt(k,t(['original','white','chalk'][i]),style===k)).join('');
   $('demo').hidden=!demo;$('export').disabled=!frames.length;
   $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
   $('desk').hidden=!frames.length;$('blank').hidden=!!frames.length;
 }
 function previewSize(){
   return B.size(frames[0],ratio,1280,1048576);
 }
 const percent=(n,total)=>n&&n/total<.0005?'<0.1%':(100*n/total).toFixed(1).replace(/\.0$/,'')+'%';
 function renderResult(){
   if(view==='diff'&&frames.length<2)view='merged';
   $('diff').disabled=frames.length<2;
   for(const k of ['merged','origin','diff'])$(k).setAttribute('aria-pressed',String(k===view));
   const {width:w,height:hgt,counts,owners}=result;
   const amount=owners.length;
   let data,caption;
   if(view==='origin'){
     data=B.map(result);
     caption=tr('颜色对应照片，斜纹表示没有可用来源。','Colors show sources. Stripes mean no coverage.');
   }else if(view==='diff'){
     if(!diffData)diffData=B.differences(frames,result);
     data=diffData.data;
     caption=tr('橙色像素差异较大，约占 ','Large differences in orange · ')+percent(diffData.count,amount)+tr('。请核对是否擦改或错位。','. Check edits and alignment.');
   }else{
     data=B.paper(result,style);
     caption=counts[0]?tr('空白部分没有拍到，换张照片或调整遮挡框。','Gaps have no source. Add a photo or check the masks.'):
       tr('点击笔记，查看这一点来自哪张照片。','Tap the board to see which photo supplies that point.');
   }
   raster(data,w,hgt,output);$('showBox').style.maxWidth='min(100%, '+Math.round(440*w/hgt)+'px)';
   $('credits').innerHTML=frames.map((f,j)=>'<button class="part" data-credit="'+j+'" title="'+label(f)+'"><i style="background:rgb('+B.palette[j+1].join(',')+')"></i>'+frameId(f)+' · '+h(percent(counts[j+1],amount))+'</button>').join('')+
     (counts[0]?'<span class="part hole"><i></i>'+t('off')+' · '+h(percent(counts[0],amount))+'</span>':'');
   $('summary').textContent=caption;
 }
 function updateResult(){
   const {width,height}=previewSize();
   result=B.combine(frames,width,height);diffData=null;renderResult();
 }

 function sourceData(){
   const f=active();
   if(!original||original.bytes!==f.data){
     if(original)original.canvas.width=original.canvas.height=1;
     original={bytes:f.data,canvas:raster(f.data,f.width,f.height)};
   }
   if(edit==='corners')fit(source,$('canvasBox'),f.width,f.height);
   else{
     const {width,height}=previewSize();
     const data=B.warp(f,width,height);
     rectified=raster(data,width,height,rectified||undefined);fit(source,$('canvasBox'),width,height);
   }
 }
 function paintCorners(c,w,h,scale){
   const f=active(),q=drag?.quad||f.quad;
   const path=()=>{
     c.beginPath();q.forEach(([x,y],i)=>i?c.lineTo(x*w,y*h):c.moveTo(x*w,y*h));c.closePath();
   };
   path();c.rect(0,0,w,h);c.fillStyle='#081c1bc0';c.fill('evenodd');
   path();c.lineWidth=2*scale;c.strokeStyle=B.valid(q)?'#b7fa6c':'#ff8566';c.stroke();
   if(B.valid(q)){
     const m=B.matrix(q);
     c.lineWidth=1*scale;c.strokeStyle='#ffffff55';c.setLineDash([5*scale,4*scale]);
     for(const i of [1/3,2/3])for(const [p0,p1] of [[[0,i],[1,i]],[[i,0],[i,1]]]){
       const a=B.project(m,...p0),b=B.project(m,...p1);
       c.beginPath();c.moveTo(a[0]*w,a[1]*h);c.lineTo(b[0]*w,b[1]*h);c.stroke();
     }
     c.setLineDash([]);
   }
   q.forEach(([x,y],i)=>{
     const r=11*scale,X=x*w,Y=y*h;
     const u=Math.max(r,Math.min(w-r,X)),v=Math.max(r,Math.min(h-r,Y));
     c.beginPath();c.arc(u,v,r*.94,0,Math.PI*2);
     c.fillStyle=i===currentCorner?'#e0ff78':'white';c.fill();c.strokeStyle='#126752';c.lineWidth=scale*1.5;c.stroke();
     c.fillStyle='#173e32';c.textAlign='center';c.textBaseline='middle';c.font='bold '+12*scale+'px sans-serif';
     c.fillText(String(i+1),u,v+scale*.5);
   });
 }
 function paintBox(c,r,w,h,scale,i){
   const x=r[0]*w,y=r[1]*h,dx=(r[2]-r[0])*w,dy=(r[3]-r[1])*h;
   c.save();
   c.fillStyle='#db522f52';c.fillRect(x,y,dx,dy);
   c.strokeStyle='#ffb292';c.lineWidth=1.8*scale;
   c.setLineDash([6*scale,3*scale]);c.strokeRect(x+scale,y+scale,dx-2*scale,dy-2*scale);
   if(i!=null&&dx>20*scale&&dy>18*scale){
     const label='#'+(i+1);
     c.font='bold '+11.5*scale+'px sans-serif';c.textBaseline='middle';c.textAlign='left';
     c.fillStyle='#ac462b';c.fillRect(x,y,Math.min(dx,c.measureText(label).width+12*scale),19*scale);
     c.fillStyle='#fff';c.fillText(label,x+5*scale,y+10*scale);
   }
   c.restore();
 }
 function paint(){
   const w=source.width,h=source.height,c=source.getContext('2d');
   const scale=Math.min(Math.max(.45,w/Math.max(1,source.clientWidth)),w/35,h/35);
   c.drawImage(edit==='corners'?original.canvas:rectified,0,0,w,h);
   if(edit==='corners')paintCorners(c,w,h,scale);
   else{
     active().masks.forEach((r,i)=>paintBox(c,r,w,h,scale,i));
     if(drag?.box)paintBox(c,drag.box,w,h,scale,null);
   }
 }
 function handles(){
   const f=active(),c=$('editTools');
   $('sourceName').textContent=label(f);
   for(const key of ['corners','mask'])$(key).setAttribute('aria-pressed',String(edit===key));
   $('mask').disabled=!f.reviewed;
   if(edit==='mask'){
     c.innerHTML='<span class="tag">'+tr('排除 '+f.masks.length+' 处',f.masks.length+' excluded')+'</span>'+
       action('clear',t('clear'))+action('nextPhoto',tr('下一张','Next photo')+' '+icon('right',14),'link');
     $('nextPhoto').disabled=frames.length<2;$('nextPhoto').onclick=()=>selectAt((index+1)%frames.length);
     $('clear').disabled=!f.masks.length;$('clear').onclick=()=>{remember();f.masks=[];draw();};
     $('tip').textContent=tr('拖动框住人影或反光，点框内可移除。按上方顺序取第一张没有遮挡标记的照片。','Drag across people or glare. Tap a rectangle to remove it. The first unmarked photo supplies each point.');
   }else{
     c.innerHTML='<div class="corners">'+[0,1,2,3].map(i=>'<button data-point="'+i+'" aria-pressed="'+(currentCorner===i)+'" aria-label="'+tr('角 ','Corner ')+(i+1)+'">'+(i+1)+'</button>').join('')+'</div>'+
       '<div class="padder">'+['←','↑','↓','→'].map((v,i)=>'<button data-tweak="'+i+'">'+v+'</button>').join('')+'</div>'+
       action('auto',t('auto'))+action('full',t('full'))+action('rotate',tr('板面右转','Turn board'))+
       (index?action('align',tr('对齐首张','Align to first'),'soft'):'')+
       action('confirm',t('confirm'),'primary');
     if(index)$('align').onclick=alignToFirst;
     $('auto').onclick=()=>{
       const next=E.suggest(f);
       if(!next){fail(Error('edges'));return;}
       changeQuad(next);
     };
     $('full').onclick=()=>changeQuad(B.whole());
     $('rotate').onclick=()=>{
       remember();f.quad=[f.quad[3],...f.quad.slice(0,3)];f.masks=f.masks.map(([x,y,X,Y])=>[1-Y,x,1-y,X]);
       currentCorner=0;f.reviewed=false;f.suggested=false;draw();
     };
     $('confirm').onclick=()=>{
       if(!B.valid(f.quad)){fail(Error('corners'));return;}
       remember();f.reviewed=true;f.suggested=false;edit='mask';clearNotices();draw();
     };
     $('tip').textContent=tr('各图使用板面相同的四个角。1 左上、2 右上、3 右下、4 左下。拖动角点，或选编号再点照片，方向键微调。','Use the same four corners in every photo. Start top left and go clockwise. Drag or choose a number and tap the photo. Nudge with arrows.');
   }
 }
 function pending(){
   const todo=frames.filter(f=>!f.reviewed),words=[];
   if(todo.length){
     words.push(tr('请确认照片 ','Check photo ')+todo.map(frameId).join(' / ')+tr(' 的四角。自动建议可能选错边框。',' corners. Edge suggestions can be wrong.'));
     if(!active().reviewed&&!active().suggested)words.push(tr('当前照片请手动定位。','Adjust this photo manually.'));
   }
   if(frames.length===1)words.push(tr('只有一张照片时，可校正透视。遮挡框内将留白。','With one photo, exclusions remain blank.'));
   if(frames.length>1&&frames.every(f=>!f.masks.length))words.push(tr('当前没有遮挡框，合成只用第一张。','No exclusions yet. Only the first photo is used.'));
   show('check',words.join(' '));
 }
 function draw(){
   stopPaint();
   options();film();
   if(!frames.length){
     original=null;rectified=null;result=null;diffData=null;
     $('editTools').replaceChildren();$('credits').replaceChildren();
     source.width=source.height=output.width=output.height=1;return;
   }
   sourceData();paint();handles();updateResult();pending();
 }
 function changeQuad(q){
   if(!B.valid(q)){fail(Error('corners'));return;}
   remember();const f=active();f.quad=q;f.reviewed=false;f.suggested=false;
   show('error','');draw();
 }
 function nudge(dir,factor=1){
   if(!frames.length||edit!=='corners'||drag)return;
   const f=active(),by=moveStep()*factor;
   const p=f.quad.map(q=>q.slice());
   const [dx,dy]=[[-1,0],[0,-1],[0,1],[1,0]][dir];
   const pt=p[currentCorner];pt[0]=B.clamp(pt[0]+by*dx/f.width);pt[1]=B.clamp(pt[1]+by*dy/f.height);
   if(pt[0]!==f.quad[currentCorner][0]||pt[1]!==f.quad[currentCorner][1])changeQuad(p);
 }
 function point(e,el=source){
   const r=el.getBoundingClientRect();
   return [B.clamp((e.clientX-r.left)/r.width),B.clamp((e.clientY-r.top)/r.height)];
 }
 function loupe(p){
   const el=$('loupe'),c=el.getContext('2d'),img=original.canvas;
   const span=Math.min(img.width,img.height,Math.max(30,Math.min(175,96*img.width/source.clientWidth/3.8)));
   el.hidden=false;el.style.top='7px';el.style.left=p[0]>.5?'7px':'auto';el.style.right=p[0]>.5?'auto':'7px';
   c.fillStyle='#102a2b';c.fillRect(0,0,282,282);
   c.drawImage(img,img.width*p[0]-span/2,img.height*p[1]-span/2,span,span,0,0,282,282);
   c.beginPath();c.moveTo(141,10);c.lineTo(141,272);c.moveTo(10,141);c.lineTo(272,141);
   c.strokeStyle='#133b35';c.lineWidth=5;c.stroke();c.lineWidth=2;c.strokeStyle='#e5ff83';c.stroke();
 }
 function stopPaint(){if(drawHandle)cancelAnimationFrame(drawHandle);drawHandle=0;}
 function queuePaint(){
   if(drawHandle)return;
   drawHandle=requestAnimationFrame(()=>{
     drawHandle=0;if(!drag)return;paint();if(drag.quad)loupe(drag.quad[currentCorner]);
   });
 }
 source.onpointerdown=e=>{
   if(drag||busy||!e.isPrimary||e.button!==0)return;
   e.preventDefault();source.setPointerCapture(e.pointerId);show('error','');source.focus({preventScroll:true});
   const p=point(e),f=active();
   drag={id:e.pointerId,anchor:p,x:e.clientX,y:e.clientY};
   if(edit==='corners'){
     const distances=f.quad.map(([x,y])=>Math.hypot((x-p[0])*source.clientWidth,(y-p[1])*source.clientHeight));
     const near=Math.min(...distances);
     if(near<26)currentCorner=distances.indexOf(near);
     drag.quad=f.quad.map(v=>v.slice());
     drag.start=f.quad[currentCorner].slice();
     drag.direct=near>=26;
     if(drag.direct)drag.quad[currentCorner]=p;
   }else drag.box=B.box(p,p);
   queuePaint();
 };
 function dragTo(e){
   const p=point(e);
   if(drag.quad){
     drag.quad[currentCorner]=drag.direct?p:p.map((v,i)=>B.clamp(drag.start[i]+v-drag.anchor[i]));
   }else drag.box=B.box(drag.anchor,p);
 }
 source.onpointermove=e=>{if(drag?.id===e.pointerId){dragTo(e);queuePaint();}};
 function release(e,cancel=false){
   if(!drag||drag.id!==e.pointerId)return;
   if(!cancel)dragTo(e);
   const item=drag;drag=null;stopPaint();$('loupe').hidden=true;
   if(source.hasPointerCapture(e.pointerId))source.releasePointerCapture(e.pointerId);
   const f=active();
   if(cancel){paint();return;}
   if(item.quad){
     if(B.valid(item.quad)){
       if(item.quad[currentCorner].some((v,i)=>Math.abs(v-item.start[i])>1e-8)){changeQuad(item.quad);return;}
     }else fail(Error('corners'));
     paint();handles();return;
   }
   const [x,y,X,Y]=item.box;
   if(Math.hypot(e.clientX-item.x,e.clientY-item.y)<4){
     const i=f.masks.findLastIndex(r=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3]);
     if(i>=0){remember();f.masks.splice(i,1);}
     else toast(L.describe(Error('small')));
   }else if((X-x)*source.clientWidth<3||(Y-y)*source.clientHeight<3)toast(L.describe(Error('small')));
   else if(f.masks.length>=120)fail(Error('masks'));
   else{remember();f.masks.push(item.box);}
   draw();
 }
 source.onpointerup=e=>release(e);source.onpointercancel=e=>release(e,true);
 source.onlostpointercapture=e=>release(e,true);
 source.onkeydown=e=>{
   const dir=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].indexOf(e.key);
   if(dir>=0&&edit==='corners'){e.preventDefault();nudge(dir,e.shiftKey?10:1);}
 };

 function alignToFirst(){
   if(!index)return;
   const target=active(),first=frames[0];
   if(!first.reviewed){
     show('error',tr('请先核对首张照片的四角。','Confirm corners in the first photo first.'));return;
   }
   const proposal=BoardAlign.refine(first,target,ratio);
   if(!proposal){
     dialog(tr('保留原四角','Corners unchanged'),
       hint(tr('没有找到足够可靠的改进。可能已经对齐，或者笔迹太少、重复、变动或错位较大。请手动核对四角。','No reliable improvement found. The photos may already match or have sparse, repeated, changed or badly misaligned marks. Check corners manually.')));
     return;
   }
   const {quad,w,h:height,n,before,after}=proposal;
   const updated={...target,quad,masks:BoardAlign.remapMasks(target.quad,quad,target.masks)};
   dialog(tr('按笔迹对齐首张','Align writing to first photo'),
     '<div class="note">'+tr('在 '+w+' × '+height+' 预览中，'+n+' 对匹配点的偏差中位数','Median error for '+n+' matched points at '+w+' × '+height)+'　'+
       before.toFixed(2)+' → '+after.toFixed(2)+' px</div>'+
     '<div class="alignment"><figure><figcaption>'+tr('原来','Before')+'</figcaption><canvas id="before"></canvas></figure>'+
     '<figure><figcaption>'+tr('建议','Proposed')+'</figcaption><canvas id="after"></canvas></figure></div>'+
     hint(tr('橙色标记有明显差异的地方。请对照笔迹再决定，局部擦改可能误导对齐。应用后需再次确认四角和遮挡框。','Orange marks large differences. Check the writing before applying. Edits can mislead alignment. Review corners and exclusions again.'))+
     buttons(action('cancelAdjust',t('cancel')),action('useAdjust',tr('采用建议','Apply proposal'),'primary')),true);
   for(const [f,k] of [[target,'before'],[updated,'after']]){
     const pair=[first,f],current=B.combine(pair,w,height);
     raster(B.differences(pair,current).data,w,height,$(k));
   }
   $('cancelAdjust').onclick=close;
   $('useAdjust').onclick=()=>{
     remember();target.quad=quad;target.masks=updated.masks;target.reviewed=false;target.suggested=true;
     currentCorner=0;clearNotices();close();draw();
   };
 }
 function zoom(){
   dialog(tr('放大核对','Inspect notes'),'<div class="actions">'+action('fit',tr('适应窗口','Fit'))+
    action('pixel','1 ∶ 1')+action('sourceView',t('origin'))+action('normal',t('merged'))+'</div>'+
    '<div class="compareView"><canvas id="large"></canvas></div><p class="hint" id="dimension"></p>',true);
   const {width:w,height:h}=B.size(frames[0],ratio);
   const full=B.combine(frames,w,h);
   const render=sourceMode=>{
     const data=sourceMode?B.map(full):B.paper(full,style);
     raster(data,w,h,$('large'));$('dimension').textContent=w+' × '+h+' px · '+t('off')+' '+percent(full.counts[0],w*h);
   };
   $('fit').onclick=()=>$('large').parentElement.classList.remove('large');
   $('pixel').onclick=()=>$('large').parentElement.classList.add('large');
   $('sourceView').onclick=()=>render(true);$('normal').onclick=()=>render(false);render(view==='origin');
 }
 async function encoded(data,w,h,jpeg){
   const tmp=raster(data,w,h);
   try{
     const mime=jpeg?'image/jpeg':'image/png';
     const blob=await new Promise(resolve=>tmp.toBlob(resolve,mime,.96));
     if(!blob||blob.type!==mime)throw Error('export');
     return PhotoFields.finishCanvas(await blob.arrayBuffer(),jpeg?'JPEG':'PNG',w,h).output;
   }finally{tmp.width=tmp.height=1;}
 }
 function exportBoard(){
   if(!frames.length)return;
   const missing=frames.findIndex(f=>!f.reviewed);
   if(missing>=0){
     selectAt(missing);fail(Error('wait'));$('source').scrollIntoView({block:'center'});return;
   }
   const dimensions=[3200,2048,1280].map(max=>B.size(frames[0],ratio,max)).filter((s,i,a)=>!i||s.width!==a[i-1].width||s.height!==a[i-1].height);
   dialog(t('export'),'<div class="saveOptions"><label class="field">'+tr('格式','Format')+
    '<select id="format">'+opt('png',tr('板书 PNG','Notes PNG'))+opt('pdf',tr('图像 PDF · A4','Image PDF · A4'))+opt('map',tr('来源图 PNG','Source map PNG'))+'</select></label>'+
    '<label class="field">'+tr('尺寸','Size')+'<select id="size">'+dimensions.map(({width,height},i)=>opt(i,width+' × '+height+' px')).join('')+'</select></label></div>'+
    '<div id="areas" class="note"></div><p class="hint" id="description"></p>'+
    '<label class="check"><input id="reviewed" type="checkbox">'+tr('已检查板书内容、未覆盖区域、人像和个人信息。','I checked the writing, gaps, faces and personal information.')+'</label>'+
    buttons(action('download',icon('download',16)+tr('保存到本机','Save file'),'primary')));
   const key=session;
   function update(){
     const {width:w,height:h}=dimensions[+$('size').value];
     const {counts}=B.assignment(frames,w,h);
     $('areas').textContent=frames.map((f,i)=>frameId(f)+' '+percent(counts[i+1],w*h)).concat(t('off')+' '+percent(counts[0],w*h)).join(' · ');
     $('areas').classList.toggle('warning',counts[0]>0);
     $('description').textContent=$('format').value==='map'?
       tr('纯色来源图与笔记同尺寸，颜色对应下方图例，米色为缺图。来源图不含原图内容。','A solid color per source, matching the note dimensions. Beige marks gaps. No photo content is included.'):
       tr('笔记只含渲染后的板面，缺图处留白。来源和差异提示不会印上去。','Only the merged board is saved. Gaps stay white. Maps and difference markers are excluded.');
     if($('format').value==='map'){
       $('description').insertAdjacentHTML('beforeend','<br>'+frames.map((f,i)=>'<b style="color:rgb('+B.palette[i+1].join(',')+')">■ '+label(f)+'</b>').join('　'));
     }
     const blank=counts[0]===w*h;
     show('warn',blank?L.describe(Error('blank')):'');
     $('reviewed').checked=false;$('download').disabled=true;
     $('reviewed').onchange=()=>{$('download').disabled=blank||!$('reviewed').checked;};
   }
   $('format').onchange=update;$('size').onchange=update;update();
   $('download').onclick=async()=>{
     if(!$('reviewed').checked)return;
     const format=$('format').value,{width:w,height:h}=dimensions[+$('size').value];
     for(const id of ['download','size','format','reviewed'])$(id).disabled=true;
     try{
       const full=B.combine(frames,w,h);
       const data=format==='map'?B.map(full,true):B.paper(full,style);
       const encodedBytes=await encoded(data,w,h,format==='pdf');if(key!==session)return;
       if(format==='pdf'){
         const bytes=Binder.pdf([{width:w,height:h,bytes:encodedBytes}],'auto',false);
         download('board-notes.pdf',bytes,'application/pdf');
       }else download(format==='map'?'board-sources.png':'board-notes.png',encodedBytes,'image/png');
       close();
     }catch{
       if(key!==session)return;
       fail(Error('export'));for(const id of ['download','size','format','reviewed'])$(id).disabled=false;
     }
   };
 }
 function reorder(step){
   const next=index+step;if(!frames[next])return;
   remember();[frames[index],frames[next]]=[frames[next],frames[index]];index=next;draw();
 }
 function remove(){
   dialog(tr('移除','Remove ')+label(active()),hint(tr('移除后清空撤销记录。原始文件不会更改。','This clears undo history. Your original file stays unchanged.'))+
     buttons(action('cancel',t('cancel')),action('remove',t('delete'),'danger')));
   $('cancel').onclick=close;
   $('remove').onclick=()=>{
     frames.splice(index,1);index=Math.max(0,Math.min(index,frames.length-1));undo=[];redo=[];
     edit=active()?.reviewed?'mask':'corners';currentCorner=0;if(!frames.length)demo=false;
     clearNotices();draw();close();
   };
 }
 function reset(){
   dialog(t('reset'),hint(tr('将清除当前照片和编辑记录。需要保存的内容请先导出。','Current photos and history will be cleared. Export any notes you need first.'))+
    buttons(action('clearAll',tr('清空','Clear all')),action('loadDemo',tr('载入示例','Load demo'),'primary')));
   $('clearAll').onclick=()=>{frames=[];index=0;undo=[];redo=[];demo=false;clearNotices();draw();close();};
   $('loadDemo').onclick=()=>{loadDemo();close();};
 }
 function help(){
   dialog(t('help'),'<ol class="guide">'+[
     tr('添加 1–6 张静态 JPEG、PNG 或 WebP。多张照片请选内容未改动、四角可见的同一块平面板书。首次添加会清除示例。','Use 1–6 still JPEG, PNG or WebP photos of the same flat board with unchanged writing and four visible corners. The first import replaces both samples.'),
     tr('逐张核对四角。自动建议不准时先选角号再点照片，或拖动并用方向键调整。比例默认依据首张估算，知道实际比例时请手选。','Review all four corners. Drag or choose a number, tap and nudge. The initial aspect ratio is estimated from photo one. Set it yourself if known.'),
     tr('首张确认后，其他照片可在「校正四角」中点「对齐首张」，按笔迹匹配微调。先检查橙色差异区域再决定。','After confirming the first photo, try Align to first in Corners. Check the orange differences before deciding.'),
     tr('点「确认四角」后，在校正过的照片上框出遮挡。框要略大一些，点框内可以移除。移动角后需重新核对已有遮挡框。','Confirm corners, then draw a generous rectangle around obstructions. Tap inside a box to remove it. Recheck exclusions after moving corners.'),
     tr('从左到右，取第一张未标记该位置的照片。每张都被挡住的地方留白。可调整照片顺序或在「来源」检查取图范围。','At each point, use the first photo without an exclusion. Gaps stay white. Reorder photos or inspect Sources to check coverage.'),
     tr('「差异」标记可用照片间的颜色差异，可能来自光线、错位、擦改或遮挡。请放大对照。工具不会执行 OCR 或猜测缺失笔画。','Compare marks color differences across usable photos. These may be lighting, edits, misalignment or occlusion. Inspect closely. No OCR or generated writing.'),
     tr('单张最多 24 MiB、3600 万像素，读取后长边最多 3072 像素，全部工作图合计最多 2200 万像素。建议先用原色检查小数点和上下标。','24 MiB and 36 megapixels per input. Working images are reduced to at most 3,072 pixels on the long edge and 22 megapixels in total. Inspect small marks in Original mode.')
   ].map(s=>'<li>'+s+'</li>').join('')+'</ol>');
 }

 L.header();
 $('close').onclick=close;modal.oncancel=e=>{e.preventDefault();close();};
 $('lang').onclick=()=>{if(!busy&&!drag){L.toggle();clearNotices();draw();}};
 $('help').onclick=help;$('reset').onclick=reset;$('export').onclick=exportBoard;
 $('upload').onclick=$('add').onclick=()=>$('files').click();
 $('files').onchange=()=>{const files=Array.from($('files').files);$('files').value='';load(files);};
 $('film').onclick=e=>{const b=e.target.closest('[data-frame]');if(b)selectAt(+b.dataset.frame);};
 $('credits').onclick=e=>{const b=e.target.closest('[data-credit]');if(b)selectAt(+b.dataset.credit);};
 $('prev').onclick=()=>reorder(-1);$('next').onclick=()=>reorder(1);$('delete').onclick=remove;
 $('editTools').addEventListener('click',e=>{
   if(e.target.closest('[data-point]')){
     currentCorner=+e.target.closest('[data-point]').dataset.point;handles();paint();source.focus({preventScroll:true});
   }
   if(e.target.closest('[data-tweak]'))nudge(+e.target.closest('[data-tweak]').dataset.tweak);
 });
 $('corners').onclick=()=>{edit='corners';show('error','');draw();};
 $('mask').onclick=()=>{if(active()?.reviewed){edit='mask';draw();}};
 for(const key of ['merged','diff','origin'])$(key).onclick=()=>{view=key;renderResult();};
 output.onclick=e=>{
   const [x,y]=point(e,output),{width:w,height:h}=result;
   const i=Math.min(w-1,Math.floor(x*w)),j=Math.min(h-1,Math.floor(y*h));
   const id=result.owners[j*w+i];
   $('summary').textContent=id?tr('这里来自','Source here · ')+label(frames[id-1]):tr('这里没有可用照片。','No source at this point.');
 };
 $('zoom').onclick=zoom;
 $('ratio').onchange=()=>{remember();ratio=Number($('ratio').value);draw();};
 $('mode').onchange=()=>{remember();style=$('mode').value;view='merged';renderResult();options();};
 $('undo').onclick=()=>restore(undo,redo);$('redo').onclick=()=>restore(redo,undo);
 document.addEventListener('keydown',e=>{
   if(busy||drag||modal.open||!frames.length||!(e.ctrlKey||e.metaKey)||e.altKey)return;
   if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?restore(redo,undo):restore(undo,redo);}
   if(e.key.toLowerCase()==='y'){e.preventDefault();restore(redo,undo);}
 });
 document.addEventListener('paste',e=>{
   if(modal.open||busy)return;
   const files=Array.from(e.clipboardData?.files||[]);if(files.length){e.preventDefault();load(files);}
 });
 document.addEventListener('dragover',e=>{e.preventDefault();if(!modal.open&&!busy)document.body.classList.add('drag');});
 document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag');});
 document.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drag');load(Array.from(e.dataTransfer?.files||[]));});
 let width=innerWidth;
 window.addEventListener('resize',()=>{
   if(width===innerWidth)return;width=innerWidth;
   if(frames.length&&!drag)paint();
 });
 loadDemo();
})();
