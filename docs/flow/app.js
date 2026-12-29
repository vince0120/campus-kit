'use strict';
(()=>{
 const F=ReadFlow,{$,h,icon,toast,copy,download,toolLink}=Kit;
 const {t,toggle,ruler,error,heading,status}=FlowLabels;
 const modal=$('modal'),busy=$('busy'),paper=$('paper'),map=$('map');
 const modes=['file','visual','column'],keys=['x','top','bottom'];
 const on=(id,fn,ev='click')=>{if($(id))$(id)['on'+ev]=fn;};
 const btn=(id,text,cls='',args='')=>'<button type="button" id="'+id+'" class="'+cls+'" '+args+'>'+text+'</button>';
 const para=(text,cls='hint')=>'<p class="'+cls+'">'+text+'</p>';
 const row=(text,cls='row wrap')=>'<div class="'+cls+'">'+text+'</div>';
 const pressed=(id,val)=>$(id).setAttribute('aria-pressed',String(val));
 const keyName=tag=>t('zh','en')+tag;
 const clamp=(n,l,r)=>Math.min(Math.max(n,l),r);
 const small=window.matchMedia('(max-width:840px)');
 const marks=/[\u0080-\u009f\ufffd\uE000-\uF8FF]/u;
 let source=null,at=0,mode='file',chosen=0,lines=[],analysis=null;
 let timer=0,guide=true,adjust=false,gesture=null,working=false,cancel=false,interrupt=null;
 const current=()=>source.pages[at];
 const size=()=>lines.length;
 const base=()=>current().page;
 const original=()=>current().result;
 const nowLines=(state,view)=>view==='column'?F.manual(state.result.column,state.order):state.result[view];
 function show(title,body,wide=false){
   stop();$('title').textContent=title;$('warning').hidden=true;
   $('panel').innerHTML=body;modal.classList.toggle('wide',wide);
   if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 function close(){modal.close();$('panel').replaceChildren();}
 function warn(e){
   if(!modal.open)show(t('请检查','Check input'),'');
   $('warning').textContent=typeof e==='string'?e:error(e);$('warning').hidden=false;
 }
 function progress(k,n){
   $('activity').textContent=t('正在本机读取','Reading locally')+' · '+k+' / '+n;
   $('progress').max=n;$('progress').value=k;
 }
 function check(){if(cancel)throw Error('cancelled');}
 async function bitmap(doc,n){
   const canvas=document.createElement('canvas');
   await Reader.render(doc,n,canvas,1.35);return canvas;
 }
 function replaceCanvas(canvas,page){
   const old=$('pdf');canvas.id='pdf';canvas.setAttribute('aria-label',t('原页预览','Original page preview'));
   old.replaceWith(canvas);old.width=old.height=1;
   paper.style.aspectRatio=page.w+' / '+page.h;
   paper.style.setProperty('--page',Math.round(544*page.w/page.h)+'px');
   map.setAttribute('viewBox','0 0 '+page.w+' '+page.h);
 }
 async function load(file,tag='',onSuccess=null){
   if(working)return;
   stop();working=true;cancel=false;gesture=null;close();
   if(tag)file=new Blob([Uint8Array.from(atob(FlowExamples[keyName(tag)]),c=>c.charCodeAt(0))],{type:'application/pdf'});
   let doc;
   try{
     if(!file?.size||file.size>25*1024*1024)throw Error('file');
     progress(0,1);busy.showModal();
     const visual=tag?await FlowBoot.sample(t('zh','en'),tag):null;check();
     let canvas;const pages=[];
     if(visual){
       const page=F.geometry(visual.view,visual.content),layout=F.suggest(page);
       pages.push({page,layout,result:F.build(page,layout),order:null,undo:null,pasted:''});
       canvas=visual.canvas;
     }else{
       if(!FlowBoot.ready()){
         $('activity').textContent=t('等待 PDF 组件下载，文件留在本机','Loading the reader. Your file stays here.');
         $('progress').removeAttribute('value');
         const stopped=new Promise(resolve=>{interrupt=()=>resolve(false);});
         const available=await Promise.race([FlowBoot.start(),stopped]);
         interrupt=null;check();if(!available)throw Error('parser');
         progress(0,1);
       }
       doc=await Reader.open(file);check();
       if(doc.numPages>20||doc.numPages<1)throw Error('pages');
       let count=0,length=0;
       for(let n=1;n<=doc.numPages;n++){
         const p=await doc.getPage(n);check();
         try{
           const v=p.getViewport({scale:1});
           const page=F.geometry({w:v.width,h:v.height,mat:v.transform},await p.getTextContent());
           count+=page.words.length;length+=page.total;
           if(count>35000||length>450000)throw Error('limit');
           const layout=F.suggest(page);
           pages.push({page,layout,result:F.build(page,layout),order:null,undo:null,pasted:''});
         }finally{p.cleanup();}
         progress(n,doc.numPages);await new Promise(done=>setTimeout(done,0));check();
       }
       canvas=await bitmap(doc,1);check();
     }
     const prev=source?.doc;
     source={doc,pages,tag,file};doc=null;at=0;mode='file';chosen=tag?2:0;guide=true;adjust=false;
     replaceCanvas(canvas,base());
     if(prev)await Reader.close(prev).catch(()=>{});
     $('work').hidden=false;render();$('work').dataset.ready='yes';
     if(onSuccess)onSuccess();
   }catch(e){
     if(doc)await Reader.close(doc).catch(()=>{});
     busy.close();if(!cancel)warn(e);
     else toast(t('已取消','Cancelled'));
   }finally{$('startup').hidden=true;busy.close();working=false;}
 }
 async function turn(n){
   if(working||n===at||!source.pages[n])return;
   stop();working=true;cancel=false;gesture=null;progress(n+1,source.pages.length);busy.showModal();
   try{
     const canvas=await bitmap(source.doc,n+1);check();
     at=n;chosen=0;replaceCanvas(canvas,base());render();
   }catch(e){busy.close();if(!cancel)warn(e);}
   finally{busy.close();working=false;}
 }
 function stop(){if(timer)clearInterval(timer);timer=0;playLabel();}
 function playLabel(){
   $('play').textContent=timer?t('暂停','Pause'):t('播放','Play');
   $('play').setAttribute('aria-label',timer?t('暂停阅读路线','Pause path'):t('播放阅读路线','Play path'));
 }
 function select(n,follow=true,focus=false){
   chosen=clamp(n,0,Math.max(0,size()-1));
   $('step').value=chosen+1;$('index').textContent=size()?(chosen+1)+' / '+size():'0 / 0';
   $('minus').disabled=!chosen;$('plus').disabled=chosen+1>=size();
   const old=$('list').querySelector('[aria-current=true]');if(old)old.removeAttribute('aria-current');
   const item=$('l'+chosen);
   if(item){
     item.setAttribute('aria-current','true');
     const list=$('list');
     const y=item.offsetTop,limit=y+item.offsetHeight;
     if(follow&&(y<list.scrollTop||limit>list.scrollTop+list.clientHeight))list.scrollTop=Math.max(0,y-list.clientHeight*.36);
     if(focus)item.focus({preventScroll:true});
   }
   overlay();
 }
 function setMode(next){
   stop();
   const id=lines[chosen]?.ids[0];
   mode=next;render(id);
 }
 function play(){
   if(timer){stop();return;}
   if(!size())return;
   if(!guide){guide=true;render();}
   if(chosen===size()-1)select(0);
   timer=setInterval(()=>{if(chosen+1<size())select(chosen+1);if(chosen+1===size())stop();},880);
   playLabel();
 }
 function overlay(){
   const {w,h}=base(),layout=current().layout;
   const x=w*layout.x/100,y1=h*layout.top/100,y2=h*layout.bottom/100;
   const unit=w/580;
   let svg='';
   if(layout.dual&&adjust){
     svg+='<path d="M'+x+' '+y1+'V'+y2+'M0 '+y1+'H'+w+'M0 '+y2+'H'+w+'" fill="none" stroke="#b3592b" stroke-dasharray="6 4" stroke-width="2" vector-effect="non-scaling-stroke"/>';
   }
   const near=guide?lines.slice(chosen,chosen+5):[];
   const centers=near.map(l=>[Math.max(12*unit,l.x-15*unit),clamp((l.t+l.b)/2,12*unit,h-12*unit)]);
   for(let i=near.length-1;i>=0;i--){
     const l=near[i],a=Math.max(0,l.x-3*unit),b=Math.max(0,l.t-3*unit);
     const color=i?'#efa65a':'#1a7254';
     svg+='<rect x="'+a+'" y="'+b+'" width="'+Math.max(1,l.r-a+4*unit)+'" height="'+Math.max(2,l.b-b+4*unit)+'" rx="'+4*unit+'" fill="'+color+'" fill-opacity="'+(i ? .11:.18)+'" stroke="'+color+'" stroke-opacity="'+(i ? .4:1)+'" stroke-width="'+(i?1:1.6)+'" vector-effect="non-scaling-stroke"/>';
   }
   if(centers.length>1)svg+='<polyline points="'+centers.map(q=>q.join(',')).join(' ')+'" fill="none" stroke="#bd5a22" stroke-opacity=".72" stroke-dasharray="4 4" stroke-width="1.8" vector-effect="non-scaling-stroke"/>';
   for(let i=centers.length-1;i>=0;i--){
     const [x,y]=centers[i],n=chosen+i+1;
     svg+='<g transform="translate('+x+' '+y+')"><circle r="'+(i?10:12)*unit+'" fill="'+(i?'#a34819':'#065437')+'" stroke="white" stroke-width="'+1.5*unit+'"/>'+
       '<text text-anchor="middle" y="'+4*unit+'" fill="white" font-size="'+(n<100?13:n<1000?10:8)*unit+'" font-weight="700">'+n+'</text></g>';
   }
   map.innerHTML=svg;
   magnify();
   $('grips').hidden=!adjust||!layout.dual;
   for(const [id,a,b] of [['gX',layout.x,(layout.top+layout.bottom)/2],['gTop',82,layout.top],['gBottom',82,layout.bottom]]){
     $(id).style.left=a+'%';$(id).style.top=b+'%';
   }
 }

 function magnify(){
   const src=$('pdf'),out=$('crop'),part=lines[chosen];
   const active=guide&&small.matches&&!!part;
   $('loupe').hidden=!active;
   if(!active){out.width=out.height=1;$('reading').textContent='';return;}
   const {w,h}=base(),dx=src.width/w,dy=src.height/h,pad=Math.max(.7,(part.b-part.t)*.18);
   const x=clamp(Math.floor((part.x-pad)*dx),0,src.width-1);
   const y=clamp(Math.floor((part.t-pad)*dy),0,src.height-1);
   out.width=clamp(Math.ceil((part.r+pad)*dx)-x,1,src.width-x);
   out.height=clamp(Math.ceil((part.b+pad)*dy)-y,1,src.height-y);
   out.getContext('2d').drawImage(src,x,y,out.width,out.height,0,0,out.width,out.height);
   out.parentElement.scrollLeft=0;
   $('reading').textContent=part.text;
 }
 small.addEventListener('change',()=>{if(source)magnify();});
 function stamp(l){
   const warnings=[];
   if(l.sideways||l.rtl||l.skipped)warnings.push(t('竖排、旋转、从右到左或页面外文字请看原页','Check rotated, vertical, right-to-left or off-page text in the original'));
   if(l.marks)warnings.push(t(l.marks+' 处字符需核对',l.marks+' text items with unusual characters'));
   if(!l.words.length)warnings.push(t('未读到横排文字','No horizontal text'));
   return warnings;
 }
 function report(){
   const {page,layout,result,order}=current(),n=F.turns(lines),k=F.turns(nowLines(current(),'column'));
   let summary;
   if(!page.words.length)summary=t('未读到可排序的文字','No readable text layer');
   else if(layout.dual)summary=t('换栏 '+n+' 次',n===1?'1 column switch':n+' column switches');
   else summary=t('单栏 · '+size()+' 行','Single column · '+size()+' lines');
   const cautions=stamp(page);
   if(result.warnings.length)cautions.push(t(result.warnings.length+' 行与分栏线相交',result.warnings.length+' lines cross the divider'));
   if(layout.dual&&(!result.leftCount||!result.rightCount))cautions.push(t('一栏为空，请调整','One side is empty. Adjust the divider.'));
   const compare=mode==='column'?t('文件顺序 '+result.switches.file+' 次','File order · '+result.switches.file):t('按栏整理 '+k+' 次','By column · '+k);
   const details=layout.dual?compare:t('如需分栏，点「调分栏」','Use Columns to split this page');
   const tip=order&&mode==='column'?t('手动顺序','Manual order'):layout.dual?t('双栏','Two columns'):t('逐行','Rows');
   $('report').innerHTML=row('<div><b>'+summary+'</b>'+para(details)+'</div><span class="tag">'+tip+'</span>','between wrap summary')+
     (cautions.length?btn('issues',icon('info',15)+cautions.join(' · '),'issue'):'');
   on('issues',warnings);
 }
 function warnings(){
   const p=base(),data=original();
   const entries=lines.map((l,i)=>marks.test(l.text)||data.warnings.includes(l.row)?
     btn('jump'+i,(i+1)+' · '+h(l.text.slice(0,75)),'lineLink'):'').join('');
   show(t('核对文字层','Check the text layer'),para(t('图标字体可能变成特殊字符，某些图标也会变成普通字母，无法全部标出。点下面的行回到页上。','Icon fonts may produce unusual characters or ordinary letters. Only some can be flagged. Choose a line to see its position.'))+
     para(t('未纳入的旋转或竖排片段 '+p.sideways+'，页外或缺少位置的片段 '+p.skipped+'。从右到左的片段 '+p.rtl+'，不保证语序。','Excluded rotated or vertical items · '+p.sideways+'. Off-page or unplaced · '+p.skipped+'. Right-to-left items · '+p.rtl+'. Check reading order.'))+
     (data.warnings.length?para(t('穿过分栏线的行会分开上下两段。可拖动分栏线核实。','A line crossing the divider starts a new section. Adjust the guide to check.')):'')+entries);
   for(let i=0;i<size();i++)on('jump'+i,()=>{close();select(i);});
 }
 function renderList(){
   const d=current();
   analysis=d.pasted?F.inspect(lines,d.pasted):null;
   if(!size()){
     $('list').innerHTML='<div class="blank"><h3>'+t('这一页可能是扫描件','This may be a scan')+'</h3>'+
       para(t('先给扫描件添加文字层，再回来查看读序。','Try adding a text layer before checking the order.'))+
       '<a class="btn" href="'+h(toolLink('ocr',t(false,true)))+'" target="_blank" rel="noopener noreferrer">'+t('打开扫页找词','Open Scan Finder')+' ↗</a></div>';
   }else{
     $('list').innerHTML=lines.map((l,i)=>{
       const e=analysis?.offsets[i],flag=e&&(e.jump||e.kind!=='ok');
       const marker=l.side==='L'?t('左','L'):l.side==='R'?t('右','R'):'—';
       const badge=flag?'<span class="flag">'+status(e)+'</span>':marks.test(l.text)?'<span class="flag">'+t('字符','Glyph')+'</span>':'';
       return '<button id="l'+i+'" class="snippet '+l.side+'" data-i="'+i+'"><span class="num">'+(i+1)+'</span><span class="lane">'+marker+'</span><span class="content">'+h(l.text)+'</span>'+badge+'</button>';
     }).join('');
   }
   if(!analysis){$('match').replaceChildren();return;}
   const a=analysis;
   $('match').innerHTML=btn('seeMatch',t('唯一匹配 '+a.unique+' · 未找到 '+a.missing+' · 歧义 '+a.ambiguous+' · 回跳 '+a.jumps,
     'Unique '+a.unique+' · Missing '+a.missing+' · Unclear '+a.ambiguous+' · Back '+a.jumps),'link');
   on('seeMatch',()=>compare());
 }
 function render(id){
   const s=current();lines=nowLines(s,mode);
   if(id!==undefined){
     const k=lines.findIndex(l=>l.ids.includes(id));
     if(k>=0)chosen=k;
   }
   $('pair').hidden=!source.tag;$('paging').hidden=!!source.tag;
   $('pageNo').textContent=(at+1)+' / '+source.pages.length;
   $('prev').disabled=at===0;$('next').disabled=at>=source.pages.length-1;
   pressed('caseA',source.tag==='A');pressed('caseB',source.tag==='B');
   $('example').innerHTML=icon(source.tag?'download':'grids',16)+
     (source.tag?t('示例 PDF','Sample PDF'):t('看示例','Examples'));
   $('adjust').disabled=!size();$('hide').disabled=!size();pressed('adjust',adjust);
   $('hide').textContent=guide?t('隐藏路线','Hide path'):t('显示路线','Show path');
   $('rulers').hidden=!adjust;
   $('step').max=Math.max(1,size());$('step').disabled=!size();
   $('play').disabled=size()<2;$('undo').disabled=!s.undo;
   $('copy').disabled=$('check').disabled=!size();
   $('output').disabled=source.pages.every(p=>!p.page.words.length);
   $('move').disabled=size()<2||mode!=='column';
   $('move').title=mode==='column'?'':t('先选择「按栏整理」','Select By column first');
   $('copy').innerHTML=icon('copy',16)+t('复制本页','Copy page');
   for(const key of modes)pressed(key+'Mode',mode===key);
   rulers();report();renderList();playLabel();select(chosen);
 }
 function rulers(){
   const d=current().layout;
   $('columns').value=!d.dual?'one':d.rightFirst?'right':'left';
   $('sliders').hidden=!d.dual;
   for(const k of keys){
     const range=$(k);
     range.value=d[k];$(k+'Value').textContent=ruler(k)+' · '+d[k]+'%';
   }
 }
 function remember(){
   const s=current();
   s.undo={layout:s.layout,order:s.order,mode,chosen};
 }
 function update(patch,undo=true){
   const s=current();stop();
   const id=lines[chosen]?.ids[0];
   const layout={...s.layout,...patch};
   layout.top=clamp(layout.top,0,98);
   layout.bottom=clamp(layout.bottom,2,100);
   if(layout.bottom-layout.top<2){
     if('top' in patch)layout.top=Math.max(0,layout.bottom-2);
     else layout.bottom=Math.min(100,layout.top+2);
   }
   layout.x=clamp(layout.x,4,96);
   const result=F.build(s.page,layout);
   if(undo)remember();
   s.layout=layout;s.result=result;s.order=null;mode='column';render(id);
 }
 function adjustColumn(){
   stop();
   if(!adjust&&current().order){
     show(t('重新分栏','Change layout'),para(t('调整分栏会重排这一页，当前手动顺序会清除。','Changing the layout will reset the manual order for this page.'))+
       btn('yes',t('打开分栏设置','Open settings'),'primary'));
     on('yes',()=>{close();adjust=true;setMode('column');});
     return;
   }
   adjust=!adjust;if(adjust)setMode('column');else render();
 }
 function editLine(){
   const s=current(),order=s.order;
   show(t('移动这一行','Move this line'),para(h(lines[chosen].text),'quote')+
     '<label class="field">'+t('放到第几行（1–'+size()+'）','Move to position (1–'+size()+')')+'<input id="to" type="number" min="1" max="'+size()+'" value="'+(chosen+1)+'"></label>'+
     row(btn('up',t('前移一行','Move up'),'soft',chosen===0?'disabled':'')+btn('down',t('后移一行','Move down'),'soft',chosen===size()-1?'disabled':'')+
       btn('go',t('移到指定行','Move here'),'primary grow'))+
     (order?btn('resetOrder',t('恢复按栏顺序','Reset manual order'),'link'):''));
   function move(n){
     if(!Number.isInteger(n)||n<0||n>=size())return warn(t('请填有效行号','Enter a valid line number.'));
     remember();s.order=F.move(size(),order,chosen,n);chosen=n;close();adjust=false;render();
   }
   on('go',()=>move(Number($('to').value)-1));on('up',()=>move(chosen-1));on('down',()=>move(chosen+1));
   on('resetOrder',()=>{remember();const id=lines[chosen].ids[0];s.order=null;close();render(id);});
 }

 function compare(){
   const s=current();
   show(t('核对粘贴结果','Check the pasted result'),
     para(t('把网申框里实际出现的文字贴到这里，每次核对一页。按当前选中的「'+heading(mode)+'」查找整行，忽略大小写、空格和部分格式差别。',
       'Paste what appeared in a form, one page at a time. Checks whole lines in “'+heading(mode)+'”, ignoring case, spaces and some formatting differences.'))+
     '<label class="field">'+t('待核对文字','Pasted text')+'<textarea id="pasted" spellcheck="false" autocomplete="off" rows="8" maxlength="125000"></textarea></label>'+
     row((source.tag?btn('fillSample',t('用示例的文件顺序','Use example file order'),'soft'):'')+
       (s.pasted?btn('forget',t('清除','Clear'),'link'):'')+btn('test',t('开始核对','Check lines'),'primary grow'))+
     para(t('回跳表示相邻的唯一匹配在粘贴结果里前后颠倒。重复、重叠或缺失的整行都需回看。相同文字出现多次时，无法只凭内容判断是哪一行。','A backward step means consecutive unique matches appear in reverse order. Repeated or overlapping lines can be ambiguous. A line can fail to match if it was edited or interrupted.')),true);
   $('pasted').value=s.pasted;
   on('fillSample',()=>{$('pasted').value=F.text(s.result.file);});
   on('forget',()=>{s.pasted='';close();render();});
   on('test',()=>{
     const value=$('pasted').value;
     if(!value.trim())return warn(t('请先粘贴文字','Paste text to check.'));
     s.pasted=value;close();render();
     const i=analysis.offsets.findIndex(x=>x.kind!=='ok'||x.jump);
     if(i!==-1)select(i);
   });
 }
 function textOut(all=false){
   const candidates=all?source.pages:[current()];
   return candidates.map(d=>F.text(nowLines(d,mode))).join('\n\n');
 }
 function caveats(pages){
   return pages.some(p=>stamp(p.page).length||p.result.warnings.length);
 }
 function exportText(){
   const many=source.pages.length>1;
   show(t('导出文字','Export text'),
     para(t('当前视图为「'+heading(mode)+'」。只导出可定位的横排文字，不改原 PDF。文字层可能含隐藏信息，请先检查。下方编辑只在本次预览有效。','Current view · '+heading(mode)+'. Located horizontal text may include hidden content. Check before sharing. Edits apply only to this export. The PDF stays unchanged.'))+
     (many?'<label class="field">'+t('范围','Range')+'<select id="range"><option value="one">'+t('本页','Current page')+'</option><option value="all">'+t('全部页面','All pages')+'</option></select></label>':'')+
     '<p class="caution" id="omitted" hidden></p>'+
     '<label class="field">'+t('导出内容','Export preview')+'<textarea id="export" spellcheck="false" autocomplete="off" rows="11"></textarea></label>'+
     row(btn('copyEdit',icon('copy',16)+t('复制','Copy'),'grow')+btn('txt',icon('download',16)+t('下载 TXT','Download TXT'),'primary grow')),true);
   let range='one',edited=false;
   function fill(){
     const all=range==='all',pages=all?source.pages:[current()];
     const affected=pages.flatMap((s,k)=>caveats([s])?[all?k+1:at+1]:[]);
     $('omitted').hidden=!affected.length;
     $('omitted').textContent=t('请回看第 '+affected.join('、')+' 页。部分文字可能缺失、乱码或跨栏。','Review pages '+affected.join(', ')+'. Text may be missing, garbled or shared across columns.');
     $('export').value=textOut(all);edited=false;
     $('txt').disabled=$('copyEdit').disabled=!$('export').value.trim();
   }
   fill();
   on('range',()=>{
     if(edited&&!window.confirm(t('切换范围会丢弃预览中的编辑，继续吗？','Changing the range discards edits in this preview. Continue?'))){$('range').value=range;return;}
     range=$('range').value;fill();
   },'change');
   on('export',()=>{edited=true;$('txt').disabled=$('copyEdit').disabled=!$('export').value.trim();},'input');
   on('txt',()=>{download('CampusKit-resume-'+mode+'.txt',$('export').value);close();});
   on('copyEdit',()=>{const text=$('export').value;close();copy(text,t('文字已复制','Text copied'));});
 }
 function help(){
   show(t('从原页到纯文字','From PDF to text'),
     '<h3>'+t('先换一次示例','Start with the two examples')+'</h3>'+
     para(t('点 A 或 B。两份示例外观相同。播放路线，看看「联系」后面读到的是邮箱还是「教育经历」。序号标出当前和接下来四行。','Switch A and B. The pages look identical. Play the sequence and see whether Contact leads to the email address or Education. Numbers show up to five lines at a time.'))+
     '<h3>'+t('三种读法','Three ways to read')+'</h3>'+
     para(t('文件顺序跟随 PDF.js 返回的文字片段，同一行跨栏时会拆开显示。逐行读按基线从上到下、从左到右。按栏整理先读页眉，再读两栏，最后读页尾。换栏次数只统计连续正文行在左右栏之间的切换。','File order follows PDF.js text items, splitting lines at column boundaries. By row reads top to bottom and left to right. By column groups the body between header and footer. Switches count adjacent body lines changing columns.'))+
     para(t('用「调分栏」拖动边界。跨过分栏线的文字会另起一段。按栏整理后可移动一行。再次调整分栏会重排本页。点列表或原页可定位，箭头键能在列表内逐行看。','Use Columns to move the guides. A line straddling a divider starts a new section. You can move a line in By column. Layout changes reset manual ordering. Click the list or the page, or use arrow keys in the list.'))+
     '<h3>'+t('实际投递前','Before applying')+'</h3>'+
     para(t('粘贴核对可检查当前页的网页回填结果。整行找不到时可能是分词、插入了其他文字或原文被修改。请核对每个重要字段。图标、隐藏文字、复杂表格、竖排和多栏可能无法可靠还原。','Paste the form result to compare one page at a time. Editing, splitting or inserting text can break a whole-line match. Check important fields. Icon fonts, hidden text, tables, vertical type and complex columns may not read correctly.'))+
     para(t('一次选择一份 25 MiB 以内、最多 20 页的 PDF。关页后不会保存原文、顺序或粘贴内容。','One PDF, up to 25 MiB and 20 pages. No original, order or pasted text is saved on close.'))+
     para('PDF.js · Apache-2.0'),true);
 }
 function position(e){
   if(gesture||!size())return;
   const {w,h}=base(),rect=paper.getBoundingClientRect();
   const x=(e.clientX-rect.left)*w/rect.width,y=(e.clientY-rect.top)*h/rect.height;
   let best=Infinity,index=0;
   for(let k=0;k<size();k++){
     const r=lines[k];
     const dist=Math.hypot(Math.max(r.x-x,0,x-r.r),Math.max(r.t-y,0,y-r.b)*1.4);
     if(dist<best){best=dist;index=k;}
   }
   stop();select(index);
 }
 function nudge(key,value,first){
   const s=current();
   const v=Math.round(clamp(value,0,100)*10)/10;
   if(!Number.isFinite(v)||s.layout[key]===v)return;
   update({[key]:v},first);
 }
 for(const key of keys){
   $('sliders').insertAdjacentHTML('beforeend','<label><span id="'+key+'Value"></span><input type="range" min="0" max="100" step="0.1" id="'+key+'"></label>');
   const id='g'+key[0].toUpperCase()+key.slice(1);
   let changing=false;
   on(key,()=>{nudge(key,Number($(key).value),!changing);changing=true;},'input');
   on(key,()=>{changing=false;},'change');
   on(id,e=>{
     if(e.button!==0||gesture)return;
     stop();gesture={id:e.pointerId,key,first:true,rect:paper.getBoundingClientRect()};
     $(id).setPointerCapture(e.pointerId);e.preventDefault();
   },'pointerdown');
   on(id,e=>{
     if(gesture?.id!==e.pointerId)return;
     const b=gesture.rect,value=key==='x'?(e.clientX-b.left)/b.width:(e.clientY-b.top)/b.height;
     const prev=current().layout;
     nudge(key,value*100,gesture.first);
     if(current().layout!==prev)gesture.first=false;
   },'pointermove');
   on(id,()=>{gesture=null;},'lostpointercapture');
   on(id,()=>{gesture=null;},'pointercancel');
   on(id,e=>{
     if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
     e.preventDefault();nudge(key,current().layout[key]+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)*(e.shiftKey?1:.1),true);
   },'keydown');
 }

 for(const [id,sym] of [['prev','left'],['next','right'],['minus','left'],['plus','right'],['done','close']])$(id).innerHTML=icon(sym,18);
 for(const [id,sym] of [['output','download'],['upload','upload'],['check','check']])$(id).insertAdjacentHTML('afterbegin',icon(sym,16));
 on('help',help);on('done',close);modal.oncancel=e=>{e.preventDefault();close();};
 function abort(){cancel=true;interrupt?.();}
 on('cancel',abort);busy.oncancel=e=>{e.preventDefault();abort();};
 on('prev',()=>turn(at-1));on('next',()=>turn(at+1));
 on('minus',()=>{stop();select(chosen-1);});on('plus',()=>{stop();select(chosen+1);});
 on('step',()=>{stop();select(Number($('step').value)-1);},'input');
 on('play',play);on('check',compare);on('move',editLine);
 on('output',exportText);on('adjust',adjustColumn);
 on('hide',()=>{stop();guide=!guide;render();});
 on('undo',()=>{
   stop();const s=current(),u=s.undo;if(!u)return;
   s.undo=null;s.layout=u.layout;s.order=u.order;s.result=F.build(s.page,s.layout);
   mode=u.mode;chosen=u.chosen;render();
 });
 on('auto',()=>update({...F.suggest(base()),rightFirst:false}));
 on('columns',()=>update({dual:$('columns').value!=='one',rightFirst:$('columns').value==='right'}),'change');
 on('copy',()=>{
   stop();
   if(caveats([current()]))exportText();
   else if(mode!=='column'&&F.turns(lines)>F.turns(nowLines(current(),'column'))){
     show(t('选择要复制的顺序','Choose the order to copy'),
       para(t('当前视图在两栏间切换 '+F.turns(lines)+' 次。如果复制后文字串行，可以先看按栏整理的结果。',
         'This view switches columns '+F.turns(lines)+' times. Check the column view first if the lines are mixed.'))+
       row(btn('keepOrder',t('复制当前顺序','Copy this view'))+btn('byColumn',t('先看按栏整理','View by column'),'primary grow')));
     on('keepOrder',()=>{close();copy(textOut(),t('本页文字已复制','Page text copied'));});
     on('byColumn',()=>{close();setMode('column');});
   }
   else copy(textOut(),t('本页文字已复制','Page text copied'));
 });
 on('paper',e=>{if(e.target===$('pdf'))position(e);});
 on('list',e=>{
   const b=e.target.closest('[data-i]');if(b){stop();select(Number(b.dataset.i));}
 });
 on('list',e=>{
   if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key)||!size())return;
   e.preventDefault();stop();select(({ArrowUp:chosen-1,ArrowDown:chosen+1,Home:0,End:size()-1})[e.key],true,true);
 },'keydown');
 for(const m of modes)on(m+'Mode',()=>setMode(m));
 function replace(file,tag,callback){
   const go=()=>load(file,tag,callback);
   if(source?.pages.some(d=>d.pasted||d.order||d.undo)){
     show(t('切换文件','Switch file'),
       para(t('继续会清除当前文件的调整和所有已粘贴文字。请先保存需要的内容。','This clears layout changes and all pasted text. Export anything you need before switching.'))+
       btn('replace',t('继续切换','Continue'),'primary'));
     on('replace',go);
   }else go();
 }
 for(const tag of ['A','B'])on('case'+tag,()=>{if(source.tag!==tag)replace(null,tag);});
 on('upload',()=>$('file').click());
 on('file',()=>{const f=$('file').files[0];$('file').value='';if(f)replace(f);},'change');
 on('example',()=>{
   if(source?.tag)download('CampusKit-Example-'+source.tag+'.pdf',source.file,'application/pdf');
   else replace(null,'A');
 });
 for(const type of ['dragover','drop'])window.addEventListener(type,e=>{
   if(!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;
   e.preventDefault();if(working||modal.open||type!=='drop')return;
   const files=e.dataTransfer.files;
   if(files.length!==1)toast(t('一次选择一份 PDF','Open one PDF at a time'));else replace(files[0]);
 });
 on('language',()=>{
   stop();toggle();FlowBoot.display();
   if(!source)return;
   if(source.tag&&!source.pages.some(s=>s.order||s.undo||s.pasted)){
     const view=mode,i=chosen;
     load(null,source.tag,()=>{chosen=i;mode=view;render();});
   }else render();
 });
 load(null,'A');
})();
