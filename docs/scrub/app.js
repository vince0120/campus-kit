'use strict';
(()=>{
 const {$,icon,h,download,toast}=Kit;
 const {limits,filename}=PhotoRender;
 const {parse,labels}=PhotoFields;
 const dialog=$('dialog');
 let items=[],index=0,demo=false,locked=false,selection=null,mode='mask';
 let revision=0,rendering=false,timer,previewUrl='';
 const current=()=>items[index];
 const approved=()=>items.filter(item=>item.ok);
 const settings=()=>({format:$('format').value,edge:Number($('edge').value),label:$('label').value.trim(),
   light:$('tone').value==='light',opacity:Number($('opacity').value)});
 const ready=()=>$('stage').dataset.ready==='yes';
 const stats=info=>info.format+'  ·  '+info.width+' × '+info.height+'  ·  '+Binder.format(info.size);
 const pick=()=>{if(!locked)$('picker').click();};
 const vector=path=>'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
 const buttons={
   mask:vector('M3 6h18v12H3zM5 16 13 8M10 16l8-8M15 16l4-4M5 11l3-3'),
   crop:vector('M6 2v16h16M2 6h16v16M15 9l7-7'),
   undo:vector('M9 5 3 11l6 6M3 11h11c4 0 6 3 6 7'),
   turn:vector('M20 10a8 8 0 1 0-2 8M20 4v6h-6'),
   add:icon('plus',16)
 };
 for(const [id,svg] of Object.entries(buttons))$(id).insertAdjacentHTML('afterbegin',svg);
 function notice(message=''){
   $('alert').textContent=message;
   $('alert').hidden=!message;
 }
 function closeDialog(){
   if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl='';}
   dialog.replaceChildren();
   dialog.className='';
 }
 dialog.onclose=()=>{if(!dialog.open)closeDialog();};
 function show(title,contents,preview=false){
   if(dialog.open)return;
   closeDialog();
   dialog.classList.toggle('preview',preview);
   dialog.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2><button id="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+contents+'</div>';
   $('close').onclick=()=>dialog.close();
   dialog.showModal();
 }
 function controls(){
   const cur=current(),n=approved().length;
   for(const id of ['reset','add','open','remove','sample','mask','crop','turn','coords','original','format','edge','label','opacity','tone','picker','help'])$(id).disabled=locked;
   for(const button of $('queue').children)button.disabled=locked;
   $('zip').disabled=locked||!n;
   $('zip').innerHTML=icon('download',16)+'打包已核对 · '+n;
   $('undo').disabled=locked||!cur?.history.length;
   $('review').disabled=locked||!ready()||!cur;
   $('review').textContent=cur?.ok?'查看已核对副本':'生成并复查';
   $('summary').textContent=n+' / '+items.length+' 张已核对，只有核对过的才打包';
 }
 function lock(value){
   locked=value;cancelDrag();controls();
 }
 async function work(message,task){
   if(locked||dialog.open)return;
   notice();lock(true);$('summary').textContent=message;
   try{await task();}
   catch(error){notice(error.message);toast(error.message);}
   finally{lock(false);}
 }
 function lineup(){
   $('demo').hidden=!demo;
   $('workspace').hidden=!items.length;
   $('empty').hidden=!!items.length;
   $('reset').hidden=demo||!items.length;
   $('lineup').hidden=items.length<2;
   $('queue').innerHTML=items.map((item,i)=>'<button data-index="'+i+'" class="'+(item.ok?'soft':'')+'" aria-pressed="'+(index===i)+'" aria-label="第 '+(i+1)+' 张，'+(item.ok?'已核对':'待核对')+'">'+(item.ok?icon('check',14):'')+Kit.pad(i+1)+'</button>').join('');
   controls();
 }
 function inspect(){
   const cur=current();
   lineup();
   if(!cur)return;
   const list=cur.meta.fields;
   $('description').textContent=(demo?'合成凭条':('第 '+(index+1)+' 张'))+'  ·  '+stats(cur.meta);
   $('count').textContent=list.length?'识别到 '+list.length+' 类':'未识别到常见字段';
   $('fields').innerHTML=list.length?list.map(k=>'<span class="'+(k==='gps'?'location':'')+'">'+(k==='gps'?vector('M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0M9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0')+' ':'')+labels[k]+'</span>').join(''):'<small>未识别到字段也可能有位置线索。</small>';
 }
 function stateSize(item,state){
   const {width:w,height:h,orientation:o}=item.meta;
   const info=Binder.geometry(o>=5?h:w,o>=5?w:h,state,settings().edge);
   if(Math.min(info.outW,info.outH)<2)throw Error('短边太小，请扩大选区或提高长边上限');
   return info;
 }
 function blank(){
   const canvas=$('canvas');
   canvas.width=1;canvas.height=1;
   $('stage').dataset.ready='no';$('measure').textContent='';
   $('stage').style.maxWidth='100%';
 }
 function rerender(wait=0){
   revision++;cancelDrag();clearTimeout(timer);
   if(!current()){blank();lineup();return;}
   $('stage').dataset.ready='no';
   $('state').textContent='已遮盖 '+current().state.masks.length+' 处';
   $('measure').textContent='';
   controls();
   timer=setTimeout(draw,wait);
 }
 async function draw(){
   if(rendering||!current())return;
   rendering=true;
   const ticket=revision,cur=current(),options=settings();
   try{
     const {outW,outH}=stateSize(cur,cur.state);
     const canvas=await PhotoRender.render(cur,options);
     if(ticket!==revision){canvas.width=canvas.height=1;return;}
     canvas.id='canvas';canvas.setAttribute('aria-label','编辑预览，可拖框选择范围，也可用输入选区');
     $('canvas').replaceWith(canvas);
     $('stage').style.maxWidth=Math.max(1,Math.round(510*canvas.width/canvas.height))+'px';
     $('stage').dataset.ready='yes';
     $('measure').textContent='副本  '+outW+' × '+outH+'  ·  '+options.format;
   }catch(error){
     if(ticket===revision){blank();notice(error.message);$('state').textContent='预览失败，请撤销、调整设置或移除图片';}
   }finally{
     rendering=false;
     if(ticket!==revision){clearTimeout(timer);timer=setTimeout(draw,0);}
     controls();
   }
 }
 function activate(i){
   index=i;notice();inspect();rerender();
 }
 function edit(next){
   const cur=current();
   if(!cur||locked||dialog.open)return;
   try{
     if(next.masks.length>100)throw Error('单张最多 100 处遮盖，请拆分画面或重新选择');
     stateSize(cur,next);
   }catch(error){toast(error.message);return;}
   cur.history.push(cur.state);
   if(cur.history.length>100)cur.history.shift();
   apply(next);
 }
 function apply(next){
   const item=current();
   if(item.ok)toast('本张调整过，请重新核对');
   item.state=next;item.ok=null;notice();lineup();rerender();
 }
 function changeMode(value){
   cancelDrag();
   mode=value;
   $('mask').setAttribute('aria-pressed',String(mode==='mask'));
   $('crop').setAttribute('aria-pressed',String(mode==='crop'));
   $('hint').textContent=mode==='mask'?'在图上拖框盖住口令、人脸或学号，四周多留一点。':'拖框保留选中区域，裁剪后自动切回遮盖。';
   $('rubber').classList.toggle('trim',mode==='crop');
 }
 function commitBox(relative){
   const cur=current().state;
   const b=Binder.mapSelection(cur.crop,relative);
   if(mode==='mask')edit({...cur,masks:[...cur.masks,b]});
   else{edit({...cur,crop:b});changeMode('mask');}
 }
 function point(e){
   const {left,top,width,height}=$('stage').getBoundingClientRect();
   return [(e.clientX-left)/width,(e.clientY-top)/height];
 }
 function cancelDrag(){
   if(selection&&$('stage').hasPointerCapture(selection.id))$('stage').releasePointerCapture(selection.id);
   selection=null;$('rubber').hidden=true;
 }
 $('stage').onpointerdown=e=>{
   if(locked||!ready()||selection||e.button!==0||!e.isPrimary)return;
   e.preventDefault();selection={id:e.pointerId,from:point(e)};
   $('stage').setPointerCapture(e.pointerId);
 };
 $('stage').onpointermove=e=>{
   if(!selection||selection.id!==e.pointerId)return;
   const b=Binder.box(...selection.from,...point(e));
   Object.assign($('rubber').style,{left:b.x*100+'%',top:b.y*100+'%',width:b.w*100+'%',height:b.h*100+'%'});
   $('rubber').hidden=false;
 };
 $('stage').onpointerup=e=>{
   if(!selection||selection.id!==e.pointerId)return;
   const b=Binder.box(...selection.from,...point(e));
   cancelDrag();
   if(b.w*$('stage').clientWidth<3||b.h*$('stage').clientHeight<3){toast('拖出一个矩形，或使用「输入选区」');return;}
   commitBox(b);
 };
 $('stage').onpointercancel=$('stage').onlostpointercapture=e=>{if(selection?.id===e.pointerId)cancelDrag();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')cancelDrag();});
 $('coords').onclick=()=>{
   show(mode==='crop'?'保留选中区域':'遮盖选中区域','<p class="hint">以当前画面的左上角为原点，按百分比填写。</p><div class="pair">'+
    ['左边界 %','上边界 %','右边界 %','下边界 %'].map((s,i)=>'<label class="field">'+s+'<input type="number" id="pos'+i+'" step="0.1" min="0" max="100" value="'+(i<2?25:75)+'"></label>').join('')+
    '</div><p hidden class="error" id="rangeError"></p><button id="useBox" class="primary">应用选区</button>');
   $('useBox').onclick=()=>{
     const v=[0,1,2,3].map(i=>$('pos'+i).valueAsNumber/100);
     if(v.some(n=>!(n>=0&&n<=1))||v[0]>=v[2]||v[1]>=v[3]){
       $('rangeError').hidden=false;$('rangeError').textContent='范围为 0 至 100，左边界须小于右边界，上边界须小于下边界。';return;
     }
     dialog.close();commitBox(Binder.box(...v));
   };
 };
 $('mask').onclick=()=>changeMode('mask');
 $('crop').onclick=()=>changeMode('crop');
 $('turn').onclick=()=>edit(Binder.turn(current().state));
 $('undo').onclick=()=>{if(current().history.length)apply(current().history.pop());};
 $('original').onclick=()=>edit(Binder.start());
 $('queue').onclick=e=>{
   const btn=e.target.closest('[data-index]');
   if(btn&&!locked)activate(Number(btn.dataset.index));
 };

 function resetSettings(){
   $('format').value='JPEG';$('edge').value=2048;$('label').value='';
   $('tone').value='dark';$('opacity').value=30;$('water').hidden=true;
   changeMode('mask');
 }
 function clear(){
   items=[];index=0;demo=false;
   blank();notice();resetSettings();lineup();rerender();
   for(const id of ['description','count','fields','state'])$(id).textContent='';
 }
 function sample(){
   work('正在生成虚构示例…',async()=>{
     await document.fonts.ready;
     const {blob,mask}=await PhotoDemo.make();
     const meta=parse(await blob.arrayBuffer());
     items=[{blob,meta,state:{...Binder.start(),masks:[mask]},history:[Binder.start()],ok:null}];
     demo=true;resetSettings();activate(0);
   });
 }
 async function load(files){
   if(!files.length)return;
   await work('正在检查图片…',async()=>{
     const existing=demo?[]:items;
     if(existing.length+files.length>limits.count)throw Error('一批最多 24 张图片，请分批操作');
     const amount=existing.reduce((n,item)=>n+item.blob.size,0)+files.reduce((n,file)=>n+file.size,0);
     if(amount>limits.total)throw Error('一批原图最多 100 MiB，请减少数量');
     const results=[],failures=[];
     for(const [i,file] of files.entries()){
       try{
         if(file.size>limits.single)throw Error('单张最多 24 MiB');
         const meta=parse(await file.arrayBuffer());
         const image=await PhotoRender.bitmap(file,meta);image.close();
         const item={blob:file,meta,state:Binder.start(),history:[],ok:null};
         stateSize(item,item.state);
         results.push(item);
       }catch(e){failures.push('所选第 '+(i+1)+' 张：'+e.message);}
     }
     if(results.length){
       demo=false;items=existing.concat(results);
       changeMode('mask');activate(existing.length);
     }
     if(failures.length)notice('已导入 '+results.length+' 张，跳过 '+failures.length+' 张。'+failures.join('。'));
   });
 }
 $('add').onclick=$('open').onclick=pick;
 $('sample').onclick=sample;
 $('picker').onchange=e=>{const batch=Array.from(e.target.files);e.target.value='';load(batch);};
 document.addEventListener('dragover',e=>e.preventDefault());
 document.addEventListener('drop',e=>{e.preventDefault();load(Array.from(e.dataTransfer.files));});
 $('reset').onclick=()=>{
   show('清空当前批次？','<p>页面中的图片、编辑和核对记录将被移除。原文件不变，请先下载需要的副本。</p><button id="confirm" class="danger">确认清空</button>');
   $('confirm').onclick=()=>{dialog.close();clear();};
 };
 $('remove').onclick=()=>{
   show('移除第 '+(index+1)+' 张？','<p>这张图片的编辑和核对记录会一起移除，后面的图片将重新编号。</p><button id="confirm" class="danger">确认移除</button>');
   $('confirm').onclick=()=>{
     dialog.close();items.splice(index,1);
     if(!items.length)clear();else activate(Math.min(index,items.length-1));
   };
 };
 for(const id of ['format','edge','label','opacity','tone'])$(id).oninput=()=>{
   if(locked)return;
   $('water').hidden=!settings().label;
   $('alpha').textContent=$('opacity').value+'%';
   if(approved().length)toast('整批设置已更改，请逐张重新核对');
   for(const item of items)item.ok=null;
   notice();lineup();rerender(id==='opacity'||id==='label'?140:0);
 };
 function accept(item,output){
   if(item.ok===output)return;
   const total=approved().reduce((sum,entry)=>sum+entry.ok.file.size,output.file.size);
   if(total>limits.approved)throw Error('已核对副本合计上限 140 MiB。可单独下载本张，再分批处理。');
   item.ok=output;lineup();
 }
 async function review(){
   await work('正在生成并重新检查文件…',async()=>{
     const item=current(),number=index+1;
     const output=item.ok||await PhotoRender.encode(item,settings());
     const name=filename(number,output.info.format);
     const picture=new Image();picture.alt='实际生成的副本。请检查遮盖范围和周围细节。';
     const url=URL.createObjectURL(output.file);
     try{
       picture.src=url;await picture.decode();
       show('复查第 '+number+' 张副本',
         '<div class="between wrap"><p class="hint">'+name+' · '+stats(output.info)+'</p><button id="zoom">按实际像素查看</button></div>'+
         '<div id="viewer" tabindex="0" aria-label="副本预览，可用方向键滚动"></div>'+
         '<p id="converted">原图识别到 '+item.meta.fields.length+' 类字段，副本复查未识别到常见字段。</p>'+
         '<label id="confirmRead"><input type="checkbox" id="read" '+(item.ok?'checked':'')+'>我已检查画面中的人脸、图码、位置线索和遮盖边缘。</label>'+
         '<p hidden id="reviewError" class="error"></p><div class="actions"><button id="back">继续编辑</button><button id="one" disabled>下载本张</button><button class="primary" id="approve" disabled>确认已核对</button></div>',true);
       previewUrl=url;
     }catch(error){URL.revokeObjectURL(url);throw error;}
     $('viewer').append(picture);
     $('zoom').onclick=()=>{$('zoom').textContent=$('viewer').classList.toggle('actual')?'适应窗口':'按实际像素查看';};
     $('back').onclick=()=>dialog.close();
     const toggle=()=>{
       $('one').disabled=$('approve').disabled=!$('read').checked;
       if(item.ok&&!$('read').checked){item.ok=null;lineup();}
     };
     $('read').onchange=toggle;toggle();
     $('one').onclick=()=>{
       if(!$('read').checked)return;
       download(name,output.file,output.file.type);
       try{accept(item,output);dialog.close();toast('已核对并下载本张副本');}
       catch(error){$('reviewError').textContent='已单独下载。'+error.message;$('reviewError').hidden=false;}
     };
     $('approve').onclick=()=>{
       if(!$('read').checked)return;
       try{accept(item,output);}
       catch(error){$('reviewError').textContent=error.message;$('reviewError').hidden=false;return;}
       dialog.close();
       const next=items.findIndex((entry,i)=>!entry.ok&&i>index);
       const target=next===-1?items.findIndex(entry=>!entry.ok):next;
       if(target!==-1){activate(target);toast('已核对第 '+number+' 张，继续看第 '+(target+1)+' 张');}
       else toast('全部核对完成，可打包下载');
     };
   });
 }
 $('review').onclick=review;
 $('zip').onclick=()=>{
   const packed=items.flatMap((entry,i)=>entry.ok?[{file:entry.ok.file,name:filename(i+1,entry.ok.info.format)}]:[]);
   if(!packed.length)return;
   show('打包 '+packed.length+' 张已核对副本','<p>将跳过 '+(items.length-packed.length)+' 张未核对图片。压缩包只包含以下副本。</p><p class="note">'+packed.map(x=>x.name).join('、')+'</p><button class="primary" id="pack">下载 ZIP</button>');
   $('pack').onclick=()=>{
     dialog.close();
     work('正在打包已核对副本…',async()=>{
       const file=await Packet.archive(packed,(n,total)=>$('summary').textContent='正在打包 '+n+' / '+total);
       download('CampusKit-Photos.zip',file,file.type);
       toast('已打包 '+packed.length+' 张副本');
     });
   };
 };
 $('help').onclick=()=>show('发图前怎么检查',
   '<ol><li>导入静态 JPEG、PNG 或 WebP。每批最多 24 张、合计 100 MiB，每张最多 24 MiB、3600 万像素，单边 2 至 12288 像素。大图请在电脑上分批处理。</li>'+
   '<li>识别常见 Exif、GPS 目录、文字块等类型。未识别到也不代表没有隐私信息。示例的字段和入场凭条均为虚构。</li>'+
   '<li>手动遮住人脸、证件号、二维码等，边缘多留一点。裁剪只保留框内画面。可用输入选区按百分比操作。水印只提示用途，不能防复制。</li>'+
   '<li>副本重新绘制并铺白底。JPEG 有损，颜色可能变化。提交前请在复查窗口按实际像素看一次。设置改变会取消整批核对，调整图片只取消该张。</li>'+
   '<li>下载本张，或把确认过的副本打包。文件按当前顺序编号。已核对副本合计上限 140 MiB。清空后不保留进度，原图不变。</li></ol>'+
   '<p class="note">本工具不自动找脸或文字，不检测隐写或全部扩展数据。敏感图片请先确认分享授权和使用范围。</p>');
 sample();
})();
