'use strict';
(()=>{
 const {$,icon,h,download,toast}=Kit,W=ScanWords,{t,reason}=W,S=ScanFiles,I=ScanIndex,G=ScanGeometry;
 const button=(key,text,cls='',value='')=>'<button data-do="'+key+'" class="'+cls+'" data-value="'+value+'">'+text+'</button>';
 const lineAt=(i,j)=>book.rows[i]?.result?.lines[j];
 const ident=(page,row)=>page+'-'+row;
 const byId=id=>id.split('-').map(Number);
 const allLines=i=>book.rows[i].result?.lines||[];
 const number=i=>t('第 '+(i+1)+' 页','Page '+(i+1));
 const pageTitle=i=>book.rows[i].doc?ScanOutput.title(book.rows[i],W.en,true):I.clean(book.rows[i].file.name);
 const tag=(text,extra='')=>'<span class="pill '+extra+'">'+text+'</span>';
 const complete=()=>book.rows.filter(r=>r.result).length;
 const sync=(element,condition)=>element.setAttribute('aria-pressed',String(condition));
 let book=null,current=0,job=null,engine=null,painting=null,shown=null,zoom=1,tid=null;
 let matches=[],more=false,focus=0,tab='find',picked=null,group=0,entries=[],clips=[];
 let cleanup=null;
 const chunk=36,limit=2000;
 function notice(key){
   const el=$($('box').open?'notice':'error');el.hidden=!key;el.textContent=key;
   if(key)el.scrollIntoView({block:'nearest'});
 }
 function guard(fn){
   return async e=>{
     if(job)return;
     try{notice('');await fn(e);}
     catch(err){notice(reason(err));}
   };
 }
 function cleanupPane(){cleanup?.();cleanup=null;$('pane').replaceChildren();}
 function close(){
   if($('box').open)$('box').close();
   cleanupPane();
 }
 $('box').addEventListener('cancel',cleanupPane);
 $('close').onclick=close;
 function dialog(title,body,cls=''){
   cleanupPane();$('box').className=cls;
   $('boxTitle').textContent=title;$('pane').innerHTML=body;$('notice').hidden=true;
   $('box').showModal();$('box').scrollTop=0;
 }
 function status(text,i,n){
   $('status').textContent=text+(n?'　'+i+' / '+n:'');
   if(n){$('progress').max=n;$('progress').value=i;}else $('progress').removeAttribute('value');
 }
 async function work(fn){
   if(job)return false;
   close();clearTimeout(tid);notice('');
   job=new AbortController();
   $('desk').inert=$('actions').inert=true;$('help').disabled=true;
   $('busy').hidden=false;$('busy').scrollIntoView({block:'nearest'});
   let done=false;
   try{await fn(job.signal);done=!job.signal.aborted;}
   catch(err){
     if(job.signal.aborted||err?.code==='cancel')toast(t('已停止。已完成的页还在。','Stopped. Finished pages are still here.'));
     else notice(reason(err));
   }finally{
     engine?.close();engine=null;job=null;
     $('desk').inert=$('actions').inert=false;$('help').disabled=false;$('busy').hidden=true;
   }
   return done;
 }
 $('cancel').onclick=()=>{job?.abort();engine?.close();};
 function query(){
   const value=$('query').value.trim();
   return I.normalize(value)?value:'';
 }
 function recalc(){
   matches=[];more=false;
   const q=query();
   if(!q)return;
   for(const [i,r] of book.rows.entries()){
     if(!r.result)continue;
     const list=I.hits(r.result.lines,q,$('fuzzy').checked);
     for(const v of list){
       if(matches.length>=limit){more=true;return;}
       matches.push({...v,page:i});
     }
   }
 }
 const item=(page,row)=>({page,row,spans:[],guess:false});
 const all=(filter)=>book.rows.flatMap((r,i)=>r.result?.lines.flatMap((l,j)=>filter(l)?[item(i,j)]:[])||[]);
 const clipEntries=()=>clips.map(id=>item(...byId(id)));
 function activeSpans(){
   if(tab==='find'&&matches[focus]?.page===current&&picked===ident(current,matches[focus].row))return matches[focus].spans;
   return [];
 }
 function editText(index,row){
   const text=lineAt(index,row)?.text||'';
   return text||t('已移除的识别行','Removed line');
 }
 function follow(value,reveal=false){
   focus=matches.length?(value+matches.length)%matches.length:0;
   const found=matches[focus];group=Math.floor(focus/chunk);
   picked=found?ident(found.page,found.row):null;
   const next=found?.page??current;
   if(current!==next){current=next;zoom=1;}
   render(reveal);
 }
 function search(){
   if(!book||job)return;
   clearTimeout(tid);tid=null;
   const q=query();tab=q?'find':'lines';group=0;
   if(I.normalize(q).length>128){$('query').value='';notice(reason({code:'query'}));tab='lines';}
   recalc();follow(0,true);
 }
 function navigate(i){
   if(!book||!Number.isInteger(i)||i<0||i>=book.rows.length)return;
   current=i;group=0;picked=null;zoom=1;
   const match=matches.findIndex(v=>v.page===current);
   if(tab==='find'&&match>=0)follow(match,true);
   else{tab='lines';render();}
 }
 function chooseTab(next){
   if(next==='find'&&query()){
     tab='find';follow(focus,true);return;
   }
   tab=next;group=0;picked=null;render();
   if(next==='find')$('query').focus();
 }
 function highlighted(row,start,end){
   const text=lineAt(row.page,row.row).text;
   return h(text.slice(0,start))+'<mark>'+h(text.slice(start,end))+'</mark>'+h(text.slice(end));
 }
 function rowButton(v,j){
   const {row,page,guess,spans}=v,id=ident(page,row),l=lineAt(page,row);
   const selected=picked===id&&(tab!=='find'||focus===j);
   const display=spans.length?spans.map(s=>highlighted({page,row:s.row},s.start,s.end)).join(' '):h(editText(page,row));
   let badge='';
   if(guess)badge+=tag(t('相近','Near match'),'maybe');
   if(l.checked)badge+=tag(l.original!==l.text?t('已修改','Edited'):t('已核','Checked'),'clear');
   else if(I.needs(l))badge+=tag(t('待核','Review'),'warn');
   if(l.clip&&tab!=='clips')badge+=tag(t('已摘','Clipped'),'clip');
   const head='<span class="entryInfo"><span>'+number(page)+' · '+t('行 ','L')+(row+1)+'</span>'+badge+'</span>';
   const acts=selected?'<div class="actions adjust">'+
     button('edit',icon('edit',15)+t('校对','Edit'),'link',id)+
     (l.text?button('clip',l.clip?t('移出摘录','Unclip'):icon('plus',15)+t('摘录','Clip'),'link',id)+
       button('copy',icon('copy',15)+t('复制','Copy'),'link',id):'')+'</div>':'';
   return '<div class="entry'+(selected?' selected':'')+'">'+
    '<button class="snippet" data-do="select" data-value="'+j+'" aria-pressed="'+selected+'">'+head+
       '<span class="lineText">'+display+'</span></button>'+acts+'</div>';
 }

 function emptyMessage(){
   if(!complete()||(!book.rows[current].result&&tab==='lines'))
     return t('这里还没识别。可以扫整页，或只框选一段。','This page has not been scanned. Scan it all or select one paragraph.');
   if(tab==='find')return query()?t('已识别页里没有匹配。试试短一点的词，或先检查待核行。','No matches in scanned pages. Try a shorter term or check the review list.'):t('在上面输入一个词，查找它出现的位置。','Enter a phrase above to locate it in the scanned pages.');
   if(tab==='clips')return t('选中一行后点「摘录」，就能按摘录顺序导出带页码的笔记。','Select a line and tap Clip. Export your notes with page numbers in the order you clipped them.');
   if(tab==='check')return t('目前没有低分行。仍请对照原图核对数字和专有名词。','No flagged lines right now. Check numbers and proper names against the original.');
   return t('没有读出文字。查看原图，换个版面或框选清楚的一行再试。','No text read. Check the image. Try a different layout or select one clear line.');
 }
 function panel(reveal=false){
   const review=all(I.needs),lines=allLines(current).map((_,j)=>item(current,j));
   const values={find:matches,lines,check:review,clips:clipEntries()};
   const names={find:t('命中','Hits'),lines:t('本页','Page'),check:t('待核','Review'),clips:t('摘录','Clips')};
   $('tabs').innerHTML=Object.entries(values).map(([k,rows])=>button('tab',names[k]+' <b>'+rows.length+(k==='find'&&more?'+':'')+'</b>','',k)).join('');
   for(const child of $('tabs').children)sync(child,child.dataset.value===tab);
   entries=values[tab];group=Math.min(group,Math.max(0,Math.ceil(entries.length/chunk)-1));
   const start=chunk*group,work=entries.slice(start,start+chunk);
   const list=$('list'),scroll=list.scrollTop;
   const action=!complete()||tab==='lines'?button('setup',t('选择识别范围','Choose scan area'),'primary'):'';
   list.innerHTML=work.length?work.map((v,j)=>rowButton(v,j+start)).join(''):'<div class="noRows"><p>'+emptyMessage()+'</p>'+action+'</div>';
   if(reveal){
     const selected=list.querySelector('.selected');
     if(selected){
       const top=selected.getBoundingClientRect().top-list.getBoundingClientRect().top+list.scrollTop;
       list.scrollTop=Math.max(0,top-13);
     }else list.scrollTop=0;
   }else list.scrollTop=scroll;
   $('pager').hidden=entries.length<=chunk;
   $('earlier').disabled=group===0;$('later').disabled=entries.length<=start+chunk;
   $('segment').textContent=(start+1)+'–'+(start+work.length)+' / '+entries.length;
   const context=$('context');
   if(tab==='clips'&&clips.length)context.innerHTML=button('notes',icon('download')+t('导出摘录','Export clips'),'soft');
   else if(tab==='check')context.textContent=t('行平均分低于 82 或有词低于 68 时提示。分数不代表正确概率。','Average below 82 or a word below 68. These scores are not probabilities.');
   else if(tab==='find'&&$('fuzzy').checked)context.textContent=t('四个字符起允许一次增删或替换，纯数字精确匹配。「相近」请核对原文。','Allow one edit for four or more characters. Digits only stay exact. Verify near matches.');
   else if(tab==='lines')context.innerHTML=(allLines(current).some(l=>l.text)?button('copyPage',icon('copy',15)+t('复制本页','Copy page'),'link'):'')+
       button('setup',t('调整识别','Adjust scan'),'link');
   else context.textContent=more?t('仅列出前 2000 处，请缩短页码范围或输入更具体的词。','Showing the first 2,000 hits. Try a more specific search.'):
       t('点一行定位原图。橙色标记的行建议核对。','Select a line to locate it on the image. Review the orange flags.');
 }
 function rect(b){
   return 'left:'+100*b.x+'%;top:'+100*b.y+'%;width:'+100*b.w+'%;height:'+100*b.h+'%';
 }
 function overlay(reveal=false){
   const chosen=activeSpans().map(s=>s.row);
   const inQuery=new Set(matches.filter(m=>m.page===current).flatMap(v=>v.spans.map(s=>s.row)));
   const focusRows=allLines(current);
   const layer=$('layer');
   layer.innerHTML=focusRows.map((l,k)=>{
     const selected=chosen.includes(k)||picked===ident(current,k);
     const cls=selected?'selected':tab==='find'&&inQuery.has(k)?'found':I.needs(l)?'low':'';
     return '<button tabindex="-1" data-do="line" data-value="'+k+'" class="'+cls+'" style="'+rect(l.box)+'" aria-label="'+h(editText(current,k).slice(0,90))+'"></button>';
   }).join('');
   const el=layer.querySelector('.selected');
   if(picked&&el&&shown?.row===book.rows[current]){
     const [i,k]=byId(picked);
     $('loupe').hidden=false;
     $('sourceRow').textContent=t('原图 · 第 '+(k+1)+' 行','Source · Line '+(k+1));
     drawCrop($('detail'),i,k);positionCrop(i,k);
   }else $('loupe').hidden=true;
   if(el&&reveal&&zoom>1)requestAnimationFrame(()=>{
     if(!el.isConnected)return;
     const c=$('surface'),box=c.getBoundingClientRect(),spot=el.getBoundingClientRect();
     c.scrollTop+=spot.top-box.top-(c.clientHeight-spot.height)/2;
     c.scrollLeft+=spot.left-box.left-10;
   });
 }
 async function paint(){
   const row=book.rows[current];
   painting?.abort();
   const ctrl=painting=new AbortController();
   const parent=$('original');
   S.free(shown?.canvas);shown=null;
   $('layer').replaceChildren();$('loupe').hidden=true;parent.textContent=t('正在打开原图…','Opening image…');
   $('paper').setAttribute('aria-busy','true');
   try{
     const {canvas}=await S.show(row,row.settings,ctrl.signal);
     if(ctrl.signal.aborted){S.free(canvas);return;}
     shown={row,canvas,settings:row.settings};
     $('paper').style.setProperty('--aspect',String(canvas.width/canvas.height));
     canvas.setAttribute('aria-label',pageTitle(current));parent.replaceChildren(canvas);
     $('surface').scrollTop=$('surface').scrollLeft=0;overlay(true);
   }catch(e){
     if(!ctrl.signal.aborted)parent.textContent=reason(e);
   }finally{if(!ctrl.signal.aborted)$('paper').setAttribute('aria-busy','false');}
 }
 function render(reveal=false){
   if(!book)return;
   $('desk').hidden=false;$('demo').hidden=!book.demo;
   const row=book.rows[current],n=book.rows.length;
   $('source').textContent=pageTitle(current);$('source').title=pageTitle(current);
   $('summary').textContent=t('已识别 '+complete()+' / '+n+' 页',complete()+' / '+n+' scanned');
   $('jump').max=n;$('jump').value=current+1;$('pages').textContent='/ '+n;
   $('prev').disabled=!current;$('next').disabled=current+1===n;
   $('zoom').textContent=zoom+'×';$('paper').style.setProperty('--zoom',String(zoom));
   $('output').disabled=!complete();
   const cfg=row.settings,full=cfg.zone.join(',')==='0,0,1,1';
   $('region').textContent=row.result?(cfg.layout==='dual'?W.label('dual'):full?t('已识别整页','Full page scanned'):t('已识别选区','Region scanned'))+' ›':t('识别这页 ›','Scan page ›');
   $('before').disabled=$('after').disabled=!matches.length;
   $('count').textContent=query()?(tab==='find'&&matches.length?String(focus+1)+' / ':'')+matches.length+(more?'+':''):'';
   panel(reveal);
   if(shown?.row!==row||shown.settings!==cfg)paint();else overlay(reveal);
 }
 function select(idx){
   const e=entries[idx];if(!e)return;
   if(tab==='find')focus=idx;
   if(e.page!==current)zoom=1;
   current=e.page;picked=ident(current,e.row);group=Math.floor(idx/chunk);
   render(true);
 }
 function selectLine(row){
   const i=entries.findIndex(v=>v.page===current&&(v.row===row||v.spans.some(s=>s.row===row)));
   if(i!==-1&&entries[i].row===row){select(i);return;}
   tab='lines';picked=ident(current,row);group=Math.floor(row/chunk);render(true);
 }

 function enlarge(){
   if(!shown)return;
   dialog(pageTitle(current),'<div id="large"><div class="enlarged"><canvas id="largeImage"></canvas><div id="targets"></div></div></div>'+
     '<p class="hint">'+t('点一行可以直接校对。','Select a line to edit it.')+'</p>','expanded');
   const c=$('largeImage'),src=shown.canvas;
   c.width=src.width;c.height=src.height;c.getContext('2d').drawImage(src,0,0);
   $('targets').innerHTML=$('layer').innerHTML;
   cleanup=()=>S.free(c);
   const target=$('targets').querySelector('.selected');
   if(target)target.scrollIntoView({block:'center',inline:'nearest'});
 }
 function positionCrop(i,k){
   const area=$('cropScroll'),canvas=$('detail');
   const compact=area.classList.contains('compact');
   $('fitLine').textContent=compact?t('放大','Zoom'):t('看全行','Fit line');
   $('fitLine').hidden=!compact&&area.scrollWidth<=area.clientWidth+1;
   const v=lineAt(i,k),range=activeSpans().find(s=>s.row===k);
   if(!range||!v||compact){area.scrollLeft=0;return;}
   // Keep the approximate center of the matched text in the loupe.
   // Alignment is by line, never an exact per-character OCR claim.
   const g=canvas.getContext('2d');g.font='32px "Segoe UI","Microsoft YaHei",sans-serif';
   const size=n=>g.measureText(v.text.slice(0,n)).width;
   const x=(size(range.start)+size(range.end))/(2*Math.max(1,size(v.text.length)));
   area.scrollLeft=x*canvas.clientWidth-area.clientWidth/2;
 }
 function drawCrop(c,page,k){
   const line=lineAt(page,k);
   if(!line||shown?.row!==book.rows[page])return;
   const src=shown.canvas,{x,y,w,h:ht}=line.box,W=src.width,H=src.height;
   const a=Math.max(0,Math.round(x*W-18)),b=Math.max(0,Math.round(y*H-12));
   c.width=Math.min(W-a,Math.round(w*W)+36);c.height=Math.min(H-b,Math.round(ht*H)+24);
   c.getContext('2d').drawImage(src,-a,-b);
   c.setAttribute('aria-label',t('原图上的这一行','This line from the original image'));
 }
 // Reread only the line's image. Never overwrite the editor until the
 // student explicitly accepts the suggestion and confirms the correction.
 function offerReread(v){
   const out=$('candidate'),use=$('take'),panel=$('suggestion');
   const controls=[$('cnAgain'),$('enAgain')];
   let local=null;
   async function run(lang){
     if(local)return;
     for(const el of controls)el.disabled=true;
     notice('');use.hidden=true;panel.hidden=false;
     out.textContent=t('正在重读这一行…','Reading this line again…');
     const src=shown.canvas,{x,y,w,h}=v.box;
     const sw=w*src.width,sh=h*src.height;
     const ratio=Math.min(4,3500/sw,36/sh);
     const bw=Math.max(1,Math.round(sw*ratio)),bh=Math.max(1,Math.round(sh*ratio));
     const pad=14;
     let part;
     try{
       part=S.make(bw+pad*2,bh+pad*2);
       part.ctx.drawImage(src,x*src.width,y*src.height,sw,sh,pad,pad,bw,bh);
       local=ScanEngine.start();await local.boot(lang);
       const tsv=await local.read(part.canvas,7);
       if(!out.isConnected)return;
       const s=I.clean(I.parse(tsv,{w:bw,h:bh,pad}).map(row=>row.text).join(' '));
       use.hidden=!s||s.length>1200;
       if(use.hidden)out.textContent=t('这次没有读出可用的行。','No usable line this time.');
       else{
         const prev=Array.from($('correct').value),next=Array.from(s),n=Math.min(prev.length,next.length);
         let i=0,j=0;
         while(i<n&&prev[i]===next[i])i++;
         while(i+j<n&&prev.at(-j-1)===next.at(-j-1))j++;
         const mark=document.createElement('mark');
         mark.textContent=next.slice(i,next.length-j).join('');
         out.replaceChildren(next.slice(0,i).join(''),mark,next.slice(next.length-j).join(''));
       }
     }catch(e){
       if(out.isConnected)out.textContent=reason(e);
     }finally{
       local?.close();local=null;S.free(part?.canvas);
       for(const el of controls)el.disabled=false;
     }
   }
   controls[0].onclick=()=>run('chi_sim');controls[1].onclick=()=>run('eng');
   use.onclick=()=>{$('correct').value=out.textContent;$('correct').focus();};
   return ()=>local?.close();
 }
 function edit(id){
   const [i,k]=byId(id),v=lineAt(i,k);
   if(!v)return;
   if(shown?.row!==book.rows[i]){toast(t('等原图打开后再试。','Try again once the image has loaded.'));return;}
   dialog(number(i)+' · '+t('校对第 '+(k+1)+' 行','Edit line '+(k+1)),
    '<div class="sampleLine fit"><canvas id="sampleLine"></canvas></div>'+
    '<button id="enlargeLine" class="link" aria-pressed="false">'+t('放大原图','Zoom source')+'</button>'+
    '<p class="hint">'+t('识别分数 '+v.score+'，最低词分 '+v.low+'。请看原图逐字核对。修改不会改变图上的字。','Line score '+v.score+', lowest word '+v.low+'. Check the image. Edits only affect the transcript and search layer.')+'</p>'+
    '<label class="field">'+t('这行应当读作','Corrected line')+
      '<textarea id="correct" rows="3" maxlength="1200" spellcheck="false"></textarea></label>'+
    '<div class="actions tight"><button id="cnAgain" class="soft">'+t('用中文重读','Read in Chinese')+'</button>'+
      '<button id="enAgain" class="soft">'+t('用英文重读','Read in English')+'</button></div>'+
    '<div id="suggestion" hidden><p id="candidate" aria-live="polite"></p>'+
      '<button id="take" class="link" hidden>'+t('填入上方校对框','Use in editor')+'</button></div>'+
    '<div class="between wrap">'+button('restore',t('恢复识别原文','Restore OCR text'),'link',id)+
      button('remove',t('删除识别行','Remove line'),'link danger',id)+'</div>'+
    '<div class="actions">'+button('saveLine',t('确认并保存','Save as checked'),'primary',id)+button('close',t('取消','Cancel'))+'</div>','correct');
   const c=$('sampleLine');
   $('correct').value=v.text;drawCrop(c,i,k);
   const toggle=$('enlargeLine');
   toggle.onclick=()=>{
     const fit=c.parentElement.classList.toggle('fit');
     sync(toggle,!fit);
     toggle.textContent=fit?t('放大原图','Zoom source'):t('看全行','Fit line');
   };
   const cancel=offerReread(v);
   cleanup=()=>{cancel();S.free(c);};
 }
 function amend(id,text){
   const [i,k]=byId(id),v=lineAt(i,k);
   if(!v)return;
   v.text=text;v.checked=true;
   if(!text){v.clip=false;clips=clips.filter(s=>s!==id);}
   close();recalc();current=i;focus=Math.min(focus,Math.max(0,matches.length-1));
   const idx=matches.findIndex(m=>m.page===i&&m.row===k);
   if(tab==='find'&&idx!==-1){follow(idx,true);}
   else if(tab==='check'){
     const next=all(I.needs);
     if(next.length){
       entries=next;
       const pos=next.findIndex(r=>r.page>i||r.page===i&&r.row>=k);select(pos===-1?0:pos);
     }else{tab='lines';picked=id;group=Math.floor(k/chunk);render(true);}
   }else{tab='lines';picked=id;group=Math.floor(k/chunk);render(true);}
   toast(t('文字已更新，原图保持不变。','Text updated. Original image unchanged.'));
 }
 function toggleClip(id){
   const v=lineAt(...byId(id));if(!v?.text)return;
   if(v.clip){v.clip=false;clips=clips.filter(k=>k!==id);}
   else{v.clip=true;clips.push(id);}
   if(tab==='clips'&&!v.clip)picked=null;
   render();toast(v.clip?t('已加入摘录','Clipped'):t('已移出摘录','Removed from clips'));
 }
 const linesText=i=>allLines(i).map(l=>l.text).filter(Boolean).join('\n');
 function notes(names=false){
   const escape=s=>h(I.clean(s).replace(/[\\\x60*_[\]{}()#+!|~$-]/gu,ch=>'\\'+ch));
   const parts=clips.map((key,i)=>{
     const [a,b]=byId(key),v=lineAt(a,b);
     const src=ScanOutput.title(book.rows[a],W.en,names);
     return '## '+(i+1)+'. '+escape(src)+' · '+t('第 '+(b+1)+' 行','Line '+(b+1))+
       (I.needs(v)?' · '+t('待核','Review'):'')+'\n\n> '+escape(v.text);
   });
   I.check(parts.length,'none');
   return ['# '+t('带页码的摘录','Page notes'),t('来自本地 OCR，请对照原件核对。','Local OCR. Check quotations against their source.'),...parts].join('\n\n')+'\n';
 }
 function saveNotes(){
   download('CampusKit-clips.md',notes(!!$('names')?.checked),'text/markdown;charset=utf-8');
 }
 function output(){
   const n=complete(),uncertain=all(I.needs).length;
   const blank=book.rows.flatMap((r,i)=>r.result&&!r.result.lines.some(l=>l.text)?[i+1]:[]);
   dialog(t('导出识别结果','Export results'),
     '<p><b>'+t(n+' / '+book.rows.length+' 页已识别，'+uncertain+' 行待核',n+' of '+book.rows.length+' scanned, '+uncertain+' lines to review')+'</b></p>'+
     '<label class="field">'+t('导出页码','Export pages')+'<input id="exportRange" value="'+(book.rows.length===1?'1':'1-'+book.rows.length)+'"></label>'+
     '<p class="hint">'+t('按材料编号从小到大导出，未识别的页会跳过。','Export in page order. Unscanned pages are omitted.')+'</p>'+
     '<p class="note">'+t('可搜索 PDF 包含整页图像，即便只框选了一行。文字层会采用你的校对结果。图片重新压缩，原链接、文字层、表单和批注不会迁移。请勿用于脱敏。',
        'The searchable PDF includes the full page image even for a one-line selection. The text layer uses your edits. Images are recompressed. Links, original text, forms and annotations are dropped. Do not use this for redaction.')+'</p>'+
     (blank.length?'<label class="hint"><input type="checkbox" id="blank"> '+t('以下页没读到字，已对照原图确认仍要保留。','Include pages without recognized text after checking their images. ')+blank.join(', ')+'</label>':'')+
     button('pdf',icon('download')+t('保存可搜索 PDF','Save searchable PDF'),'primary')+
     '<label><input type="checkbox" id="names"> '+t('在 TXT 和摘录里包含原文件名','Include file names in TXT and clips')+'</label>'+
     '<div class="actions">'+button('txt',t('所选页为 TXT','Selected text as TXT'),'soft')+
       (clips.length?button('notes',t('全部摘录为 Markdown','All clips as Markdown'),'soft'):'')+'</div>','save');
 }
 function requested(){
   const ids=I.range($('exportRange').value,book.rows.length);
   const rows=ids.map(i=>book.rows[i]).filter(r=>r.result);
   I.check(rows.length,'none');return rows;
 }
 function write(){
   const rows=requested();
   if(rows.some(r=>!r.result.lines.some(l=>l.text))&&!$('blank')?.checked){
     notice(t('有页面没有可搜文字。请核对后勾选确认或调整范围。','Some pages have no text. Confirm after checking or adjust the range.'));return;
   }
   work(async signal=>{
     const copy={draw:t('正在重新绘制','Redrawing'),save:t('正在保存…','Saving…'),verify:t('复查页数和文字层','Checking pages and text')};
     status(copy.draw);
     const blob=await ScanOutput.pdf(rows,signal,(k,i,n)=>status(copy[k],i,n));
     S.active(signal);
     download('CampusKit-searchable.pdf',blob,'application/pdf');
     toast(t('已生成 '+rows.length+' 页，请在阅读器中核对。',rows.length+' pages saved. Verify in your reader.'));
   });
 }

 function directory(){
   dialog(t('打开的材料','Open files'),'<p class="hint">'+t('第一列是合并后的页码。点一行查看原图。','First column shows the combined page number. Select a row to see its original.')+'</p>'+
    '<div class="directory">'+book.rows.map((r,i)=>button('goto',
      '<b>'+(i+1)+'</b><bdi>'+h(pageTitle(i))+'</bdi><span>'+(!r.result?t('未扫','New'):r.result.lines.length+t(' 行',' lines'))+'</span>',i===current?'soft':'',i)).join('')+'</div>'+
     button('setup',t('选择页码识别','Scan a range'),'primary'),'directoryBox');
 }
 function tune(all=false){
   cleanup=ScanSetup.display({rows:book.rows,index:current,all,dialog,notice,commit:(ids,cfg)=>scan(ids,cfg)});
 }
 async function analyze(ids,cfg,signal){
   engine=ScanEngine.start();
   for(const [j,i] of ids.entries()){
     const title=t('识别第 '+(i+1)+' 页','Scanning page '+(i+1));
     status(title,j+1,ids.length);
     const row=book.rows[i];
     try{
       const next=await S.recognize(row,cfg,engine,signal,(position,n)=>{
         if(n>1)status(title+' · '+(position===1?t('左栏','Left'):t('右栏','Right')),j+1,ids.length);
       });
       S.active(signal);
       clips=clips.filter(key=>byId(key)[0]!==i);
       Object.assign(row,next);
     }catch(e){
       if(!signal.aborted&&e?.code!=='cancel'){
         notice(number(i)+' · '+reason(e));current=i;return false;
       }
       throw e;
     }
   }
   return true;
 }
 async function scan(ids,cfg){
   let ok;
   current=ids[0];picked=null;zoom=1;group=0;
   await work(async signal=>{ok=await analyze(ids,cfg,signal);});
   recalc();focus=0;tab='lines';
   if(ok&&query()&&matches.length){
     tab='find';
     const idx=matches.findIndex(m=>ids.includes(m.page));
     follow(idx<0?0:idx,true);
   }else render(true);
   if(ok)toast(t('已完成 '+ids.length+' 页。请核对原图。',ids.length+' scanned. Check against the images.'));
 }
 async function open(files=null){
   const sample=!files;
   let replaced=false;
   const ok=await work(async signal=>{
     status(t('正在打开材料…','Opening material…'));
     const selected=files||await Promise.all([ScanSample.make(W.en,0),ScanSample.make(W.en,1)]);
     const next=await S.open(selected,signal);
     if(signal.aborted){await S.close(next);throw {code:'cancel'};}
     const old=book;
     painting?.abort();S.free(shown?.canvas);shown=null;
     book=next;book.demo=sample;current=0;matches=[];more=false;focus=0;tab='lines';group=0;picked=null;zoom=1;clips=[];
     $('query').value=sample?t('焦距','focal length'):'';$('fuzzy').checked=false;replaced=true;
     if(old)await S.close(old);
     if(sample){
       const cfg={...G.defaults(),zone:ScanSample.zone,lang:W.en?'eng':'chi_sim+eng'};
       await analyze([0,1],cfg,signal);
     }
   });
   if(!replaced)return;
   recalc();
   if(sample&&matches.length){tab='find';follow(0,true);}else render(true);
   if(ok&&!sample)tune(true);
 }
 function requestOpen(files=null){
   if(book?.rows.some(ScanSetup.activeEdit)){
     dialog(t('更换材料','Replace material'),'<p>'+t('当前材料有摘录或校对过的行。更换会清除这些记录。','Replacing files clears your clips and edits.')+'</p>'+
       '<div class="actions"><button id="swap" class="primary">'+t('确认更换','Replace')+'</button>'+button('close',t('先返回','Go back'))+'</div>');
     $('swap').onclick=()=>open(files);
   }else open(files);
 }
 $('mag').innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="7.2"/><path d="m16 16 5 5"/></svg>';
 $('help').onclick=()=>dialog(t('使用说明','Guide'),W.guide(),'guide');
 $('language').onclick=guard(()=>{W.toggle();render();});
 $('sample').onclick=()=>requestOpen();
 $('choose').onclick=()=>{$('file').value='';$('file').click();};
 $('file').onchange=()=>{const v=Array.from($('file').files);if(v.length)requestOpen(v);};
 window.addEventListener('dragover',e=>e.preventDefault());
 window.addEventListener('drop',e=>{
   e.preventDefault();if(job||$('box').open)return;
   const fs=Array.from(e.dataTransfer.files);if(fs.length)requestOpen(fs);
 });
 $('output').onclick=guard(output);$('setup').onclick=$('region').onclick=guard(()=>tune());
 $('summary').onclick=guard(directory);
 $('query').oninput=e=>{
   clearTimeout(tid);if(e.isComposing)return;
   tid=setTimeout(guard(search),120);
 };
 $('query').onkeydown=guard(e=>{
   if(e.isComposing||e.key!=='Enter')return;
   e.preventDefault();
   if(tid!==null){clearTimeout(tid);tid=null;search();}else{tab='find';follow(focus+(e.shiftKey?-1:1),true);}
 });
 $('fuzzy').onchange=guard(search);
 $('before').onclick=guard(()=>{tab='find';follow(focus-1,true);});
 $('after').onclick=guard(()=>{tab='find';follow(focus+1,true);});
 $('prev').onclick=()=>navigate(current-1);
 $('next').onclick=()=>navigate(current+1);
 $('jump').onchange=()=>{
   const n=$('jump').valueAsNumber;
   if(Number.isInteger(n)&&n>=1&&n<=book.rows.length)navigate(n-1);else $('jump').value=current+1;
 };
 $('jump').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('jump').blur();}};
 $('earlier').onclick=()=>{group--;panel(true);};
 $('later').onclick=()=>{group++;panel(true);};
 $('expand').onclick=guard(enlarge);
 $('proof').onclick=guard(()=>{if(picked)edit(picked);});
 $('fitLine').onclick=()=>{if(picked){$('cropScroll').classList.toggle('compact');positionCrop(...byId(picked));}};
 $('zoom').onclick=()=>{
   zoom=zoom===1?1.6:zoom===1.6?2.2:1;render(true);
 };
 document.addEventListener('click',e=>{
   const el=e.target.closest('button[data-do]');
   if(!el||el.disabled||job)return;
   const v=el.dataset.value;
   guard(async()=>{
     switch(el.dataset.do){
       case 'close':close();break;
       case 'setup':close();tune();break;
       case 'tab':chooseTab(v);break;
       case 'select':select(Number(v));break;
       case 'line':{
         const big=$('box').open;selectLine(Number(v));
         if(big){close();edit(ident(current,Number(v)));}
         break;
       }
       case 'edit':edit(v);break;
       case 'restore':$('correct').value=lineAt(...byId(v)).original;break;
       case 'remove':amend(v,'');break;
       case 'saveLine':{
         const s=I.clean($('correct').value);I.check(s&&s.length<=1200,'empty');
         amend(v,s);break;
       }
       case 'clip':toggleClip(v);break;
       case 'copy':await Kit.copy(lineAt(...byId(v)).text,t('已复制这一行','Line copied'));break;
       case 'copyPage':await Kit.copy(linesText(current),t('已复制本页文字','Page copied'));break;
       case 'goto':close();navigate(Number(v));break;
       case 'txt':download('CampusKit-scan.txt',ScanOutput.text(requested(),W.en,$('names').checked));break;
       case 'pdf':write();break;
       case 'notes':saveNotes();break;
     }
   })();
 });
 W.heading();open();
})();
