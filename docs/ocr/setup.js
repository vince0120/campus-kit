'use strict';
const ScanSetup=(()=>{
 const {$}=Kit,{t,label,reason}=ScanWords,{check,clamp}=ScanIndex;
 const choice=(values,k)=>values.map(key=>'<option value="'+key+'" '+(key===k?'selected':'')+'>'+label(key)+'</option>').join('');
 const percent=x=>Number((x*100).toFixed(1))+'%';
 const activeEdit=r=>r.result?.lines.some(l=>l.checked||l.clip);
 function display({rows,index,all,dialog,notice,commit}){
   const row=rows[index],cfg={...row.settings,zone:row.settings.zone.slice()};
   const field=(id,zh,en,inner)=>'<label class="field" for="'+id+'">'+t(zh,en)+inner+'</label>';
   const max=Math.min(rows.length,40);
   const combine=(a,b)=>a===b?String(a):a+'-'+b;
   const layout=['block','dual','auto','sparse','line'];
   const lang=['chi_sim+eng','eng','chi_sim'];
   const image='<section class="setupPreview"><div class="between wrap">'+
     '<b>'+t('预览第 '+(index+1)+' 页','Preview of page '+(index+1))+'</b>'+
     '<div class="actions tight"><button id="rotate" aria-label="'+t('顺时针旋转 90 度','Rotate right 90 degrees')+'">↻ 90°</button>'+
     '<button id="whole">'+t('整页','Full page')+'</button></div></div>'+
     '<div id="previewPane"><div id="draw"><div id="base"></div><div id="selection"><i id="divider"></i></div></div></div>'+
     '<p id="zone"></p><p>'+t('在预览图上拖框只识别其中的文字。旋转会清除框选。','Drag a box over the text you need. Rotating clears the selection.')+'</p>'+
     '<details id="coords"><summary>'+t('用百分比指定边界','Set edges by percentage')+'</summary><div class="edges">'+
     [t('左','Left'),t('上','Top'),t('右','Right'),t('下','Bottom')].map((name,i)=>
       '<label>'+name+' %<input id="edge'+i+'" type="number" min="0" max="100" step="0.1"></label>').join('')+
     '</div><p>'+t('左右从左侧起算，上下从顶部起算。','Measure from the left and top edges.')+'</p></details>'+
     '</section>';
   const settings='<section class="settings">'+
     field('lang','识别语言','Language','<select id="lang">'+choice(lang,cfg.lang)+'</select>')+
     '<p id="langHint">'+t('中文为主时，建议先试「简体中文」。','For mostly Chinese text, try Simplified Chinese first.')+'</p>'+
     field('layout','版面','Layout','<select id="layout">'+choice(layout,cfg.layout)+'</select>')+
     '<div id="pair"><label for="split" class="between">'+t('两栏分界','Column divider')+'<span id="cut"></span></label>'+
       '<input type="range" id="split" min="20" max="80" step=".5" value="'+cfg.split*100+'"></div>'+
     '<div class="between"><label for="tilt">'+t('微调角度','Fine rotation')+' (°)</label><input type="number" id="tilt" min="-5" max="5" step=".05" value="'+cfg.tilt+'">'+
     '<button id="straight" class="soft">'+t('估算','Estimate')+'</button></div>'+
     '<div class="range"><div class="between wrap"><label for="range">'+t('页码范围','Page range')+'</label>'+
     '<div class="actions tight"><button id="thisPage" class="link">'+t('本页','This page')+'</button><button id="all" class="link">'+
       (rows.length<=40?t('全部','All pages'):t('从本页起 40 页','Up to 40 from here'))+'</button></div></div>'+
     '<input id="range" value="'+(all?combine(1,max):index+1)+'"><p class="hint" id="rangeHint"></p></div>'+
     '<label id="recheck" class="note" hidden><input type="checkbox" id="replace"> '+t('重扫所选页会清除这些页的改字和摘录，我已保留需要的内容。','Rescanning clears edits and clips on these pages. I have saved what I need.')+'</label>'+
     '<button id="go" class="primary" disabled></button></section>';
   dialog(t('识别设置','Scan settings'),'<div class="setup">'+image+settings+'</div>','tune');
   const draw=$('draw'),base=$('base'),selection=$('selection');
   let ctl=null,ready=false,drag=null,serial=0;

   const reset=()=>{cfg.zone=[0,0,1,1];drag=null;};
   function zone(){
     const [l,u,r,b]=cfg.zone;
     cfg.zone.forEach((x,i)=>{$('edge'+i).value=Number((100*x).toFixed(1));});
     Object.assign(selection.style,{left:percent(l),top:percent(u),right:percent(1-r),bottom:percent(1-b)});
     $('zone').textContent=t('范围 ','Area ')+percent(r-l)+' × '+percent(b-u)+'　·　'+cfg.turn+'°';
     $('divider').hidden=$('pair').hidden=cfg.layout!=='dual';
     $('divider').style.left=$('cut').textContent=percent(cfg.split);
   }
   function range(){
     const selected=ScanIndex.range($('range').value,rows.length);
     check(selected.length<=40,'batch');
     return selected;
   }
   function counts(){
     let chosen=[];
     try{chosen=range();}catch{}
     const risk=chosen.some(i=>activeEdit(rows[i]));
     $('recheck').hidden=!risk;
     $('rangeHint').textContent=t('共 '+rows.length+' 页，可填 1-3,5。角度、版面和选区会应用到所选的所有页。每次最多 40 页。',
      rows.length+' pages. Try 1-3,5. The angle, layout and selection apply to the full range. Up to 40 at once.');
     $('go').textContent=t('识别 '+chosen.length+' 页','Scan '+chosen.length+(chosen.length===1?' page':' pages'));
     $('go').disabled=!ready;
   }
   const safe=fn=>async e=>{
     try{notice('');await fn(e);}catch(err){if(draw.isConnected&&err?.code!=='cancel')notice(reason(err));}
   };
   async function paint(){
     const id=++serial;
     ready=false;counts();ctl?.abort();const ctrl=ctl=new AbortController();
     ScanFiles.free(base.querySelector('canvas'));base.textContent=t('生成预览…','Drawing…');
     zone();
     const v=await ScanFiles.show(row,cfg,ctrl.signal);
     if(!draw.isConnected||id!==serial){ScanFiles.free(v.canvas);return;}
     draw.style.setProperty('--aspect',String(v.canvas.width/v.canvas.height));
     base.replaceChildren(v.canvas);ready=true;zone();counts();
   }
   $('rotate').onclick=safe(()=>{cfg.turn=(cfg.turn+90)%360;cfg.tilt=0;$('tilt').value=0;reset();return paint();});
   $('tilt').onchange=safe(()=>{
     const v=$('tilt').valueAsNumber;
     if(!Number.isFinite(v)||Math.abs(v)>5){$('tilt').value=cfg.tilt;throw {code:'turn'};}
     cfg.tilt=v;reset();return paint();
   });
   $('straight').onclick=safe(async()=>{
     if(!ready)return;
     const id=serial;
     const src=await ScanFiles.original(row,cfg.turn,ctl.signal);
     let angle=0;
     try{angle=ScanFiles.correction(src.canvas);}finally{ScanFiles.free(src.canvas);}
     if(id!==serial||!draw.isConnected)return;
     const changed=angle!==cfg.tilt;
     $('tilt').value=cfg.tilt=angle;
     if(changed){reset();await paint();}
     if(!angle)notice(t('没找到需要纠偏的稳定文字行。也可以在角度框里手动调。','No consistent tilt detected. You can set an angle manually.'));
   });
   $('whole').onclick=safe(()=>{reset();zone();});
   for(let i=0;i<4;i++)$('edge'+i).onchange=safe(e=>{
     if(!ready||drag){zone();return;}
     const next=cfg.zone.slice();next[i]=e.target.valueAsNumber/100;
     const canvas=base.querySelector('canvas');
     try{ScanGeometry.rectangles({...cfg,zone:next},canvas.width,canvas.height);cfg.zone=next;}
     finally{zone();}
   });
   $('layout').onchange=safe(()=>{cfg.layout=$('layout').value;zone();});
   $('split').oninput=()=>{cfg.split=$('split').valueAsNumber/100;zone();};
   $('lang').onchange=()=>{cfg.lang=$('lang').value;};
   const update=()=>{$('replace').checked=false;counts();};
   $('range').oninput=update;
   $('thisPage').onclick=()=>{$('range').value=index+1;update();};
   $('all').onclick=()=>{
     $('range').value=rows.length<=40?combine(1,rows.length):combine(index+1,Math.min(index+40,rows.length));update();
   };

   function point(e){
     const r=draw.getBoundingClientRect();
     return [clamp((e.clientX-r.left)/r.width,0,1),clamp((e.clientY-r.top)/r.height,0,1)];
   }
   draw.onpointerdown=e=>{
     if(!ready||drag||e.button!==0)return;
     notice('');draw.setPointerCapture(e.pointerId);
     drag={id:e.pointerId,start:point(e),prev:cfg.zone.slice()};
   };
   draw.onpointermove=e=>{
     if(e.pointerId!==drag?.id)return;
     const [x,y]=point(e),[a,b]=drag.start;
     cfg.zone=[Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)];
     zone();
   };
   const finish=e=>{
     if(e.pointerId!==drag?.id)return;
     const prev=drag.prev;drag=null;
     if(e.type!=='pointerup'){cfg.zone=prev;zone();return;}
     const canvas=base.querySelector('canvas');
     try{ScanGeometry.rectangles(cfg,canvas.width,canvas.height);}
     catch(err){cfg.zone=prev;zone();notice(reason(err));}
   };
   for(const event of ['pointercancel','lostpointercapture','pointerup'])draw.addEventListener(event,finish);
   $('go').onclick=safe(()=>{
     if(!ready||drag)return;
     const ids=range();check(!ids.some(i=>activeEdit(rows[i]))||$('replace').checked,'overwrite');
     const canvas=base.querySelector('canvas');ScanGeometry.rectangles(cfg,canvas.width,canvas.height);
     commit(ids,cfg);
   });
   safe(paint)();
   return ()=>{serial++;ctl?.abort();ScanFiles.free(base.querySelector('canvas'));};
 }
 return {display,activeEdit};
})();
