'use strict';
const RowMenus=(()=>{
 const {t,en,fmt,metres,percent,btn,row,between,note,field,state,disabled,choices,on,show,close,ready}=RowUI;
 const {$,download,toast,icon}=Kit,G=RowGeometry,M=RowMedia;
 const title=i=>t('第 '+(i+1)+' 页','Slide '+(i+1));
 const pct=n=>fmt(n,2)+'%';
 async function busy(label,task){
   const ctrl=new AbortController(),signal=ctrl.signal;
   show(label,'<progress id="bar"></progress><p id="step" role="status"></p>',
     btn('cancel',t('取消','Cancel')),'',()=>ctrl.abort());
   try{
     on('cancel',close);
     const result=await task(signal,(n,max)=>{
       if(signal.aborted)return;
       $('bar').value=n/max;$('step').textContent=n+' / '+max;
     });
     M.check(signal);close();return result;
   }catch(e){
     M.check(signal);close();throw e;
   }
 }
 function room(options,submit){
   const labels={screen:t('投影画面全宽（米）','Projected width (m)'),seat:t('座位到幕布（米）','Seat distance (m)'),
     desk:t('眼睛到设备屏幕（厘米）','Device distance (cm)'),limit:t('小字参考线（%）','Review line (%)')};
   const formats=Object.entries(G.formats).map(([k,v])=>[k,v[0]+' × '+v[1]]);
   const input=k=>{
     const [lo,hi]=G.ranges[k];
     return field(labels[k],'<input id="p'+k+'" required type="number" min="'+lo+'" max="'+hi+'" step=".01" value="'+fmt(options[k],2)+'"><small>'+lo+' – '+hi+'</small>');
   };
   show(t('教室与标尺','Room and ruler'),
     note(t('填实际投影画面的总宽度，包含左右留黑。假定坐在正中，画面按比例完整显示。','Use the full projected width, including side bars. Assumes a centered seat and a slide fitted without cropping.'))+
     '<div class="cols">'+input('screen')+input('seat')+field(t('投影分辨率','Projector resolution'),'<select id="pformat">'+choices(options.format,formats)+'</select>')+input('desk')+'</div>'+
     '<div class="rulerBlock"><h3>'+t('用尺子对齐 3 厘米','Match a 3 cm ruler')+'</h3>'+
     note(t('调节线段，让两端刻度在当前屏幕上正好相距 30 毫米。换设备或缩放网页后请重调。','Adjust until the two ticks are 30 mm apart on this display. Recalibrate after zooming or switching displays.'))+
     '<div id="strip"><div id="stick"><b>30 mm</b></div></div>'+
     '<div class="row">'+btn('down','−','','aria-label="'+t('减小标尺','Shorten')+'"')+
     '<input class="grow" type="range" id="prule" min="30" max="560" step=".25" value="'+fmt(options.rule,2)+'" aria-label="'+t('标尺长度','Ruler length')+'">'+
     btn('up','+','','aria-label="'+t('增大标尺','Lengthen')+'"')+'</div>'+
     '<label class="row confirm"><input type="checkbox" id="pcalibrated" '+(options.calibrated?'checked':'')+'>'+t('我已用实物尺核对','Checked with a physical ruler')+'</label></div>'+
     '<div class="cols footLine">'+input('limit')+note(t('按整幅投影高度找小字。它不随座位变化，数值可以按自己的课件调整。','A percentage of total projection height. It stays fixed across seats. Set a line you want to check.'))+'</div>'+
     note('','note').replace('<p','<p id="plan"'),
     btn('defaults',t('恢复默认','Reset'))+btn('applyRoom',t('应用设置','Apply'),'primary'),'wide');
   const values=()=>{
     const p=Object.fromEntries(Object.keys(labels).map(k=>[k,$('p'+k).valueAsNumber]));
     return {...p,rule:$('prule').valueAsNumber,format:$('pformat').value,calibrated:$('pcalibrated').checked};
   };
   function update(){
     $('stick').style.width=$('prule').value+'px';
     $('problem').hidden=true;
     try{
       const s=G.screen(values());
       $('plan').textContent=t('等比例预览需要 '+fmt(s.requested*3/s.rule)+' 厘米宽。','For a matching angle the preview should be '+fmt(s.requested*3/s.rule)+' cm wide.')+
         (s.calibrated?'':t(' 当前按浏览器估算。',' Estimate only until calibrated.'));
     }catch{$('plan').textContent=t('请检查数值范围。','Check the input ranges.');}
   }
   const change=step=>{
     const r=$('prule');
     r.value=G.clamp(r.valueAsNumber+step,+r.min,+r.max);$('pcalibrated').checked=false;update();
   };
   on('down',()=>change(-.5));on('up',()=>change(.5));
   on('prule',()=>change(0),'input');
   for(const key of [...Object.keys(labels),'format','calibrated'])on('p'+key,update,'input');
   on('defaults',()=>room(G.base,submit));
   on('applyRoom',()=>{
     for(const k of Object.keys(labels)){
       const el=$('p'+k);
       if(!el.checkValidity()){el.reportValidity();return;}
     }
     const next=values();
     if(next.calibrated&&$('strip').clientWidth<next.rule+2)throw Error('rule');
     if(!next.calibrated)next.rule=G.base.rule;
     const clean=G.settings(next);close();return submit(clean);
   });
   update();
 }
 function pagePicker(book,s,idx,marks,jump){
   const info=book.pages.map(p=>RowGeometry.measure(p,s));
   show(t('逐页试读','Review slides'),
     note(t('按投影高度的 '+pct(s.limit)+' 寻找小字。没有文字层时请检查图片。','Look for text below '+pct(s.limit)+' of projection height. Check images manually.'))+
     '<select id="kind" aria-label="'+t('页面范围','Slide filter')+'">'+choices('all',[
       ['all',t('全部页面','All slides')],['flag',t('有小字','Small text')],['manual',t('需人工检查','Manual check')],
       ['todo',t('还没试读','Not reviewed')],['revise',t('准备修改','To revise')]])+'</select>'+
     '<div class="pageList" id="jump"></div>','', 'wide');
   const draw=()=>{
     const f=$('kind').value;
     $('jump').innerHTML=info.map((v,i)=>{
       const manual=!v.total||book.pages[i].skipped;
       if(!(f==='all'||f==='flag'&&v.count||f==='manual'&&manual||f==='todo'&&!marks.has(i)||f==='revise'&&marks.get(i)==='revise'))return '';
       const label=marks.get(i)==='read'?t('看得清','Read'):marks.get(i)==='revise'?t('待改','Revise'):manual?t('手查','Manual'):t('未试','Open');
       return btn('',row('<strong>'+title(i)+'</strong><small>'+(v.total?t(v.count+' 段小字',v.count+' small runs'):t('无可测文字','Check image'))+'</small>')+
         '<span class="tag">'+label+'</span>','option','data-page="'+i+'" '+state(i===idx));
     }).join('')||note(t('没有符合条件的页面。','No slides in this view.'));
   };
   on('kind',draw,'change');draw();
   $('jump').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
   on('jump',e=>{
     const v=e.target.closest('[data-page]');
     if(v){close();return jump(+v.dataset.page);}
   });
 }
 function help(){
   show(t('后排试读如何换算','How the preview works'),
     '<h3>'+t('先校准，再试读','Start with a ruler')+'</h3>'+
     note(t('在「教室与标尺」填实际投影宽度和距离。用实物尺把标尺调到 3 厘米，再确认。按所填的设备距离观看。在大屏试读中可对照整页和局部。','Enter projected width and distances. Match 3 cm with a ruler and confirm. View your display at the distance you entered. Compare both views in Larger view.'))+
     note(t('预览宽度等于幕布画面宽度乘以设备观看距离，再除以座位距离。画面放不下时会明确标出缩小比例。','Preview width is projected width times your device viewing distance divided by seat distance. A reduction is shown if the display is too small.'),'note')+
     '<h3>'+t('小字只是线索','What the list means')+'</h3>'+
     note(t('用 PDF 文字层估计字号高度，按整幅投影含黑边的高度筛选。字号不等于字形实高。页脚、上标和不可见的文字层也可能入选。竖排、轮廓字、图片中的字或未解析的内容可能漏掉。','Estimates the nominal em height from PDF text runs, relative to the full projection including bars. Visible glyphs vary. Footers, superscripts and hidden text may be flagged. Vertical text, outlines, images and unparsed text may be missed.'))+
     note(t('保持幕布宽度不变时，改为 4∶3 可能只增加上下黑边。看实际字高估算和投影像素，再到现场试读。亮度、清晰度、设备像素和观众差异都会影响效果。','At a fixed width, changing to 4∶3 may just add bars above and below. Check estimated height and pixels. Light, focus, displays and viewers vary. Test at the venue.'))+
     '<h3>'+t('把图例单独讲','Bring a close-up')+'</h3>'+
     note(t('拖出区域或点小字条目，检查坐标和单位，再存选框。讲解 PDF 为每个选框生成一页带框全图和一页放大图。PNG 仅导出当前放大画面。','Drag a box or select a text run. Include axes and units. Each saved box produces a marked overview and a close-up in a separate PDF. PNG exports the current close-up only.'))+
     note(t('支持 64 MiB 以内的一份 PDF（最多 200 页）或静态 JPEG、PNG、WebP。每页最多测 2,500 段文字。文件和试读记录只在本页处理，重载后清空。','Open one PDF up to 200 pages or a static JPEG, PNG or WebP, up to 64 MiB. Up to 2,500 runs per slide. Work stays on this page and clears on reload.')),
     btn('got',t('知道了','Done'),'primary'),'wide');
   on('got',close);
 }
 return {busy,room,title,pct,pagePicker,help};
})();
