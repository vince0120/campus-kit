'use strict';
const GridBellPanel=({s,dialog,notice,close})=>{
 const {$,h,toast}=Kit,{t,field,input,hint,reason}=GridWords,B=GridBells;
 const src=s.canvas,seed=B.suggest(src,s.scale,s.cards);
 const labels=[t('左','Left'),t('上','Top'),t('右','Right'),t('下','Bottom')];
 const number=(id,text,lo,hi,k=1)=>field(id,text,input(id,'','type="number" min="'+lo+'" max="'+hi+'" step="'+k+'"'));
 dialog(t('识别作息栏','Read the time column'),
   '<div id="timeSelect"><div id="clockPreview"><div id="clockArea"><canvas></canvas><div id="clockBox"></div></div></div>'+
   '<div id="clockSetup">'+hint(t('只框上下课时间。手动框选时每行等高，午休有留白可分上午和下午两次读取。','Frame the times only. Manual selection uses equal rows. Read morning and afternoon separately if there is a lunch gap.'))+
   (seed.spans?'<p class="hint" id="skipGaps" role="status"></p>':'')+
   '<div class="two">'+number('rowStart',t('从第几节起','First period'),1,30)+number('rowCount',t('共几行','Rows'),1,30)+'</div>'+
   '<details><summary>'+t('调整边界百分比','Adjust edges in %')+'</summary><div class="two">'+labels.map((v,i)=>number('pos'+i,v+' %',0,100,.1)).join('')+'</div></details>'+
   '<div class="actions"><button id="readColumn" class="primary">'+t('识别时间','Read times')+'</button><button id="clockReset">'+t('重置','Reset')+'</button></div>'+
   '<p class="hint" id="clockProgress" role="status"></p></div></div>'+
   '<div id="checks" hidden></div>','times');
 const frame=$('clockArea'),mini=frame.querySelector('canvas'),border=$('clockBox'),prefs=$('clockSetup');
 const panel=$('checks'),progress=$('clockProgress');
 let drag=null,worker=null,cancelled=false,boxes=[];
 const k=Math.min(1,1100/Math.max(src.width,src.height));
 mini.width=Math.round(src.width*k);mini.height=Math.round(src.height*k);
 mini.getContext('2d').drawImage(src,0,0,mini.width,mini.height);
 frame.style.setProperty('--ratio',String(mini.width/mini.height));
 mini.setAttribute('aria-label',t('拖动框选时间栏','Draw over the time column'));
 const pct=n=>Math.round(n*1000)/10;
 const position=b=>{
   Object.assign(border.style,{left:pct(b.x)+'%',top:pct(b.y)+'%',width:pct(b.w)+'%',height:pct(b.h)+'%'});
   border.style.backgroundSize='100% '+100/Math.max(1,Math.min(30,b.count||1))+'%';
   border.classList.toggle('gapped',!!b.spans);
   border.replaceChildren();
   if(b.spans)for(const v of b.spans){
     const el=document.createElement('i');
     el.style.top=100*(v.y-b.y)/b.h+'%';el.style.height=100*v.h/b.h+'%';
     border.append(el);
   }
   if(seed.spans)$('skipGaps').textContent=b.spans?t('已按左栏标记跳过节间空白，请对照橙色框。','Skipped gaps between rows. Check the orange outlines.'):
     t('现在按等高分行，重置可恢复自动分行。','Equal rows now. Reset to skip detected gaps again.');
 };
 const edges=b=>[b.x,b.y,b.x+b.w,b.y+b.h].forEach((v,i)=>{$('pos'+i).value=pct(v);});
 function config(){
   const [x,y,r,b]=[0,1,2,3].map(i=>$('pos'+i).valueAsNumber/100);
   const first=$('rowStart').valueAsNumber,count=$('rowCount').valueAsNumber;
   if(seed.spans&&count===seed.count&&y===pct(seed.y)/100&&b===pct(seed.y+seed.h)/100)
     return {...seed,first,x,w:r-x};
   return {x,y,w:r-x,h:b-y,first,count};
 }
 function renew(){
   panel.hidden=true;panel.replaceChildren();progress.textContent='';
   const b=config();
   try{
     boxes=B.cells(b,src.width,src.height);
     border.hidden=false;position(b);$('readColumn').disabled=false;
   }catch(e){border.hidden=true;$('readColumn').disabled=true;progress.textContent=reason(e);}
 }
 function reset(){
   notice('');edges(seed);$('rowStart').value=seed.first;$('rowCount').value=seed.count;
   renew();
 }
 $('clockReset').onclick=reset;prefs.oninput=renew;reset();
 const point=e=>{
   const r=frame.getBoundingClientRect(),unit=x=>Math.max(0,Math.min(1,x));
   return {x:unit((e.clientX-r.left)/r.width),y:unit((e.clientY-r.top)/r.height)};
 };
 function draw(e){
   const {x,y}=point(e),a=drag.pt;
   return {x:Math.min(x,a.x),y:Math.min(y,a.y),w:Math.abs(x-a.x),h:Math.abs(y-a.y),count:config().count};
 }
 frame.onpointerdown=e=>{
   if(worker||drag||e.button!==0)return;
   notice('');frame.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,pt:point(e)};
 };
 frame.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return;
   border.hidden=false;position(draw(e));
 };
 frame.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   edges(draw(e));drag=null;renew();
 };
 frame.onlostpointercapture=frame.onpointercancel=e=>{if(drag?.id===e.pointerId){drag=null;renew();}};
 function preview(values){
   const b=config();
   const title=(v,i,which,name)=>input(which+i,v[which],'maxlength="5" placeholder="--:--" aria-label="'+name+' '+(i+b.first)+'"');
   panel.innerHTML=hint(t('逐行对照截图。没读到完整的一对时间时，请手动补齐。','Check each row against its image. Fill in missing start and end times.'))+
     '<div class="timeLabels" aria-hidden="true"><span>'+t('节','No.')+'</span><span>'+t('原图','Image')+'</span><span>'+t('上课','Start')+'</span><span>'+t('下课','End')+'</span></div>'+
     '<div class="timeRows" tabindex="0" aria-label="'+t('作息核对','Period times')+'">'+values.map((r,i)=>
       '<div class="timeRow" id="times'+i+'"><b>'+(i+b.first)+'</b><div class="sourceTime"></div>'+
       title(r,i,'from',t('开始','Start'))+title(r,i,'to',t('结束','End'))+
       '<small class="clockIssue"></small></div>').join('')+'</div>'+
     '<label><input type="checkbox" id="reviewClock"> '+t('已对照原图，替换第 '+b.first+' 至 '+(b.first+b.count-1)+' 节，其余节次保持原样。',
        'I checked periods '+b.first+'–'+(b.first+b.count-1)+'. Replace just these times.')+'</label>'+
     '<div class="actions"><button id="applyTimes" class="primary">'+t('填入作息表','Use these times')+'</button>'+
     '<button id="again">'+t('重新框选','Reselect')+'</button></div>';
   $('timeSelect').hidden=true;panel.hidden=false;
   const rows=Array.from(panel.querySelectorAll('.timeRow'));
   for(const [i,row] of rows.entries()){
     const c=GridRead.cut(src,boxes[i]);c.setAttribute('aria-label',t('原图节次 ','Source period ')+(i+b.first));
     row.querySelector('.sourceTime').append(c);
   }
   function check(){
     const current=values.map((_,i)=>({from:$('from'+i).value.trim(),to:$('to'+i).value.trim()}));
     const flags=B.inspect(current);
     const errors=flags.some(v=>v.has('missing')||v.has('overlap'));
     for(const [i,row] of rows.entries()){
       const f=flags[i];
       const msg=f.has('missing')?t('请补齐或改正时间','Check both times'):f.has('overlap')?t('与其他节次重叠','Overlaps another period'):
         f.has('length')?t('时长异常，请核对','Unusual duration. Verify.'):'';
       row.querySelector('.clockIssue').textContent=msg;
       row.classList.toggle('badTime',!!msg);
     }
     $('applyTimes').disabled=errors||!$('reviewClock').checked;
     return current;
   }
   panel.oninput=e=>{
     if(e.target!==$('reviewClock'))$('reviewClock').checked=false;
     check();
   };
   $('applyTimes').onclick=()=>{
     try{
       const old=$('bells').value.trim();
       const next=old?old.split(/\r?\n|[;；]/):[];
       const rows=check();
       if($('applyTimes').disabled)return;
       AuditRules.check(b.first<=next.length+1,'noBell',b.first-1);
       for(const [i,row] of rows.entries())next[b.first+i-1]=row.from+'-'+row.to;
       const text=next.join('\n');
       AuditRules.bells(text);
       close();$('bells').value=text;$('prefs').oninput();$('bells').scrollTop=(b.first-1)*28;
       toast(t('已更新节次作息。','Bell schedule updated.'));
     }catch(e){notice(reason(e));}
   };
   $('again').onclick=()=>{
     notice('');$('timeSelect').hidden=false;renew();$('box').scrollTop=0;
     $('readColumn').focus({preventScroll:true});
   };
   check();$('box').scrollTop=0;
   panel.querySelector('.timeRows').focus({preventScroll:true});
 }
 $('readColumn').onclick=async()=>{
   if(worker||drag)return;
   notice('');worker=ScanEngine.start();
   prefs.inert=true;panel.hidden=true;
   const results=[];
   try{
     progress.textContent=t('正在加载本地识别…','Loading local OCR…');
     await worker.boot('eng');
     for(const [i,b] of boxes.entries()){
       if(cancelled)return;
       progress.textContent=t('读取中 ','Reading ')+(i+1)+' / '+boxes.length;
       results.push(await B.read(src,b,worker));
     }
     if(!cancelled){progress.textContent='';preview(results);}
   }catch(e){if(!cancelled)notice(reason(e));}
   finally{prefs.inert=false;worker?.close();worker=null;}
 };
 return ()=>{cancelled=true;worker?.close();ScanFiles.free(mini);};
};
