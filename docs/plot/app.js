'use strict';
(()=>{
 const {$,icon,h,toast}=Kit,P=PlotMath,T=PlotText,{tr}=T;
 const clone=x=>JSON.parse(JSON.stringify(x));
 let s,doc,model,demo,ready=true,dirty=false,busy=false,mode='read',corner=0,selected=0,target='p',grid=false;
 let skipEdges=false,draft=null,axisFields,series='A',known=['',''],sample=null,preview=null,rgba=null,traceValues=[45,41,14];
 const history=[],future=[];
 const surface=PlotSurface({get:()=>({doc,model,s,mode,draft,corner,selected,target,grid,preview,sample,skipEdges}),pick,nudge,focus});
 const focusPoint=()=>s.points.find(a=>a.id===selected);
 const number=s=>typeof s==='number'?s:/^[+\-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+\-]?\d+)?$/.test(s.trim())?Number(s):NaN;
 const fmt=(a,p=7)=>Number.isFinite(a)?Number(a.toPrecision(p)).toString().replace(/^-/,'−'):'—';
 const badge=n=>'<span class="tag">'+h(n)+'</span>';
 const btn=(id,text,cls='',disabled=false)=>'<button id="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
 const field=(id,label,value,attrs='')=>'<label class="field">'+label+'<input id="'+id+'" autocomplete="off" value="'+h(value)+'" '+attrs+'></label>';
 const rangeText=r=>fmt(r[0],7)+' … '+fmt(r[1],7);
 function fail(e,inline=false){
   const msg=typeof e==='string'?e:T.explain(e);
   if($('dialog').open){if($('modalError')){$('modalError').textContent=msg;$('modalError').hidden=false;}return;}
   if(inline&&$('inline')){$('inline').textContent=msg;$('inline').hidden=false;}
   else{$('error').textContent=msg;$('error').hidden=false;}
   toast(msg);
 }
 function clear(){
   $('error').hidden=true;if($('inline'))$('inline').hidden=true;
 }
 function popup(title,body){
   $('dialog').classList.remove('wideDialog');$('heading').textContent=title;
   $('content').innerHTML=body+'<div class="error" id="modalError" role="alert" hidden></div>';
   $('dialog').showModal();
 }
 function ask(title,msg,yes,act){
   popup(title,'<p>'+msg+'</p><div class="actions">'+btn('no',tr('取消','Cancel'))+btn('yes',yes,'primary')+'</div>');
   $('no').onclick=()=>$('dialog').close();
   $('yes').onclick=()=>{$('dialog').close();act();};
   $('no').focus();
 }
 function snapshot(){return {s,selected,target,series};}
 function resetHistory(){history.length=future.length=0;}
 function commit(next,id=selected,part=target,draw=true){
   const m=P.verify(next,s.image);
   history.push(snapshot());if(history.length>45)history.shift();
   future.length=0;
   s=next;model=m;dirty=true;selected=id;target=part;preview=null;
   clear();if(draw&&mode==='color')updateTrace();if(draw)render();
 }
 function rewind(from,to){
   if(!from.length||mode==='cal'||busy)return;
   to.push(snapshot());
   ({s,selected,target,series}=from.pop());
   model=P.verify(s,s.image);dirty=true;preview=null;
   if(mode==='color')updateTrace();
   clear();render();
 }
 function focus(){
   if(mode==='cal')return draft.quad[corner];
   if(mode==='color')return sample;
   if(mode==='check')return null;
   const pt=focusPoint();if(!pt)return null;
   return pt[target]||pt.p;
 }
 function switchMode(next){
   clear();surface.cancel();preview=null;
   mode=next;target='p';
   if(next==='cal'){
     draft=clone(s.cal);corner=0;
     axisFields=[...draft.x.slice(0,2),...draft.y.slice(0,2)].map(String);
   }else{draft=null;model=P.verify(s,s.image);}
   if(next==='color'&&demo&&series==='A'&&sample)series='B';
   if(next==='color'&&sample)updateTrace();
   render();
 }
 function install(data,example=false){
   s=data.state;doc=data.doc;demo=example;ready=example;sample=data.sample||null;rgba=null;preview=null;dirty=false;skipEdges=false;
   grid=false;selected=example?2:0;series='A';known=['',''];traceValues=[45,41,14];
   resetHistory();switchMode(example?'read':'cal');surface.fit();
 }
 function createImageState(image){
   return {image,type:'ck-plot-1',source:'',xlabel:'',ylabel:'',meaning:'unknown',
     cal:{quad:[[.12,.09],[.95,.09],[.95,.86],[.12,.86]],x:[0,10,'linear'],y:[0,100,'linear']},points:[],checks:[],next:1};
 }
 function readDraft(){
   [draft.x[0],draft.x[1],draft.y[0],draft.y[1]]=axisFields.map(number);
   return P.calibrate(draft,s.image.w,s.image.h);
 }
 function confirmCal(){
   try{readDraft();}catch(e){fail(e,true);return;}
   const next={...s,cal:clone(draft)};
   try{
     P.verify(next,s.image);
     if(!ready){s=next;dirty=true;ready=true;}else commit(next,selected,'p',false);
     switchMode('read');
   }catch(e){
     fail(tr('有旧点、误差棒或验点与新标定冲突。请调整四角或先返回处理旧点。','Some picks, tips or checks are incompatible. Adjust the grid, or return and fix the old points first.')+' '+T.explain(e),true);
   }
 }
 function choose(id,part='p'){
   selected=id;target=part;
   if(focusPoint())series=focusPoint().series;
   mode='read';preview=null;clear();render();surface.reveal(focus());
 }
 function move(id,part,p){
   const points=s.points.map(pt=>{
     if(pt.id!==id)return pt;
     if(part==='p'){
       const {trace,...rest}=pt;
       return {...rest,p};
     }
     return {...pt,[part]:p};
   });
   commit({...s,points},id,part);
 }
 function add(p){
   if(!series.trim()||series.length>48)throw Error('series');
   if(s.points.length>=P.limit)throw Error('limit');
   const row={id:s.next,p,series:series.trim()};
   commit({...s,next:s.next+1,points:[...s.points,row]},row.id,'p');
 }
 function nudge(p){
   try{
     if(mode==='cal'){draft.quad[corner]=p;refreshCal();return;}
     if(mode==='color'){pickColor(p);return;}
     if(mode==='read'&&selected)move(selected,target,p);
   }catch(e){fail(e,true);}
 }
 function pick(p,grab,drag){
   if(busy)return;
   clear();
   try{
     if(mode==='cal'){
       if(grab){corner=grab.i;if(drag)draft.quad[corner]=p;}
       else{draft.quad[corner]=p;corner=(corner+1)%4;}
       render();return;
     }
     if(mode==='color'){pickColor(p);return;}
     if(mode==='check'){
       if(s.checks.length>=8)throw Error('checkLimit');
       const row={p,known:known.map(number)};
       model.check(row.p,row.known);
       commit({...s,checks:[...s.checks,row]});return;
     }
     if(grab){if(drag)move(grab.id,grab.part,p);else choose(grab.id,grab.part);return;}
     if(target!=='p'&&selected){
       const side=target;move(selected,side,p);
       target=side==='up'&&!focusPoint().down?'down':'p';render();return;
     }
     add(p);
   }catch(e){fail(e,true);}
 }

 function title(title,more=''){return '<div class="between wrap sideTitle"><h2>'+title+'</h2>'+more+'</div>';}
 function tips(text){return '<p class="hint">'+text+'</p>';}
 const byMode={
   cal:()=>tr('用同一矩形网格的四个交点标定。可拖动角点，或依次点左上、右上、右下、左下。','Use the four intersections of a grid rectangle. Drag the handles or tap clockwise from the top left.'),
   read:()=>target==='p'?tr('点图添加，点已有标记选中，拖动可修正。放大后拖动空白处平移。','Tap to add, select a marker or drag it to adjust. Zoom in and drag blank areas to pan.'):
     tr('点误差棒的'+(target==='up'?'上':'下')+'端。会沿当前点的纵线投影。','Pick the '+(target==='up'?'top':'bottom')+' tip. It snaps to this point’s vertical grid line.'),
   color:()=>tr('点曲线中间取色。红线表示该列无唯一的细线，跳过后请手动核对。','Sample the line color. Red ticks mark columns without a single narrow hit. Inspect them manually.'),
   check:()=>tr('先填已知刻度值，再点原图中的交点。圈是预测位置，实心点是实际点击。','Enter a known tick pair, then tap its intersection. The ring is predicted. The dot is your click.')
 };
 function refreshCal(){
   clear();
   try{model=readDraft();}catch(e){model=null;fail(e,true);}
   $('confirmCal').disabled=!model;
   surface.paint();
 }
 function renderCal(){
   const cornerNames=tr(['左上','右上','右下','左下'],['Top left','Top right','Lower right','Lower left']);
   const scale=(k,id,t1,t2)=>{
     const row=draft[k];
     return '<div class="scale">'+
       '<div class="between"><b>'+k.toUpperCase()+'</b><select id="scale'+k+'" aria-label="'+k.toUpperCase()+' '+tr('轴类型','scale')+'">'+
       '<option value="linear">'+tr('线性','Linear')+'</option><option value="log" '+(row[2]==='log'?'selected':'')+'>'+tr('对数','Log')+'</option></select></div>'+
       '<div class="two">'+field('value'+id,t1,axisFields[id])+field('value'+(id+1),t2,axisFields[id+1])+'</div></div>';
   };
   $('side').innerHTML=title(tr('标定网格','Calibrate grid'),badge((corner+1)+' / 4'))+
     '<div class="two">'+cornerNames.map((t,i)=>'<button data-corner="'+i+'" aria-pressed="'+(corner===i)+'">'+(i+1)+' · '+t+'</button>').join('')+'</div>'+
     tips(tr('填四条边对应的刻度。支持反向轴，对数轴填刻度原值。','Use values along those edges. Reversed axes are allowed. Enter actual tick values on log axes.'))+
     scale('x',0,tr('左边','Left'),tr('右边','Right'))+scale('y',2,tr('下边','Bottom'),tr('上边','Top'))+
     (s.points.length?tips(tr('确认后，已有点击位置会按新坐标重算。','Existing picks will be recalculated.')):'')+
     '<div class="actions">'+(ready?btn('cancelCal',tr('取消','Cancel')):'')+
     btn('confirmCal',tr('确认标定','Apply grid'),'primary grow')+'</div>';
   $('side').querySelectorAll('[data-corner]').forEach(b=>b.onclick=()=>{corner=Number(b.dataset.corner);render();surface.reveal(focus());});
   for(const k of ['x','y'])$('scale'+k).onchange=e=>{draft[k][2]=e.target.value;refreshCal();};
   axisFields.forEach((v,i)=>$('value'+i).oninput=e=>{axisFields[i]=e.target.value;refreshCal();});
   $('confirmCal').onclick=confirmCal;
   if($('cancelCal'))$('cancelCal').onclick=()=>switchMode('read');
 }
 function labelEntry(){
   return field('series',tr('新点系列','Series for new points'),series,'maxlength="48"');
 }
 function bindSeries(){$('series').oninput=e=>{series=e.target.value;};}
 function valueBox(x,y){
   return '<div class="values"><div><span>X</span><strong>'+fmt(x)+'</strong></div><div><span>Y</span><strong>'+fmt(y)+'</strong></div></div>';
 }
 function renderRead(){
   const pt=focusPoint();
   const section=title(tr('读取坐标','Read points'),pt?badge('#'+pt.id+' · '+pt.series):'');
   if(!pt){
     $('side').innerHTML=section+labelEntry()+
       '<div class="note">'+tr('点图中的数据点，坐标会出现在这里。要读误差棒，先选中心点，再点上端或下端。','Tap a data point to read its coordinates. For an error bar, pick the center and then the top or bottom tip.')+'</div>'+
       tips(tr('可用「验点」核对网格，或用「取色」沿一条曲线批量取点。','Use Check to validate the grid or Trace to follow a single colored curve.'));
     bindSeries();return;
   }
   const r=model.measure(pt);
   const [x,y]=model.sensitivity(pt.p);
   const labels=tr(['中心','上端','下端'],['Center','Top','Bottom']);
   $('side').innerHTML=section+valueBox(r.x,r.y)+
     '<div class="barBlock"><div class="between"><h3>'+tr('纵向误差棒','Vertical bars')+'</h3>'+
     ((r.up||r.down)?btn('eraseTips',tr('清除端点','Clear tips'),'link'):'')+'</div>'+
     '<div id="parts">'+['p','up','down'].map((key,i)=>'<button data-part="'+key+'" aria-pressed="'+(target===key)+'"><span>'+labels[i]+'</span><b>'+fmt(i?r[key]?.value:r.y)+'</b></button>').join('')+'</div>'+
     tips(target==='p'?tr('选上端或下端，再在图上点对应的末端。','Pick Top or Bottom, then tap that tip on the chart.'):byMode.read())+
     (r.offset>2?'<p class="offset">'+tr('横向吸附距离','Tip snap distance')+' '+fmt(r.offset,4)+' px</p>':'')+'</div>'+
     '<div class="sensitivity"><h3>'+tr('中心点偏移 1 像素','1 px picking range')+'</h3>'+
     '<div>X <span>'+rangeText(x)+'</span></div><div>Y <span>'+rangeText(y)+'</span></div>'+
     tips(tr('仅表示点击位置影响，与图中误差棒分开。','Click sensitivity only. Separate from the plotted bars.'))+'</div>'+
     '<div class="between baseline">'+labelEntry()+btn('rename',tr('应用到此点','Relabel point'),'soft')+btn('remove',tr('删除','Delete'),'danger')+'</div>';
   bindSeries();
   $('side').querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{target=b.dataset.part;clear();render();surface.reveal(focus());});
   if($('eraseTips'))$('eraseTips').onclick=()=>{
     const {up,down,...rest}=pt;commit({...s,points:s.points.map(p=>p===pt?rest:p)},pt.id,'p');
   };
   $('remove').onclick=()=>{
     const index=s.points.indexOf(pt),points=s.points.filter(p=>p!==pt);
     commit({...s,points},points[Math.min(points.length-1,index)]?.id||0,'p');
   };
   $('rename').onclick=()=>{
     if(!series.trim()){fail(Error('series'),true);return;}
     commit({...s,points:s.points.map(p=>p===pt?{...p,series:series.trim()}:p)});
   };
 }

 function rgb(){
   if(!sample)return null;
   const {w,h}=s.image;
   if(!rgba)rgba=doc.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
   const k=4*(Math.min(h-1,Math.floor(sample[1]*h))*w+Math.min(w-1,Math.floor(sample[0]*w)));
   return Array.from(rgba.slice(k,k+3));
 }
 function pickColor(p){
   sample=p;clear();updateTrace();render();
 }
 function updateTrace(){
   preview=null;
   if(!sample)return;
   try{const color=rgb();preview=P.trace(model,rgba,color,...traceValues.map(number));}
   catch(e){fail(e,true);}
 }
 function candidates(){
   return (preview?.columns||[]).filter(col=>col.p&&(!skipEdges||(col.u>0&&col.u<1)));
 }
 function renderStats(){
   if(!preview){
     $('stats').innerHTML='<div class="note">'+(sample?T.explain(Error('trace')):tr('在原图上点一下要读取的曲线，工具将按横轴刻度等距取样。','Tap the line you want to read. Columns are evenly spaced in X-axis scale.'))+'</div>';
   }else{
     const {missing,multiple,wide,clipped}=preview.stats;
     const single=candidates().length;
     $('stats').innerHTML='<div class="between"><b>'+tr('可选点','Candidates')+'</b>'+badge(single+' / '+preview.count)+'</div>'+
       tips(tr('无匹配 '+missing+' · 多段 '+multiple+' · 太宽 '+wide+' · 碰边 '+clipped,'Missing '+missing+' · Multiple '+multiple+' · Wide '+wide+' · Clipped '+clipped));
   }
   $('take').disabled=!candidates().length;
 }
 function renderColor(){
   const color=rgb(),hex=color?'#'+color.map(n=>n.toString(16).padStart(2,'0')).join(''):'';
   const labels=tr(['颜色容差','横轴取样数','最大线宽 (px)'],['RGB tolerance','X samples','Max width (px)']);
   const attrib=['min="0" max="120"','min="3" max="201"','min="1" max="80"'];
   $('side').innerHTML=title(tr('沿单色线取点','Trace one color'),hex?'<span class="swatch"><i style="background:'+hex+'"></i>'+hex+'</span>':'')+
     (demo?tips(tr('首次进入示例预选橙色 B 线。点曲线可重选。','The demo starts with the orange B curve. Tap a line to resample.')):'')+
     '<div class="two">'+labelEntry()+traceValues.map((n,i)=>field('t'+i,labels[i],n,'type="number" '+attrib[i])).join('')+'</div>'+
     '<label class="hint"><input id="skipEdges" type="checkbox" '+(skipEdges?'checked':'')+'> '+tr('略过首尾两列（线端可能被截短）','Skip outer columns (stroke caps may be cut)')+'</label><div id="stats"></div>'+
     tips(tr('每列仅保留一个连续窄色段的中点。同色标记、图例或重叠会误导取色，加入前请核对蓝点。','Each hit is the midpoint of a single narrow segment. Matching labels, legends or overlaps can be misleading. Inspect the blue dots first.'))+
     btn('take',tr('加入这些点','Add candidates'),'primary');
   bindSeries();renderStats();
   $('skipEdges').onchange=e=>{skipEdges=e.target.checked;renderStats();surface.paint();};
   for(let i=0;i<3;i++)$('t'+i).oninput=e=>{
     traceValues[i]=e.target.value;clear();updateTrace();renderStats();surface.paint();
   };
   $('take').onclick=()=>{
     const batch=candidates();if(!batch.length)return;
     if(!series.trim()){fail(Error('series'),true);return;}
     if(s.points.length+batch.length>P.limit){fail(Error('limit'),true);return;}
     const trace=[...preview.color,preview.tolerance,preview.count,preview.width];
     const points=s.points.slice();let next=s.next;
     for(const {p} of batch)points.push({p,id:next++,series:series.trim(),trace});
     const added=points.length-s.points.length;
     try{commit({...s,next,points},s.next,'p',false);switchMode('read');toast(tr('已加入 ','Added ')+added+tr(' 个点',' points'));}
     catch(e){fail(e,true);}
   };
 }
 function renderCheck(){
   $('side').innerHTML=title(tr('用已知点验算','Check a known point'),badge(s.checks.length+' / 8'))+
     tips(tr('找一个未参与标定的刻度交点。填好 X 和 Y，再点原图上的位置。验点不会改变标定。','Use a grid intersection you did not use for calibration. Enter X and Y, then tap it. This won’t change the calibration.'))+
     '<div class="two">'+field('known0',tr('已知 X','Known X'),known[0])+field('known1',tr('已知 Y','Known Y'),known[1])+'</div>'+
     (demo?'<div class="note">'+tr('示例可试 X = 6，Y = 40。请核对原图的浅灰网格。','Try X = 6 and Y = 40 on the pale gray grid in the example.')+'</div>':'')+
     '<div id="checks">'+s.checks.map(({p,known},i)=>{
       const r=model.check(p,known);
       return '<section class="check"><div class="between"><b>C'+(i+1)+' · '+known.map(v=>fmt(v)).join(', ')+'</b>'+
         '<button class="link" data-remove="'+i+'">'+tr('移除','Remove')+'</button></div>'+
         tips(tr('读值','Read')+' '+r.actual.map(v=>fmt(v)).join(', '))+
         '<div class="'+(r.pixels>2?'offset':'')+'">ΔX '+fmt(r.delta[0],4)+' · ΔY '+fmt(r.delta[1],4)+' · '+fmt(r.pixels,4)+' px</div></section>';
     }).join('')+'</div>'+tips(tr('误差超过 2 像素时用红色提示。请结合原图清晰度判断。','A gap over 2 px is highlighted. Decide based on your image resolution.'));
   known.forEach((n,i)=>$('known'+i).oninput=e=>{known[i]=e.target.value;});
   $('side').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
     commit({...s,checks:s.checks.filter((_,i)=>i!==Number(b.dataset.remove))});
   });
 }

 function renderTable(){
   $('n').textContent=String(s.points.length);
   for(const id of ['csv','copy','compare'])$(id).disabled=!s.points.length||mode==='cal';
   $('restore').disabled=busy;
   if(!s.points.length||mode==='cal'){
     $('rows').innerHTML=tips(mode==='cal'?tr('确认标定后即可取点和导出。','Confirm the grid to pick points and export.'):tr('请先在图中选点。','Tap the chart to add a point.'));
     return;
   }
   const head=tr(['编号','系列','X','Y','下界','上界','负向差','正向差','方法'],['ID','Series','X','Y','Low','High','Minus','Plus','Method']);
   const prev=$('rows').firstElementChild;
   const scroll=prev?.scrollTop||0,offset=prev?.scrollLeft||0;
   $('rows').innerHTML='<div class="sheet" tabindex="0"><table><thead><tr>'+head.map(l=>'<th>'+l+'</th>').join('')+'</tr></thead><tbody>'+
     s.points.map(pt=>{
       const r=model.measure(pt);
       return '<tr class="'+(pt.id===selected?'active':'')+'"><td><button data-point="'+pt.id+'">#'+pt.id+'</button></td><td>'+h(pt.series)+'</td>'+
       [r.x,r.y,r.low,r.high,r.minus,r.plus].map(v=>'<td>'+fmt(v)+'</td>').join('')+
       '<td>'+(pt.trace?tr('取色','Color'):tr('手动','Manual'))+'</td></tr>';
     }).join('')+'</tbody></table></div>';
   const view=$('rows').firstElementChild;
   view.scrollTop=scroll;view.scrollLeft=offset;
 }
 function render(){
   $('demo').hidden=!demo;
   $('undo').disabled=!history.length||mode==='cal';$('redo').disabled=!future.length||mode==='cal';
   $('grid').setAttribute('aria-pressed',String(mode==='cal'||(mode!=='check'&&grid)));$('grid').disabled=mode==='cal'||mode==='check';
   $('export').disabled=mode==='cal';
   for(const b of document.querySelectorAll('[data-mode]')){
     b.setAttribute('aria-pressed',String(mode===b.dataset.mode));b.disabled=mode==='cal'&&b.dataset.mode!=='cal';
   }
   $('guide').textContent=byMode[mode]();
   ({cal:renderCal,color:renderColor,read:renderRead,check:renderCheck})[mode]();
   $('side').insertAdjacentHTML('beforeend','<p id="inline" class="error" role="alert" hidden></p>');
   if(mode==='cal')refreshCal();
   renderTable();surface.paint();
 }

 function exportCsv(){Kit.download('campuskit-plot.csv','\uFEFF'+P.csv(s),'text/csv;charset=utf-8');}
 function exportMenu(){
   const kinds=tr(['图注未说明','标准差 SD','标准误 SE','置信区间 CI','范围','其他，见出处'],['Unspecified','Standard deviation','Standard error','Confidence interval','Range','Other, see source']);
   popup(tr('导出与留档','Export and save'),
     field('source',tr('出处和图号（选填）','Source and figure ID (optional)'),s.source,'maxlength="220"')+
     '<div class="two">'+field('xlabel',tr('横轴和单位','X and units'),s.xlabel,'maxlength="64"')+field('ylabel',tr('纵轴和单位','Y and units'),s.ylabel,'maxlength="64"')+'</div>'+
     '<label class="field">'+tr('图注中的误差棒含义（全图）','Bar definition in caption (entire figure)')+
     '<select id="meaning">'+P.meanings.map((k,i)=>'<option value="'+k+'" '+(k===s.meaning?'selected':'')+'>'+kinds[i]+'</option>').join('')+'</select></label>'+
     tips(tr('以原图说明为准。CSV 包含坐标、上下界、点选范围、原图指纹和验点偏差。空端点保留为空。','Follow the caption. CSV includes coordinates, bounds, picking ranges, file ID and check discrepancy. Missing tips stay blank.'))+
     '<div class="two">'+btn('giveCsv',tr('下载 CSV','Save CSV'),'primary',!s.points.length)+btn('giveJson',tr('保存记录 JSON','Record JSON'))+
     btn('givePng',tr('带标记原图 PNG','Marked PNG'))+btn('apply',tr('仅应用信息','Apply fields'),'soft')+'</div>'+
     tips(tr('记录包含文字、标定、验点和所有点击位置，不含图片。恢复时需要同一原文件。PNG 包含完整画面，请确认能分享。','The record contains text, grid, checks and clicks, without the image. Reload with the exact file. PNG includes the whole picture. Check before sharing.')));
   const settings=()=>{
     const patch={};
     for(const key of ['source','xlabel','ylabel','meaning'])patch[key]=$(key).value.trim();
     if(Object.keys(patch).some(k=>s[k]!==patch[k]))commit({...s,...patch});
   };
   for(const id of ['apply','giveCsv','giveJson','givePng'])$(id).onclick=async()=>{
     try{
       settings();
       if(id==='giveCsv')exportCsv();
       if(id==='giveJson')Kit.download('campuskit-plot.json',JSON.stringify(s),'application/json');
       if(id==='givePng'){
         const canvas=surface.marked();
         const data=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
         if(!data)throw Error('save');
         Kit.download('campuskit-plot.png',data,'image/png');
       }
       $('dialog').close();
     }catch(e){fail(e);}
   };
 }
 function help(){
   const list=tr([
     '选一张平面图表截图或照片。可剪裁到单个坐标系再打开。支持静态 PNG、JPEG、WebP，最多 24 MiB、3,600 万像素，单边不超过 12,288 像素。大图会缩至长边 4,096 像素、总像素 800 万以内。',
     '用四个相距较远、刻度已知的网格交点标定。可用内部矩形，只读取框内。蓝色辅助线在轴对应的比例上等分。弯曲的书页、断轴和极坐标图不适用。',
     '用其他已知交点验算。若偏差大，请检查刻度、对数轴和四角。验点不修改标定。建议让同学独立复核。',
     '取点后可添加纵向误差棒一端或两端。端点沿中心点的纵线投影，正负差根据数值排序。不要根据外形猜测其含义。',
     '取色沿横轴绘图位置等距扫描，按 RGB 三通道分别容差匹配。交叠、图例或锯齿会造成误读。请先核对候选点。',
     '方向键每次移动一个工作图像像素，按住 Shift 移动十个。偏移范围保持标定不变，仅计算点在正负一像素方框内移动，且不超出网格时的读数范围。它不是置信区间。',
     '刷新会清空记录。用导出菜单保存 JSON。再次打开同一个原文件后，点“载入记录”。'
   ],[
     'Choose a flat chart, cropped to one panel if needed. Still JPEG, PNG or WebP up to 24 MiB, 36 megapixels and 12,288 px per side. Large images are scaled to fit 4,096 px and 8 megapixels.',
     'Calibrate with four widely spaced grid intersections of known values. Picks stay inside that rectangle. Blue guides are evenly spaced in scale space. Curved paper, broken axes and polar plots are unsupported.',
     'Check another known grid intersection. Large deviations suggest checking the axis values, log settings and corner positions. Checks do not fit the grid. Ask a peer to verify your readings independently.',
     'After picking a point, set one or both vertical bar tips. They snap to the vertical line through the center. Plus and minus are numeric distances. Use the caption to identify what the bars mean.',
     'Trace samples single-color curves at equal intervals in X scale space. Tolerance applies to each RGB channel. Overlap, legends and aliasing can confuse tracing. Inspect the candidates.',
     'Arrow keys move by a working pixel, or ten with Shift. The picking range keeps the grid fixed and varies the click by one pixel per axis within it. It is not a confidence interval.',
     'Refreshing clears your work. Save JSON via Export. Reopen the identical source image before choosing Load record.'
   ]);
   popup(tr('使用说明','How to use Plot Reader'),'<ol>'+list.map(t=>'<li>'+t+'</li>').join('')+'</ol>');
 }
 function protect(action){
   if(!dirty&&mode!=='cal'){action();return;}
   ask(tr('替换当前记录？','Replace this record?'),tr('未保存的标定和取点将丢失。','Unsaved calibration and picks will be lost.'),tr('替换','Replace'),action);
 }
 async function readImage(file){
   if(!crypto.subtle)throw Error('hash');
   if(!file||file.size>24*1024*1024)throw Error('image');
   let bmp,bytes;
   try{
     bytes=new Uint8Array(await file.arrayBuffer());
     const info=PhotoFields.parse(bytes);
     bmp=await PhotoRender.bitmap(file,info);
   }catch{throw Error('image');}
   try{
     const {width,height}=bmp;
     const k=Math.min(1,4096/Math.max(width,height),Math.sqrt(8e6/(width*height)));
     const w=Math.floor(k*width),h=Math.floor(k*height);
     if(Math.min(w,h)<32)throw Error('image');
     const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
     const g=canvas.getContext('2d',{willReadFrequently:true});
     g.fillStyle='#fff';g.fillRect(0,0,w,h);g.imageSmoothingQuality='high';g.drawImage(bmp,0,0,w,h);
     const digest=await crypto.subtle.digest('SHA-256',bytes);
     const id=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
     return {doc:canvas,state:createImageState({id,w,h})};
   }finally{bmp.close();}
 }
 async function load(file,record=false){
   if(!file||busy||$('dialog').open)return;
   clear();busy=true;$('open').disabled=$('restore').disabled=true;
   try{
     if(record){
       if(file.size>1e6)throw Error('file');
       const next=P.restore(await file.text(),s.image);
       protect(()=>{
         s=next;selected=next.points[0]?.id||0;series=next.points[0]?.series||'A';dirty=false;ready=true;
         resetHistory();switchMode('read');surface.fit();toast(tr('已恢复记录','Record restored'));
       });
     }else{
       const data=await readImage(file);
       protect(()=>install(data));
     }
   }catch(e){fail(e);}
   finally{busy=false;$('open').disabled=$('restore').disabled=false;}
 }

 $('reset').onclick=()=>{if(!busy)protect(()=>install(plotExample(),true));};
 $('open').onclick=()=>$('image').click();
 $('restore').onclick=()=>$('json').click();
 for(const id of ['image','json'])$(id).onchange=e=>{
   const file=e.target.files[0];e.target.value='';load(file,id==='json');
 };
 $('undo').onclick=()=>rewind(history,future);
 $('redo').onclick=()=>rewind(future,history);
 $('grid').onclick=()=>{grid=!grid;$('grid').setAttribute('aria-pressed',String(grid));surface.paint();};
 $('modes').onclick=e=>{
   const next=e.target.closest('[data-mode]')?.dataset.mode;
   if(next&&next!==mode&&mode!=='cal')switchMode(next);
 };
 $('rows').onclick=e=>{
   const b=e.target.closest('[data-point]');if(!b)return;
   choose(Number(b.dataset.point));
   if($('view').getBoundingClientRect().top<0)$('view').scrollIntoView({block:'center'});
 };
 function reviewRecords(other){
   popup(tr('双人核对','Compare two readings'),
     tips(tr('A 是当前记录，B 是第二份记录。只配对同系列、在指定半径内彼此均只有一个候选的点。保留两份原始值。','A is the current record. B is the other file. Pair only if both clicks have exactly one candidate in the same series and radius. Both records stay intact.'))+
     '<div class="between wrap">'+field('radius',tr('匹配半径 (px)','Match radius (px)'),6,'type="number" min="1" max="80"')+
     btn('saveReview',tr('差异 CSV','Save differences'),'soft')+'</div>'+
     '<div id="reviewData"></div>'+
     tips(tr('差值均为 B 减 A。点击距离表示两个中心点相距多远。标定偏差表示把 B 的读数放回 A 网格后，距离 B 点击位置有多远。超范围时无法换算。偏差超过 2 像素用红色提示。','Differences are B minus A. Click gap compares the raw centers. Grid gap projects the B values onto grid A and measures the distance back to the B click. No projection is available outside A. Gaps over 2 px are highlighted.')));
   $('dialog').classList.add('wideDialog');
   const labels=tr({onlyA:'仅 A',onlyB:'仅 B',ambiguousA:'歧义 A',ambiguousB:'歧义 B',pair:'已配对',
     scale:'轴类型',meaning:'误差棒说明',labels:'轴名或单位'},
   {onlyA:'A only',onlyB:'B only',ambiguousA:'Ambiguous A',ambiguousB:'Ambiguous B',pair:'Paired',
     scale:'axis type',meaning:'bar type',labels:'axis labels or units'});
   let diff;
   function update(){
     const radius=number($('radius').value);
     if(!Number.isInteger(radius)||radius<1||radius>80){
       $('reviewData').textContent=tr('请填 1 至 80 的整数。','Use an integer from 1 to 80.');
       $('saveReview').disabled=true;return;
     }
     diff=P.compare(s,other,radius);
     $('saveReview').disabled=false;
     const header=tr(['系列','A','B','结果','点击距离 px','标定偏差 px','ΔX','ΔY','Δ 下界','Δ 上界'],
       ['Series','A','B','Result','Click px','Grid px','ΔX','ΔY','Δ low','Δ high']);
     const row=o=>{
       const {l,r,kind}=o,paired=kind==='pair';
       const gap=(v,flag)=>'<td class="'+(flag?'offset':'')+'">'+
         (v===null?tr('超范围','Outside'):fmt(v,4))+'</td>';
       return '<tr><td>'+h(l?.series??r.series)+'</td><td>'+(l?'<button data-review="'+l.id+'">#'+l.id+'</button>':'—')+
         '</td><td>'+(r?'#'+r.id:'—')+'</td><td>'+labels[kind]+(o.tips?tr(' · 缺端点',' · Tip missing'):'')+'</td>'+
         gap(o.click,o.click>2)+gap(o.grid,paired&&(o.grid===null||o.grid>2))+
         [o.dx,o.dy,o.low,o.high].map(v=>'<td>'+fmt(v,5)+'</td>').join('')+'</tr>';
     };
     $('reviewData').innerHTML='<div class="between wrap"><b>A '+s.points.length+' · B '+other.points.length+'</b>'+
       badge(tr('已配对 ','Paired ')+diff.pairs)+'</div>'+
       (diff.meta.length?'<div class="error">'+tr('先核对差异再解释数值。','Check metadata before interpreting. ')+diff.meta.map(a=>labels[a]).join(' · ')+'</div>':'')+
       '<div class="sheet" tabindex="0"><table><thead><tr>'+header.map(l=>'<th>'+l+'</th>').join('')+
       '</tr></thead><tbody>'+diff.rows.map(row).join('')+'</tbody></table></div>';
   }
   $('radius').oninput=update;update();
   $('saveReview').onclick=()=>Kit.download('campuskit-plot-review.csv','\uFEFF'+P.diffCsv(diff),'text/csv;charset=utf-8');
   $('reviewData').onclick=e=>{
     const b=e.target.closest('[data-review]');if(!b)return;
     $('dialog').close();choose(Number(b.dataset.review));$('view').scrollIntoView({block:'center'});
   };
 }
 $('compare').onclick=()=>{
   popup(tr('双人核对','Compare two readings'),
     '<p>'+tr('请另一位同学独立打开同一张图，标定、取点，使用相同的系列名，然后从“导出数据”保存 JSON。','Have your partner open the identical source image, calibrate independently, pick points under the same series names and save JSON via Export.')+'</p>'+
     tips(tr('在这里选择对方的 JSON，不会覆盖当前数据。','Choose their JSON here. It will not replace your current data.'))+
     btn('pickPeer',tr('选择第二份记录','Choose second record'),'primary'));
   $('pickPeer').onclick=()=>$('pairFile').click();
 };
 $('pairFile').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';
   if(!file)return;
   const opening=$('pickPeer');
   try{
     if(file.size>1e6)throw Error('file');
     const other=P.restore(await file.text(),s.image);
     if($('dialog').open&&$('pickPeer')===opening){
       $('dialog').close();reviewRecords(other);
     }
   }catch(err){fail(err);}
 };
 $('csv').onclick=exportCsv;
 $('copy').onclick=()=>{
   const text=['ID\tSeries\tX\tY\tY_low\tY_high',...s.points.map(pt=>{
     const r=model.measure(pt),label=/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(pt.series)?"'"+pt.series:pt.series;
     return [pt.id,label,...[r.x,r.y,r.low,r.high].map(v=>v==null?'':Number(v.toPrecision(15)))].join('\t');
   })].join('\n');
   Kit.copy(text,tr('已复制坐标和上下界','Copied points and bounds'));
 };
 $('export').onclick=exportMenu;
 $('close').onclick=()=>$('dialog').close();
 $('help').onclick=help;
 document.addEventListener('keydown',e=>{
   if($('dialog').open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||mode==='cal')return;
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
     e.preventDefault();if(e.shiftKey)rewind(future,history);else rewind(history,future);
   }
 });
 document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
 document.addEventListener('drop',e=>{
   const file=e.dataTransfer.files[0];if(!file)return;
   e.preventDefault();load(file,/\.json$/i.test(file.name));
 });
 document.addEventListener('paste',e=>{
   if($('dialog').open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
   const file=e.clipboardData?.files[0];if(file){e.preventDefault();load(file);}
 });
 T.header();
 $('lang').onclick=()=>{clear();T.toggle();render();};
 install(plotExample(),true);
})();
