'use strict';
(()=>{
 const {$,h}=Kit,{t,en}=LineWords,V=LineDraw,S=LineShape,D=LineData,F=LineFiles,B=LineMenus;
 const {btn,row,between,tag,note,state,enable,on,ready}=LineUI;
 const svgNS='http://www.w3.org/2000/svg';
 let s,reading=0,focus=-1,zoom=false,answer=-1,showCursor=false;
 const measure=S.browserMeasure();
 const fmt=n=>n.toLocaleString('en-US');
 const bit=(v,name)=>'<div><b>'+h(v)+'</b><span>'+h(name)+'</span></div>';
 const xy=()=>s.d.xs[reading];
 const number=y=>D.value(s.d,y);
 function build(doc){
   const {d,cfg}=doc;
   const m=S.model(d,cfg,measure);
   const svg=V.svg(d,m,en());
   return {...doc,m,cfg:m.cfg,svg};
 }
 function load(doc){
   const next=build(doc);
   s=next;reading=next.d.xs.length-1;
   focus=answer=-1;zoom=showCursor=false;
   if($('modal').open)$('modal').close();
   render();
 }
 function sample(id='air',keep=false){
   const ex=LineExamples[id](en());
   const d=D.parse(D.read(ex.raw));
   const {title,x,y,credit}=ex;
   const cfg=keep?{...s.cfg,title,x,y,credit}:{...S.defaults,title,x,y,credit,size:innerWidth<600?'narrow':'paper'};
   if(keep){
     s=build({d,cfg,source:id,notes:s.notes});render();
   }else load({d,cfg,source:id,notes:''});
 }
 function configure(changes,notes=s.notes,custom=false){
   const opts={...s.cfg,...changes};
   try{
     s=build({...s,cfg:opts,notes,custom:s.custom||custom});
     if($('modal').open)$('modal').close();
     render();
   }catch(e){toolbar();throw e;}
 }
 function toolbar(){
   for(const key of ['ink','zero','values'])$(key).checked=s.cfg[key];
   for(const size of ['paper','narrow','slide'])$(size).setAttribute('aria-pressed',String(size===s.cfg.size));
   $('facets').setAttribute('aria-pressed',String(s.cfg.facets));
   $('together').setAttribute('aria-pressed',String(!s.cfg.facets));
   $('zoom').textContent=zoom?t('适合页面','Fit'):t('放大查看','Enlarge');
   $('zoom').setAttribute('aria-pressed',String(zoom));
   $('graph').classList.toggle('zoom',zoom);
   $('graph').style.setProperty('--w',Math.max(720,s.m.w)+'px');
 }
 function cursor(){
   const m=s.m,x=xy();
   const el=$('graph').querySelector('svg');
   if(!el)return;
   el.querySelector('#guide')?.remove();
   if(!showCursor)return;
   const group=document.createElementNS(svgNS,'g');
   group.id='guide';group.setAttribute('aria-hidden','true');
   for(const p of m.frame){
     if(p.id&&!s.cfg.facets)break;
     const px=p.dx+m.left+(x-m.x0)/(m.x1-m.x0)*(m.right-m.left);
     const rule=document.createElementNS(svgNS,'line');
     for(const [k,v] of Object.entries({x1:px,x2:px,y1:p.top,y2:p.bottom,stroke:'#204b46','stroke-width':1.7,'stroke-dasharray':'5 5'}))rule.setAttribute(k,String(v));
     group.appendChild(rule);
   }
   el.appendChild(group);
 }
 function pin(){
   const graph=$('graph');
   for(const el of graph.querySelectorAll('[data-trace],[data-label]')){
     const id=Number(el.dataset.trace??el.dataset.label);
     el.classList.toggle('faint',focus!==-1&&focus!==id);
   }
   for(const el of $('rows').querySelectorAll('button'))el.setAttribute('aria-pressed',String(+el.dataset.id===focus));
   $('reset').disabled=focus===-1;
 }
 function highlight(id){
   focus=focus===id?-1:id;
   pin();
 }
 function values(){
   const d=s.d,x=xy();
   $('scrub').value=String(reading);
   const time=D.label(d,x);
   $('scrub').setAttribute('aria-valuetext',time);
   $('prev').disabled=reading===0;
   $('next').disabled=reading===d.xs.length-1;
   const head=s.cfg.x||d.xName;
   $('time').textContent=head+' · '+time;
   $('location').textContent=time;
   for(const g of d.series){
     const p=D.point(g,x);
     const el=$('v'+g.id);
     el.classList.toggle('gap',!!p&&p.y===null);
     el.textContent=!p?t('未列','Absent'):p.y===null?t('缺测','Missing'):number(p.y);
   }
   cursor();
 }
 function move(index){
   reading=Math.max(0,Math.min(index,s.d.xs.length-1));showCursor=true;values();
 }
 function series(){
   const {d,cfg}=s;
   const title=t('逐点读数','Read values');
   const rows=d.series.map(g=>btn('group'+g.id,V.key(g.id,cfg.ink)+'<span>'+h(g.name)+'</span><b id="v'+g.id+'"></b>',
     'series',state(focus===g.id)+' data-id="'+g.id+'"')).join('');
   $('valuesAt').innerHTML=between('<h2>'+title+'</h2><span id="location" class="tag"></span>')+
     row(rows,'seriesList')+between(note(t('点名称突出一条线','Select a name to trace it'))+btn('reset',t('看全部','Show all'),'link'));
   document.querySelector('.seriesList').id='rows';
   for(const g of d.series)on('group'+g.id,()=>highlight(g.id));
   on('reset',()=>{focus=-1;showCursor=false;pin();cursor();});
   $('scrub').max=String(d.xs.length-1);
   $('extent').innerHTML='<span>'+h(D.label(d,d.xs[0]))+'</span><span>'+h(D.label(d,d.xs.at(-1)))+'</span>';
   values();pin();
 }
 function quiz(){
   $('quiz').hidden=!s.source;
   if(!s.source)return;
   const air=s.source==='air';
   const names=s.d.series;
   const question=air?t('都收在 83，哪一站漏了两小时？','Both end at 83. Which missed two hours?'):
     t('93% 出现在最后一步吗？','Did the run reach 93% at the final step?');
   const options=air?[names[0].name,names[1].name]:[t('早停了','It stopped early'),t('是的','Yes')];
   const clue=air?t('看看 19 点和 20 点。','Check hours 19 and 20.'):t('留意 @ 后面的横坐标。','Look at the x after @.');
   const detail=air?t('定陵 19、20 点缺测，顺义是 57、70。23 点两站同为 83。','Dingling lacks hours 19 and 20. Shunyi reads 57 and 70. Both end at 83.'):
     t('方法 C 停在 120 步。图画到 160，不能把 93% 延长过去。','Method C ends at step 120. The figure goes to 160. The 93% value stops at 120.');
   $('quiz').innerHTML='<h2>'+question+'</h2>'+
     row(options.map((opt,i)=>btn('pick'+i,h(opt),answer===i?(i?'soft':'primary'):'',state(answer===i))).join(''))+
     (answer===-1?note(clue):note((answer===0?t('答对了。','Correct. '):t('再核对一下。','Check again. '))+detail,'result')+
       btn('again',t('再试一次','Try again'),'link'));
   options.forEach((_,i)=>on('pick'+i,()=>{
     answer=i;focus=air?0:2;move(air?19:s.d.xs.indexOf(120));pin();quiz();
     $('pick'+i).focus({preventScroll:true});
   }));
   on('again',()=>{answer=focus=-1;showCursor=false;reading=s.d.xs.length-1;values();pin();quiz();});
 }
 function summary(){
   const {d,m,cfg}=s,{raw,overlap,ties}=m.report;
   const num=d.series.length;
   const last=d.series.filter(g=>!g.edge).length;
   const dim=m.mm+' × '+(m.mm*m.height/m.w).toFixed(1)+' mm';
   $('summary').innerHTML=tag(num+t(' 条线',' lines'))+'<span>'+dim+'</span>';
   const blocks=[
     bit(fmt(d.n-d.holes),t('实测点','Observed')),
     bit(fmt(d.holes),t('表中空值','Missing')),
     bit(fmt(last),t('提前终止','End early')),
     cfg.facets?bit(num,t('同刻度分图','Panels')):bit(raw+' → '+overlap,t('标签重叠对','Label pairs'))
   ];
   const reasons=[];
   if(d.empty.length)reasons.push(t('整列缺测，未画出 ','No observations, omitted ')+d.empty.join(en()?', ':'、')+t('。','.'));
   if(d.changed)reasons.push(t('横坐标已按升序排列。','Sorted by x.'));
   if(d.unselected)reasons.push(d.unselected+t(' 组未选入。',' series not selected.'));
   if(last)reasons.push(t('带 @ 的曲线提前结束，标注的是最后一次实测位置。','A line marked @ ends early. Its label shows the last measured x.'));
   if(ties)reasons.push(t('有 '+ties+' 对曲线末值相同，标记会叠在一起。可切换到同刻度分图。',
     ties+' pair(s) share a final point. Markers may coincide. Try panels.'));
   if(!cfg.facets&&raw)reasons.push(t('把名字直接贴在末点会挤在一起。标签已按顺序错开，数据点没有移动。',
     'Labels that would collide at the endpoints were spaced in order. Data points did not move.'));
   if(!cfg.facets&&!raw&&!last&&!ties)reasons.push(t('线尾有足够空间。仍要留意中间的交点。','Labels fit at the ends. Check any crossings inside the chart.'));
   if(cfg.facets)reasons.push(t('分图共用同一横轴和纵轴范围。','Panels share both axis ranges.'));
   if(cfg.size==='slide'&&m.height>S.sizes.slide.base)reasons.push(t('图高已超过一页 16∶9 幻灯片。可减少曲线或缩短标题。','Taller than a 16∶9 slide. Try fewer lines or shorter labels.'));
   if(m.mm*m.height/m.w>260)reasons.push(t('图高超过 260 mm，建议换宽版或减少同时显示的组数。','Above 260 mm tall. Try a wider format or fewer lines.'));
   $('inspect').innerHTML='<h2>'+t('读图检查','Figure checks')+'</h2>'+
     row(blocks.join(''),'stats')+note(h(reasons.join(' ')))+
     (s.source==='air'?'<a class="origin" target="_blank" rel="noopener noreferrer" href="https://doi.org/10.24432/C5RK5G">'+t('查看 UCI 原始数据 ↗','Open the UCI source ↗')+'</a>':'');
   const source=s.source==='air'?t('实测 · 六站节选','Observed · six sites'):s.source==='lab'?t('训练示例 · 模拟','Simulated runs'):t('本地数据','Your data');
   $('about').innerHTML='<b>'+source+'</b>'+note(t('先按实际宽度看黑白图。符号或曲线重合时，分图会更清楚。','Check the target size in black ink. Panels help separate overlapping lines.'))+
     btn('access',t('查看图表说明','Read description'),'soft');
   on('access',()=>{
     LineUI.show(t('图表说明','Figure description'),note(h(F.description(d,m,en(),s.notes)),'long')+
       note(t('可在「编辑文字」补充主要发现，导出图文版附上完整数据表。','Add a takeaway under Text. Figure HTML includes the underlying tables.')));
   });
 }
 function render(){
   toolbar();
   $('graph').innerHTML=s.svg;
   series();summary();quiz();
   $('work').dataset.ready='yes';
 }
 function locate(e){
   const object=e.target.closest('[data-label]');
   if(object){highlight(+object.dataset.label);return;}
   const svg=$('graph').querySelector('svg'),matrix=svg.getScreenCTM();
   if(!matrix)return;
   const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
   const m=s.m;
   for(const f of m.frame){
     if(pos.x>=f.dx+m.left-5&&pos.x<=f.dx+m.right+5&&pos.y>=f.top-4&&pos.y<=f.bottom+10){
       const x=m.x0+(pos.x-f.dx-m.left)/(m.right-m.left)*(m.x1-m.x0);
       move(D.nearest(s.d.xs,x));break;
     }
   }
 }
 on('graph',locate);
 on('prev',()=>move(reading-1));on('next',()=>move(reading+1));
 on('scrub',()=>move(+$('scrub').value),'input');
 on('zoom',()=>{zoom=!zoom;toolbar();});
 on('examples',()=>B.examples(sample));
 on('open',()=>B.source(load));
 on('edit',()=>B.edit(s,(patch,notes)=>configure(patch,notes,true)));
 on('output',()=>B.output(s));
 on('help',B.help);
 on('language',()=>{
   LineWords.toggle();
   if(s.source&&!s.custom)sample(s.source,true);
   else{s=build(s);render();}
 });
 for(const id of ['paper','narrow','slide'])on(id,()=>configure({size:id}));
 for(const id of ['ink','zero','values'])on(id,()=>configure({[id]:$(id).checked}),'change');
 on('together',()=>configure({facets:false}));on('facets',()=>configure({facets:true}));
 ready(()=>sample(new URL(location.href).searchParams.get('example')==='lab'?'lab':'air'))();
})();
