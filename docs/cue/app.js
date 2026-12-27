'use strict';
(()=>{
 const {$,download,icon,h,toast}=Kit;
 const M=SlideMatch,Q=CueIndex,I=CueInput,L=CueWords;
 const {tr}=L,{clock,stamp,clamp,label}=Q;
 const dialog=$('modal');
 let state=null,job=null,lifetime=0,onClose=null,current=-1,loop=-1;
 let visits=[],groups,matching,filterPage=0;
 const edits=[],perPage=25;
 const isTodo=r=>r.kind==='review'||r.kind==='gap';
 const safe=fn=>async(...args)=>{
   const token=lifetime;
   $('error').hidden=$('notice').hidden=true;
   try{await fn(...args);}
   catch(e){if(e?.code!=='cancel'&&token===lifetime)problem(e);}
 };
 function problem(e){
   const el=dialog.open?$('error'):$('notice');
   el.textContent=L.reason(e);el.hidden=false;
   el.scrollIntoView({block:'nearest'});
 }
 function cancel(){
   if(job){job.abort();job=null;}
 }
 function close(){
   lifetime++;cancel();onClose?.();onClose=null;
   if(dialog.open)dialog.close();
   $('content').replaceChildren();$('buttons').replaceChildren();
 }
 function modal(title,content,buttons='',style=''){
   lifetime++;cancel();onClose?.();onClose=null;
   if(!state)$('startup').hidden=true;
   state?.source.v.pause();
   $('error').hidden=true;
   $('dlgTitle').textContent=title;
   $('content').innerHTML=content;
   $('buttons').innerHTML=buttons;
   dialog.className=style;
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 function task(){
   cancel();job=new AbortController();return job.signal;
 }
 function dispose(s){
   if(!s)return;
   s.source.v.ontimeupdate=s.source.v.onended=s.source.v.onseeking=s.source.v.onerror=null;
   s.source.dispose();
   I.drop(s.slides?.pages);
 }
 const hint=text=>'<p class="hint">'+text+'</p>';
 const note=text=>'<p class="note">'+text+'</p>';
 const btn=(id,text,cls='',disabled=false)=>'<button id="'+id+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
 const file=(id,text,accept)=>'<label class="file"><b>'+text+'</b><input type="file" id="'+id+'" accept="'+accept+'"></label>';
 const toggle=(id,text,checked=false)=>'<label class="row check"><input type="checkbox" id="'+id+'"'+(checked?' checked':'')+'><span>'+text+'</span></label>';
 const labelFor=r=>label(r,L.en());
 const short=t=>t%1000===0?clock(t):clock(t,true).replace(/0+$/,'');
 const title=(r,i)=>(i+1)+' · '+labelFor(r);
 const position=()=>state?clamp(Math.round(state.source.v.currentTime*1000),0,state.duration-1):0;
 function badge(r){
   return '<span class="tag '+(isTodo(r)?'warn':'')+'">'+L.name(r.kind)+'</span>';
 }
 function liveCaption(t){
   const lines=state.captions?.cues;
   if(!lines?.length)return '';
   let a=0,b=lines.length;
   while(a<b){
     const k=(a+b)>>1;
     if(lines[k].a<=t)a=k+1;else b=k;
   }
   const text=[];
   for(let k=a-1;k>=Math.max(0,a-12);k--)if(lines[k].b>t)text.unshift(lines[k].text);
   return text.join(' · ');
 }
 const folded=text=>text.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 function collect(){
   const rows=state.rows;
   visits=Q.byPage(rows,state.count);
   groups=Q.groupText(rows,state.captions?.cues);
   const text=rows.map((r,i)=>folded([r.note,...groups.groups[i].map(c=>c.text)].join(' ')));
   matching={rows:text,pages:state.slides.pages.map((p,i)=>folded(p.text)+' '+visits[i].map(j=>text[j]).join(' '))};
 }
 function find(){
   const query=folded($('search').value),numeric=/^#?\d+$/.test(query)?+query.replace('#',''):null;
   const pageHit=i=>!query||(numeric===i+1)||matching.pages[i].includes(query);
   const rowHit=(r,i)=>!query||matching.rows[i].includes(query)||r.page&&(r.page===numeric||folded(state.slides.pages[r.page-1].text).includes(query));
   return {query,pageHit,rowHit};
 }
 function pages(reset=false){
   const {pageHit,query}=find(),list=$('pages');
   const results=state.slides.pages.filter(p=>pageHit(p.n-1));
   $('hits').textContent=tr(results.length+' / '+state.count+' 页',results.length+' of '+state.count+' slides');
   const before=list.scrollTop;
   list.innerHTML=results.map(p=>{
     const times=visits[p.n-1];
     const hits=times.map(i=>'<button class="visit" data-jump="'+i+'" title="'+stamp(state.rows[i].a)+
       '" aria-label="'+L.page(p.n)+' '+stamp(state.rows[i].a)+'">'+short(state.rows[i].a)+'</button>').join('');
     const hit=times.find(i=>query&&matching.rows[i].includes(query));
     const caption=hit===undefined?'':[state.rows[hit].note,...groups.groups[hit].map(c=>c.text)].join(' ').trim();
     const summary=caption||p.text.replace(/^SIGNALS\s*\/\s*01\s+0\d\s*\/\s*05\s*/,'')||tr('图片页','Image slide');
     return '<div class="slide" data-page="'+p.n+'"><button class="thumb" data-zoom="'+p.n+'" aria-label="'+tr('放大','Enlarge')+' '+L.page(p.n)+'">'+
       '<img loading="lazy" alt="" src="'+p.src+'"></button>'+
       '<div><div class="slideTitle"><b>'+L.page(p.n)+'</b><small>'+h(summary.slice(0,160))+'</small></div>'+
       '<div class="visits">'+(hits||'<small>'+tr('暂无定位','No time assigned')+'</small>')+'</div></div></div>';
   }).join('')||hint(tr('没有相符的页。也可检查下方未匹配片段。','No matching slide. Check the unassigned segments below.'));
   list.scrollTop=reset?0:before;
 }
 function timeline(){
   const rows=state.rows;
   $('bar').innerHTML=rows.map((r,i)=>'<button tabindex="-1" data-jump="'+i+'" class="part '+(isTodo(r)?'uncertain':r.kind==='board'?'outside':'')+
     '" style="flex:'+Math.max(.0001,(r.b-r.a)/state.duration)+'" aria-label="'+title(r,i)+' '+stamp(r.a)+'" title="'+title(r,i)+' · '+stamp(r.a)+'"></button>').join('');
   const stats=Q.metrics(rows,state.count);
   const number=(n,txt)=>'<span class="stat"><b>'+n+'</b> '+txt+'</span>';
   $('stats').innerHTML=number(stats.hits+' / '+state.count,tr('页有定位','slides assigned'))+
     number(stats.returns,tr('次回翻','revisits'))+number(rows.length,tr('个片段','segments'))+
     '<button class="link" id="issues">'+stats.todo+' '+tr('段待核对','to review')+' ↘</button>';
   $('step').textContent=tr('每 '+state.config.step/1000+' 秒抽样，切换处加密','Every '+state.config.step/1000+' s, finer at transitions');
   $('issues').onclick=()=>{
     $('filter').value=stats.todo?'todo':'all';$('search').value='';
     filterPage=0;pages(true);lines();mark(false);
     $('chapters').scrollIntoView({block:'start'});
   };
 }
 function lines(){
   const {rowHit}=find(),filter=$('filter').value;
   const subset=state.rows.map((r,i)=>({r,i})).filter(({r,i})=>rowHit(r,i)&&(
     filter==='all'||filter==='todo'&&isTodo(r)||filter==='returns'&&r.page&&visits[r.page-1][0]!==i&&state.rows[i-1].page!==r.page||
     filter==='hand'&&['assigned','board'].includes(r.kind)));
   const total=Math.ceil(subset.length/perPage);
   filterPage=clamp(filterPage,0,Math.max(0,total-1));
   $('lines').innerHTML=subset.slice(filterPage*perPage,(filterPage+1)*perPage).map(({r,i})=>{
     const lines=groups.groups[i];
     const query=folded($('search').value);
     const hit=query&&lines.find(c=>folded(c.text).includes(query));
     const txt=hit?.text||r.note||lines[0]?.text||(
       r.kind==='gap'?tr('可能是板书、演示或无关画面','Possible board, demo or other scene'):
       r.kind==='review'?tr('需要手动比对','Compare by hand'):r.page?state.slides.pages[r.page-1].text:'');
     const repeat=r.page&&visits[r.page-1][0]!==i&&state.rows[i-1].page!==r.page;
     return '<div class="segment" data-line="'+i+'"><button data-jump="'+i+'" class="when" title="'+stamp(r.a)+' – '+stamp(r.b)+'">'+
       '<span class="triangle" aria-hidden="true">▶</span>'+short(r.a)+' – '+short(r.b)+'</button>'+
       '<div class="row wrap label">'+(r.page?'<b>'+labelFor(r)+'</b>':'')+badge(r)+(repeat?'<small>↺ '+tr('回翻','Return')+'</small>':'')+'</div>'+
       '<p>'+h(txt.slice(0,220))+'</p><button data-review="'+i+'" class="link">'+tr('核对','Review')+' ↗</button></div>';
   }).join('')||hint(tr('没有符合条件的片段。试试更换筛选条件。','No segments match the current filters.'));
   $('pager').innerHTML=total>1?btn('back','‹','',!filterPage)+'<span>'+ (filterPage+1)+' / '+total+'</span>'+btn('more','›','',filterPage+1>=total):'';
   if(total>1)for(const [key,n] of [['back',-1],['more',1]])$(key).onclick=()=>{
     filterPage+=n;lines();mark(false);$('chapters').scrollIntoView({block:'start'});
   };
   const explanations=[tr('播放起点按首次观察到新画面的时刻估计。请核对版本、画中画与过渡动画。','Start times estimate the first observed new frame. Verify editions, overlays and transitions.')];
   if(state.slides.mixed)explanations.push(tr('PDF 有多种页幅，请核对黑边。','Mixed PDF shapes. Check margins.'));
   if(state.slides.pages.some(p=>p.limited))explanations.push(tr('部分页的文字提取不完整。','Some slide text is incomplete.'));
   if(state.captions?.ignored)explanations.push(tr('未识别字幕行 ','Ignored caption rows ')+state.captions.ignored);
   if(state.captions?.estimated)explanations.push(tr('部分字幕结束时间为估计。','Some caption end times are estimated.'));
   if(groups.outside)explanations.push(tr('录屏外字幕 ','Captions outside recording ')+groups.outside);
   if(groups.cross)explanations.push(tr('跨段字幕按中点归类，共 ','Captions grouped by midpoint across cuts ')+groups.cross);
   $('explain').textContent=explanations.join(' · ');
 }

 function mark(follow){
   const r=state.rows[current];
   if(!r)return;
   $('nowTitle').textContent=r.page?labelFor(r):tr('片段 ','Segment ')+(current+1);
   $('nowStatus').textContent=L.name(r.kind);
   $('nowStatus').classList.toggle('warn',isTodo(r));
   for(const el of $('workspace').querySelectorAll('[aria-current]'))el.removeAttribute('aria-current');
   for(const el of $('workspace').querySelectorAll('[data-jump="'+current+'"],[data-line="'+current+'"]'))el.setAttribute('aria-current','true');
   const item=document.querySelector('.slide[data-page="'+r.page+'"]');
   if(item){
     item.setAttribute('aria-current','true');
     if(follow){
       const list=$('pages'),card=item.getBoundingClientRect(),viewport=list.getBoundingClientRect();
       if(card.top<viewport.top||card.bottom>viewport.bottom)list.scrollTop+=card.top-viewport.top-8;
     }
   }
   $('prev').disabled=current===0;$('next').disabled=current===state.rows.length-1;
 }
 function tick(force=false){
   const source=state?.source;
   if(!source)return;
   let t=position();
   if(loop>=0&&!source.v.paused&&!source.v.seeking&&t>=state.rows[loop].b){
     t=state.rows[loop].a;source.v.currentTime=t/1000;
   }
   const i=Q.at(state.rows,t);
   if(force||i!==current){current=i;mark(true);}
   const caption=liveCaption(t);
   $('sub').textContent=caption||state.rows[i].note||tr('暂无字幕','No caption here');
   $('sub').classList.toggle('muted',!caption&&!state.rows[i].note);
 }
 function unlock(){
   loop=-1;$('loop').checked=false;
 }
 function jump(i,reveal=true){
   if(!state?.rows[i])return;
   if(loop>=0)loop=i;
   const row=state.rows[i],v=state.source.v;
   v.currentTime=row.a/1000;
   tick(true);
   if(reveal&&($('stage').getBoundingClientRect().bottom<60||matchMedia('(max-width:860px)').matches))
     document.querySelector('.player').scrollIntoView({block:'start'});
 }
 function render(){
   $('workspace').hidden=false;$('startup').hidden=true;
   $('notice').hidden=true;
   $('export').disabled=false;$('demo').hidden=!state.demo;
   $('undo').hidden=!edits.length;
   if(state.autoCues)state.captions={cues:L.demoCues()};
   collect();pages();timeline();lines();tick(true);
 }
 function attach(next){
   dispose(state);
   state=next;current=-1;filterPage=0;edits.length=0;
   unlock();$('filter').value='all';$('search').value='';$('speed').value='1';
   const v=state.source.v;
   v.id='player';v.controls=true;v.muted=state.demo;
   v.ariaLabel=tr('课程录屏','Recording');
   $('stage').replaceChildren(v);
   v.ontimeupdate=()=>tick();
   v.onseeking=()=>{
     const i=Q.at(state.rows,position());
     if(loop>=0&&i!==loop)unlock();
     tick();
   };
   v.onended=()=>{if(loop===state.rows.length-1){jump(loop,false);v.play().catch(()=>{});}};
   v.onerror=()=>problem({code:'codec'});
   close();render();
 }
 function progress(phase='wait',now=0,total=1,at){
   const el=$('progress'),text=$('phase');
   if(!text||!el)return;
   el.max=total;el.value=now;
   const point=at===undefined?'':' · '+clock(at);
   text.textContent=L.phase(phase)+' · '+Math.round(100*now/total)+'%'+point;
 }
 function working(title){
   modal(title,'<span id="phase" role="status"></span><progress id="progress" value="0" max="1"></progress>'+
     hint(tr('在此设备上处理。可取消并保留原索引。','Working on this device. Cancel to keep the previous index.')),
     btn('cancel',tr('取消','Cancel')));
   $('cancel').onclick=close;
   progress();
 }
 async function process(files,config,demo=false,restore=null){
   const signal=task();
   let source,slides,complete=false;
   try{
     const captions=await I.captions(files.subtitle);I.check(signal);
     source=await I.movie(files.video,signal);
     let parts=null,saved=null,originalCount;
     if(restore){
       Q.ensure(restore.size>0&&restore.size<=6000000,'index');
       const raw=await restore.text();I.check(signal);
       let data;
       try{data=JSON.parse(raw);}catch{Q.fail('index');}
       Q.ensure(data?.type==='CampusKit Slide Finder'&&data.version===1,'index');
       parts=await I.identify(files,signal,(n,total)=>progress('hash',n,total));
       saved=Q.restore(raw,data.count,source.duration,parts);originalCount=data.count;
       config=saved.config;
     }
     config=Q.settings(config,source.duration);
     slides=await I.deck(files.pdf,signal,(n,total)=>progress('pdf',n,total),config.mask);
     const count=slides.pages.length,duration=source.duration;
     if(saved)Q.ensure(count===originalCount,'mismatch');
     I.check(signal);
     const index=saved||await Q.scan(duration,config.step,I.reader(source,slides,config.crop,config.fit),progress,signal);
     const rows=Q.validate(index.rows,count,duration);
     await source.seek(demo?6000:0,signal);
     I.check(signal);complete=true;
     attach({files:{pdf:files.pdf,video:files.video},captions,parts,slides,source,config,rows,count,duration,demo,autoCues:demo});
   }finally{
     if(!complete){source?.dispose();I.drop(slides?.pages);}
   }
 }
 async function example(){
   try{
     await process(I.demo(),{step:2000,crop:[0,0,1,1],fit:true,mask:'none'},true);
   }catch(e){
     if(e?.code!=='cancel'){
       $('startup').hidden=true;problem({code:'demo'});
     }
   }
 }
 function reset(){
   modal(tr('重置录屏索引','Reset index'),hint(tr('会移除本页中的媒体、字幕、备注和撤销记录。请先导出要保留的索引。',
     'This clears media, captions, notes and undo history from the page. Export the index first if needed.')),
     btn('again',tr('载入示例','Reload demo'))+btn('clear',tr('清空','Clear'),'primary'));
   function clear(){
     dispose(state);state=null;matching=groups=null;visits=[];edits.length=0;current=loop=-1;
     for(const id of ['stage','lines','bar','pages','stats','pager','sub','explain','nowTitle','nowStatus','step','hits'])$(id).replaceChildren();
     $('workspace').hidden=$('demo').hidden=$('notice').hidden=true;
     $('export').disabled=true;$('search').value='';close();
   }
   $('clear').onclick=()=>{clear();$('startup').hidden=true;};
   $('again').onclick=()=>{clear();$('startup').hidden=false;example();};
 }
 function preview(n){
   const p=state.slides.pages[n-1];
   modal(L.page(n),'<img class="large" alt="'+L.page(n)+'" src="'+p.src+'">'+
     '<div class="actions">'+visits[n-1].map(i=>'<button class="go" data-go="'+i+'">'+stamp(state.rows[i].a)+'</button>').join('')+'</div>'+
     (p.text?'<details><summary>'+tr('课件文字','Slide text')+'</summary><p class="text">'+h(p.text)+'</p></details>':''),
     btn('before',tr('‹ 上一页','‹ Previous'),'',n===1)+btn('after',tr('下一页 ›','Next ›'),'',n===state.count),'wide');
   for(const el of $('content').querySelectorAll('[data-go]'))el.onclick=()=>{close();jump(+el.dataset.go);};
   $('before').onclick=()=>preview(n-1);$('after').onclick=()=>preview(n+1);
 }
 function attachCaptions(){
   modal(tr('字幕与讲解','Captions'),file('newSub',tr('本地字幕或带时间的文本','Local captions or timed notes'),'.vtt,.srt,.txt')+
     hint(tr('只替换文字，不影响录屏定位。UTF-8 编码，最多 3 MB，TXT 每行以 [分:秒] 开头。','Replaces text only. Use UTF-8 up to 3 MB. Start TXT lines with [mm:ss].')),
     btn('removeSub',tr('移除字幕','Remove captions'))+btn('setSub',tr('使用字幕','Use captions'),'primary'));
   const set=captions=>{state.autoCues=false;state.captions=captions;close();render();};
   $('removeSub').onclick=()=>set(null);
   $('setSub').onclick=safe(async()=>{
     const signal=task();
     const result=await I.captions($('newSub').files[0]);I.check(signal);Q.ensure(result,'caption');set(result);
   });
 }

 function openFiles(){
   const stepLabels=Q.options.map(n=>'<option value="'+n+'"'+(n===4000?' selected':'')+'>'+n/1000+tr(' 秒',' s')+'</option>').join('');
   const maskChoices=[
     ['none',tr('不忽略','None')],['tr',tr('右上角','Top right')],['br',tr('右下角','Bottom right')],
     ['tl',tr('左上角','Top left')],['bl',tr('左下角','Bottom left')]
   ].map(([id,txt])=>'<option value="'+id+'">'+txt+'</option>').join('');
   const optional=tr('（可选）',' (optional)');
   modal(tr('选择本地课件和录屏','Open slides and recording'),
     (state&&!state.demo?note(tr('成功导入后将替换本页索引。要保留修改，请先保存 JSON。','A successful import replaces the current index. Save your changes as JSON first.')):'')+
     '<div class="pair">'+file('pdfFile','PDF · '+tr('最多 240 页','up to 240 slides'),'.pdf')+
     file('videoFile',tr('本地录屏','Recording'),'.mp4,.webm,.mov,.m4v,.ogv,.mkv')+'</div>'+
     hint(tr('PDF ≤ 48 MiB。视频 ≤ 6 GiB 且不超过 8 小时，需浏览器支持播放和拖动。设备较慢可先试短片段。','PDF up to 48 MiB. Video up to 6 GiB and 8 hours. Your browser must support playback and seeking. Try a short clip first.'))+
     '<div class="pair">'+file('subFile',tr('字幕','Captions')+optional,'.srt,.vtt,.txt')+file('indexFile',tr('恢复索引','Restore JSON')+optional,'.json')+'</div>'+
     '<div id="setup" class="stack">'+
     '<div class="pair"><label class="field">'+tr('抽样间隔','Sampling interval')+'<select id="interval">'+stepLabels+'</select></label>'+
     '<label class="field">'+tr('忽略固定小窗','Ignore overlay')+'<select id="mask">'+maskChoices+'</select></label></div>'+
     toggle('fit',tr('按 PDF 主比例居中去黑边','Fit the main slide aspect ratio in the center'),true)+
     hint(tr('录屏是全屏课件时保留默认值。若有侧栏，拖框选择课件部分。忽略角落小窗会同时遮去一部分课件内容。','For a full screen deck, keep the defaults. Drag to exclude sidebars. A masked corner also hides that part of each slide.'))+
     '<div id="cropArea" hidden class="stack"><div class="between wrap"><b id="videoInfo"></b>'+btn('whole',tr('重选全画面','Full frame'),'link')+'</div>'+
     '<canvas id="region" aria-label="'+tr('拖框选择课程画面','Drag to select the slide area')+'"></canvas>'+
     '<label class="row"><span id="previewTime">00:00</span><input type="range" id="seek" min="0" step="100" value="0" aria-label="'+tr('预览时间','Preview time')+'"></label>'+
     '<div class="captionHint" id="cost"></div></div>'+
     '<details><summary>'+tr('精确设置选区','Enter crop values')+'</summary><div class="measure">'+
     [tr('左侧','Left'),tr('顶部','Top'),tr('宽度','Width'),tr('高度','Height')].map((l,i)=>'<label class="field">'+l+' %<input id="coord'+i+'" type="number" min="0" max="100" step=".1" value="'+(i<2?0:100)+'"></label>').join('')+'</div></details></div>'+
     '<p id="recover" class="note" hidden>'+tr('恢复时会逐块核对原录屏和课件，沿用存档中的选区与抽样设置。字幕不会从索引内恢复。','Restoring checks the original PDF and video in chunks and uses the saved crop and interval. Reattach captions separately.')+'</p>',
     btn('go',tr('开始定位','Find slides'),'primary',true),'wide');
   const epoch=lifetime;
   let movie=null,rect=[0,0,1,1],start=null,serial=0,valid=true;
   onClose=()=>{movie?.dispose();movie=null;};
   const c=$('region'),g=c.getContext('2d');
   function draw(){
     if(!movie||!c.width||movie.v.readyState<2)return;
     const w=c.width,h=c.height;
     g.drawImage(movie.v,0,0,w,h);
     const [x,y,a,b]=[rect[0]*w,rect[1]*h,rect[2]*w,rect[3]*h];
     g.fillStyle='#07192899';g.beginPath();g.rect(0,0,w,h);g.rect(x,y,a,b);g.fill('evenodd');
     const mask=M.masks[$('mask').value];
     if(mask){
       g.fillStyle='#d66e3bad';g.fillRect(x+a*mask[0],y+b*mask[1],a*mask[2],b*mask[3]);
     }
     g.lineWidth=4;g.strokeStyle=valid?'#b0f974':'#fd805f';g.strokeRect(x+2,y+2,Math.max(a-4,0),Math.max(b-4,0));
   }
   function update(){
     if(lifetime!==epoch)return;
     const restoring=!!$('indexFile').files[0];
     $('setup').hidden=restoring;$('recover').hidden=!restoring;
     $('go').textContent=restoring?tr('恢复索引','Restore index'):tr('开始定位','Find slides');
     const files=$('pdfFile').files[0]&&$('videoFile').files[0];
     $('go').disabled=!files||!movie;
     if(!movie||restoring)return;
     const step=+$('interval').value;
     try{
       const points=Q.stamps(movie.duration,step).length;
       $('cost').textContent=tr('基础抽样 '+points+' 帧，变化处会追加。停留少于 '+step/1000+' 秒可能漏掉。选区与小窗示意在居中裁切前绘制。',
         points+' initial samples, plus probes at changes. Visits shorter than '+step/1000+' s may be missed. Crop and mask preview precedes center fit.');
     }catch{$('cost').textContent=L.reason({code:'interval'});$('go').disabled=true;}
     if(!valid)$('go').disabled=true;
     draw();
   }
   function sync(values,write){
     rect=values;
     if(write){
       const [x,y,w,h]=values.map(v=>Math.round(v*1000));
       rect=[x,y,Math.min(1000-x,w),Math.min(1000-y,h)].map(v=>v/1000);
       rect.forEach((v,i)=>$('coord'+i).value=+(v*100).toFixed(1));
     }
     try{M.box(rect);valid=true;}catch{valid=false;}
     $('error').hidden=valid;
     if(!valid)$('error').textContent=L.reason({code:'box'});
     update();
   }
   const point=e=>{
     const b=c.getBoundingClientRect();
     return [clamp((e.clientX-b.left)/b.width,0,1),clamp((e.clientY-b.top)/b.height,0,1)];
   };
   c.onpointerdown=e=>{
     if(start||e.button!==0)return;
     c.setPointerCapture(e.pointerId);start={x:point(e),id:e.pointerId,rect};
   };
   c.onpointermove=e=>{
     if(!start||e.pointerId!==start.id)return;
     const [x,y]=start.x,[u,v]=point(e);
     sync([Math.min(x,u),Math.min(y,v),Math.abs(x-u),Math.abs(y-v)],true);
   };
   c.onpointerup=e=>{if(start?.id===e.pointerId){c.onpointermove(e);start=null;}};
   c.onpointercancel=()=>{if(start)sync(start.rect,true);start=null;};
   $('whole').onclick=()=>sync([0,0,1,1],true);
   for(let i=0;i<4;i++)$('coord'+i).oninput=()=>sync([0,1,2,3].map(k=>$('coord'+k).valueAsNumber/100),false);
   $('mask').onchange=$('interval').onchange=$('pdfFile').onchange=$('indexFile').onchange=update;
   $('seek').oninput=()=>{$('previewTime').textContent=clock(+$('seek').value);};
   $('seek').onchange=safe(async()=>{
     if(!movie)return;
     const signal=task();await movie.seek(+$('seek').value,signal);I.check(signal);draw();
   });
   $('videoFile').onchange=safe(async()=>{
     const signal=task(),id=++serial;
     movie?.dispose();movie=null;$('cropArea').hidden=true;sync([0,0,1,1],true);
     const file=$('videoFile').files[0];if(!file)return;
     const active=await I.movie(file,signal);
     if(signal.aborted||epoch!==lifetime||id!==serial){active.dispose();return;}
     movie=active;
     const {width,height,duration}=movie;
     const scale=Math.min(1,1050/width,610/height);
     c.width=Math.max(1,Math.round(scale*width));c.height=Math.max(1,Math.round(scale*height));
     $('videoInfo').textContent=clock(duration)+' · '+width+' × '+height;
     $('seek').max=duration-1;$('seek').value=0;$('previewTime').textContent='00:00';
     if(duration/+$('interval').value>5400)$('interval').value=Q.options.find(n=>duration/n<=5400);
     $('cropArea').hidden=false;update();
   });
   $('go').onclick=safe(async()=>{
     const files={pdf:$('pdfFile').files[0],video:$('videoFile').files[0],subtitle:$('subFile').files[0]};
     Q.ensure(files.pdf&&files.video,'empty');
     const config={crop:rect,step:+$('interval').value,mask:$('mask').value,fit:$('fit').checked};
     const restore=$('indexFile').files[0];
     if(!restore)Q.settings(config,movie.duration);
     working(restore?tr('恢复索引','Restoring index'):tr('查找讲义画面','Finding slides'));
     const session=lifetime;
     try{await process(files,config,false,restore);}
     catch(e){
       if(lifetime===session&&e.code!=='cancel'){
         modal(tr('未能完成导入','Could not finish import'),note(h(L.reason(e))),btn('retry',tr('重新选择','Choose files again'),'primary'));
         $('retry').onclick=openFiles;
       }
     }
   });
 }

 function commit(i,action){
   const old=state.rows,next=Q.edit(old,i,action,state.count);
   if(old===next){close();return;}
   edits.push({rows:old,at:position()});
   if(edits.length>24)edits.shift();
   state.rows=next;unlock();close();
   $('filter').value='all';$('search').value='';
   const revised=i+(action.type==='split'?1:0);
   filterPage=Math.floor(revised/perPage);
   render();jump(revised,false);
   toast(tr('已更新，可撤销','Updated. Undo is available.'));
 }
 function undo(){
   const prev=edits.pop();
   if(!prev)return;
   state.rows=prev.rows;unlock();state.source.v.pause();
   state.source.v.currentTime=prev.at/1000;
   $('filter').value='all';$('search').value='';
   filterPage=Math.floor(Q.at(prev.rows,prev.at)/perPage);
   render();
 }
 function review(i){
   const r=state.rows[i];
   if(!r)return;
   const point=position();
   const here=point>=r.a&&point<r.b;
   const moment=here?point:r.probe??Math.floor((r.a+r.b)/2);
   const n=r.page||r.picks[0]?.page||1;
   const status=r.picks.length?tr('画面相似度，用来排序，不代表正确概率。','Image similarity ranks candidates. It is not a probability.'):
     tr('当前片段没有画面候选，可手动指定页码。','No visual candidate. Assign a page manually.');
   const timing=r.hi===r.lo?tr('已指定起点','Set start'):tr('切换估计范围 ','Transition bracket ')+stamp(r.lo)+' – '+stamp(r.hi);
   modal(tr('核对片段 ','Review segment ')+(i+1),
     '<div class="row wrap"><b>'+stamp(r.a)+' – '+stamp(r.b)+'</b>'+badge(r)+'</div>'+
     '<div class="pair compare"><figure><figcaption>'+tr('录屏','Recording')+' <b id="frameTime">'+stamp(moment)+'</b></figcaption><canvas id="snapshot"></canvas></figure>'+
       '<figure><figcaption id="pdfTitle"></figcaption><canvas id="candidate"></canvas></figure></div>'+
     '<div class="between wrap"><span class="hint">'+tr('点任一画面，同步放大对应位置。','Click a detail to zoom in on both images.')+'</span>'+
       '<div class="actions">'+btn('center',tr('看代表帧','Sample frame'),'link',r.probe===null)+btn('unzoom',tr('还原','Fit'),'soft')+'</div></div>'+
     (r.picks.length?'<div class="choices">'+r.picks.map(p=>'<button data-pick="'+p.page+'">'+L.page(p.page)+' <small>'+p.score.toFixed(2)+'</small></button>').join('')+'</div>':'')+
     hint(status+(r.probe!==null?tr(' 按 ',' From ')+stamp(r.probe)+tr(' 的代表帧计算。','.'):''))+
     '<div class="pair"><label class="field">'+tr('如何处理','Decision')+'<select id="mode"><option value="keep">'+tr('保持原判定','Keep current')+'</option>'+
       '<option value="page">'+tr('指定此页','Assign this page')+'</option><option value="board">'+tr('标为课件外','Outside deck')+'</option></select></label>'+
       '<label class="field">'+tr('比对 PDF 页码','Compare PDF page')+'<input type="number" id="number" min="1" max="'+state.count+'" step="1" value="'+n+'"></label></div>'+
     '<label class="field">'+tr('片段备注，最多 240 字','Segment note, up to 240 characters')+'<input id="note" maxlength="240" value="'+h(r.note)+'"></label>'+
     '<details id="adjust"><summary>'+tr('纠正切换时刻，拆分或合并','Adjust, split or combine segments')+'</summary>'+
     hint(timing+' · '+tr('播放位置 ','Playhead ')+stamp(point))+
     '<label class="field">'+tr('操作时刻','Transition time')+'<input id="pivot" value="'+stamp(point)+'" maxlength="16"></label>'+
     '<div class="actions">'+btn('shift',tr('移到此处开始','Move start here'),'',!i)+
       btn('split',tr('在此拆开','Split here'))+btn('join',tr('合并下一段','Join next'),'',i===state.rows.length-1)+'</div>'+
     hint(tr('三项时间操作会立即按原判定执行。拆开的后半段需再核对。合并会沿用前一段的页码。请先保存上面的备注和改页决定。','These actions use saved labels and notes. Save edits first. After splitting, review the new second part. Combining keeps the first label.'))+'</details>',
     btn('save',tr('保存决定','Save decision'),'primary'),'compareBox');
   const signal=task();
   const left=$('snapshot'),right=$('candidate');
   const w=840,hgt=Math.round(w/clamp(state.slides.aspect,.65,2.2));
   for(const c of [left,right]){c.width=w;c.height=hgt;}
   const original=I.canvas(w,hgt),paired=I.canvas(w,hgt);
   let focus=null,version=0,frameSerial=0;
   function paint(){
     const a=focus?.x||0,b=focus?.y||0,scale=focus?3:1;
     const x=clamp(a-.5/scale,0,1-1/scale)*w,y=clamp(b-.5/scale,0,1-1/scale)*hgt;
     for(const [el,source] of [[left,original],[right,paired]]){
       const g=el.getContext('2d');
       g.fillStyle='#f2f4ef';g.fillRect(0,0,w,hgt);
       g.drawImage(source,x,y,w/scale,hgt/scale,0,0,w,hgt);
     }
   }
   for(const el of [left,right])el.onclick=e=>{
     const b=el.getBoundingClientRect();
     focus=focus?null:{x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height};
     paint();
   };
   $('unzoom').onclick=()=>{focus=null;paint();};
   const showPDF=safe(async()=>{
     const n=+$('number').value,id=++version;
     paired.getContext('2d').clearRect(0,0,w,hgt);
     if(!Q.range(n,1,state.count)){$('pdfTitle').textContent=tr('检查页码','Check page number');paint();return;}
     $('pdfTitle').textContent='PDF · '+L.page(n);
     for(const b of $('content').querySelectorAll('[data-pick]'))b.setAttribute('aria-pressed',+b.dataset.pick===n);
     const image=new Image();image.src=state.slides.pages[n-1].src;
     await image.decode();I.check(signal);
     if(version!==id)return;
     paired.getContext('2d').drawImage(image,0,0,w,hgt);paint();
   });
   const showFrame=safe(async ms=>{
     const id=++frameSerial;
     const source=await I.movie(state.files.video,signal);
     try{
       const image=await source.seek(ms,signal);
       if(frameSerial!==id)return;
       const rect=M.area(state.config.crop,source.width,source.height,state.slides.aspect,state.config.fit);
       original.getContext('2d').drawImage(image,...rect,0,0,w,hgt);
       $('frameTime').textContent=stamp(ms);
       left.dataset.ready='yes';paint();
     }finally{source.dispose();}
   });
   $('number').oninput=()=>{$('mode').value='page';showPDF();};
   for(const el of $('content').querySelectorAll('[data-pick]'))el.onclick=()=>{
     $('number').value=el.dataset.pick;$('mode').value='page';showPDF();
   };
   $('center').onclick=()=>showFrame(r.probe);
   $('save').onclick=safe(()=>commit(i,{type:'label',mode:$('mode').value,page:+$('number').value,note:$('note').value}));
   function adjust(type){
     Q.ensure($('note').value===r.note&&$('mode').value==='keep','pending');
     commit(i,{type,time:type==='merge'?null:Q.time($('pivot').value)});
   }
   $('shift').onclick=safe(()=>adjust('start'));
   $('split').onclick=safe(()=>adjust('split'));
   $('join').onclick=safe(()=>adjust('merge'));
   showPDF();showFrame(moment);
 }

 function exports(){
   const pending=Q.metrics(state.rows,state.count).todo;
   modal(tr('带走录屏索引','Export recording index'),
     (pending?note(tr('还有 '+pending+' 段未核实，导出时保留「待确认」或「未匹配」，不猜页码。',pending+' segments need review. Their page numbers will stay empty.')):'')+
     hint(tr('导出整份索引，包含手动备注。自动判定仍可能有误，尤其是不同版本课件和逐步出现的图表。','Exports the entire index with notes. Check visual assignments, especially alternate editions and progressive charts.'))+
     '<div class="actions">'+btn('vtt',tr('章节 WebVTT','WebVTT chapters'),'primary')+'</div>'+
     hint(tr('按时间排好，可作为章节轨，或交给「回听卡」作为带时间的提纲。不会改写视频。','Ordered by time for a chapter track or timed outline. The video stays untouched.'))+
     '<hr class="rule">'+toggle('withText',tr('在表格和笔记中加入字幕原文','Include captions in table and notes'))+
     '<div class="actions">'+btn('tsv',tr('时间表 TSV','Timeline TSV'),'soft')+btn('md',tr('按页笔记 Markdown','Notes by slide'),'soft')+'</div>'+
     hint(tr('每条字幕按中点归到一段，跨页的句子也只列一次。笔记按页收集每次出现的起止时间，课件外和不确定片段在末尾。','Each line goes to one segment by its midpoint. Notes list each visit by page, then other segments.'))+
     '<hr class="rule">'+
     '<div class="actions">'+btn('json',tr('保存可恢复索引 JSON','Save resumable JSON'))+'</div>'+
     hint(tr('包括备注、候选页、选区和原文件校验值，不含录屏、课件或字幕原文。下次同时选原 PDF、视频和 JSON。仅供自己保存，首次可能需要一些时间。','Includes notes, candidates, crop and checksums. No media, PDF or captions. Keep private. Reopen with both originals. The first check may take a while.'))+
     (state.demo?'<div class="actions">'+btn('examplePDF',tr('示例 PDF','Demo PDF'),'link')+btn('exampleVideo',tr('示例录屏','Demo WebM'),'link')+'</div>':'')+
     '<div id="saving" hidden><span id="phase"></span><progress id="progress"></progress></div>');
   $('withText').disabled=!state.captions;
   if(state.demo){
     $('examplePDF').onclick=()=>download('signals.pdf',state.files.pdf,'application/pdf');
     $('exampleVideo').onclick=()=>download('signals.webm',state.files.video,'video/webm');
   }
   $('vtt').onclick=safe(()=>download('slide-chapters.vtt',Q.vtt(state.rows,L.en()),'text/vtt;charset=utf-8'));
   const include=()=>$('withText').checked?groups.groups:null;
   $('tsv').onclick=safe(()=>download('slide-timeline.tsv',Q.tsv(state.rows,include(),L.en()),'text/tab-separated-values;charset=utf-8'));
   $('md').onclick=safe(()=>download('slide-notes.md',Q.markdown(state.rows,state.count,include(),L.en()),'text/markdown;charset=utf-8'));
   $('json').onclick=safe(async()=>{
     const signal=task();
     $('json').disabled=true;$('saving').hidden=false;
     try{
       const parts=state.parts||await I.identify(state.files,signal,(n,total)=>progress('hash',n,total));
       I.check(signal);state.parts=parts;
       download('slide-index.json',Q.backup(state,parts),'application/json');
     }finally{
       if(!signal.aborted){$('json').disabled=false;$('saving').hidden=true;}
     }
   });
 }
 L.header();
 $('lang').onclick=()=>{L.toggle();if(state){state.source.v.ariaLabel=tr('课程录屏','Recording');render();}};
 $('help').onclick=()=>modal(tr('使用课件定位','Using Slide Finder'),L.help());
 $('open').onclick=openFiles;$('reset').onclick=reset;
 $('export').onclick=safe(exports);
 $('edit').onclick=safe(()=>review(current));
 $('close').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 $('prev').onclick=()=>jump(current-1,false);
 $('next').onclick=()=>jump(current+1,false);
 $('loop').onchange=()=>{loop=$('loop').checked?current:-1;};
 $('speed').onchange=()=>{state.source.v.playbackRate=+$('speed').value;};
 $('search').oninput=()=>{filterPage=0;pages(true);lines();mark(false);};
 $('filter').onchange=()=>{filterPage=0;lines();mark(false);};
 $('undo').onclick=undo;$('attach').onclick=attachCaptions;
 $('workspace').addEventListener('click',safe(e=>{
   const target=e.target.closest('[data-jump],[data-review],[data-zoom]');
   if(!target||!state)return;
   const data=target.dataset;
   if(data.jump!==undefined)jump(+data.jump);
   if(data.review!==undefined)review(+data.review);
   if(data.zoom!==undefined)preview(+data.zoom);
 }));
 example();
})();
