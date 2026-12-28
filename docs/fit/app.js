'use strict';
(()=>{
 const {$,icon,h,download,toast,copy}=Kit,W=PrintWords,{t}=W,S=PrintSTL,P=PrintPose;
 const renderer=PrintView.create($('scene'));
 let sampled=false;
 const defaults={w:220,d:220,h:240,g:5};
 const inputs={width:'w',depth:'d',height:'h',gap:'g'};
 const initial=()=>({az:-16,alt:47,zoom:1});
 let model,cam=initial(),show=false,picking=false,pending=false,invalid=false,gesture=null,frame=0;
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 const number=(n,digits=2)=>Math.abs(n)<1e-8?'0':Math.abs(n)<10**(-digits)||Math.abs(n)>=1e6?n.toPrecision(3):String(Number(n.toFixed(digits)));
 const mm=n=>number(n)+' mm';
 const triple=v=>v.map(n=>number(n)).join(' × ')+' mm';
 const fmt=n=>Number(n).toLocaleString('en-US');
 const btn=(k,text,c='',v='')=>'<button data-do="'+k+'" class="'+c+'" data-value="'+v+'">'+text+'</button>';
 const label=()=>model.demo==='comb'?t('九槽理线梳','Cable comb'):model.demo==='open'?t('缺一面的小盒','Open mesh'):model.name;
 const original=()=>model.mesh.box.span;
 const place=()=>model.p;
 const axisTitle=k=>({'+z':'XY','-z':'XY ↻','+x':'YZ','-x':'YZ ↻','+y':'XZ','-y':'XZ ↻'})[k]||t('自选底面','Custom base');
 function warn(msg){
   $('problem').hidden=!msg;$('problem').textContent=msg;
   if(msg)$('problem').scrollIntoView({block:'nearest'});
 }
 function lock(on,msg=''){
   pending=on;$('status').hidden=!on;$('status').textContent=msg;
   for(const id of ['work','sample','language','report','open'])$(id).inert=on;
 }
 const noEdit=on=>{
   invalid=on;
   for(const k of ['report','save','rotate','side','face','yaw','exact','calibrate','unit'])$(k).disabled=on;
 };
 function dialog(name,html){
   $('boxTitle').textContent=name;$('pane').innerHTML=html;
   $('box').showModal();$('box').scrollTop=0;
 }
 const close=()=>$('box').close();
 function paint(coarse=false){
   cancelAnimationFrame(frame);
   sampled=renderer.draw(place(),model.verts,cam,show,coarse);
   if(sampled)picking=false;
   $('face').disabled=sampled||invalid;
   $('sampled').hidden=!sampled;
   $('sampled').textContent=sampled?t('预览抽样，暂停点选。尺寸按完整模型计算。','Sampled view. Picking paused. Dimensions use all vertices.'):'';
   if(sampled)viewTip();
 }
 function preview(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>paint(true));}
 function camera(reset=false){
   if(reset)cam=initial();
   $('minus').disabled=cam.zoom<=.65;$('plus').disabled=cam.zoom>=3;
   paint();
 }
 function setup(model,opts){
   const next={...model,...opts};
   const updated=opts.up||opts.mesh||!next.projection;
   if(updated)next.projection=P.project(next.mesh,next.up);
   if(updated||opts.bed||!next.suggested)next.suggested={angle:P.best(next.projection,next.bed)};
   const {projection,bed,angle,factor}=next;
   next.p=P.pose(projection,bed,factor,angle);
   next.option=P.pose(projection,bed,factor,next.suggested.angle);
   next.verts=P.vertices(next.p);
   return next;
 }
 function apply(options,coarse=false){
   const next=setup(model,options);
   model=next;noEdit(false);warn('');picking=false;
   result();viewTip();
   if(coarse)preview();else{quality();paint();}
 }
 function load({data,source,solids},name,demo=''){
   const mesh=PrintMesh.index(data);
   const next=setup({},{
     mesh,name,source,solids,demo,key:'+z',up:[0,0,1],angle:0,factor:1,unit:'1',
     bed:demo?{...defaults}:model.bed
   });
   model=next;cam=initial();show=demo==='open';picking=false;gesture=null;
   warn('');noEdit(false);refresh();
 }
 async function file(f){
   if(!f||pending)return;
   lock(true,t('正在读取模型并核对三角面…','Checking STL triangles…'));
   try{
     S.check(/\.stl$/i.test(f.name)&&f.size>0);S.check(f.size<=S.MAX_FILE,'size');
     const part=S.parse(await f.arrayBuffer());
     load(part,f.name.replace(/[\p{Cf}\p{Cc}]/gu,'').slice(0,140));
     toast(t('暂按毫米显示，请核对导出单位。','Showing mm for now. Verify the original unit.'));
   }catch(e){warn(W.reason(e)+t(' 仍显示上一个模型。',' Previous model still shown.'));}
   finally{lock(false);}
 }
 function example(key){
   load({data:PrintExamples[key](),source:'sample',solids:1},'',key);
 }
 function inputsToBed(){
   try{
     const bed={};
     for(const [k,v] of Object.entries(inputs))bed[v]=$(k).valueAsNumber;
     P.limits(bed);apply({bed});
   }catch(e){noEdit(true);warn(W.reason(e)+t(' 预览保留上次有效数值。',' Preview keeps the last valid values.'));}
 }
 function refresh(){
   for(const [key,v] of Object.entries(inputs))$(key).value=String(model.bed[v]);
   $('demo').hidden=!model.demo;
   $('name').innerHTML=icon('grids',15)+'<bdi>'+h(label())+'</bdi>';
   $('unit').value=model.unit;
   result();quality();viewTip();camera();
 }
 function viewTip(){
   $('face').setAttribute('aria-pressed',picking);
   $('tip').textContent=picking?t('轻点一个外侧平面，让它朝下。','Tap a flat exterior face to place it down.'):
     t('拖动转视角 · 虚线为留边','Drag to orbit · Dashed margin');
   $('overlay').innerHTML='<span>'+axisTitle(model.key)+' · '+number(model.angle,3)+'°</span>'+
     (!place().fits?'<span class="dangerLabel"><i></i>'+t('超出范围','Out of bounds')+'</span>':'')+
     (show&&model.mesh.problems.length?'<span class="edgeLabel">'+t('异常边','Flagged edges')+'</span>':'');
 }
 function result(){
   const p=place(),alt=model.option;
   const allowed=P.limits(p.bed);
   $('badge').className=p.fits?'ok':'bad';
   $('badge').textContent=p.fits?t('尺寸可放下','Fits bounds'):t('超出范围','Too large');
   $('dimensions').innerHTML='<div class="dim legend"><b>mm</b><span>'+t('模型 / 可用','Part / usable')+'</span><span>'+t('总余量','Spare')+'</span></div>'+
     p.span.map((v,i)=>{
       const ratio=v/allowed[i],over=p.slack[i]<-1e-7;
       return '<div class="dim '+(over?'over':'')+'"><b>'+'XYZ'[i]+'</b><div><strong>'+number(v)+'</strong> / '+number(allowed[i])+
         '<div class="track"><i style="width:'+clamp(ratio*100,0,100)+'%"></i></div></div><span>'+(over?'−':'+')+number(over?-p.slack[i]:Math.max(0,p.slack[i]))+'</span></div>';
     }).join('');
   $('yaw').value=String(model.angle);
   $('exact').textContent=number(model.angle,4)+'° '+t('编辑','Edit');
   $('original').textContent=t('原姿态 ','Original ')+triple(original().map(n=>n*model.factor));
   const already=Math.abs(p.angle-alt.angle)<1e-7;
   const time=number(alt.angle,4)+'°';
   const text=p.slack[2]<-1e-7?t('高度超限。试试换一个底面。','Too tall. Try another base.'):
     !alt.fits?t('这个底面转到 '+time+' 仍放不下。','Still too large at '+time+'. Try another base.'):
     already?t('当前就是建议角度。','Suggested angle applied.'):
     t('转到 '+time+' 后，尺寸可放下。','Fits the bounds at '+time+'.');
   $('advice').innerHTML='<strong>'+text+'</strong><p>'+t('建议摆放','Suggested size')+' · '+triple(alt.span)+'</p>';
   $('rotate').innerHTML=already?icon('check')+t('已应用建议角度','Suggested angle applied'):
     icon('arrow')+t('试摆到 '+time,'Try '+time);
   $('rotate').disabled=invalid||already;
 }

 function fields(){
   const {stats:s}=model.mesh;
   return [
     [t('开边','Open edges'),s.boundary],[t('多面共边','Non-manifold'),s.crowded],
     [t('绕向冲突边','Winding conflicts'),s.reversed],[t('重叠三角面','Duplicate faces'),s.duplicate],
     [t('退化三角面','Degenerate faces'),s.degenerate],[t('连通片','Shells'),s.shells]
   ];
 }
 function quality(){
   const {n,stats,problems}=model.mesh;
   const type=model.source==='sample'?t('示例','Example'):model.source==='binary'?t('二进制 STL','Binary STL'):'ASCII STL';
   $('meshInfo').textContent=type+' · '+fmt(n)+t(' 个三角面',' triangles')+' · '+
      t('表面积 ','Area ')+number(stats.area*model.factor**2/100)+' cm²'+
      (stats.volume?' · '+t('几何体积 ','Enclosed ')+number(stats.volume*model.factor**3/1000)+' cm³':'')+
      (stats.inward?t(' · 有向体积为负，检查内外面',' · Negative signed volume. Check winding.'):'');
   $('quality').innerHTML=fields().map(([k,n],i)=>'<div class="'+(i===5?n===1?'':'issue':n?'issue':'')+'"><span>'+k+'</span><b>'+fmt(n)+'</b></div>').join('');
   $('mark').hidden=!problems.length;
   $('mark').textContent=show?t('收起异常边','Hide edges'):t('高亮异常边','Show edges');
   $('mark').setAttribute('aria-pressed',show);
 }
 function explanation(){
   dialog(t('网格数字怎么看','Reading the mesh checks'),[
     t('只按坐标完全相同的顶点判断共享边。只连一个三角面的边是开边，三个及以上是多面共边，两个三角面沿共边同向则标记绕向冲突。最多高亮前 10,000 条异常边，背面的边也会显示。',
       'Only identical coordinates share a vertex here. One face on an edge means open, three or more means non-manifold. Two faces traversing an edge the same way flag a winding conflict. Up to 10,000 flagged edges are drawn, including hidden ones.'),
     t('重叠面只数三个顶点完全相同的重复三角面。面积接近零的面计为退化，不参与其余检查。连通片按共边计算，多片可能是有意设计。',
       'Duplicate faces share all three vertices. Near-zero area faces count as degenerate and are excluded from the other checks. Shells are connected by shared edges. Separate shells may be intentional.'),
     t('只在没有这些标记的单片网格上报告几何体积，按封闭实体计算，不代表耗材量。未检查自相交、所有点接触、壳层嵌套、支撑或壁厚。即使没有异常也不能保证可打印。',
       'Volume is a geometric estimate for one unflagged shell. It does not predict material use. Self-intersection, all vertex contacts, nested shells, support and wall thickness are outside this check. A clear result is no guarantee of printability.')
   ].map(v=>'<p>'+v+'</p>').join(''));
 }
 function sheet(){
   const p=place(),b=p.bed,ss=model.mesh.stats;
   const lines=[
     t('送印试摆清单','Bed Fit checklist')+' · CampusKit',
     t('单位换算','Unit scale')+' × '+number(model.factor,7)+' mm',
     t('原始外包尺寸','Original box')+' · '+triple(original().map(n=>n*model.factor)),
     t('平台','Printer')+' · '+triple([b.w,b.d,b.h]),
     t('每侧留边','Per-side margin')+' · '+mm(b.g),
     t('模型朝上的方向','Up vector')+' · '+p.projection.basis[2].map(n=>number(n,6)).join(', '),
     t('旋转','Rotation')+' · '+number(p.angle,5)+'°',
     t('当前外包尺寸','Current box')+' · '+triple(p.span),
     t('总余量','Spare space')+' · '+triple(p.slack),
     p.fits?t('尺寸在设定范围内','Within the specified bounds'):t('超出设定范围','Outside the specified bounds'),
     '',
     t('三角面','Triangles')+' · '+model.mesh.n,
     ...fields().map(([k,v])=>k+' · '+v),
     ...(ss.inward?[t('负有向体积，检查内外面。','Negative signed volume. Check winding.')]:[]),
     '',
     '[ ] '+t('确认模型尺度、设备、禁印区和支撑方向。','Check units, printer, excluded areas and support direction.'),
     '[ ] '+t('在实验室切片软件中核对壁厚、支撑、耗材和预计用时。','Check walls, supports, material and time in the lab slicer.'),
     '[ ] '+t('确认预约时段和送印要求。','Confirm the reservation and submission rules.')
   ].join('\n');
   dialog(t('送印清单','Bed Fit checklist'),'<p>'+t('清单不含原文件名和三维数据。尺寸是当前摆放的外包尺寸。','This list omits the filename and mesh. Dimensions reflect the current placement.')+
     '</p><textarea id="list" rows="13" readonly aria-label="'+t('清单','Checklist')+'"></textarea><div class="actions">'+
     btn('copy',icon('copy')+t('复制清单','Copy'),'primary')+btn('text',t('下载 TXT','Save TXT'))+'</div>');
   $('list').value=lines;
 }
 function save(){
   const summary=place().fits?t('在输入的尺寸范围内。','Within the specified bounds. '):t('超出输入的尺寸范围。','Outside the specified bounds. ');
   const count=model.mesh.stats.flags;
   dialog(t('另存摆放副本','Save a positioned copy'),'<p><strong>'+triple(place().span)+'</strong></p><p class="'+
     (!place().fits||count||model.mesh.stats.inward?'error':'note')+'">'+summary+
     t('仍需检查网格与切片结果。副本不会自动补洞或修复面片。','Check mesh and slicer results. This does not fill holes or repair the mesh.')+'</p>'+
     '<p>'+t('另存为二进制 STL。顶点按毫米数值写入，X、Y 居中，最低点 Z = 0。保留三角面顺序，按顶点重算法向。分组、颜色和文件头信息不会保留。原文件不变。',
       'Save a binary STL with mm coordinates, centered on X and Y, with minimum Z = 0. Face order stays, normals are recomputed. Groups, colors and original headers are omitted. The original stays unchanged.')+'</p>'+
     '<label class="agree"><input type="checkbox" id="agree">'+t('我已核对模型单位','I checked the original units')+'</label>'+
     '<p id="err" class="error" hidden></p><div class="actions">'+btn('write',icon('download')+t('下载副本','Download copy'),'primary')+btn('cancel',t('返回','Back'))+'</div>');
   const write=$('pane').querySelector('[data-do="write"]');
   write.disabled=true;$('agree').onchange=()=>{write.disabled=!$('agree').checked;};
 }
 function write(){
   if(!$('agree').checked||invalid)return;
   try{
     const bytes=P.save(place()),copy=PrintMesh.index(S.parse(bytes).data);
     const before=model.mesh.stats;
     S.check(copy.count===model.mesh.count&&['boundary','crowded','reversed','duplicate','degenerate','shells'].every(k=>copy.stats[k]===before[k]),'verify');
     download('CampusKit-position-mm.stl',bytes,'model/stl');close();toast(t('已复查三角面与坐标。','Faces and coordinates rechecked.'));
   }catch(e){$('err').hidden=false;$('err').textContent=W.reason(e);}
 }
 function edit(isAngle){
   const v=isAngle?model.angle:Math.max(...original())*model.factor;
   dialog(isAngle?t('输入旋转角度','Set rotation'):t('用已知长度换算','Scale with a known length'),
     (isAngle?'<p>'+t('绕平台 Z 轴旋转，−180° 到 180°。','Turn around Z from −180° to 180°.')+'</p>':
     '<p>'+t('以原始姿态的外包尺寸为准。模型本身最长的一维数值为 ','Use the longest bounding dimension in the original file. Its raw length is ')+number(Math.max(...original()),6)+t('。填入这一维的实际毫米数，等比换算全部坐标。',' units. Enter its intended size in mm to scale all coordinates together.')+'</p>')+
     '<label class="field">'+(isAngle?t('角度','Angle')+' °':t('最长边','Longest dimension')+' mm')+
     '<input type="number" step="any" id="value" value="'+number(v,7)+'"></label><p id="err" role="alert" class="error" hidden></p>'+
     '<div class="actions">'+btn(isAngle?'angle':'scale',t('应用','Apply'),'primary')+btn('cancel',t('取消','Cancel'))+'</div>');
   $('value').select();
   $('value').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();setValue(isAngle);}};
 }
 function setValue(isAngle){
   const v=$('value').valueAsNumber;
   try{
     if(isAngle){S.check(Math.abs(v)<=180,'angle');apply({angle:v});}
     else{apply({factor:v/Math.max(...original()),unit:'custom'});$('unit').value=model.unit;}
     close();
   }catch(e){$('err').hidden=false;$('err').textContent=W.reason(e);}
 }

 const axes={'+z':[0,0,1],'-z':[0,0,-1],'+x':[1,0,0],'-x':[-1,0,0],'+y':[0,1,0],'-y':[0,-1,0]};
 $('side').onclick=()=>{
   dialog(t('选择朝上的轴','Select the upward axis'),'<p>'+t('换底面会把平面转角归零，模型比例不变。也可以用点选底面选择任意外侧平面。','Changing the base resets the angle and keeps the scale. Use Pick bottom face for another exterior surface.')+'</p>'+
     '<div class="orient">'+Object.entries(axes).map(([k,up])=>{
       const v=P.axes(up).map(basis=>Math.abs(S.dot(original(),basis))*model.factor);
       return btn('orient','<b>'+k.toUpperCase()+' ↑</b><small>'+triple(v)+'</small>',k===model.key?'soft':'',k);
     }).join('')+'</div>');
 };
 $('sample').onclick=()=>dialog(t('选择示例','Examples'),'<p>'+t('切换示例会恢复默认平台和摆放。','Changing examples resets the bed and position.')+'</p>'+
     btn('sample',t('九槽理线梳 · 试试斜放','Cable comb · Try a diagonal'),'soft','comb')+
     btn('sample',t('少一个面的小盒 · 看开边','Open mesh · See boundary edges'),'','open'));
 document.addEventListener('click',e=>{
   const item=e.target.closest('[data-do]');
   if(!item||pending)return;
   const key=item.dataset.value;
   switch(item.dataset.do){
     case 'orient':close();apply({up:axes[key],key,angle:0});break;
     case 'sample':close();example(key);break;
     case 'copy':{const text=$('list').value;close();copy(text,t('已复制清单','Checklist copied'));break;}
     case 'text':download('print-checklist.txt','\ufeff'+$('list').value);break;
     case 'cancel':close();break;
     case 'write':write();break;
     case 'angle':setValue(true);break;
     case 'scale':setValue(false);break;
   }
 });
 $('language').onclick=()=>{W.toggle();warn('');noEdit(false);refresh();};
 $('report').onclick=sheet;
 $('open').onclick=()=>{$('file').value='';$('file').click();};
 $('file').onchange=()=>file($('file').files[0]);
 $('close').onclick=close;
 $('box').onclose=()=>{if($('box').open)return;$('unit').value=model.unit;$('pane').replaceChildren();};
 $('help').onclick=()=>dialog(t('试摆说明','Using Bed Fit'),W.guide());
 $('explain').onclick=explanation;
 $('save').onclick=save;
 $('mark').onclick=()=>{show=!show;quality();viewTip();paint();};
 $('face').onclick=()=>{picking=!picking;viewTip();$('scene').focus({preventScroll:true});};
 $('unit').onchange=()=>{
   const u=$('unit').value;
   if(u==='custom'){edit(false);return;}
   try{apply({unit:u,factor:Number(u)});}
   catch(e){$('unit').value=model.unit;warn(W.reason(e));}
 };
 $('calibrate').onclick=()=>edit(false);$('exact').onclick=()=>edit(true);
 for(const k of Object.keys(inputs))$(k).oninput=inputsToBed;
 $('yaw').oninput=()=>apply({angle:$('yaw').valueAsNumber},true);
 $('yaw').onchange=()=>paint();
 $('rotate').onclick=()=>apply({angle:model.suggested.angle});
 $('reset').onclick=()=>{
   apply({angle:0,key:'+z',up:axes['+z'],unit:'1',factor:1});
   refresh();camera(true);
 };
 $('home').onclick=()=>camera(true);
 $('top').onclick=()=>{cam={az:0,alt:90,zoom:1};camera();};
 const zoom=k=>{cam.zoom=clamp(cam.zoom*k,.65,3);camera();};
 $('plus').onclick=()=>zoom(1.2);$('minus').onclick=()=>zoom(1/1.2);
 const scene=$('scene');
 scene.addEventListener('pointerdown',e=>{
   if(gesture||e.button!==0||pending)return;
   gesture={id:e.pointerId,x:e.clientX,y:e.clientY,az:cam.az,alt:cam.alt,moved:false};
   scene.setPointerCapture(e.pointerId);
 });
 scene.addEventListener('pointermove',e=>{
   if(gesture?.id!==e.pointerId)return;
   const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
   if(Math.hypot(dx,dy)<4&&!gesture.moved)return;
   gesture.moved=true;cam.az=(gesture.az+dx*.48)%360;
   cam.alt=clamp(gesture.alt+dy*.38,8,90);preview();
 });
 function release(e){
   if(gesture?.id!==e.pointerId)return;
   const tap=!gesture.moved&&e.type==='pointerup';gesture=null;paint();
   if(picking&&!invalid&&!sampled&&tap){
     const box=scene.getBoundingClientRect();
     const id=renderer.pick(e.clientX-box.left,e.clientY-box.top);
     try{
       const up=P.faceUp(model.mesh,id);apply({key:'face',up,angle:0});camera(true);
       toast(t('已将选中的外侧面朝下。','Selected face is down.'));
     }catch(e){toast(W.reason(e));}
   }
 }
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(ev,release);
 scene.onkeydown=e=>{
   if(e.key==='Escape'){picking=false;viewTip();return;}
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;
   e.preventDefault();
   if(e.key==='+'||e.key==='-'){zoom(e.key==='+'?1.2:1/1.2);return;}
   if(e.key==='ArrowLeft')cam.az-=8;
   if(e.key==='ArrowRight')cam.az+=8;
   if(e.key==='ArrowUp')cam.alt=clamp(cam.alt+8,8,90);
   if(e.key==='ArrowDown')cam.alt=clamp(cam.alt-8,8,90);
   paint();
 };
 window.addEventListener('dragover',e=>e.preventDefault());
 window.addEventListener('drop',e=>{
   e.preventDefault();
   if($('box').open||pending)return;
   const list=e.dataTransfer.files;
   if(list.length!==1)return warn(W.reason({code:'stl'}));
   file(list[0]);
 });
 W.header();example('comb');
 new ResizeObserver(()=>paint()).observe(scene);
})();
