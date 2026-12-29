'use strict';
(()=>{
 const {$,h,toast,download,icon}=Kit,M=Motion,G=MotionChart;
 const num=G.num,by=id=>$(id).getContext('2d'),fmt=t=>(t/M.us).toFixed(4)+' s';
 const overlay=$('overlay'),dialog=$('dialog'),limit=v=>Math.max(0,Math.min(1,v));
 const label={demo:'模拟',series:'按帧率',pts:'帧时间戳',seek:'近似定位'};
 const defaults=()=>({origin:null,a:null,b:null,along:false,cm:100});
 let media=null,frame=null,data=null,info=null,undos=[],mode='measure',view='y',first=null,cursor=null,active=null,busy=false,dirty=false;
 const show=(id,yes)=>$(id).hidden=!yes;
 const notice=msg=>{$('problem').textContent=msg;show('problem',!!msg);};
 function modal(title,body,ok='知道了',apply){
   dialog.innerHTML='<form><div class="between"><h2 id="dialogTitle">'+title+'</h2><button id="close" type="button" aria-label="关闭" class="close">'+icon('close')+'</button></div>'+
     body+'<div id="error" class="error" hidden role="alert"></div><button id="confirm" type="submit" class="primary">'+ok+'</button></form>';
   dialog.setAttribute('aria-labelledby','dialogTitle');$('close').onclick=()=>dialog.close();
   dialog.querySelector('form').onsubmit=e=>{
     e.preventDefault();
     try{apply?.();dialog.close();}
     catch(err){$('error').textContent=err.message;show('error',true);}
   };
   dialog.showModal();
 }
 function disable(on,msg='正在定位…'){
   busy=on;show('wait',on);$('wait').textContent=msg;
   for(const id of ['open','images','restore','save','time','step','sample','help'])$(id).disabled=on;
   for(const id of ['tools','undo','erase','calibration','rows','include','plot','degree']){
     const el=$(id)||document.querySelector('.'+id);el.inert=on;
   }
   $('prev').disabled=on||!frame||!frame.request;
   $('next').disabled=on||!frame||frame.request>=media.src.duration-(media.src.type==='video'?1:0);
 }
 function setMode(next){
   mode=next;first=null;cursor=null;active=null;show('lens',false);
   for(const btn of $('tools').children){
     const on=btn.dataset.mode===mode;
     btn.className=on?'primary':'';btn.setAttribute('aria-pressed',on);
   }
   tip();paint();
 }
 function tip(){
   $('tip').textContent=mode==='scale'?(first?'再点已知长度的另一端 B，按 Esc 可撤销本次选择。':'填好下方标尺长度，依次点同一运动平面内的两端 A、B。'):
     mode==='origin'?'点画面中的坐标原点。默认 x 向右、y 向上，改变原点会重算全部记录。':
     (info.cal.pixels?'点目标中心取点，按住可放大微调。':'当前用像素计量。想换算为米，请先选“标尺”并校准。')+
     (frame&&data.points.some(x=>x.at===frame.at)?' 这个时刻已有记录，再点会替换。':'');
 }
 function paint(){
   if(!frame||!info)return;
   const ctx=by('overlay'),w=data.src.width,H=data.src.height,k=w/Math.max(1,overlay.getBoundingClientRect().width);
   ctx.setTransform(overlay.width/w,0,0,overlay.height/H,0,0);ctx.clearRect(0,0,w,H);
   ctx.lineCap='round';ctx.lineJoin='round';
   const line=(a,b,color,weight=1.6)=>{
     ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=weight*k;ctx.stroke();
   };
   const circle=(a,color,r=5,fill='#204a60')=>{
     ctx.beginPath();ctx.arc(a.x,a.y,r*k,0,Math.PI*2);
     if(fill){ctx.fillStyle=fill;ctx.fill();}
     ctx.strokeStyle=color;ctx.lineWidth=1.9*k;ctx.stroke();
   };
   const mark=(a,v,color)=>{
     ctx.font='600 '+12*k+'px Segoe UI,sans-serif';
     ctx.strokeStyle='#0517289e';ctx.lineWidth=3*k;ctx.strokeText(v,a.x+6*k,a.y-8*k);
     ctx.fillStyle=color;ctx.fillText(v,a.x+6*k,a.y-8*k);
   };
   const {a,b,origin}=data.cfg,{ux,uy}=info.cal;
   if(a){
     line(a,b,'#61e7c0',2.6);
     for(const [point,name] of [[a,'A'],[b,'B']]){circle(point,'#b1ffe6',4,'#187462');mark(point,name,'#b1ffe6');}
   }
   if(origin){
     const length=29*k;
     const ex={x:origin.x+length*ux,y:origin.y+length*uy},ey={x:origin.x+length*uy,y:origin.y-length*ux};
     line(origin,ex,'#fafbff');line(origin,ey,'#fafbff');
     mark(ex,'x','#fff');mark(ey,'y','#fff');circle(origin,'#fff',2);
   }
   ctx.setLineDash([4*k,5*k]);
   for(let i=1;i<info.chosen.length;i++)line(info.chosen[i-1].point,info.chosen[i].point,'#83ddff');
   ctx.setLineDash([]);
   for(const point of data.points){
     const on=point.at===frame.at;
     if(on)circle(point,'white',10,null);
     circle(point,point.used?'#c7f2ff':'#c4cbd0',on?3.5:4.2,point.used?'#107cac':'#46505a');
   }
   if(first){circle(first,'#afffeb',5,'#193');mark(first,'A','#b1ffe6');if(cursor)line(first,cursor,'#61e7c0');}
   if(cursor){
     circle(cursor,'white',7,null);
     for(const d of [-1,1]){
       line({x:cursor.x+9*k*d,y:cursor.y},{x:cursor.x+16*k*d,y:cursor.y},'white');
       line({x:cursor.x,y:cursor.y+9*k*d},{x:cursor.x,y:cursor.y+16*k*d},'white');
     }
     const lens=$('lens'),l=by('lens'),cx=cursor.x/w*frame.image.width,cy=cursor.y/H*frame.image.height;
     const windowPx=Math.max(8,Math.min(65,frame.image.width*.12));
     l.fillStyle='#133247';l.fillRect(0,0,180,180);l.imageSmoothingEnabled=false;
     l.drawImage(frame.image,cx-windowPx/2,cy-windowPx/2,windowPx,windowPx,0,0,180,180);
     l.lineWidth=2;l.strokeStyle='#fff';l.beginPath();l.moveTo(90,0);l.lineTo(90,180);l.moveTo(0,90);l.lineTo(180,90);l.stroke();
     lens.classList.toggle('flip',cursor.x>.5*w);show('lens',true);
   }else show('lens',false);
 }
 function display(next){
   frame=next;cursor=null;active=null;
   const image=$('image'),ratio=data.src.width/data.src.height;
   $('board').style.aspectRatio=ratio;$('board').style.width='min(100%,'+71*ratio+'vh)';
   image.width=overlay.width=next.image.width;image.height=overlay.height=next.image.height;
   by('image').drawImage(next.image,0,0);
   $('time').max=data.src.duration-(data.src.type==='video'?1:0);
   $('time').value=next.request;
   $('clock').textContent=fmt(next.at);
   $('source').textContent=(next.i==null?'':(next.i+1)+' / '+data.src.count+' · ')+label[next.kind]+
     (next.kind==='seek'?'，非精确帧时间':Math.abs(next.at-next.request)>99?' · 请求 '+fmt(next.request):'');
   $('rows').querySelectorAll('tr').forEach((tr,i)=>tr.classList.toggle('focus',data.points[i].at===next.at));
   disable(false);tip();paint();
 }
 async function seek(request){
   if(busy)return;
   disable(true);notice('');
   try{display(await media.frame(request));}
   catch(e){notice(e.message);$('time').value=frame.request;$('clock').textContent=fmt(frame.at);disable(false);}
 }
 function step(dir){
   if(busy)return;
   if(media.src.type==='video'){
     const ms=$('step').valueAsNumber;
     if(!$('step').checkValidity()||!Number.isFinite(ms)){toast('步长需为 0.2–60000 ms');return;}
     seek(frame.request+Math.round(ms*1000)*dir);
   }else seek(M.timeOf(frame.i+dir,media.src.fps));
 }

 function drawPlot(){
   const {cal,x,y,chosen,rows,degree,estimated}=info,u=cal.unit,axis=view==='x'?'x':'y',model=axis==='x'?x:y;
   for(const b of $('modes').children)b.setAttribute('aria-pressed',String(view===b.dataset.view));
   const svg=G.make(info,view);
   $('plot').innerHTML=svg||'<div class="placeholder">'+(rows.length?'至少再纳入 '+Math.max(1,degree+1-chosen.length)+' 个不同时间点':'在画面上取点，观察位置随时间的变化')+'</div>';
   $('svg').disabled=!svg;$('csv').disabled=!rows.length;
   show('metrics',!!model);show('formula',!!model);
   show('estimate',estimated);
   $('estimate').textContent=estimated?'拟合包含近似定位时刻。请对照原始帧，或使用已知采集帧率的图片序列。':'';
   if(!model){
     $('quality').textContent=chosen.length<degree+1?'至少选择 '+(degree+1)+' 个不同时刻，才能做'+(degree===2?'二次':'一次')+'拟合。':'时间分布过于集中，请改用更分散的取样点。';
     return;
   }
   const timeUnit=u+'/s',accUnit=timeUnit+'²';
   const pair=degree===2?[['加速度 a'+axis,model.acc,accUnit],['初速度 v'+axis,model.vel,timeUnit]]:[['速度 v'+axis,model.vel,timeUnit],['初位置 '+axis+'₀',model.pos,u]];
   const metrics=(view==='xy'?[['初速度 vx',x.vel,timeUnit],['初速度 vy',y.vel,timeUnit],...(degree===2?[['加速度 ax',x.acc,accUnit],['加速度 ay',y.acc,accUnit]]:[['初位置 x₀',x.pos,u],['初位置 y₀',y.pos,u]])]:
     [...pair,['拟合优度 R²',model.r2,''],['残差均方根',model.rms,u]]);
   $('metrics').innerHTML=metrics.map(([key,v,unit])=>'<div>'+key+'<b>'+num(v,5)+'<i>'+unit+'</i></b></div>').join('');
   const term=v=>(v<0?' − ':' + ')+num(Math.abs(v),5);
   const equation=(axis,m)=>axis+'(t) = '+num(m.pos,5)+term(m.vel)+'t'+(degree===2?term(m.acc/2)+'t²':'');
   $('formula').innerHTML=view==='xy'?equation('x',x)+'<br>'+equation('y',y):equation(axis,model);
   const explain=[view==='xy'?'横、纵轴各自缩放，图上角度与实际角度可能不同。':view==='dy'?'残差等于测量值减去拟合值。':'横轴为相对第一条记录的时间，单位为秒。'];
   if(!model.dof)explain.push('点数恰好够求解，无法据此检验拟合质量。');
   else if(view!=='xy'&&degree===2)explain.push('加速度的回归标准误约 '+num(model.seAcc)+' '+accUnit+'，不含标尺、透视和计时误差。');
   if(!cal.pixels)explain.push('未校准长度，仅显示像素值。');
   if(!rows[0].point.used)explain.push('第一条记录已排除，t = 0 的数值由模型外推。');
   $('quality').textContent=explain.join('');
 }
 function refresh(){
   info=M.analyze(data);
   const {chosen,cal,rows}=info,{src,cfg}=data;
   $('undo').disabled=!undos.length;$('erase').disabled=!rows.length;
   show('demo',src.type==='demo');show('stride',src.type==='video');
   $('tilt').checked=cfg.along;$('tilt').disabled=!cfg.a;
   $('cm').value=cfg.cm;$('degree').value=data.degree;
   $('scale').textContent=cal.pixels?'1 px ≈ '+num(cal.scale*1000,5)+' mm':'尚未校准';
   $('amount').textContent='纳入 '+chosen.length+' / '+rows.length;
   $('include').disabled=rows.length===chosen.length;
   $('head').innerHTML='<tr>'+['纳入','时刻 / s','来源','t / s','x / '+cal.unit,'y / '+cal.unit,'vx / '+cal.unit+'·s⁻¹','vy / '+cal.unit+'·s⁻¹','y 残差 / '+cal.unit,'操作'].map(v=>'<th>'+v+'</th>').join('')+'</tr>';
   $('rows').innerHTML=rows.map(({point:r,i,t,x,y,vx,vy,dy})=>'<tr class="'+(r.used?'':'off')+(frame?.at===r.at?' focus':'')+'"><td><input type="checkbox" data-use="'+i+'" aria-label="纳入第 '+(i+1)+' 个点" '+(r.used?'checked':'')+'></td><td>'+
     '<button class="link" data-jump="'+i+'">'+(r.at/M.us).toFixed(6)+'</button></td><td>'+label[r.kind]+'</td>'+
     [t,x,y,vx,vy,dy].map(v=>'<td>'+num(v,6)+'</td>').join('')+'<td><button class="danger link" data-remove="'+i+'">移除</button></td></tr>').join('');
   $('info').textContent='原始画面 '+src.width+' × '+src.height+' px'+(src.type==='series'?' · '+src.fps+' 帧/秒':'')+
     '。首条记录为 t = 0。速度取自拟合函数的导数。'+(cfg.origin?'已指定坐标原点。':'默认原点在画面左下角。');
   drawPlot();tip();paint();
 }
 async function load(factory){
   if(busy)return;
   disable(true,'读取素材…');notice('');
   let next;
   try{
     next=await factory();
     const start=await next.frame(next.src.type==='demo'?400000:0);
     const initial=M.project(next.src,next.cfg||defaults(),next.points||[],2);
     media?.dispose();media=next;data=initial;frame=null;undos=[];dirty=false;view='y';
     refresh();display(start);setMode(data.src.type==='demo'?'measure':'scale');
     if(data.src.type==='video')$('step').value=100;
   }catch(err){
     if(next!==media)next?.dispose();
     notice(err.name==='InvalidStateError'?'图片无法解码，请检查文件格式。':err.message);
     disable(false);
   }
 }
 function edit(changes){
   const next=M.restore({...data,...changes});
   undos.push(data);if(undos.length>40)undos.shift();
   data=next;dirty=true;refresh();
 }
 function place(q){
   cursor=null;
   try{
     if(mode==='scale'){
       if(!first){first=q;tip();paint();return;}
       edit({cfg:{...data.cfg,a:first,b:q}});
       setMode('measure');toast('已校准，当前标尺长度 '+data.cfg.cm+' cm');return;
     }
     if(mode==='origin'){edit({cfg:{...data.cfg,origin:q}});setMode('measure');return;}
     const {kind,request,at}=frame;
     edit({points:M.insert(data.points,{...q,kind,request,at,used:true},data.src)});
     if($('auto').checked&&!$('next').disabled)step(1);
   }catch(err){toast(err.message);paint();}
 }
 function pixel(e){
   const r=overlay.getBoundingClientRect();
   return {x:limit((e.clientX-r.left)/r.width)*data.src.width,y:limit((e.clientY-r.top)/r.height)*data.src.height};
 }
 overlay.onpointerdown=e=>{
   if(busy||!frame||e.button!==0||active!==null)return;
   overlay.setPointerCapture(e.pointerId);active=e.pointerId;cursor=pixel(e);paint();
 };
 overlay.onpointermove=e=>{if(e.pointerId===active){cursor=pixel(e);paint();}};
 overlay.onpointerup=e=>{
   if(e.pointerId!==active)return;
   active=null;cursor=null;
   const r=overlay.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){paint();return;}
   place(pixel(e));
 };
 overlay.onpointercancel=overlay.onlostpointercapture=e=>{
   if(e.pointerId===active){active=null;cursor=null;paint();}
 };
 overlay.onkeydown=e=>{
   if(busy||!frame||active!==null)return;
   if(e.key==='Enter'&&cursor){place(cursor);e.preventDefault();return;}
   const v={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]}[e.key];if(!v)return;
   const {width:w,height:h}=data.src;
   const cur=cursor||data.points.find(p=>p.at===frame.at)||{x:w/2,y:h/2},d=e.shiftKey?10:1;
   cursor={x:Math.max(0,Math.min(w,cur.x+d*v[0])),y:Math.max(0,Math.min(h,cur.y+d*v[1]))};
   e.preventDefault();paint();
 };
 overlay.onblur=()=>{if(active===null){cursor=null;paint();}};
 window.addEventListener('keydown',e=>{
   if(dialog.open||busy)return;
   if(e.key==='Escape')setMode('measure');
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&e.target.tagName!=='INPUT'){
     e.preventDefault();$('undo').click();
   }
 });
 new ResizeObserver(()=>paint()).observe(overlay);
 $('tools').onclick=e=>{if(e.target.dataset.mode)setMode(e.target.dataset.mode);};
 $('modes').onclick=e=>{if(e.target.dataset.view){view=e.target.dataset.view;drawPlot();}};
 $('tilt').onchange=()=>edit({cfg:{...data.cfg,along:$('tilt').checked}});
 $('cm').onchange=()=>{
   try{edit({cfg:{...data.cfg,cm:$('cm').valueAsNumber}});}
   catch(err){$('cm').value=data.cfg.cm;toast(err.message);}
 };
 $('degree').onchange=()=>edit({degree:+$('degree').value});
 $('time').oninput=()=>$('clock').textContent=fmt(+$('time').value);
 $('time').onchange=()=>seek(+$('time').value);
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
 $('undo').onclick=()=>{if(!undos.length)return;data=undos.pop();dirty=true;refresh();setMode('measure');};
 $('erase').onclick=()=>modal('清空取点','<p>保留标尺、原点和媒体文件。可以用“撤销”恢复这次操作。</p>','清空点',()=>edit({points:[]}));
 $('include').onclick=()=>edit({points:data.points.map(p=>({...p,used:true}))});
 $('rows').onchange=e=>{
   const id=e.target.dataset.use;
   if(id==null)return;
   edit({points:data.points.map((p,i)=>i===+id?{...p,used:e.target.checked}:p)});
 };
 $('rows').onclick=e=>{
   const {jump,remove}=e.target.dataset;
   if(remove!=null)edit({points:data.points.filter((p,i)=>i!==+remove)});
   if(jump!=null){seek(data.points[+jump].request);$('board').scrollIntoView({block:'center'});}
 };
 $('plot').onclick=e=>{
   const group=e.target.closest('[data-index]');if(!group||busy)return;
   seek(data.points[+group.dataset.index].request);
 };

 $('open').onclick=()=>$('movie').click();
 $('images').onclick=()=>$('series').click();
 $('movie').onchange=e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   const open=()=>load(()=>MotionInput.movie(file));
   if(dirty)modal('切换到新素材','<p>将替换尚未保存的取点与标尺，请确认已导出需要的记录。</p>','打开视频',open);
   else open();
 };
 $('series').onchange=e=>{
   const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;
   const names=files.map(x=>x.name).sort((a,b)=>a.localeCompare(b,'en',{numeric:true,sensitivity:'variant'}));
   modal('导入 '+files.length+' 张连续照片','<p>文件按名称中的数字排序。第一张为 '+h(names[0])+'，最后一张为 '+h(names.at(-1))+'。</p>'+
     '<label class="field">采集帧率（帧/秒）<input id="fps" type="number" min="0.1" max="5000" step="any" required value="25"></label>'+
     '<p class="hint">请用同尺寸、等间隔、无缺帧的照片。每隔 0.1 秒一张就填 10。请核对拍摄设置。</p>'+
     (dirty?'<p class="note">将替换当前未保存记录。</p>':''),'按顺序载入',()=>{
       const fps=$('fps').valueAsNumber;load(()=>MotionInput.images(files,fps));
     });
 };
 $('sample').onclick=()=>{
   const reset=()=>load(MotionInput.demo);
   if(dirty||data.src.type!=='demo')modal('恢复模拟实验','<p>将替换当前素材和取点。需要保留时请先保存记录。</p>','恢复示例',reset);
   else reset();
 };
 $('save').onclick=()=>{
   download('轨迹尺记录.json',JSON.stringify(data),'application/json');dirty=false;
   toast('记录已导出。恢复时需要再次打开同一份素材。');
 };
 $('restore').onclick=()=>$('json').click();
 $('json').onchange=async e=>{
   const file=e.target.files[0],current=media;e.target.value='';if(!file)return;
   try{
     if(file.size>2*1024*1024)throw Error('请选择 2 MB 以内的记录');
     const restored=M.restore(JSON.parse(await file.text()),data.src);
     if(current!==media||busy||dialog.open)return;
     modal('恢复 '+restored.points.length+' 个测量点','<p>只核对了文件大小、画面尺寸和时间参数，无法判定素材内容相同。请确认已经打开同一素材。恢复会替换当前取点和标尺。</p>','确认同一素材并恢复',()=>{
       edit(restored);setMode('measure');dirty=false;
       if(data.points.length)seek(data.points[0].request);
     });
   }catch(err){notice(err instanceof SyntaxError?'请选择轨迹尺保存的有效 JSON。':err.message);}
 };
 $('csv').onclick=()=>download('轨迹尺-'+(data.src.type==='demo'?'模拟':'测量')+'.csv',M.csv(data),'text/csv;charset=utf-8');
 $('svg').onclick=()=>download('轨迹尺-'+view+'.svg',G.make(info,view,true),'image/svg+xml;charset=utf-8');
 $('help').onclick=()=>modal('取点与拟合',
   '<p>固定相机，画面尽量正对物体运动平面。画面内放一个已知长度的参照物，和物体处在同一平面。请用不涉及个人隐私的素材。</p>'+
   '<p>输入标尺长度，点“标尺”后依次点击两端。默认 x 向右、y 向上，原点在左下角。可以更改原点或用 A → B 作为 x 正方向，y 垂直指向其左侧。</p>'+
   '<p>选择“取点”，按住目标中心微调，松手记录。可用方向键移动光标，Shift 加速，回车确认。选错用撤销，也可回到同一时刻重新点选。</p>'+
   '<p>视频按所设步长请求画面，尽量使用浏览器报告的帧时间戳。若取不到就标注“近似定位”。连续照片按输入帧率换算，不解析拍摄时间。慢动作视频的播放时间可能不等于实验时间。</p>'+
   '<p>一次拟合假定匀速，二次拟合假定加速度恒定。t = 0 为当前首条记录，即使它未参与拟合。用残差检查不适合模型的时段。回归标准误假定时刻已知、各点位置误差独立且方差相同。</p>'+
   '<p class="note">仅做平面近似，不校正镜头畸变、相机运动或透视。画面在本机处理。关闭前请保存记录，之后先打开原素材再恢复。</p>');
 $('swingLink').href=Kit.toolLink('swing');
 load(MotionInput.demo);
})();
