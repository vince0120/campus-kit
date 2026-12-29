'use strict';
(()=>{
 const {$,icon,h,toast,download}=Kit,L=PosterLayout,F=PosterFiles,P=PosterPDF,W=PosterWords;
 const {t,english}=W,m=$('modal'),busy=$('working');
 const bind=(id,fn)=>{const el=$(id);if(el)el.onclick=fn;};
 const num=id=>$(id).valueAsNumber;
 const fmt=(x,d=2)=>Number(x.toFixed(d)).toString();
 const pair=(w,h,d=2)=>fmt(w,d)+' × '+fmt(h,d);
 const tag=s=>'<span class="tag">'+s+'</span>';
 const action=(id,s,cls='')=>'<button id="'+id+'" class="'+cls+'">'+s+'</button>';
 const standard=p=>L.nominal(p);
 const press=(id,on)=>$(id).setAttribute('aria-pressed',on);
 const dirs=['top','right','bottom','left'];
 let src,plan,controller=null,selected=new Set(),current=0,mode='budget',view='tiles',gain=[100,100],demo=true;
 let protectedBoxes=[];
 const calibrating=()=>gain.some(v=>v!==100);
 const paperName=p=>p.cfg.paper==='custom'?pair(p.paper.w,p.paper.h)+' mm':p.cfg.paper;
 const direction=p=>p.paper.turn==='landscape'?t('横向','landscape'):t('纵向','portrait');
 const scale=p=>fmt(p.scale*100,4)+'%';
 const nSheets=k=>t(k+' 张',k+(k===1?' sheet':' sheets'));
 const always=()=>t('导出的 PDF 按 100% 单面打印，关闭适应页面。','Print one-sided at 100%. Turn off Fit to page.');
 const isPhoto=()=>src.mode==='image';
 const photoPPI=p=>isPhoto()?Math.round(src.pixels.width*25.4/p.w):0;
 function hideError(){$('warning').hidden=$('notice').hidden=true;}
 function fail(e){
   const n=$(m.open?'warning':'notice');
   n.textContent=W.message(e);n.hidden=false;n.scrollIntoView({block:'nearest'});
 }
 async function task(title,fn){
   if(controller)return;
   const c=controller=new AbortController();
   hideError();
   $('progress').textContent=title;
   busy.showModal();
   try{await fn(c.signal);}
   catch(e){if(!c.signal.aborted){busy.close();fail(e);}}
   finally{if(busy.open)busy.close();controller=null;}
 }
 function modal(name,body,buttons='',wide=false){
   hideError();
   $('heading').textContent=name;
   $('panel').innerHTML=body;
   $('actions').innerHTML=buttons;$('actions').hidden=!buttons;
   m.classList.toggle('wide',wide);
   if(!m.open)m.showModal();
   m.scrollTop=0;
 }
 function read(){
   return L.setup({paper:$('paper').value,custom:[num('paperW'),num('paperH')],turn:$('turn').value,marks:$('marks').checked,
     margins:$('sides').checked?dirs.map(id=>num('m'+id)):Array(4).fill(num('margin')),
     overlap:num('overlap'),calibration:gain,mode:mode==='custom'?$('axis').value:mode,
     value:num('value'),budget:mode==='budget'?num('limit'):4});
 }
 function corner(ctx,p,t,w,h){
   const k=w/p.paper.w,{x,y,w:a,h:b}=t.pos;
   ctx.lineWidth=Math.max(1,k*.16);ctx.strokeStyle='#15372e';
   ctx.beginPath();
   for(const [l,u] of [[x,-1],[x+a,1]])for(const [r,v] of [[y,-1],[y+b,1]]){
     ctx.moveTo((l+u*.4)*k,r*k);ctx.lineTo((l+u*4.6)*k,r*k);
     ctx.moveTo(l*k,(r+v*.4)*k);ctx.lineTo(l*k,(r+v*4.6)*k);
   }
   ctx.stroke();
   const {gain}=p.paper,o=p.cfg.overlap;
   ctx.strokeStyle='#267cab';ctx.beginPath();
   for(const x0 of [t.c>0?x+o/gain.x:null,t.c+1<p.cols?x+a-o/gain.x:null]){
     if(!o||x0===null)continue;
     for(const [r,v] of [[y,-1],[y+b,1]]){
       ctx.moveTo(x0*k,(r+v*.4)*k);ctx.lineTo(x0*k,(r+v*2.2)*k);
     }
   }
   for(const y0 of [t.r>0?y+o/gain.y:null,t.r+1<p.rows?y+b-o/gain.y:null]){
     if(!o||y0===null)continue;
     for(const [l,u] of [[x,-1],[x+a,1]]){
       ctx.moveTo((l+u*.4)*k,y0*k);ctx.lineTo((l+u*2.2)*k,y0*k);
     }
   }
   ctx.stroke();
 }
 function tileCanvas(t,width){
   const p=plan,q=t.normalized,canvas=document.createElement('canvas');
   const ratio=p.paper.h/p.paper.w;
   canvas.width=Math.max(1,Math.round(Math.min(width,2300,2300/ratio)));
   canvas.height=Math.round(canvas.width*ratio);
   const {width:w,height:h}=canvas,ctx=canvas.getContext('2d'),img=src.preview;
   const pos=t.pos,dx=w/p.paper.w,dy=h/p.paper.h;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';
   ctx.drawImage(img,q.x*img.width,q.y*img.height,q.w*img.width,q.h*img.height,
     pos.x*dx,pos.y*dy,pos.w*dx,pos.h*dy);
   if(p.cfg.marks)corner(ctx,p,t,w,h);
   canvas.setAttribute('aria-hidden','true');return canvas;
 }
 function draw(){
   const p=plan,art=$('art'),board=$('board');
   const w=Math.max(120,board.clientWidth-44),h=Math.max(160,board.clientHeight-36);
   art.replaceChildren();art.className=view;
   if(!p||p.over){
     art.removeAttribute('style');art.className='blank';
     const message=document.createElement('p');message.textContent=$('issue').textContent;
     art.append(message);return;
   }
   if(view==='whole'){
     const whole=document.createElement('canvas'),ctx=whole.getContext('2d');
     const z=Math.min(w/p.w,h/p.h);
     whole.width=Math.max(1,Math.round(p.w*z*2));whole.height=Math.max(1,Math.round(p.h*z*2));
     art.style.cssText='width:'+p.w*z+'px;height:'+p.h*z+'px';
     ctx.drawImage(src.preview,0,0,whole.width,whole.height);
     PosterGuard.joins(ctx,p);
     for(const z of protectedBoxes){
       ctx.strokeStyle='#fed85e';ctx.setLineDash([]);ctx.lineWidth=3;
       ctx.strokeRect(z.x*whole.width,z.y*whole.height,z.w*whole.width,z.h*whole.height);
     }
     art.append(whole);return;
   }
   const gap=p.total>16?5:10;
   const len=Math.min((w-(p.cols-1)*gap)/p.cols,(h-(p.rows-1)*gap)/p.rows*p.paper.w/p.paper.h);
   const side=Math.max(48,46*p.paper.w/p.paper.h,len);
   art.style.cssText='gap:'+gap+'px;grid-template-columns:repeat('+p.cols+','+side+'px)';
   for(const t of p.tiles){
     const button=document.createElement('button');
     button.type='button';button.className='sheet';
     button.dataset.index=t.index;
     button.setAttribute('aria-label',t.tag+' · '+tHelp());
     button.append(tileCanvas(t,Math.min(1250,side*2.4)));
     const id=document.createElement('b');id.textContent=t.tag;button.append(id);
     button.onclick=()=>{
       current=t.index;
       if(!selected.delete(t.index))selected.add(t.index);
       selection();
     };
     art.append(button);
   }
 }
 const tHelp=()=>t('点按切换是否导出','Toggle inclusion');
 function selection(){
   const p=plan;
   $('selection').hidden=!p||p.over;
   $('export').disabled=!p||p.over||!selected.size;
   $('detail').disabled=!p||p.over;
   $('all').disabled=!p||p.over||selected.size===p.total;
   if(!p||p.over)return;
   for(const b of document.querySelectorAll('button.sheet')){
     const yes=selected.has(+b.dataset.index);
     b.setAttribute('aria-pressed',yes);
   }
   $('tileName').textContent=t('已选 '+selected.size+' / '+p.total+' 张',selected.size+' of '+p.total+' selected');
   $('tileHint').textContent=view==='whole'?
     (p.total===1?t('整张成品','Finished poster'):p.cfg.overlap?t('白线是接缝，橙色是压在下方的重叠区。','White lines show joins. Orange is covered by the next sheet.'):t('白线是接缝。','White lines show joins.')):
     t('点纸张切换选择，编号只用于定位。','Tap a sheet to toggle it. Badges are for navigation.');
   $('export').textContent=t('导出分片 PDF','Export tiles')+(selected.size!==p.total?' ('+selected.size+')':'');
 }
 function fields(){
   const names=[t('上','Top'),t('右','Right'),t('下','Bottom'),t('左','Left')];
   for(const [i,k] of dirs.entries()){
     if(!$('m'+k)){
       const el=document.createElement('label');el.className='field';
       el.innerHTML='<span id="label'+k+'"></span><input id="m'+k+'" value="5" type="number" min="0" max="100" step="any">';
       $('edges').append(el);
     }
     $('label'+k).textContent=names[i]+' (mm)';
   }
 }
 function summary(){
   const p=plan;
   $('filename').textContent=demo?'Night Sky · A2':src.name;
   $('sample').hidden=!demo;
   $('change').hidden=src.count<2;
   $('change').textContent=src.num+' / '+src.count;
   $('measure').disabled=!p;
   $('protected').textContent=protectedBoxes.length?t(protectedBoxes.length+' 处 · 右压左，下压上',protectedBoxes.length+(protectedBoxes.length===1?' box':' boxes')+' · right and bottom on top'):
     t('框住标题或二维码','Protect a title or QR code');
   for(const k of ['budget','actual','custom'])press(k,mode===k);
   for(const k of ['tiles','whole'])press(k,view===k);
   $('setBudget').hidden=mode!=='budget';
   $('setCustom').hidden=mode!=='custom';
   $('paperSize').hidden=$('paper').value!=='custom';
   $('edges').hidden=!$('sides').checked;
   $('margin').disabled=$('sides').checked;
   $('minus').disabled=num('limit')<=1;
   $('plus').disabled=num('limit')>=100;
   $('space').textContent=$('marks').checked?t('另留每边 6 mm 放标记，裁好后不留在海报上。','Reserves another 6 mm per edge for removable marks.'):
     t('不印标记。边距为 0 时须确认打印机支持无边距。','No marks. Zero margins require a borderless printer.');
   $('calState').hidden=!calibrating();
   $('calState').innerHTML=tag(t('已校准','Calibrated')+' '+pair(...gain)+' mm')+action('clearCal',t('取消校准','Clear'),'link');
   bind('clearCal',()=>{gain=[100,100];refresh();});
   if(!p){$('summary').textContent=t('检查打印设置','Check settings');$('compare').replaceChildren();return;}
   const info=paperName(p)+' · '+direction(p);
   $('summary').innerHTML='<div class="between wrap"><span>'+t('预计成品','Assembled size')+'</span><span>'+info+'</span></div>'+
     '<div class="between wrap"><b>'+pair(p.w,p.h,1)+' <small>mm</small></b>'+tag(nSheets(p.total))+'</div>'+
     '<div class="row wrap"><span>'+p.cols+' × '+p.rows+t(' 排列',' layout')+'</span><span>·</span><span>'+
     (isPhoto()?photoPPI(p)+' ppi':scale(p))+'</span></div>';
   if(p.blocked){
     $('summary').textContent=t('当前尺寸无法避开接缝','Cannot protect this size');
     $('compare').innerHTML=t('试试限张数 ','Try a sheet limit ')+action('useFit',nSheets(p.fit.total)+' · '+pair(p.fit.w,p.fit.h,1)+' mm','link');
     bind('useFit',()=>{$('limit').value=p.cfg.budget;selectMode('budget');});
     return;
   }
   const label=isPhoto()?pair(src.pixels.width,src.pixels.height)+' px · '+t('按 300 ppi 估原尺寸','Assume 300 ppi'):
     (standard(src)?'≈ '+standard(src)+' · ':'')+pair(src.w,src.h)+' mm';
   let msg='<span>'+t('原稿','Source')+' '+label+'</span>';
   if(mode==='budget'){
     msg+='<span>'+t('原尺寸需 ','Actual size takes ')+(p.actual?nSheets(p.actual.total):t('超限或无法避开接缝','too large or blocked'))+(p.actual&&Math.abs(p.scale-1)>.000001?
       ' '+action('tryActual',t('看原尺寸','Compare'),'link'):'')+'</span>';
   }else if(p.cheaper){
     msg+='<span>'+t('改到 ','Fit to ')+nSheets(p.cheaper.total)+t(' 可印 ',' for ')+pair(p.cheaper.w,p.cheaper.h,1)+' mm · '+scale(p.cheaper)+
       ' '+action('economy',t('试试','Try it'),'link')+'</span>';
   }
   if(p.cfg.margins.some(v=>!v))msg+='<span class="amber">'+t('零边距需要打印机和驱动都支持。','Check borderless support in your print driver.')+'</span>';
   if(isPhoto()&&photoPPI(p)<120)msg+='<span class="amber">'+t('放大后像素较少，请先印一张看清晰度。','Low pixel density. Check one sheet first.')+'</span>';
   $('compare').innerHTML=msg;
   bind('tryActual',()=>selectMode('actual'));
   bind('economy',()=>{$('limit').value=p.cheaper.total;selectMode('budget');});
 }
 function refresh(reset=true){
   hideError();$('issue').hidden=true;
   const some=plan&&!plan.over&&selected.size!==plan.total;
   try{
     const cfg=read();plan=PosterSeams.plan(src,cfg,protectedBoxes);
     if(plan.over){$('issue').textContent=W.message(Error(plan.blocked?'blocked':'many'));$('issue').hidden=false;}
   }catch(e){
     plan=null;$('issue').textContent=W.message(e);$('issue').hidden=false;
   }
   if(reset){
     selected=new Set(plan?.tiles.map(t=>t.index)||[]);current=0;
     if(some)toast(t('排版已变，已重置为全选。','Layout changed. All sheets reselected.'));
   }
   summary();draw();selection();
 }
 function selectMode(id){
   if(id==='custom'&&mode!=='custom'){
     $('axis').value='width';$('value').value=fmt(plan?.w||src.w,4);
   }
   mode=id;refresh();
 }
 function reset(){
   protectedBoxes=[];mode='budget';gain=[100,100];view='tiles';
   $('limit').value=4;$('paper').value='A4';$('turn').value='auto';
   $('sides').checked=false;$('margin').value=5;$('overlap').value=8;$('marks').checked=true;
   $('paperW').value=210;$('paperH').value=297;
   refresh();
 }
 async function load(file,num=1,sample=false){
   await task(t('读取原稿','Reading page'),async signal=>{
     if(sample)file=new File([await posterSample()],'night-sky.pdf',{type:'application/pdf'});
     const next=await F.select(file,num,signal);
     if(signal.aborted){F.free(next.preview);return;}
     const first=!src,changed=src?.file!==file;
     if(src)F.free(src.preview);
     src=next;demo=sample;protectedBoxes=[];
     if(m.open)m.close();
     $('work').hidden=false;
     if(sample)reset();
     else{
       if(first||changed)mode=isPhoto()?'budget':'actual';
       refresh();
     }
     $('work').dataset.ready='yes';
   });
 }
 function open(change=false){
   if(change){
     modal(t('选择海报所在页','Choose the poster page'),
       '<label class="field">'+t('页码','Page')+' · 1–'+src.count+'<input id="num" type="number" step="1" min="1" max="'+src.count+'" value="'+src.num+'"></label>',
       action('switch',t('打开这一页','Open page'),'primary'));
     bind('switch',()=>load(src.file,num('num')));
     return;
   }
   modal(t('打开 PDF 或图片','Open PDF or image'),
     '<label class="field">'+t('选择一个文件','Choose a file')+
       '<input id="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp"></label>'+
     '<label class="field">'+t('PDF 页码','PDF page')+'<input type="number" min="1" max="500" step="1" value="1" id="num"></label>'+
     '<p class="hint">'+t('一次印一页。PDF 最多 500 页、64 MiB。静态 PNG、JPEG、WebP 最大 30 MiB、2400 万像素、单边 12288 像素。','One page at a time. PDF up to 500 pages and 64 MiB. Still PNG, JPEG or WebP up to 30 MiB, 24 MP and 12,288 pixels per side.')+'</p>'+
     '<p class="note">'+t('PDF 按文件的原始页面尺寸打开，批注、链接和表单不印。图片按张数排版，可直接设定成品宽度。','PDFs open at actual size without annotations, links or form fields. Images start with a sheet limit. You can set a target width.')+'</p>',
     action('example',t('载入示例','Example'),'link')+action('accept',t('打开','Open'),'primary'));
   bind('accept',()=>load($('file').files[0],num('num')));
   bind('example',()=>load(null,1,true));
 }
 function protect(){
   if(!src)return;
   const zones=protectedBoxes.map(z=>({...z}));
   modal(t('避开接缝','Avoid seams'),
     '<p class="hint">'+t('框住二维码、标题或图表，四周多留一点空白。自动查找只读取位置，可能漏检，请核对黄框。','Draw over a QR code, heading or chart with some space around it. QR detection only uses locations. Check the yellow boxes for missed areas.')+'</p>'+
     '<div class="between wrap"><div class="actions">'+action('scan',t('找二维码','Find QR codes'),'soft')+
       action('undo',t('撤销','Undo'))+action('erase',t('清空','Clear'),'link')+'</div><span class="hint" id="boxCount"></span></div>'+
     '<div id="cost" role="status"></div>'+
     '<div id="guardWrap"><canvas id="guard" aria-label="'+t('框选需避开的位置','Draw boxes to avoid')+'"></canvas></div>'+
     '<details id="coords"><summary>'+t('按百分比添加选区','Add a box by percentage')+'</summary><div class="fields">'+
       [t('左距','Left'),t('顶距','Top'),t('宽','Width'),t('高','Height')].map((s,j)=>'<label class="field">'+s+' (%)<input type="number" id="coord'+j+'" step="any" min="0" max="100" value="'+[40,40,20,20][j]+'"></label>').join('')+
       '</div>'+action('insert',t('添加','Add'),'soft')+'</details>'+
     '<p class="hint">'+t('从左往右、从上往下拼。新放的纸压住前一张，保护范围按最上层可见边缘计算。选区只影响排版，黄框不打印。','Assemble left to right and top to bottom, placing each new sheet on top. The visible edges avoid your boxes. Yellow outlines never print.')+'</p>',
     action('back',t('返回','Back'))+action('useBoxes',t('使用选区','Use boxes'),'primary'),true);
   const describe=q=>q.over?t('当前尺寸放不下','Cannot fit'):pair(q.w,q.h,1)+' mm · '+nSheets(q.total);
   const update=()=>{
     hideError();
     $('boxCount').textContent=zones.length+' / 12';
     $('erase').disabled=$('undo').disabled=!zones.length;
     $('scan').disabled=zones.length>=12;
     try{
       const q=PosterSeams.plan(src,read(),zones);
       paint(q);$('useBoxes').disabled=false;
       $('cost').innerHTML='<div class="note">'+t('原排版','Without boxes')+' · '+describe(q.unprotected||q)+
         (zones.length?'<br><b>'+t('使用选区','With boxes')+' · '+describe(q)+'</b>':'')+'</div>';
       if(q.over)$('cost').innerHTML+='<p class="amber">'+(q.blocked?W.message(Error('blocked')):W.message(Error('many')))+'</p>';
     }catch(e){paint(null);$('useBoxes').disabled=true;fail(e);}
   };
   const paint=PosterGuard.attach($('guard'),src.preview,zones,update,fail);
   update();
   bind('back',()=>m.close());
   bind('erase',()=>{zones.length=0;update();});
   bind('undo',()=>{zones.pop();update();});
   bind('scan',()=>{
     try{
       const found=PosterGuard.detect(src.preview,zones);
       if(!found.length)throw Error('scan');
       zones.push(...found);update();
     }catch{fail(Error('scan'));}
   });
   bind('insert',()=>{
     const [x,y,w,h]=[0,1,2,3].map(j=>num('coord'+j)/100);
     if(zones.length>=12||![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1||y+h>1){
       fail(Error('zone'));return;
     }
     zones.push({x,y,w,h});update();
   });
   bind('useBoxes',()=>{
     protectedBoxes=zones;m.close();view=zones.length?'whole':'tiles';refresh();
     if(matchMedia('(max-width:800px)').matches&&!plan?.over)$('canvas').scrollIntoView({block:'start'});
   });
 }
 function measure(){
   if(!plan)return;
   const p=plan;
   modal(t('先试印一张','Test one sheet'),
     '<div class="note">'+paperName(p)+' · '+direction(p)+' · '+always()+'</div>'+
     '<p>'+t('下载校准页，按准备印海报的纸张与方向打印。用尺量方框两边线条中心之间的距离。若横纵都是 100 mm，无需校准。','Download the reference. Use the paper and orientation chosen for this poster. Measure between the centers of the square’s border lines. If both are 100 mm, no correction is needed.')+'</p>'+
     action('test',icon('download')+t('下载 100 mm 校准页','Download 100 mm test'),'soft')+
     '<div class="fields">'+['X','Y'].map((v,k)=>'<label class="field">'+(k?t('实测纵向','Measured Y'):t('实测横向','Measured X'))+' (mm)'+
       '<input type="number" id="gain'+v+'" min="85" max="115" step="any" value="'+gain[k]+'"></label>').join('')+'</div>'+
     '<p class="hint">'+t('会固定本次纸张方向，并分别补偿两轴缩放。请再印一张核对。换纸或换打印机后重新测量。校准不能补回被打印机裁掉的内容。','This locks the current orientation and compensates each axis separately. Retest before printing all sheets. Recheck after changing printers or paper. It cannot recover clipped edges.')+'</p>',
     action('cancelTest',t('返回','Back'))+action('setCal',t('应用实测值','Use measurements'),'primary'));
   bind('test',()=>paperDownload(true));
   bind('cancelTest',()=>m.close());
   bind('setCal',()=>{
     const data=[num('gainX'),num('gainY')];
     try{
       const cfg=L.setup({...read(),turn:p.paper.turn,calibration:data});PosterSeams.plan(src,cfg,protectedBoxes);
       $('turn').value=p.paper.turn;gain=data;m.close();refresh();
     }catch(e){fail(e);}
   });
 }
 function paperDownload(test){
   if(!plan||(!test&&plan.over))return;
   task(t('生成 PDF','Making PDF'),async signal=>{
     const bytes=test?await P.reference(plan):await P.guide(plan);
     if(!signal.aborted)download(test?'CampusKit-test-100mm.pdf':'CampusKit-assembly.pdf',bytes,'application/pdf');
   });
 }
 function detail(){
   if(!plan||plan.over)return;
   const p=plan,tile=p.tiles[current];
   const n=tile.index,s=tile.pos;
   modal(t('查看单张','One sheet')+' · '+tile.tag,
     '<div class="between stepper"><button id="prev" aria-label="'+t('上一张','Previous')+'">←</button>'+
       '<select id="go" aria-label="'+t('选片','Tile')+'">'+p.tiles.map(q=>'<option value="'+q.index+'"'+(q.index===n?' selected':'')+'>'+q.tag+' · '+(q.index+1)+' / '+p.total+'</option>').join('')+'</select>'+
       '<button id="next" aria-label="'+t('下一张','Next')+'">→</button></div>'+
     '<div id="large"></div>'+
     '<p class="hint">'+t('图块在 PDF 纸面上宽高 ','Art on this sheet ')+pair(s.w,s.h)+' mm · '+t('左距 ','Left ')+fmt(s.x)+' mm · '+
       t('顶距 ','Top ')+fmt(s.y)+' mm<br>'+t('预览只用于核对位置，导出后请放大检查内容。','Preview for placement. Zoom in on the exported PDF to check content.')+'</p>'+
     '<label class="check"><input type="checkbox" id="keep"'+(selected.has(n)?' checked':'')+'><span>'+t('本次导出含此张','Include this sheet')+'</span></label>',
     action('only',t('只补印这张','Reprint only this'))+action('done',t('完成','Done'),'primary'),true);
   $('large').append(tileCanvas(tile,1100));
   $('prev').disabled=!current;$('next').disabled=n===p.total-1;
   bind('prev',()=>{current--;detail();});bind('next',()=>{current++;detail();});
   $('go').onchange=()=>{current=+$('go').value;detail();};
   $('keep').onchange=()=>{if($('keep').checked)selected.add(n);else selected.delete(n);selection();};
   bind('only',()=>{selected=new Set([current]);selection();exports();});
   bind('done',()=>m.close());
 }
 function exports(){
   if(!plan||plan.over||!selected.size)return;
   const p=plan,ids=p.tiles.filter(t=>selected.has(t.index)).map(t=>t.index);
   const mode=isPhoto()?'<p class="hint">'+t('原图约 ','Image at about ')+photoPPI(p)+' ppi · '+t('透明区域以白色铺底。分片含整幅图片，即使只印一张也可能提取其他区域。','Transparent areas use white. Even one tile embeds the whole image. Other areas may be recoverable.')+'</p>':
     '<label class="field">'+t('页面处理','Page handling')+'<select id="output"><option value="vector">'+
       t('嵌入原页，保留矢量','Embed page and preserve vectors')+'</option>'+
       ['150','240','300'].map(x=>'<option value="'+x+'">'+t('逐张转图 ','Render sheets at ')+x+' dpi</option>').join('')+'</select></label>'+
     '<p class="hint" id="tip"></p>';
   modal(t('导出分片 PDF','Export tiles'),
     '<div class="note"><b>'+nSheets(ids.length)+' · '+paperName(p)+' · '+direction(p)+'</b><p>'+always()+'</p></div>'+
     (ids.length!==p.total?'<p>'+t('按原编号补印','Reprint original IDs')+' · '+ids.map(i=>p.tiles[i].tag).join(' / ')+'</p>':'')+
     '<p>'+t('拼好约 ','Assembled ')+pair(p.w,p.h)+' mm · '+t('重叠 ','Overlap ')+fmt(p.total>1?p.cfg.overlap:0)+' mm'+
       (calibrating()?'<br>'+t('按实测值校准 ','Calibrated ')+pair(...gain)+' mm':'')+'</p>'+mode+
     (protectedBoxes.length?'<p class="note">'+t('先拼左上角，每次右边压左边、下方压上方，避开所框区域。每片裁切尺寸可能不同。','Begin at the top left. Place each new sheet to the right or below on top. Trim sizes may differ.')+'</p>':'')+
     (src.annotations?'<p class="amber">'+t('源页包含批注、表单或链接，这些内容不会合入分片。','This page has annotations, forms or links. These are excluded.')+'</p>':'')+
     (!p.cfg.marks?'<p class="amber">'+t('未加标记，请按原顺序取纸。可另存拼接图查看尺寸。','No marks. Keep sheets in order and check dimensions on the assembly map.')+'</p>':'')+
     '<label class="check"><input id="ok" type="checkbox"><span>'+t('已核对纸张、边距和分片编号，先印一张确认效果。','I checked paper, margins and tile IDs. I will test one sheet first.')+'</span></label>',
     action('saveMap',t('另存拼接图','Assembly map'))+action('save',icon('download')+t('下载 PDF','Download PDF'),'primary'));
   if(!isPhoto()){
     const tip=()=>{
       $('tip').textContent=$('output').value==='vector'?
         t('适合文字和线图。分片会嵌入整张原页，即使只导出一张也可能提取其他区域的内容。','Best for text and lines. Even one tile embeds the full original page. Content outside the visible crop may be recoverable.'):
         t('只输出各片的可见图像，文字无法选中，可能略模糊。请先打开文件核对图像。','Exports visible tiles only. Raster text is not selectable and may soften. Check the resulting PDF.');
     };
     $('output').onchange=tip;tip();
   }
   bind('saveMap',()=>paperDownload(false));
   bind('save',()=>{
     if(!$('ok').checked){fail(Error('confirm'));return;}
     const format=$('output')?.value||'image';
     task(t('生成分片','Making tiles'),async signal=>{
       const result=await F.output(src,p,ids,format,{signal,progress:async(i,n)=>{
         $('progress').textContent=t('排版 ','Composing ')+i+' / '+n;
         await new Promise(resolve=>setTimeout(resolve,0));
       }});
       if(signal.aborted)return;
       let suffix=ids.length===1?'-'+p.tiles[ids[0]].tag:ids.length===p.total?'-all':'-selected';
       download('CampusKit-poster-'+p.cols+'x'+p.rows+suffix+'.pdf',result.bytes,'application/pdf');
       m.close();toast(always());
     });
   });
 }
 function instructions(){
   const p=plan;
   modal(t('按行拼接','Join one row at a time'),
     '<p>'+t('先选「限张数」看可印多大。尺寸重要时选「原尺寸」或输入宽度。相邻纸张的重叠、边距和标记都要占地方。','Use a sheet limit to see how large you can print. For a precise size use Actual or enter the width. Overlaps, margins and trim guides use up space.')+'</p>'+
     '<p>'+t('A2 是 420 × 594 mm。无边距、无重叠、无标记时，四张 A4 刚好够。A1 的长边是 841 mm，两张 A3 只有 840 mm。限四张会明确列出缩放比例。','Four A4 sheets fit A2 exactly without margins, overlap or marks. The long side of A1 is 841 mm. Two A3 sheets span 840 mm. Limiting it to four sheets shows the needed reduction.')+'</p>'+
     '<p class="note">'+always()+' '+t('用「试印校准」核对横纵 100 mm。不要再次选择海报或每张多页。','Check both axes on the 100 mm reference. Do not select Poster or Multiple again.')+'</p>'+
     '<p>'+t('按黑色短线裁掉白边，蓝色短线指示重叠区。先在背面记下编号。A1 放左上，依次向右，再向下。用重复的图案对齐，固定好再粘。','Write the ID on the back. Cut at the black marks. Blue ticks mark the overlap. Place A1 at the top left. Work across each row, then down. Line up the repeated artwork before attaching.')+'</p>'+
     '<p>'+t('补印时保持设置一致。在「查看单张」选编号并点「只补印这张」。','To replace a sheet, keep the settings unchanged. Open Inspect sheet, select its ID and choose Reprint only this.')+'</p>',
     p&&!p.over?action('saveMap',t('下载拼接图','Download map'),'soft')+action('done',t('了解','Done'),'primary'):'');
   bind('saveMap',()=>paperDownload(false));bind('done',()=>m.close());
 }
 fields();
 bind('protect',protect);bind('open',()=>open());bind('change',()=>open(true));bind('assembly',instructions);bind('help',instructions);
 bind('reset',reset);bind('close',()=>m.close());bind('cancel',()=>controller?.abort());
 busy.oncancel=e=>{e.preventDefault();controller?.abort();};
 bind('language',()=>{W.change();fields();if(src)refresh(false);});
 bind('export',exports);bind('detail',detail);bind('measure',measure);
 bind('all',()=>{selected=new Set(plan.tiles.map(x=>x.index));selection();});
 for(const id of ['budget','actual','custom'])bind(id,()=>selectMode(id));
 for(const id of ['tiles','whole'])bind(id,()=>{view=id;summary();draw();selection();});
 for(const [id,step] of [['minus',-1],['plus',1]])bind(id,()=>{
   $('limit').value=Math.max(1,Math.min(100,(Math.round(num('limit'))||1)+step));
   refresh();
 });
 function unset(){
   if(calibrating()){
     gain=[100,100];toast(t('纸张或方向已变，校准已清除。','Calibration cleared for new paper or orientation.'));
   }
 }
 for(const el of document.querySelectorAll('#settings input,#settings select')){
   el.oninput=()=>{
     const id=el.id;
     if(id==='sides'&&el.checked)for(const d of dirs)$('m'+d).value=$('margin').value;
     if(id==='axis')$('value').value=fmt(el.value==='scale'?(plan?.scale||1)*100:
       (plan||src)[el.value==='width'?'w':'h'],4);
     if(['turn','paper','paperW','paperH'].includes(id))unset();
     refresh();
   };
 }
 let frame;
 new ResizeObserver(()=>{
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{if(src){draw();selection();}});
 }).observe($('board'));
 load(null,1,true);
})();
