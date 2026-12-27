'use strict';
(()=>{
 const {$,h,icon,pad,download,toast,copy}=Kit;
 const {tr,word,explain,en}=DeltaCopy;
 const M=DeltaMatch,N=DeltaNotes,D=DeltaDiff,P=DeltaPdf;
 const click=(id,fn)=>{$(id).onclick=fn;};
 const show=(id,msg)=>{$(id).hidden=!msg;$(id).textContent=msg||'';};
 const fail=code=>{throw Error(code);};
 const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const pg=i=>i<0?'–':pad(i+1);
 const caption=(i,j)=>pg(i)+' → '+pg(j);
 const pct=x=>Math.round(x*100)+'%';
 let project=null,rows=[],active,filter='all',mode='pair',demo=true;
 let choices=[],notes=[],past=[],future=[];
 let operation,reading,preview,samples,changes,spot=-1;
 const initialNotes=()=>en()?[
   {title:'Sample interval',note:'Check the units before the lab',ids:[2]},
   {title:'Signal comparison',note:'Read both charts',ids:[4,6]}]:
   [{title:'采样间隔',note:'实验前核对单位',ids:[2]},{title:'信号对照',note:'回看两张曲线图',ids:[4,6]}];
 const contains=(r,i,j)=>i>=0?r.i===i:j>=0&&r.j===j;
 const buttons=['save','restore','noteButton','add','notesExport'];
 const hiddenErr=(e,target='error')=>{if(e?.message!=='cancel')show(target,explain(e));};
 function modal(title,html,buttons=[],wide=false){
   const dlg=$('panel');
   dlg.classList.toggle('large',wide);
   $('panelTitle').textContent=title;$('content').innerHTML=html;
   $('cta').replaceChildren();show('panelError','');
   for(const [id,label,fn,style] of buttons){
     const button=document.createElement('button');button.id=id;button.textContent=label;
     button.className=style||'';button.onclick=fn;$('cta').append(button);
   }
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 const cancel=()=>['cancel',tr('取消','Cancel'),()=>$('panel').close()];
 function progress(id,at,total){
   const bar=document.querySelector('#busy progress');
   if(id===2){
     bar.removeAttribute('value');$('step').textContent=tr('正在匹配两版页码…','Matching pages…');return;
   }
   const label=id===0?tr('旧版','Old PDF'):id===1?tr('新版','New PDF'):tr('补印','Reprint');
   bar.max=id===3?1:2;bar.value=(id===3?0:id)+at/total;
   $('step').textContent=label+'　'+(at+1)+' / '+total;
 }
 function begin(label){
   operation=new AbortController();
   $('operation').textContent=label;
   $('step').textContent=tr('准备页面…','Preparing pages…');
   document.querySelector('#busy progress').removeAttribute('value');
   $('busy').showModal();
   return operation.signal;
 }
 function end(){operation=null;$('busy').close();}
 function remember(){
   past.push({choices,notes,anchor:[active.i,active.j]});
   if(past.length>30)past.shift();
   future=[];
 }
 function rewind(from,to){
   if(!from.length)return;
   to.push({choices,notes,anchor:[active.i,active.j]});
   const old=from.pop();choices=old.choices;notes=old.notes;
   refresh(...old.anchor);
 }
 async function load(input=null){
   if(operation)return;
   show('error','');show('inputError','');
   const signal=begin(tr('读取课件','Reading PDFs'));
   try{
     const data=await P.load(input||await DeltaSample.pair(),progress,signal);
     if(signal.aborted){await P.release(data.files);return;}
     const previous=project;
     reading?.abort();preview?.abort();
     if($('load').open)$('load').close();
     $('picker').reset();
     demo=!input;project=data;
     if(previous)void P.release(previous.files);
     choices=[];notes=demo?initialNotes():[];past=[];future=[];
     filter='all';mode='pair';
     $('page').value='';$('threshold').value='18';
     $('workspace').hidden=false;
     for(const id of buttons)$(id).disabled=false;
     refresh();
   }catch(e){
     if(!signal.aborted)hiddenErr(e,input?'inputError':'error');
   }finally{end();}
 }
 function visible(key=filter){
   return rows.filter(r=>key==='all'||(key==='single'&&(!r.entry))||r[key]===true||r.kind===key);
 }
 function itemStatus(r){
   if(r.manual)return tr('已确认','Confirmed');
   if(r.duplicate)return word('duplicate');
   if(r.cross&&r.kind==='same'&&!r.needs)return word('cross');
   if(r.needs&&r.kind==='same')return word('review');
   return word(r.kind);
 }
 function refresh(i=-1,j=-1){
   rows=M.match(project.data,choices);
   active=rows.find(r=>contains(r,i,j))||rows.find(r=>r.kind==='changed')||rows.find(r=>r.needs)||rows[0];
   if(!visible().includes(active))filter='all';
   intro();select(active,false);references();
 }
 function intro(){
   $('demo').hidden=!demo;
   ['oldName','newName'].forEach((id,k)=>{
     const f=project.files[k];
     $(id).textContent=f.name+' · '+f.pages.length+tr(' 页',' pp.');
     $(id).title=f.name;
   });
 }
 function index(){
   $('total').textContent=rows.length+tr(' 项',' entries');
   $('filters').innerHTML=['all','needs','changed','cross','single'].map(key=>{
     const n=visible(key).length;
     return '<button data-filter="'+key+'" aria-pressed="'+(key===filter)+'" '+(n?'':'disabled')+'>'+word(key)+' '+n+'</button>';
   }).join('');
   const group=visible();
   $('list').innerHTML=group.map(r=>{
     const k=rows.indexOf(r);
     const text=itemStatus(r);
     return '<button class="item" data-index="'+k+'" aria-current="'+(r===active)+'" aria-label="'+word('oldPage')+' '+pg(r.i)+
       ' '+word('newPage')+' '+pg(r.j)+' · '+text+'"><span>'+pg(r.i)+'</span>'+icon('arrow',13)+'<span>'+pg(r.j)+
       '</span><small class="'+(r.manual?'confirmed':r.needs?'pending':'')+'">'+(r.manual?'✓ ':'')+text+'</small></button>';
   }).join('');
   const sel=$('list').querySelector('[aria-current=true]');
   if(sel){
     const box=sel.getBoundingClientRect(),outer=$('list').getBoundingClientRect();
     if(box.top<outer.top)$('list').scrollTop+=box.top-outer.top;
     if(box.bottom>outer.bottom)$('list').scrollTop+=box.bottom-outer.bottom;
   }
   $('prev').disabled=active===group[0];$('next').disabled=active===group.at(-1);
   $('undo').disabled=!past.length;$('redo').disabled=!future.length;
   const left=visible('needs').length;
   $('review').textContent=tr('待核对 '+left+' 项，已人工确认 '+choices.length+' 项。',left+' to review · '+choices.length+' confirmed.');
   $('todo').disabled=!left;
   $('page').max=String($('side').value==='old'?project.data.a:project.data.b);
 }
 function summary(){
   const r=active,{entry:d}=r;
   $('heading').textContent=word('oldPage')+' '+pg(r.i)+' → '+word('newPage')+' '+pg(r.j);
   $('status').textContent=word(r.kind);
   $('status').classList.toggle('pending',r.needs);
   const details=[];
   if(d){
     if(d.len)details.push(tr('文字 ','Text ')+pct(d.words));
     details.push(tr('版面 ','Layout ')+pct(d.visual));
     if(r.cross)details.push(word('cross'));
     if(d.ignored)details.push(tr('检索时已略页码行','Page numbers ignored in search'));
     if(r.manual)details.push(word('confirmed'));
     else if(!r.needs)details.push(tr('唯一匹配','Unique sample'));
     else details.push(word('review'));
   }else details.push(r.manual?tr('已确认没有对应页','Confirmed as unpaired'):tr('未找到可靠的对应页，可手动改配。','No clear match. Try a manual pairing.'));
   $('decision').textContent=details.join(' · ');
   const warns=[];
   const p=project.data.left[r.i],q=project.data.right[r.j];
   if(r.duplicate)warns.push(tr('画面有多个相同副本，请结合前后页确认。','Duplicate images. Check neighboring pages.'));
   if(p?.blank||q?.blank)warns.push(tr('检测到近空白页面，请查看原件。','A page appears blank. Check the original.'));
   if(p?.warning||q?.warning)warns.push(tr('文字提取不全或超过每页 3 万字符，请查看原件。','Text failed or exceeds 30,000 characters. Check originals.'));
   if(d&&!d.sameSize)warns.push(tr('两版页面尺寸不同。','Physical page sizes differ.'));
   if(!r.manual&&d&&!d.same&&r.uncertain)warns.push(tr('匹配依据较弱。确认前可在「改配页码」比较其他候选。','Weak match. Check alternatives before confirming.'));
   if((p&&!p.text)||(q&&!q.text))warns.push(tr('有页面没有可读取的文字层。','A page has no readable text layer.'));
   show('warning',warns.join(' '));
   $('accept').textContent=r.manual?tr('撤销确认','Release'):d?tr('确认对应','Confirm pair'):tr('确认无对应','Keep unpaired');
   $('accept').className=r.manual?'soft':'primary';
 }
 function select(r,scroll=true){
   if(!r)return;
   if(!visible().includes(r))filter='all';
   active=r;index();summary();
   spot=-1;
   $('markLabel').hidden=true;
   if(scroll&&innerWidth<=830)document.querySelector('.inspect').scrollIntoView({block:'start'});
   void readPair();
 }
 function cycle(direction){
   const group=visible(),k=group.indexOf(active);
   select(group[k+direction],false);
 }
 function nextReview(){
   const k=rows.indexOf(active);
   const r=rows.slice(k+1).concat(rows.slice(0,k+1)).find(v=>v.needs);
   if(r)select(r);
 }

 function compare(){
   const [a,b]=samples;
   changes=a&&b&&a.w===b.w&&a.h===b.h?D.visual(a.data,b.data,a.w,a.h,Number($('threshold').value)):null;
 }
 async function readPair(){
   reading?.abort();
   const controller=reading=new AbortController(),{signal}=controller;
   samples=null;changes=null;
   for(const key of ['pairView','overlayView','textView','controls','excerpt'])$(key).hidden=true;
   $('accept').disabled=true;
   $('loading').hidden=false;
   $('mode').querySelectorAll('button').forEach(b=>{b.disabled=true;});
   try{
     const pair=await P.samples(project.files,active,signal);
     if(signal.aborted)return;
     samples=pair;compare();view();
     $('accept').disabled=false;
   }catch(e){
     if(signal.aborted)return;
     show('warning',explain(e.message==='unstable'?e:Error('render')));
     $('accept').disabled=!active.manual;
   }finally{if(!signal.aborted)$('loading').hidden=true;}
 }
 function frame(){
   if(!changes||spot<0)return null;
   return D.zoom(changes.boxes[spot],changes.w,changes.h);
 }
 function paint(canvas,source,mark){
   const area=frame()||{x:0,y:0,w:source.width,h:source.height};
   const scale=Math.min(4,1080/Math.max(area.w,area.h));
   canvas.width=Math.round(area.w*scale);canvas.height=Math.round(area.h*scale);
   const ctx=canvas.getContext('2d');
   ctx.drawImage(source,area.x,area.y,area.w,area.h,0,0,canvas.width,canvas.height);
   if(!changes||!mark||!$('mark').checked)return;
   ctx.save();
   ctx.scale(canvas.width/area.w,canvas.height/area.h);ctx.translate(-area.x,-area.y);
   const boxes=spot<0?changes.boxes:[changes.boxes[spot]];
   for(const b of boxes){
     const width=(spot<0?2.9:2)/scale;
     ctx.strokeStyle='#df710b';ctx.lineWidth=width;
     ctx.strokeRect(b.x-width,b.y-width,b.w+2*width,b.h+2*width);
   }
   ctx.restore();
 }
 function overlay(){
   const {w,h,mask}=changes;
   const off=document.createElement('canvas');off.width=w;off.height=h;
   const ctx=off.getContext('2d'),img=ctx.createImageData(w,h),out=img.data;
   const a=samples[0].data,b=samples[1].data;
   for(let k=0;k<w*h;k++){
     const i=4*k;
     const x=(a[i]+a[i+1]*2+a[i+2])/4,y=(b[i]+b[i+1]*2+b[i+2])/4;
     if(!mask[k])out[i]=out[i+1]=out[i+2]=170+85*(x+y)/510;
     else{
       // Darker old strokes in coral, darker new strokes in blue. In a
       // pure hue change use the larger red channel as a deterministic tie.
       const old=x===y?a[i]>=b[i]:x<y;
       out[i]=old?209:18;out[i+1]=old?73:109;out[i+2]=old?46:191;
     }
     out[i+3]=255;
   }
   ctx.putImageData(img,0,0);paint($('overlay'),off,false);
   off.width=off.height=1;
 }
 function linesHTML(change,short=false){
   const {gone,added}=change;
   const blocks=[[],[]],n=Math.max(gone.length,added.length);
   for(let k=0;k<Math.min(n,short?2:n);k++){
     const a=gone[k]||'',b=added[k]||'';
     const [pre,x,y,post]=D.split(a,b);
     const part=(s,tag)=>{
       if(short&&pre.length+s.length+post.length>148){
         const before=pre.length>56?'…'+pre.slice(-56):pre;
         const after=post.length>56?post.slice(0,56)+'…':post;
         return h(before)+'<'+tag+'>'+h(s.length>60?s.slice(0,60)+'…':s)+'</'+tag+'>'+h(after);
       }
       return h(pre)+'<'+tag+'>'+h(s)+'</'+tag+'>'+h(post);
     };
     blocks[0].push(a?part(x,'del'):'–');blocks[1].push(b?part(y,'ins'):'–');
   }
   return '<div class="changedLines"><div dir="auto">'+blocks[0].join('<br>')+'</div><div dir="auto">'+blocks[1].join('<br>')+'</div></div>';
 }
 function texts(){
   const before=project.data.left[active.i]?.text||'',after=project.data.right[active.j]?.text||'';
   if(!active.entry||!before||!after){
     $('textView').innerHTML=[before,after].map((s,i)=>'<section><span class="'+(i?'after':'before')+'">'+word(i?'newPage':'oldPage')+
       '</span><pre dir="auto">'+h(s||tr('无文字或没有对应页。','No text or no paired page.'))+'</pre></section>').join('');
     $('excerpt').hidden=true;return;
   }
   const d=D.diffLines(before,after);
   const more=d.long?'<p class="error">'+tr('只比对前 450 行，请继续查看原件。','First 450 lines only. Review the original.')+'</p>':'';
   const status='<p class="hint">'+tr('旧版在前，新版在后。空缺以短横线标出。','Old first, new second. A dash marks an empty line.')+'</p>';
   $('textView').innerHTML=more+(d.changes.length?status+d.changes.map(x=>linesHTML(x)).join(''):
     '<div class="note">'+tr('提取到的非空文字行未见差异。请另外检查图形。','No differences in extracted nonempty lines. Check graphics separately.')+'</div>');
   $('textView').scrollTop=0;
   $('excerpt').hidden=mode==='text'||!d.changes.length;
   if(!$('excerpt').hidden)$('excerpt').innerHTML=linesHTML(d.changes[0],true)+'<p class="hint">'+
     tr('首处文字差异 · 切到「文字」看全部 '+d.changes.length+' 处','First text change · See all '+d.changes.length+' in Text')+'</p>';
 }
 function view(){
   if(!samples)return;
   if(mode==='overlay'&&!changes)mode='pair';
   $('mode').querySelectorAll('button').forEach(b=>{
     b.disabled=b.dataset.mode==='overlay'&&!changes;
     b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
   });
   $('overlayView').hidden=mode!=='overlay';$('textView').hidden=mode!=='text';$('pairView').hidden=mode!=='pair';
   $('markLabel').hidden=mode!=='pair'||!changes?.boxes.length;
   if(mode==='overlay')overlay();
   if(mode==='pair'){
     $('pairView').classList.toggle('solo',!active.entry);
     ['a','b'].forEach((key,k)=>{
       const src=samples[k];
       $(key+'Figure').hidden=!src;
       if(src){
         const s=word(k?'newPage':'oldPage')+' '+pg(k?active.j:active.i);
         $(key+'Caption').textContent=s;$(key).ariaLabel=s+tr(' · 放大原页',' · Inspect page');
         $(key).title=tr('放大原页','Inspect page');paint($(key),src.canvas,true);
       }
     });
   }
   $('controls').hidden=mode==='text'||!active.entry;
   const n=changes?.boxes.length||0;
   $('prior').disabled=!!(!n||spot<=0);$('following').disabled=!n||spot>=n-1;
   $('spot').disabled=!n;$('fit').disabled=spot<0;
   $('thresholdLabel').hidden=!changes;
   $('part').textContent=(spot<0?'–':spot+1)+' / '+n;
   $('cut').textContent=$('threshold').value;
   $('count').textContent=!changes?tr('页面比例不同，已关闭叠色与逐像素定位。','Page aspect ratios differ. Overlay and pixel locations are unavailable.'):
     tr('共 '+changes.all.toLocaleString('en-US')+' 个像素不同，超过阈值 '+changes.count.toLocaleString('en-US')+' 个。'+
       (n?'橙框按变化面积排序。':'阈值只影响高亮。'),
       changes.all.toLocaleString('en-US')+' differing pixels, '+changes.count.toLocaleString('en-US')+' above threshold. '+
       (n?'Boxes are ordered by changed area.':'Threshold affects highlighting only.'));
   texts();
 }
 function moveSpot(k){
   if(!changes)return;
   spot=Math.max(-1,Math.min(k,changes.boxes.length-1));
   view();
 }
 async function inspectOriginal(side){
   const page=side?active.j:active.i;
   if(page<0)return;
   preview?.abort();
   const {signal}=preview=new AbortController();
   const title=word(side?'newPage':'oldPage')+' '+pg(page);
   modal(title,'<div class="between wrap"><label class="row hint">'+tr('缩放','Zoom')+
     '<input id="scale" type="range" min="100" max="400" step="25" value="100"><output id="zoomValue">100%</output></label>'+
     '<small>'+tr('不含批注','Without annotations')+'</small></div><div id="unmarked"></div>',[],true);
   const frame=$('unmarked');
   frame.textContent=tr('渲染中…','Rendering…');
   try{
     const {canvas}=await P.draw(project.files[side].doc,page,2200,signal);
     if(signal.aborted||!frame.isConnected)return;
     canvas.ariaLabel=title;frame.replaceChildren(canvas);
     $('scale').oninput=()=>{
       canvas.style.width=$('scale').value+'%';$('zoomValue').textContent=canvas.style.width;
     };
   }catch(e){if(!signal.aborted)hiddenErr(e,'panelError');}
 }
 function apply(records,i,j){
   remember();choices=records;refresh(i,j);
 }
 function confirmPair(){
   const r=active;
   const records=M.decide(project.data,choices,r,r.manual?null:[r.i,r.j]);
   apply(records,r.i,r.j);
   toast(r.manual?tr('已解除人工确认','Released'):tr('已确认。笔记对照已更新。','Confirmed. Note references updated.'));
 }
 function edit(){
   const r=active,side=r.i>=0?'old':'new',old=side==='old';
   const key=old?r.i:r.j,max=old?project.data.b:project.data.a;
   const suggestions=M.candidates(project.data,side,key,5);
   const items=suggestions.map(x=>'<button data-to="'+x.id+'">'+pg(x.id)+' <small>'+pct(x.entry.score)+'</small></button>').join('');
   modal(tr('改配页码','Change pairing'),
     '<p>'+word(old?'oldPage':'newPage')+' <b>'+pg(key)+'</b> · '+tr('选择候选页或直接输入。相似度不代表正确率。','Choose a candidate or enter a page. Similarity is not a probability.')+'</p>'+
     '<div id="options">'+items+'</div><div class="choice"><label class="field grow"><span>'+word(old?'newPage':'oldPage')+
     '</span><input id="target" type="number" min="1" max="'+max+'"></label><label><input type="checkbox" id="none"> '+
     tr('没有对应页','Unpaired')+'</label></div><div id="checkPair" class="previewPair"></div>'+
     '<p id="outcome" class="note"></p><p class="hint">'+tr('保存会锁定这项决定，并重算其余未确认的建议。','Saving locks this decision and recomputes other unconfirmed suggestions.')+'</p>',
     [cancel(),['apply',tr('保存并确认','Save and confirm'),null,'primary']],true);
   let target=old?r.j:r.i;
   $('target').value=target<0?suggestions[0].id+1:target+1;
   async function update(){
     preview?.abort();const {signal}=preview=new AbortController();
     const none=$('none').checked;$('target').disabled=none;
     $('apply').disabled=true;show('panelError','');
     $('checkPair').replaceChildren();$('outcome').textContent='';
     target=none?-1:Number($('target').value)-1;
     for(const button of $('options').children)button.setAttribute('aria-pressed',Number(button.dataset.to)===target);
     try{
       if(!none&&(!Number.isInteger(target)||target<0||target>=max))fail('range');
       const i=old?key:target,j=old?target:key;
       const records=M.decide(project.data,choices,r,[i,j]);
       const proposed=M.match(project.data,records);
       const delta=rows.filter(x=>x!==r&&!proposed.some(y=>x.i===y.i&&x.j===y.j));
       $('outcome').textContent=caption(i,j)+' · '+tr('另有 '+delta.length+' 项旧建议会被替换。',delta.length+' other suggestions will be replaced.')+
         (delta.length?' '+delta.slice(0,5).map(x=>caption(x.i,x.j)).join(', ')+(delta.length>5?'…':''):'');
       if(!none){
         const pair=await P.samples(project.files,{i,j},signal);
         if(signal.aborted)return;
         $('checkPair').innerHTML='<figure><figcaption class="before">'+word('oldPage')+' '+pg(i)+'</figcaption></figure>'+
           '<figure><figcaption class="after">'+word('newPage')+' '+pg(j)+'</figcaption></figure>';
         pair.forEach((x,k)=>$('checkPair').children[k].append(x.canvas));
       }
       $('apply').disabled=false;
       click('apply',()=>{$('panel').close();apply(records,i,j);});
     }catch(e){if(!signal.aborted)hiddenErr(e,'panelError');}
   }
   $('none').onchange=update;$('target').oninput=update;
   click('options',e=>{
     const btn=e.target.closest('[data-to]');if(!btn)return;
     $('target').value=1+Number(btn.dataset.to);$('none').checked=false;void update();
   });
   void update();
 }

 function references(){
   $('notesExport').disabled=!notes.length;
   const matches=N.remap(notes,rows);
   $('references').innerHTML=matches.map((r,k)=>{
     const badge=(i,label,css)=>'<button class="'+css+'" data-note="'+i+'">'+label+'</button>';
     const items=r.links.map(([i,j])=>badge(i,caption(i,j),'soft'))
       .concat(r.pending.map(i=>badge(i,pg(i)+' · '+word('review'),'pending')),
         r.missing.map(i=>badge(i,pg(i)+' · '+tr('无对应','No match'),'')));
     return '<div class="reference"><div><strong>'+h(r.title||tr('笔记 '+(k+1),'Note '+(k+1)))+
        '</strong><p class="hint" dir="auto">'+h(r.note)+'</p></div><div class="actions">'+items.join('')+'</div></div>';
   }).join('');
 }
 function noteForm(){
   const n=project.data.a;
   modal(tr('录入旧版笔记','Add old references'),
     '<label class="field"><span>'+tr('旧页码与笔记，每行一条','One reference per line')+'</span>'+
     '<textarea id="raw" rows="4" maxlength="180000" placeholder="3, 8-11&#10;2&#9;'+tr('检查公式','Check formula')+'"></textarea></label>'+
     '<p class="hint">'+tr('可从表格复制两列，先页码再备注，以制表符分隔。也可以只填页码。','Paste two spreadsheet columns separated by a tab, pages first and note second. Page numbers alone work too.')+'</p>'+
     '<hr class="rule"><label class="field"><span>'+tr('或读取「讲义页签」导出的 Markdown','Or use a Lecture Index Markdown file')+'</span>'+
     '<input id="folio" type="file" accept=".md,text/markdown,text/plain"></label><div id="volume" hidden></div>'+
     '<p id="checkText" class="hint"></p><label><input type="checkbox" id="replace" '+(demo?'checked':'')+'> '+
     tr('替换现有笔记','Replace current notes')+'</label>',
     [cancel(),['apply',tr('录入','Apply'),null,'primary']]);
   let source,token=0;
   function check(){
     $('apply').disabled=true;show('panelError','');$('checkText').textContent='';
     if(!source&&!$('raw').value.trim())return;
     try{
       const volume=source?.sources[Number($('source')?.value)];
       const items=source?N.take(volume,n):N.plain($('raw').value,n);
       const before=$('replace').checked?[]:notes;
       const next=N.validate(before.concat(items),n);
       const warn=source&&volume.name!==project.files[0].name?tr('文件名不同，请先检查是否选对卷。','Different file name. Check the selected volume. '):'';
       $('checkText').textContent=warn+tr('将录入 '+items.length+' 条。','Adding '+items.length+' entries.')+
         (source?tr('只读取选中文件的引用，其他卷和无页码条目会跳过。','Only references for the selected volume will be imported.'):'');
       $('apply').disabled=false;
       click('apply',()=>{
         remember();notes=next;references();index();$('panel').close();
         $('notes').scrollIntoView({block:'start'});
       });
     }catch(e){hiddenErr(e,'panelError');}
   }
   $('raw').oninput=()=>{
     token++;source=null;$('folio').value='';$('volume').hidden=true;check();
   };
   $('folio').onchange=async()=>{
     const file=$('folio').files[0];if(!file)return;
     const ticket=++token;
     source=null;$('volume').hidden=true;$('raw').value='';check();
     try{
       if(file.size>1200000)fail('folio');
       const raw=await file.text();
       if(ticket!==token)return;
       if(!$('folio')||$('folio').files[0]!==file)return;
       source=N.folio(raw);
       const sel=source.sources.findIndex(s=>s.count===n&&s.name===project.files[0].name);
       $('volume').innerHTML='<label class="field"><span>'+tr('选出与旧 PDF 对应的卷','Volume for the old PDF')+'</span><select id="source">'+
         source.sources.map((s,k)=>'<option value="'+k+'">'+s.letter+' · '+h(s.name)+' · '+s.count+'</option>').join('')+'</select></label>';
       $('volume').hidden=false;
       if(sel>=0)$('source').value=String(sel);
       else if(source.sources.some(s=>s.count===n))$('source').value=String(source.sources.findIndex(s=>s.count===n));
       $('source').onchange=check;check();
     }catch(e){if(ticket===token&&$('folio')?.files[0]===file)hiddenErr(e,'panelError');}
   };
   $('replace').onchange=check;check();
 }
 function noteExports(){
   modal(tr('导出笔记','Export notes'),'<p>'+tr('旧页码与备注会一起保留。新版页码只填写已确认或唯一采样一致的对应页，其他项分栏列出。','Old pages and notes are retained. Only confirmed or uniquely identical samples fill the new page column. Other references are listed separately.')+'</p>',[
     ['nCsv','CSV',()=>download('page-notes.csv',N.noteCsv(notes,rows,en()),'text/csv;charset=utf-8'),'soft'],
     ['nMd','Markdown',()=>download('page-notes.md',N.markdown(notes,rows,en()),'text/markdown;charset=utf-8'),'primary']
   ]);
 }
 function exports(){
   const changed=rows.filter(r=>r.j>=0&&r.kind!=='same');
   const confirmed=changed.filter(r=>r.manual);
   const ids=rows=>N.compress(rows.map(r=>r.j));
   const choicesHTML='<div class="actions"><button id="done">'+tr('已确认的差异及新增','Confirmed changes & additions')+' '+confirmed.length+
     '</button><button id="suggested">'+tr('含待核对的差异及新增','Include suggested changes & additions')+' '+changed.length+'</button></div>';
   modal(tr('导出 / 补印','Export or reprint'),
     '<div class="exportLine"><span>'+tr('页码对照表 · 标出待核对项','Page map with review status')+'</span><button id="csv" class="soft">CSV</button></div>'+
     '<div class="exportLine"><span>'+tr('私人存档 · 文件指纹、人工决定及笔记','Private backup · file fingerprints, decisions and notes')+'</span><button id="backup" class="soft">JSON</button></div>'+
     '<p class="hint">'+tr('不含 PDF。下次需先打开完全相同的两份文件，再读取存档。','No PDFs included. Reopen the same two files before restoring.')+'</p>'+
     '<hr class="rule"><h3>'+tr('选新版页码补印','Reprint from the new PDF')+'</h3>'+choicesHTML+
     '<label class="field"><span>'+tr('新版页码，将按从小到大导出','New page numbers in ascending order')+'</span>'+
     '<input id="range" type="text" maxlength="2500" placeholder="2, 5-8"></label>'+
     '<p id="pagesCount" class="hint"></p><p class="hint">'+tr('复制页码后可以在原件中打印。补印 PDF 将转为图片，不保留文字层、链接、批注和交互表单。每次最多 60 页。','Copy the range to print from the original. The reprint PDF contains images only, without text layers, links, annotations or forms. Maximum 60 pages.')+'</p>',
     [['copy',tr('复制页码','Copy range'),null],['patch',tr('导出补印 PDF','Save reprint PDF'),null,'primary']]);
   const range=$('range');
   function update(){
     show('panelError','');range.removeAttribute('aria-invalid');
     $('copy').disabled=$('patch').disabled=true;
     $('pagesCount').textContent='';
     if(!range.value.trim())return;
     try{
       const selected=N.pages(range.value,project.data.b).sort((a,b)=>a-b);
       const pending=rows.filter(r=>r.needs&&selected.includes(r.j)).length;
       $('pagesCount').textContent=tr('共 '+selected.length+' 页，其中 '+pending+' 页尚未核对。',selected.length+' pages, '+pending+' still unverified.');
       $('copy').disabled=false;
       $('patch').disabled=selected.length>60;
       click('copy',()=>{$('panel').close();copy(N.compress(selected),tr('已复制页码','Range copied'));});
       click('patch',async()=>{
         const signal=begin(tr('生成补印 PDF','Building a reprint PDF'));
         try{
           const output=await P.patch(project.files[1],selected,(k,n)=>progress(3,k,n),signal);
           if(!signal.aborted){download('selected-pages.pdf',output,'application/pdf');$('panel').close();}
         }catch(e){if(!signal.aborted)hiddenErr(e,'panelError');}finally{end();}
       });
     }catch(e){range.setAttribute('aria-invalid','true');hiddenErr(e,'panelError');}
   }
   click('done',()=>{range.value=ids(confirmed);update();});
   click('suggested',()=>{range.value=ids(changed);update();});
   click('csv',()=>download('page-map.csv',N.report(rows,en()),'text/csv;charset=utf-8'));
   click('backup',()=>download('private-slide-changes.json',N.save(project.files,choices,notes),'application/json'));
   range.value=ids(confirmed);range.oninput=update;update();
 }
 async function restore(){
   const file=$('json').files[0];if(!file)return;
   $('json').value='';
   const context=project;
   try{
     if(file.size>6000000)fail('record');
     const raw=await file.text();
     if(project!==context)return;
     const state=N.restore(raw,project.files);
     modal(tr('读取存档','Restore a backup'),'<p>'+tr('两份 PDF 指纹吻合。将恢复 '+state.choices.length+' 项决定和 '+state.notes.length+' 条笔记，可撤销。',
       'Both PDF fingerprints match. Restore '+state.choices.length+' decisions and '+state.notes.length+' notes. This can be undone.')+'</p>',
       [cancel(),['apply',tr('读取','Restore'),()=>{
         remember();choices=state.choices;notes=state.notes;$('panel').close();show('error','');refresh();
       },'primary']]);
   }catch(e){hiddenErr(e);}
 }

 click('open',()=>{show('inputError','');$('load').showModal();});
 $('picker').onsubmit=e=>{e.preventDefault();void load([$('old').files[0],$('new').files[0]]);};
 click('reset',()=>{
   if(!project){void load();return;}
   modal(tr('恢复示例','Open demo'),'<p>'+tr('将替换当前对照与笔记。请先保存需要的存档。','This will replace the current comparison and notes. Save a backup first if needed.')+'</p>',
     [cancel(),['apply',tr('打开示例','Open demo'),()=>{$('panel').close();void load();},'primary']]);
 });
 for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close();
 $('panel').onclose=()=>{preview?.abort();$('content').replaceChildren();$('cta').replaceChildren();};
 click('stop',()=>operation?.abort());
 $('busy').oncancel=e=>{e.preventDefault();operation?.abort();};
 click('filters',e=>{
   const button=e.target.closest('[data-filter]');if(!button)return;
   filter=button.dataset.filter;select(visible()[0],false);
 });
 click('list',e=>{
   const button=e.target.closest('[data-index]');if(button)select(rows[Number(button.dataset.index)]);
 });
 $('side').onchange=()=>{$('page').max=String($('side').value==='old'?project.data.a:project.data.b);};
 $('jump').onsubmit=e=>{
   e.preventDefault();const n=Number($('page').value)-1;
   select(rows.find(r=>($('side').value==='old'?r.i:r.j)===n));
 };
 click('mode',e=>{
   const button=e.target.closest('[data-mode]');if(!button)return;
   mode=button.dataset.mode;view();
 });
 click('prev',()=>cycle(-1));click('next',()=>cycle(1));
 $('mark').onchange=view;
 for(const [side,key] of ['a','b'].entries()){
   $(key).setAttribute('role','button');$(key).tabIndex=0;
   click(key,()=>inspectOriginal(side));
   $(key).onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();void inspectOriginal(side);}};
 }
 click('prior',()=>moveSpot(spot-1));click('following',()=>moveSpot(spot+1));
 click('spot',()=>moveSpot(spot<0?0:(spot+1)%changes.boxes.length));click('fit',()=>moveSpot(-1));
 $('threshold').oninput=()=>{
   if(!samples)return;
   spot=-1;compare();view();
 };
 click('accept',confirmPair);click('edit',edit);
 click('undo',()=>rewind(past,future));click('redo',()=>rewind(future,past));
 click('todo',nextReview);
 click('noteButton',()=>$('notes').scrollIntoView({block:'start'}));
 click('add',noteForm);click('notesExport',noteExports);
 click('references',e=>{
   const btn=e.target.closest('[data-note]');if(!btn)return;
   select(rows.find(r=>r.i===Number(btn.dataset.note)),false);
   document.querySelector('.inspect').scrollIntoView({block:'start'});
 });
 click('save',exports);click('restore',()=>$('json').click());$('json').onchange=restore;
 DeltaCopy.header();
 click('lang',()=>{
   DeltaCopy.toggle();
   if(!project)return;
   if(demo&&!past.length&&!future.length)notes=initialNotes();
   intro();select(active,false);references();
 });
 click('help',()=>modal(tr('怎样核对两份课件','Compare two decks'),DeltaCopy.help(),[],true));
 for(const id of buttons)$(id).disabled=true;
 void load();
})();
