'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit,P=SheetPair,S=SheetScan,F=SheetIO;
 const {t,en,error,side}=SheetWords,{guard,span}=P;
 const modal=$('dialog'),progress=$('busy');
 let state,plan,pages=new Map(),example='',history=[],dirty=false,question='',patchNo=0,near;
 let offsets=[0,0],rangeStart=0,task=null,view=null,rev=0,loadTimer=0;
 const btn=(id,label,style='',props='')=>'<button '+(id?'id="'+id+'" ':'')+'class="'+style+'" '+props+'>'+label+'</button>';
 const on=(k,fn,key='click')=>{const el=$(k);if(el)el['on'+key]=fn;};
 const many=(k,fn,root=document)=>root.querySelectorAll('[data-'+k+']').forEach(b=>b.onclick=()=>fn(b.getAttribute('data-'+k),b));
 const field=(label,content)=>'<label class="field"><span>'+label+'</span>'+content+'</label>';
 const input=(id,val,props='')=>'<input id="'+id+'" autocomplete="off" value="'+h(val)+'" '+props+'>';
 const select=(key,options,value)=>'<select id="'+key+'">'+options.map(([k,v])=>'<option value="'+h(k)+'" '+(String(k)===String(value)?'selected':'')+'>'+h(v)+'</option>').join('')+'</select>';
 const number=(id,val,max=120)=>input(id,val,'type="number" min="1" max="'+max+'" step="1"');
 const note=(s,k='hint')=>'<p class="'+k+'">'+s+'</p>';
 const line=(s,k='row wrap')=>'<div class="'+k+'">'+s+'</div>';
 const act=s=>btn('apply',s,'primary grow');
 const enable=v=>v?'':'disabled';
 const check=(id,s,yes=false)=>'<label class="check"><input type="checkbox" id="'+id+'" '+(yes?'checked':'')+'>'+s+'</label>';
 const title=(i,k)=>t('第 '+k+' 张 · '+side(i),'Sheet '+k+' · '+(i?'back':'front'));
 const countSheets=k=>t(k+' 张纸',k+(k===1?' sheet':' sheets'));
 const nfaces=k=>t(k+' 面',k+(k===1?' scan':' scans'));
 const npages=k=>t(k+' 页',k+(k===1?' page':' pages'));
 const direction=i=>i?t('背面','Back'):t('正面','Front');
 const constraint=list=>list.length===1?'#'+list[0]:'#'+list[0]+'–'+list.at(-1);
 const rotation=code=>state.turn[code]||0;
 const mbytes=v=>v>=1e6?(v/1e6).toFixed(1)+' MB':Math.ceil(v/1000)+' KB';
 const ask=()=>!dirty||confirm(t('要换掉当前扫描件和配页记录吗？','Replace the current scans and decisions?'));
 function stopView(){
   rev++;view?.abort();view=null;
 }
 function close(){
   stopView();modal.close();$('content').replaceChildren();$('bottom').replaceChildren();
 }
 function fail(e){
   if(!modal.open){toast(error(e));return;}
   $('error').textContent=error(e);$('error').hidden=false;$('error').scrollIntoView({block:'nearest'});
 }
 function attempt(fn){try{fn();}catch(e){fail(e);}}
 function apply(fn){on('apply',()=>attempt(fn));}
 function show(name,content,bottom='',style=''){
   stopView();$('heading').textContent=name;$('content').innerHTML=content;$('bottom').innerHTML=bottom;
   $('error').hidden=true;modal.className=style;
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;$('close').focus({preventScroll:true});
 }
 function clearProgress(){
   task=null;progress.close();
 }
 function step(label,n=0,total=0){
   $('taskName').textContent=label;
   $('progressText').textContent=total?n+' / '+total:t('只在这台设备上处理','Processing on this device');
   if(total){$('bar').max=total;$('bar').value=n;}else $('bar').removeAttribute('value');
 }
 async function run(title,job,done){
   if(task)return;
   const controller=new AbortController();
   task=controller;step(title);progress.showModal();
   try{
     const result=await job(controller.signal);SheetPress.check(controller.signal);clearProgress();done(result);
   }catch(e){
     clearProgress();fail(controller.signal.aborted?Error('cancel'):e);
   }
 }
 function set(s,data,tag=''){
   const next=P.analyze(s);
   close();state=s;plan=next;pages=data;history=[];offsets=[0,0];rangeStart=0;
   patchNo=0;question='';example=tag;dirty=false;render();
 }
 function demo(tag){
   if(!ask())return;
   const stacks=SheetDemo.example(en(),tag).map(group=>group.map(F.sample));
   const [a,b]=stacks.map(x=>x.map(p=>p.id));
   const s=P.start(a,b.reverse());
   set(s,new Map(stacks.flat().map(p=>[p.id,p])),tag);
 }
 function trim(){
   const used=new Set(plan.all);
   for(const item of history)for(const p of item.state.sides)for(const id of Object.values(p.marks))used.add(id);
   for(const id of pages.keys())if(!used.has(id))pages.delete(id);
 }
 function commit(s,message=''){
   const next=P.analyze(s);
   history.push({state,dirty});if(history.length>32)history.shift();
   state=s;plan=next;dirty=!example;question='';
   close();trim();render();if(message)toast(message);
 }
 const mutate=op=>commit(P.change(state,op));
 function changeOrder(i){
   if(Object.keys(state.sides[i].pins).length&&!confirm(t('反转这摞会清除它的手动定位，继续吗？','Reversing this stack clears its anchors. Continue?')))return;
   mutate({key:'reverse',side:i});
 }
 function codeInfo(code){
   const p=pages.get(code);
   if(p.kind==='sample')return t('模拟扫描件','Sample scan');
   return (p.kind==='pdf'?t('原 PDF 第 '+p.at+' 页','PDF page '+p.at):t('图片','Image'))+' · '+h(p.file.name);
 }
 function thumb(code,extra=''){
   const p=pages.get(code),angle=rotation(code);
   const fit=angle%180?'width:133.33333%;height:75%;':'';
   return '<span class="paper '+extra+'"><img alt="" draggable="false" src="'+p.thumb+'" style="'+fit+'transform:translate(-50%,-50%) rotate('+angle+'deg)" loading="lazy"></span>';
 }
 function badge(code){
   const p=pages.get(code);
   const label=state.omit.includes(code)?t('不导出','Omit'):
     near.near.has(code)?t('相似','Similar'):p.ink.sparse?t('少墨','Faint'):'';
   return label?'<span class="flag">'+label+'</span>':'';
 }
 function stripButtons(i,n,cap){
   if(n<=cap)return '';
   const start=offsets[i];
   return line(btn('prev'+i,icon('left',15),'arrow','aria-label="'+t('上几面','Previous')+'" '+enable(start>0))+
     '<small>'+(start+1)+'–'+Math.min(start+cap,n)+' / '+n+'</small>'+
     btn('next'+i,icon('right',15),'arrow','aria-label="'+t('下几面','Next')+'" '+enable(start+cap<n)),'row nav');
 }
 function pile(i){
   const chain=plan.sides[i],n=chain.order.length,cap=$('piles').clientWidth>=680?5:4;
   offsets[i]=Math.max(0,Math.min(offsets[i],Math.max(n-cap,0)));
   const show=chain.order.slice(offsets[i],offsets[i]+cap);
   const controls=btn('reverse'+i,t('反转顺序','Reverse order'),'link',enable(n>1))+
     btn('rotate'+i,t('转 180°','Turn 180°'),'link',enable(n>0))+
     btn('anchors'+i,t('对页码','Page numbers'),'soft',enable(n>0));
   const cards=show.map(c=>{
     const p=pages.get(c);
     const help=chain.page[c];
     const tooltip=c+' · '+t('可能在第 ','Possible sheets ')+help.join(', ');
     const pin=state.sides[i].pins[c]!==undefined;
     const folio=p.number!==null?'<b class="folio">'+t('页 ','p. ')+p.number+'</b>':'';
     return btn('',thumb(c)+badge(c)+line('<b>'+c+'</b>'+folio,'between legend')+
       '<span class="pos '+(pin?'pin':'')+'">'+(pin?icon('lock',12):'')+constraint(help)+'</span>',
       'scan'+(state.omit.includes(c)?' omitted':''),'data-scan="'+c+'" aria-label="'+h(tooltip)+'" title="'+h(tooltip)+'"');
   }).join('');
   return '<article class="pile pile'+i+'">'+line('<h3><span class="stackId">'+(i?'B':'A')+'</span>'+side(i)+' <small>· '+n+'</small></h3>'+line(controls,'row controls'),'between wrap pileTitle')+
     (cards?'<div class="scans" style="--n:'+show.length+'">'+cards+'</div>':note(t('这摞没有扫描件。','No scans in this stack.')))+stripButtons(i,n,cap)+'</article>';
 }
 function renderPiles(){
   $('sheetCount').innerHTML=countSheets(state.count)+icon('edit',14);
   $('pilesList').innerHTML=pile(0)+pile(1);
   for(const i of [0,1]){
     const cap=$('piles').clientWidth>=680?5:4;
     on('reverse'+i,()=>attempt(()=>changeOrder(i)));
     on('anchors'+i,()=>anchorPanel(i));
     on('rotate'+i,()=>attempt(()=>mutate({key:'rotatePile',side:i,value:180})));
     on('prev'+i,()=>{offsets[i]-=cap;renderPiles();});
     on('next'+i,()=>{offsets[i]+=cap;renderPiles();});
   }
   $('aside').innerHTML=plan.parked.length?line('<b>'+t('暂放一旁','Set aside')+'</b>'+
     plan.parked.map(c=>btn('',c+' '+t('恢复','Restore'),'soft','data-restore="'+c+'"')).join('')):'';
   many('restore',c=>attempt(()=>mutate({key:'restore',side:which(c),code:c})));
   many('scan',c=>inspect(c));
 }
 const which=c=>state.sides.findIndex(p=>p.order.includes(c)||Object.values(p.marks).includes(c));
 function output(){
   $('outCount').textContent=plan.ready?npages(plan.emitted):t('未就绪','Pending');
   const ids=plan.files,cap=8;
   if(!plan.ready){
     $('sequence').innerHTML=note(plan.gaps?
       t('先确认 '+plan.gaps+' 个缺面的位置。手里有原纸时，可以单独补扫，也可以注明原本空白。',
         'Check the originals and resolve '+plan.gaps+(plan.gaps===1?' missing side.':' missing sides.')+' Rescan or confirm a blank.'):
       t('请至少保留一面有内容的扫描件。','Keep at least one scanned side.'));
     return;
   }
   rangeStart=Math.max(0,Math.min(rangeStart,Math.max(0,ids.length-cap)));
   const list=ids.slice(rangeStart,rangeStart+cap);
   const start=rangeStart;
   const nav=ids.length<=cap?'':line(btn('earlier',icon('left',16),'arrow','aria-label="'+t('前几页','Earlier')+'" '+enable(start>0))+
     '<small>'+(start+1)+'–'+(start+list.length)+' / '+ids.length+'</small>'+
     btn('later',icon('right',16),'arrow','aria-label="'+t('后几页','Later')+'" '+enable(start+cap<ids.length)),'row nav');
   $('sequence').innerHTML='<div class="ordered">'+list.map(r=>btn('',r.out+' · '+(r.code||t('白','Blank'))+
     (r.code?thumb(r.code):'<span class="paper blankPage"></span>'),'printed','data-face="'+r.face+'"')).join('')+'</div>'+nav;
   many('face',k=>{
     const r=plan.records[+k-1];
     if(r.code)inspect(r.code);else slot(r.side,r.sheet);
   });
   on('earlier',()=>{rangeStart-=cap;output();});on('later',()=>{rangeStart+=cap;output();});
 }
 function textWays(num){
   if(num===1n)return t('位置唯一','One layout');
   if(num>999999n)return t('超过 99 万种','Over 999k layouts');
   return String(num)+t(' 种配法',' layouts');
 }
 function table(){
   const old=$('slots').scrollTop;
   $('ways').textContent=textWays(plan.ways);
   $('ways').classList.toggle('caution',!plan.ready);
   $('explain').textContent=plan.ready?
     t('点编号看原件。按每张纸的正面、背面依次导出。','Open a code to check a scan. Export follows each front with its back.'):
     t('点虚线格补扫、标明空白或指定扫描件。纸张编号从 1 开始。','Tap a dashed cell to add a rescan, mark a blank or anchor a scan. Sheets start at 1.');
   const label=(i,k)=>{
     const s=plan.sides[i].slots[k-1],id=s.ids[0];
     let name,mode='';
     if(s.kind==='skip'||s.kind==='blank'){
       name=s.kind==='skip'?t('略过','Skip'):t('补白','Blank');mode='marked';
     }else if(s.empty){
       name=s.kind==='gap'?t('缺面','Missing'):t('选位置','Resolve');mode='pending';
     }else{
       name=(s.kind==='pin'?icon('lock',12):'')+id;
       if(state.omit.includes(id)){name+='<small>'+t('略','Skip')+'</small>';mode='marked';}
       else if(s.kind==='patch')mode='patch';
     }
     return btn('',name,'cell '+mode,'data-cell="'+i+'-'+k+'" aria-label="'+title(i,k)+' · '+(s.empty?(s.mark||t('待确认','Unresolved')):id)+'"');
   };
   $('slots').innerHTML='<div class="slotGrid"><span>#</span><span>'+direction(0)+'</span><span>'+direction(1)+'</span>'+
     span(plan.n).map(k=>'<strong>'+k+'</strong>'+label(0,k)+label(1,k)).join('')+'</div>';
   many('cell',key=>{
     const [i,k]=key.split('-').map(Number),s=plan.sides[i].slots[k-1];
     if(!s.empty)inspect(s.ids[0]);else slot(i,k);
   });
   $('slots').scrollTop=old;
   $('export').disabled=!plan.ready;
   $('why').textContent=plan.ready?
     t('PDF 附带独立的页序表下载。','A separate CSV maps output pages to scans.'):
     plan.gaps?t('还有 '+plan.gaps+' 面待确认。','Resolve '+plan.gaps+(plan.gaps===1?' missing side first.':' missing sides first.')):error(Error('incomplete'));
 }
 function flagRows(){
   const list=[];
   const pagesUsed=state.sides.flatMap(s=>P.active(s).concat(Object.values(s.marks).filter(P.id)));
   const expected=new Map(plan.records.filter(r=>r.code).map(r=>[r.code,r.face]));
   for(const {a,b} of near.results)list.push({key:b,text:t(a+' 和 '+b+' 图像相似，点开对比。',a+' and '+b+' look alike. Compare them.')});
   for(const c of pagesUsed){
     const p=pages.get(c);
     if(p.ink.sparse)list.push({key:c,text:c+t(' 印迹很少，检查浅色笔迹。',' has few marks. Check for faint writing.')});
     if(p.number!==null&&expected.has(c)&&expected.get(c)!==p.number){
       list.push({key:c,text:t(c+' 疑似页码 '+p.number+'，当前排在第 '+expected.get(c)+' 面。',c+' may say '+p.number+' and sits at face '+expected.get(c)+'.')});
     }
   }
   return list;
 }
 function warnings(){
   const rows=flagRows();
   const item=r=>btn('',r.text+icon('right',14),'flagRow','data-warn="'+r.key+'"');
   const prompts=[];
   if(!example)for(const i of [0,1]){
     const sec=plan.sides[i];
     const candidate=S.proposal(sec.order.map(id=>pages.get(id)),i,plan.n);
     if(!candidate||Object.keys(state.sides[i].pins).length)continue;
     const changed=candidate.reverse||sec.ways>1n;
     if(changed)prompts.push(btn('',side(i)+' · '+(candidate.reverse?t('可能倒序，核对页码','Reversed? Check numbers'):t('用页码缩小范围','Check page numbers'))+icon('right',14),'flagRow suggest','data-hint="'+i+'"'));
   }
   $('flags').innerHTML=prompts.join('')+rows.slice(0,2).map(item).join('')+
     (rows.length>2?'<details><summary>'+t('还有 ','More · ')+(rows.length-2)+'</summary>'+rows.slice(2).map(item).join('')+'</details>':'');
   many('warn',c=>inspect(c));
   many('hint',i=>anchorPanel(+i));
 }
 function challenge(){
   const box=$('challenge');
   const wrong=example==='extra'&&!plan.parked.length&&near.results.length;
   const missing=example&&plan.gaps===1&&plan.sides[1].gaps===1&&plan.n===4&&
     plan.sides[1].order.map(c=>pages.get(c).number).join(',')==='2,6,8'&&plan.sides[1].slots[1].empty;
   const done=example&&plan.ready&&plan.emitted===8&&plan.files.every(r=>r.code&&r.face===pages.get(r.code).number&&!r.rotation);
   box.hidden=!(missing||done||wrong);
   if(box.hidden){box.replaceChildren();return;}
   box.classList.toggle('solved',!!done);
   if(wrong){
     box.innerHTML='<h2>'+t('八张扫描件，怎么还少一页？','Eight scans. A missing page?')+'</h2>'+
       note(t('两张背面都写着 6。试试对比 B2 和 B3，再把多扫的一面暂放一旁。',
       'Two backs say 6. Compare B2 and B3, then set the extra one aside.'))+
       btn('compareScans',t('对比 B2 和 B3','Compare B2 and B3'),'soft');
     on('compareScans',()=>inspect('B3'));return;
   }
   if(done){
     box.innerHTML='<h2>'+icon('check',19)+t('八面已排齐','All eight faces in order')+'</h2>'+
       note(t('沿页序从 1 看到 8，再导出示例 PDF 核对。','Check faces 1–8 below, then export the sample PDF.'))+
       btn('another',t('再试一次漏扫和重复','Try a duplicated scan'),'link');
     on('another',()=>demo('extra'));return;
   }
   box.innerHTML='<h2>'+t('4 张纸，漏扫了哪一面？','Four sheets. Which face is missing?')+'</h2>'+
     note(t('每张纸正反都写了内容。按页脚编号 1–8 找一找。','Both sides have work. Look for the printed numbers 1–8.'))+
     line([2,4,6,8].map(n=>btn('guess'+n,n,'','aria-pressed="'+(question===n)+'"')).join(''),'row choices')+
     (question===4?note(t('正是第 4 面。现在补回第二张纸的背面。','Exactly. Face 4 is the back of sheet 2.'),'result')+
       btn('recover',t('补扫第 4 面','Rescan face 4'),'primary full'):
       question?note(t('这面还在。看下面那摞的三个页脚。','That one is present. Check the three footers in B.'),'result'):'');
   for(const n of [2,4,6,8])on('guess'+n,()=>{question=n;challenge();$('guess'+n).focus({preventScroll:true});});
   on('recover',()=>attempt(()=>samplePatch(1,2)));
 }
 function render(){
   near=S.similar(plan.all.filter(c=>!plan.parked.includes(c)).map(c=>pages.get(c)));
   $('exampleTag').hidden=!example;$('undo').disabled=!history.length;
   renderPiles();table();warnings();output();challenge();
   $('work').dataset.ready='yes';
 }
 function slotsDialog(){
   show(t('清点原纸','Count the original sheets'),
     field(t('纸张数，一张有正反两面','Physical sheets, each with two sides'),number('total',state.count))+
     note(t('两摞都漏掉同一张时，单看扫描件数量发现不了。以手里的纸为准。减少张数前，先把重扫的页面暂放一旁。',
       'If both scans missed the same sheet, their counts will still agree. Count the paper. Set extra scans aside before reducing the count.')),act(t('应用','Apply')));
   apply(()=>mutate({key:'count',value:+$('total').value}));
 }
 function slot(i,k){
   const s=plan.sides[i].slots[k-1];
   const reserved=s.kind==='patch'||!!s.mark;
   const opts=s.ids.map(c=>btn('',thumb(c)+'<b>'+c+'</b>','choiceScan','data-here="'+c+'"'));
   const patch=example?btn('simPatch',t('补入示例第 '+(2*k+i-1)+' 面','Add sample face '+(2*k+i-1)),'primary full'):
     field(t('补扫一面，图片或单页 PDF','Rescan with one image or a one-page PDF'),file('patchFile',false))+
     btn('insert',t('补到这个位置','Insert rescan here'),'primary full');
   show(title(i,k),reserved?
     note(s.kind==='skip'?t('已按原纸确认空白，这一面不导出。','Blank confirmed. This side is omitted.'):
       s.kind==='blank'?t('将在此处插入一面空白。','An empty page will be inserted here.'):t('这里已有补扫件。','There is a rescan here.'),'note'):
     (opts.length?note(t('如果下面有属于这张纸的扫描件，点它定位。','If a scan below belongs here, tap it to anchor it.'))+
       '<div class="pickScans">'+opts.join('')+'</div>':'')+
     '<div class="box">'+patch+'</div>'+
     '<h3>'+t('原件这一面确实空白？','Confirmed blank on the original?')+'</h3>'+
     note(t('先核实原纸。固定模板可能要求保留该面。','Check the paper. A fixed template may require the blank.'))+
     line(btn('white',t('保留空白页','Insert blank'),'soft grow')+btn('skip',t('确认空白，略过','Omit blank'),'soft grow')),
     reserved?act(t('清除这个决定','Clear this decision')):'');
   const setMark=value=>mutate({key:'mark',side:i,sheet:k,value});
   many('here',c=>attempt(()=>mutate({key:'pin',side:i,sheet:k,code:c})),modal);
   on('simPatch',()=>attempt(()=>samplePatch(i,k)));
   on('insert',()=>attempt(()=>insert(i,k)));
   on('white',()=>attempt(()=>setMark('blank')));on('skip',()=>attempt(()=>setMark('skip')));
   if(reserved)apply(()=>setMark(null));
 }
 function attach(i,k,p){
   const code='R'+(patchNo+1);
   const next=P.change(state,{key:'mark',side:i,sheet:k,value:code});
   pages.set(code,{...p,id:code});patchNo++;commit(next);
 }
 function samplePatch(i,k){guard(example,'setup');attach(i,k,F.sample(SheetDemo.source(2*k+i-1,en())));}
 function insert(i,k){
   const files=Array.from($('patchFile').files);guard(files.length===1,'single');
   const used=new Set(Array.from(pages.values()).map(v=>v.file).filter(Boolean));
   F.validate([...used,files[0]]);
   run(t('核对补扫件','Checking rescan'),async signal=>{
     const a=await F.read(files,{limit:1,signal}).catch(e=>{if(e.reason==='source')guard(false,'single');throw e;});
     guard(a.length===1,'single');return a[0];
   },p=>attach(i,k,p));
 }
 function anchorPanel(i){
   const ids=plan.sides[i].order;
   const list=ids.map(c=>pages.get(c)),pins=state.sides[i].pins;
   const current=ids.map(c=>pins[c]??'?');
   const hint=S.proposal(list,i,state.count);
   const sheetsText=list=>list.map(x=>x??'?').join(' ');
   let suggested;
   if(hint)try{
     const ordered=hint.reverse?P.change(state,{key:'reverse',side:i}):state;
     suggested=P.change(ordered,{key:'pinList',side:i,entries:hint.entries});
   }catch{/* Keep contradictions visible. Never bypass a prior decision. */}
   const advice=suggested?'<div class="box">'+
     note(t('从 '+hint.known+' 个页码提示推得，按第 1 面起算。请先看原件。',
       'Based on '+hint.known+' hints and numbering from face 1. Check your paper first.'))+
     '<p class="tokens">'+h(sheetsText(hint.entries))+'</p>'+
     btn('autoPins',(hint.reverse?t('反转顺序并','Reverse and '):'')+t('按以上纸号定位','Apply sheet numbers'),'soft')+'</div>':'';
   const rows=list.map(p=>btn('','<span class="miniCode">'+p.id+'</span>'+
     '<span class="margin"><canvas data-edge="'+p.id+'"></canvas></span>'+
     '<b>'+(p.number??'—')+'</b>','marginRow','data-look="'+p.id+'"')).join('');
   show(side(i)+' · '+t('按页码定位','Match page numbers'),
     note(t('按当前显示顺序查看页边。右侧是 PDF 文字层或示例里的页码提示，会认错。图片和纯扫描件请自行看图填写。',
       'Review the margins in display order. Hints come from PDF text or the example and can be wrong. For photos and image scans read the numbers yourself.'))+
     line(btn('foot',t('页脚','Footers'),'soft','aria-pressed="true"')+btn('head',t('页眉','Headers'),'soft','aria-pressed="false"')+
       select('crop',[['all',t('整行','Full width')],['left',t('放大左侧','Zoom left')],['center',t('放大中间','Zoom center')],['right',t('放大右侧','Zoom right')]],innerWidth<550?'center':'all'),'row wrap edgeTools')+
     '<div class="margins">'+rows+'</div>'+
     advice+
     field(t('手动定位方式','Enter numbers as'),select('pinType',[['sheet',t('纸号，每张纸有正反两面','Sheet numbers, one per scan')],['face',t('面号，正面奇数、背面偶数','Face numbers, odds then evens')]],'sheet'))+
     field(t('按当前顺序，每面填一个数字或 ?','In display order, one number or ? per scan'),
       '<textarea id="pins" spellcheck="false" rows="2" maxlength="2048">'+h(sheetsText(current))+'</textarea>')+
     note(t('用空格分隔，不清楚的填 ?。A1 或 B1 是原扫描编号。填写内容会替换这摞原有的定位。','Use spaces and ? for unknowns. A1 and B1 identify the original scans. Applying replaces this stack’s anchors.')),
     btn('clearPins',t('清除这摞定位','Clear anchors'),'link')+act(t('应用手动定位','Apply entries')),'wide');
   on('autoPins',()=>commit(suggested));on('clearPins',()=>attempt(()=>mutate({key:'unpin',side:i})));
   on('pinType',()=>{
     const from=$('pinType').value==='sheet'?'face':'sheet';
     try{
       const entries=P.anchors($('pins').value,i,state.count,from);
       $('pins').value=sheetsText(entries.map(k=>k===null?null:from==='sheet'?2*k+i-1:k));
       $('error').hidden=true;
     }catch(e){$('pinType').value=from;fail(e);}
   },'change');
   apply(()=>{
     const entries=P.anchors($('pins').value,i,state.count,$('pinType').value);
     mutate({key:'pinList',side:i,entries});
   });
   many('look',code=>inspect(code),modal);
   let serial=0;
   async function margins(foot){
     const local=++serial,id=rev,crop=$('crop').value;
     $('foot').setAttribute('aria-pressed',String(foot));$('head').setAttribute('aria-pressed',String(!foot));
     for(const dest of modal.querySelectorAll('[data-edge]')){
       const code=dest.dataset.edge,can=await F.thumbnail(pages.get(code),rotation(code),520);
       if(id!==rev||local!==serial){F.free(can);return;}
       const h=Math.ceil(can.height*.145),width=crop==='all'?can.width:Math.ceil(can.width*.365);
       const x=crop==='center'?Math.floor((can.width-width)/2):crop==='right'?can.width-width:0;
       dest.width=width;dest.height=h;
       dest.getContext('2d').drawImage(can,x,foot?can.height-h:0,width,h,0,0,width,h);
       F.free(can);
     }
   }
   on('foot',()=>margins(true).catch(fail));on('head',()=>margins(false).catch(fail));margins(true).catch(fail);
   on('crop',()=>margins($('foot').getAttribute('aria-pressed')==='true').catch(fail),'change');
 }
 function inspect(code){
   const i=which(code),sideState=state.sides[i],list=plan.sides[i].order;
   const p=pages.get(code),index=list.indexOf(code),patch=index<0;
   const matched=plan.sides[i].page[code];
   let other=near.near.get(code);
   const pinned=sideState.pins[code];
   const skipped=state.omit.includes(code);
   const head=matched.length===1?title(i,matched[0]):side(i)+' · '+constraint(matched);
   let first,final;
   if(!patch){
     const copy=structuredClone(state);delete copy.sides[i].pins[code];
     const choices=P.analyze(copy).sides[i].page[code];
     first=field(t('属于哪张纸','Which sheet?'),select('pinned',[['',t('随顺序推算','Use order')],...choices.map(k=>[k,'#'+k])],pinned??''));
     final=field(t('排在这摞第几位','Stack position'),number('position',index+1,list.length));
   }
   const controls=btn('turnLeft',t('左转','Left')+' 90°','link')+btn('turnRight',t('右转','Right')+' 90°','link')+
     btn('zoom',t('放大','Zoom'),'soft','aria-pressed="false"');
   const image=c=>'<section><div class="between"><b>'+c+'</b><small>'+t('疑似页码 ','Hint ')+(pages.get(c).number??'—')+'</small></div>'+
     '<div class="zoomBox" id="view'+c+'">'+thumb(c)+'</div></section>';
   const peers=plan.all.filter(c=>c!==code&&!plan.parked.includes(c));
   const selector=peers.length?line('<label for="versus">'+t('和哪一面比较','Compare with')+'</label>'+
     select('versus',[['',t('只看 '+code,code+' only')],...peers.map(c=>[c,c+(pages.get(c).number!==null?' · '+t('疑似页码 ','Hint ')+pages.get(c).number:'')])],other||'')+
     btn('markDiff',t('看差异','Differences'),'soft','aria-pressed="false" hidden'),'choosePeer'):'';
   show(code+' · '+head,
     '<p id="compareNote" class="note" hidden></p><div id="review" class="reviewPics"></div>'+
     '<div id="diffPreview" hidden><div id="diffCanvas" class="zoomBox"></div><p class="hint" id="diffInfo" aria-live="polite"></p></div>'+
     line(controls,'row wrap inspectActions')+selector+note(codeInfo(code))+
     (!patch?line(first+final,'two')+
       note(t('移动扫描件会清除它原有的定位。若要调到另一张纸，请检查顺序和其他已定位的页面。','Moving a scan clears its anchor. Check stack order and existing anchors if the desired sheet is unavailable.')):'')+
     (patch?'':check('suppress',t('此面已核实为空白，占位但不导出','Verified blank. Keep its position but omit it from the PDF.'),skipped)),
     btn('park',patch?t('移除补扫','Remove rescan'):t('暂放一旁','Set aside'),'link danger')+act(t('应用','Apply')),other?'wide review':'review');
   const id=rev;
   const controller=new AbortController();view=controller;
   let turn=0,serial=0,zoomed=false,highlight=false,hotspot=null;
   const cache=new Map();
   function zoom(yes){
     zoomed=yes;
     $('zoom').setAttribute('aria-pressed',String(yes));$('zoom').textContent=yes?t('适合页面','Fit'):t('放大','Zoom');
     modal.querySelectorAll('.zoomBox').forEach(el=>el.classList.toggle('zoomIn',yes));
     if(yes)modal.scrollTop=0;
     if(yes&&highlight&&hotspot){
       const el=$('diffCanvas');
       el.scrollTo(hotspot.x-el.clientWidth/2,hotspot.y-el.clientHeight/2);
     }
   }
   function overlay(yes){
     highlight=yes;$('diffPreview').hidden=!yes;$('review').hidden=yes;
     if($('markDiff')){
       $('markDiff').setAttribute('aria-pressed',String(yes));
       $('markDiff').textContent=yes?t('回到原图','Originals'):t('看差异','Differences');
     }
     $('compareNote').hidden=!!yes||!other||other!==near.near.get(code);
     modal.scrollTop=0;
     if(!yes){zoom(false);return;}
     const a=$('view'+code).querySelector('canvas'),b=$('view'+other).querySelector('canvas');
     const c=document.createElement('canvas');c.width=a.width;c.height=a.height;
     const ctx=c.getContext('2d',{willReadFrequently:true}),w=c.width,h=c.height;
     ctx.drawImage(b,0,0,w,h);
     const diff=S.changes(a.getContext('2d').getImageData(0,0,w,h),ctx.getImageData(0,0,w,h));
     ctx.putImageData(new ImageData(diff.data,w,h),0,0);hotspot=diff.hotspot;
     $('diffCanvas').replaceChildren(c);
     $('diffInfo').textContent=code+' ↔ '+other+' · '+(diff.marked?
       t('红色表示两张预览的像素不同。偏移和噪点也会标红。点放大看差异集中的位置。',
         'Red marks preview differences. A shift or noise can also cause them. Zoom to the densest area.'):
       t('两张预览没有明显差异。浅色和细小笔迹可能看不出来，请核实原纸。','No strong preview differences. Fine or faint writing can be missed. Check the paper.'));
     zoom(false);
   }
   async function draw(){
     const n=++serial,srcs=other?[code,other]:[code];
     if(highlight)overlay(false);
     if($('markDiff'))$('markDiff').disabled=true;
     try{
       for(const c of srcs){
         const item=pages.get(c);
         if(!cache.has(c))cache.set(c,F.source(item,1650,controller.signal));
         const original=await cache.get(c);
         if(id!==rev||serial!==n)return;
         const a=(rotation(c)+(c===code?turn:0)+360)%360;
         $('view'+c).replaceChildren(F.rotated(original,a));
       }
       if($('markDiff'))$('markDiff').disabled=false;
     }catch(e){if(id===rev&&serial===n)fail(e);}
   }
   function pair(){
     for(const c of cache.keys())if(c!==code&&c!==other)cache.delete(c);
     $('review').classList.toggle('twoPics',!!other);
     $('review').innerHTML=image(code)+(other?image(other):'');
     modal.classList.toggle('wide',!!other);

     $('compareNote').textContent=t('两面看起来相似。用「看差异」找细小笔迹，再核实是否多扫。','These scans look similar. Check Differences for small marks before setting one aside.');
     if($('markDiff'))$('markDiff').hidden=!other;
     overlay(false);draw();
   }
   const rotateBy=v=>{turn=(turn+v+360)%360;draw();};
   on('turnLeft',()=>rotateBy(-90));on('turnRight',()=>rotateBy(90));
   on('zoom',()=>zoom(!zoomed));
   on('versus',()=>{other=$('versus').value;pair();},'change');
   on('markDiff',()=>attempt(()=>overlay(!highlight)));
   if(!patch)on('position',()=>{$('pinned').disabled=+$('position').value!==index+1;},'input');
   on('park',()=>attempt(()=>{
     if(!confirm(patch?t('移除补扫并重新打开这个位置？','Remove the replacement and reopen its position?'):
       t('这份扫描件不再参与配页，在暂放区仍能恢复。继续吗？','Set this scan aside? It will no longer occupy a position. You can restore it.')))return;
     if(patch)mutate({key:'mark',sheet:matched[0],value:null,side:i});
     else mutate({key:'park',side:i,code});
   }));
   apply(()=>{
     let s=state;
     if(turn)s=P.change(s,{key:'rotate',code,value:turn});
     if(!patch){
       if($('suppress').checked!==skipped)s=P.change(s,{key:'omit',code});
       const j=P.int(+$('position').value,1,list.length,'noMove')-1;
       if(j!==index)s=P.change(s,{key:'shift',side:i,code,index:j});
       else{
         const k=$('pinned').value?+$('pinned').value:null;
         if((pinned??null)!==k)s=P.change(s,{key:'pin',side:i,code,sheet:k});
       }
     }
     if(s===state)close();else commit(s);
   });
   pair();
 }
 function file(id,multi=true){
   return '<input type="file" id="'+id+'" '+(multi?'multiple':'')+' accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp">';
 }
 function opening(){
   show(t('导入扫描件','Open scans'),
     field(t('怎么扫的','How did you scan?'),select('mode',[
       ['two',t('正面和背面分开扫','Separate front and back stacks')],
       ['split',t('一份文件，全部正面后接全部背面','One stack, all fronts then all backs')],
       ['paired',t('已经按正反交错，想逐张检查','Already interleaved, review each pair')]
     ],'two'))+
     '<div id="firstFiles">'+field('<span id="aLabel">'+t('A · 正面','A · Fronts')+'</span>',file('aFiles'))+'<small id="aFirst"></small></div>'+
     '<div id="singleBlank">'+check('allBlank',t('只有正面，已确认原纸背面全部空白并略过','Fronts only. I checked every back and want to omit all of them.'))+'</div>'+
     '<div id="secondFiles">'+field(t('B · 背面','B · Backs'),file('bFiles'))+'<small id="bFirst"></small></div>'+
     '<div id="splitFiles" hidden>'+field(t('文件中实际扫到的正面数量','Number of front scans in this file'),number('cut',''))+'</div>'+
     '<div id="backSettings">'+check('reverse',t('背面最先扫的是最后一张纸，反转背面顺序','Backs were scanned last sheet first. Reverse their order.'),true)+
       check('turn',t('所有背面都倒立，转 180°','Every back is upside down. Turn all backs 180°.'))+'</div>'+
     field(t('实际纸张数，留空先用扫描件较多的一摞','Physical sheet count, blank uses the larger stack'),number('physical',''))+
     note(t('支持普通 PDF 和静态 JPEG、PNG、WebP。按所选文件顺序读取，先看文件列表。建议清点原纸，最多 120 张，单份 PDF 55 MiB，图片 30 MiB，合计 90 MiB。',
       'Plain PDFs and still JPEG, PNG or WebP images. Files follow selection order. Check the list and count the originals. Up to 120 sheets, 55 MiB per PDF, 30 MiB per image, 90 MiB total.'))+
     note(t('不上传。签名、加密、表单和带批注的 PDF 不适合此流程。','Local processing. Signed, encrypted, annotated or form PDFs are unsupported.')),
     act(t('查看并配页','Review scans')),'wide');
   function layout(){
     const mode=$('mode').value,single=mode==='two'&&$('allBlank').checked;
     $('singleBlank').hidden=mode!=='two';$('secondFiles').hidden=mode!=='two'||single;
     $('splitFiles').hidden=mode!=='split';
     $('backSettings').hidden=single;
     $('reverse').parentElement.hidden=mode==='paired';
     $('aLabel').textContent=mode==='two'?t('A · 正面','A · Fronts'):t('扫描文件','Scanned files');
   }
   function list(k){
     const text=Array.from($(k+'Files').files).map((f,i)=>(i+1)+'. '+f.name).join('  ·  ');
     $(k+'First').textContent=text;
   }
   for(const k of ['a','b'])on(k+'Files',()=>list(k),'change');
   on('mode',layout,'change');on('allBlank',layout,'change');layout();
   apply(()=>{
     const mode=$('mode').value,single=mode==='two'&&$('allBlank').checked;
     const a=Array.from($('aFiles').files),b=mode==='two'&&!single?Array.from($('bFiles').files):[];
     const cut=+$('cut').value,physical=$('physical').value,qty=physical?P.int(+physical,1,120,'count'):0;
     const reverse=mode!=='paired'&&$('reverse').checked,flip=$('turn').checked;
     guard(a.length&&(mode!=='two'||b.length||single),'both');
     if(mode==='split')P.int(cut,1,120,'cut');
     F.validate([...a,...b]);
     if(!ask())return;
     const msg=t('读取原件','Reading scans');
     run(msg,async signal=>{
       const read=files=>F.read(files,{signal,limit:240,tick:(k,n,i,m)=>step(msg+' · '+k+'/'+n,i,m)});
       let A=await read(a),B=b.length?await read(b):[];
       if(mode==='split'){guard(cut<A.length,'cut');B=A.slice(cut);A=A.slice(0,cut);}
       if(mode==='paired'){B=A.filter((p,i)=>i%2);A=A.filter((p,i)=>!(i%2));}
       guard(A.length<=120&&B.length<=120,'source');
       const items=new Map();
       const codes=(arr,prefix)=>arr.map((p,i)=>{p.id=prefix+(i+1);items.set(p.id,p);return p.id;});
       const left=codes(A,'A'),right=codes(B,'B');
       if(reverse)right.reverse();
       let s=P.start(left,right,qty||Math.max(A.length,B.length));
       if(flip)s=P.change(s,{key:'rotatePile',side:1,value:180});
       if(single)for(let k=1;k<=s.count;k++)s.sides[1].marks[k]='skip';
       return {s,items};
     },({s,items})=>{set(s,items);dirty=true;});
   });
 }
 function submit(){
   if(!plan.ready){toast(error(Error('incomplete')));return;}
   const flags=flagRows();
   const lines=[
     [t('原纸','Sheets'),plan.n],[t('扫描件暂放一旁','Set aside'),plan.parked.length],
     [t('注明略过','Omitted sides'),plan.skipped.length],[t('补入空白','Inserted blanks'),plan.blanks.length],
     [t('补扫件','Rescans'),plan.files.filter(r=>r.kind==='patch').length],[t('PDF 页数','PDF pages'),plan.emitted]
   ].map(([k,v])=>line('<span>'+k+'</span><b>'+v+'</b>','between checkItem')).join('');
   const images=plan.real.some(r=>pages.get(r.code).kind!=='pdf');
   show(t('最后核对','Final check'),
     (example?note(t('导出的是模拟作业。','This export contains the sample pages.'),'note'):'')+
     '<div>'+lines+'</div>'+
     (plan.skipped.length?note(t('略过的原纸面号 · ','Omitted face numbers · ')+plan.skipped.map(r=>r.face).join(', ')):'')+
     (flags.length?note(t('有 '+flags.length+' 处提示。请逐一检查相似页、印迹少或页码不一致的页面。',
       flags.length+(flags.length===1?' item needs review.':' items need review.')+' Check similar or faint scans and numbering conflicts.'),'error'):'')+
     note(t('仅重排普通页面。链接、书签和交互功能不保留，可能仍含不可见信息。请保留原件。',
       'Only ordinary pages are copied. Links, bookmarks and interactivity are lost. Hidden data may remain. Keep your originals.'))+
     (images?note(t('图片和示例会在白底重编码为 JPEG。图片长边最多 3300 像素，按原比例放到约 297 mm 长边。',
       'Images and samples are re-encoded on white as JPEG. Photos use up to 3300 px on the long side and keep their aspect ratio at about 297 mm.')):'')+
     check('confirm',t('已核实纸张数、页序、方向以及留白和略过的页面。','I checked the sheet count, order, orientation, blanks and omissions.')),
     btn('goBack',t('再看看','Back'),'soft')+act(t('生成并复查','Build and verify')));
   on('goBack',close);
   apply(()=>{
     guard($('confirm').checked,'accept');
     run(t('准备 PDF 组件','Preparing PDF tools'),async signal=>{
       await F.ready(signal);step(t('正在组装','Building pages'));
       const out=await SheetPress.compose(state,pages,{signal,paint:F.paint,tick:(n,total)=>step(t('正在组装','Building pages'),n,total)});
       step(t('重新打开并逐页检查','Reopening and checking pages'));
       const audit=await F.verify(out,pages,{signal,tick:(n,total)=>step(t('逐页复查','Checking pages'),n,total)});
       return {out,audit};
     },({out,audit})=>{
       const base='CampusKit-duplex'+(example?'-sample':'');
       show(t('已复查，等待保存','Verified and ready to save'),
         note(npages(audit.checked)+' · '+mbytes(out.data.length),'note')+
         note(t('已重新打开生成的 PDF，逐页核对尺寸和缩略图。无法据此判断纸上是否还有未扫的内容。下载后请放大查看笔迹。',
           'The PDF reopened with the expected size and thumbnail checks for each page. Check the saved file at full size. This cannot detect work left on paper.'))+
         note(t('页序表用 A、B、R 区分正面、背面和补扫件，列出选入顺序和原文件页码。不含文件名或识别文字。','The CSV identifies fronts, backs and rescans with A, B and R, plus selection order and original page. File names and detected text are excluded.')),
         btn('csv',t('保存页序 CSV','Page map CSV'),'soft grow')+btn('pdf',t('保存 PDF','Save PDF'),'primary grow'));
       on('csv',()=>download(base+'.csv','\ufeff'+P.manifest(state,pages),'text/csv;charset=utf-8'));
       on('pdf',()=>{download(base+'.pdf',out.data,'application/pdf');dirty=false;});
     });
   });
 }
 function help(){
   show(t('双面扫描怎样配页','How to match a stack'),
     '<h3>'+t('先数纸，再看顺序','Count sheets, then check order')+'</h3>'+
     note(t('一张纸有正反两面。导入时可以选两摞、先全部正面后全部背面的一份文件，或已经交错的 PDF。正反两摞都少了一张时，程序无法单凭数量发现，请按原纸张数填。',
       'A physical sheet has two sides. Choose separate stacks, all fronts then all backs, or a document already interleaved. Matching stack sizes do not rule out missing sheets. Count the original paper.'))+
     note(t('A 和 B 后面是原始扫描次序，R 是补扫。反转顺序会倒排整摞，转 180° 只改变朝向。# 后是可能属于的纸张序号范围。点缩略图可以放大、移动或旋转一面。',
       'A and B keep source scan numbers. R means rescan. Reverse changes stack order. Turn changes orientation. A # range shows possible sheet numbers. Open any scan to zoom, move or rotate.'))+
     '<h3>'+t('只定位能确认的扫描件','Anchor what you know')+'</h3>'+
     note(t('漏扫后，程序保留两摞各自的先后顺序，列出满足已知位置的配法。点「对页码」看每面页眉或页脚，知道它在第几张纸上就写入纸号，其余填 ?。页码提示只看 PDF 文字层，不能识别手写内容。',
       'The layout count assumes both stacks are already in order. Open Page numbers for a margin strip. Enter known sheet numbers and ? elsewhere. Hints only use existing PDF text. They cannot read handwriting.'))+
     note(t('点虚线格补入一张照片或一页 PDF。只有核实原面确实空白时，才选择补白或略过。略过某面会改变导出页码。已扫到的空白背面可在缩略图里标为不导出，它仍占原位置。',
       'Tap a dashed position to add a photo or a single PDF page. Only insert or omit a blank after checking the original. Omitting a page shifts output numbers. An omitted scan still occupies its position.'))+
     note(t('在放大页挑选另一面，可以对比原图或查看标红的预览差异。两张图按边缘拉齐，扫描偏斜和噪点也可能标红。',
       'Select another scan to compare two previews. Differences appear in red. The overlay fits the two page edges. Skew and noise also show up.'))+
     note(t('同一面扫了两次？把多扫的一份暂放一旁，它就不再占位置。相似页面和浅色笔迹只会提示，请自行判断。最近 32 次操作可撤销。',
       'Scanned the same side twice? Set one aside to free a position. Similarity and sparse-ink warnings require human review. Undo covers the last 32 edits.'))+
     '<h3>'+t('复核 PDF','Check the PDF')+'</h3>'+
     note(t('配法唯一只说明位置没有歧义。按实际作业要求检查空白和内容。最多 120 张纸、264 面原件、140 MiB 输出。只在本页处理，关闭即清空。','One layout only means positions are unambiguous. Check the assignment requirements and every page. Up to 120 sheets, 264 scans and 140 MiB of output. Changes stay in this tab.'))+
     '<a href="'+h(Kit.toolLink('spread',en()))+'" target="_blank" rel="noopener">'+t('课本左右两页扫在同一面？打开分开读 ↗','Two book pages on one scan? Open Spread Reader ↗')+'</a>','', 'wide');
 }
 function examples(){
   show(t('试一摞模拟作业','Try a sample stack'),
     btn('missing',t('七面扫描件，找回漏扫的一面','Seven scans. Find the missing face.'),'soft full')+
     btn('extra',t('八面扫描件，找出重复的一面','Eight scans. Find the duplicate.'),'soft full')+
     btn('full',t('完整的四张纸，直接试合并','Four complete sheets. Try merging.'),'soft full')+
     note(t('均为自制单摆实验示例。','All samples use an illustrated pendulum lab.')));
   for(const k of ['missing','extra','full'])on(k,()=>demo(k));
 }
 function boot(){
   clearTimeout(loadTimer);$('loader').hidden=true;
   const status=document.documentElement.dataset.pdf;
   $('retry').hidden=status!=='failed';
   if(status==='loading'){
     loadTimer=setTimeout(()=>{
       $('loadNote').textContent=t('先试配页。正在为导入和导出加载 PDF 组件。','Try matching now. PDF tools are loading for import and export.');
       $('loader').hidden=false;
     },2600);
   }else if(status==='failed'){
     $('loadNote').textContent=error(Error('lib'));$('loader').hidden=false;
   }
 }
 function undo(){
   if(!history.length)return;
   const old=history.pop();state=old.state;dirty=old.dirty;plan=P.analyze(state);question='';trim();render();
 }
 on('close',close);on('help',help);on('examples',examples);on('undo',undo);on('load',opening);on('export',submit);
 on('sheetCount',slotsDialog);on('retry',SheetBoot.start);
 on('language',()=>{
   SheetWords.toggle();
   if(example)for(const [code,p] of pages.entries())pages.set(code,F.sample({...p,en:en()}));
   boot();render();
 });
 on('cancel',()=>task?.abort());
 progress.oncancel=e=>{e.preventDefault();task?.abort();};
 modal.oncancel=e=>{e.preventDefault();close();};
 document.addEventListener('sheet-pdf',boot);
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
 let frame;
 window.addEventListener('resize',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>renderPiles());});
 boot();demo('missing');
})();
