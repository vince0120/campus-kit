'use strict';
(()=>{
 const {$,h,icon,toast,download}=Kit,F=BubbleForm,S=BubbleScan,Q=BubbleQuiz,C=CardPhoto;
 const set=(id,value)=>$(id).textContent=value;
 const dlg=$('dialog');
 let photo=null,scan=null,points=null,n=0,items=[],key='',index=0,example=false,working=false,problem='';
 let report=null,retry=null,attempt=[],dirty=false;
 const active=()=>retry?attempt:items.slice(0,n);
 const skipped=i=>!retry&&key[i]==='?';
 const pending=()=>active().flatMap((item,i)=>!item.choice&&!skipped(i)?[i]:[]);
 const number=i=>retry?retry.revisit[i].number:i+1;
 const button=(id,title,css='')=>'<button id="'+id+'" class="'+css+'">'+title+'</button>';
 function error(msg=''){
   const node=dlg.open?$('modalError'):$('error');
   node.hidden=!msg;node.textContent=msg;
   if(msg)node.scrollIntoView({block:'nearest'});
 }
 function safe(fn){try{error();fn();}catch(e){error(e.message);}}
 function show(title,body){
   dlg.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2><button class="close" aria-label="关闭" id="close">'+icon('close')+'</button></div>'+
     body+'<p class="error" id="modalError" role="alert" hidden></p></div>';
   dlg.setAttribute('aria-labelledby','dialogTitle');
   $('close').onclick=()=>dlg.close();
   if(!dlg.open)dlg.showModal();
   dlg.scrollTop=0;
 }
 function ask(title,msg,fn){
   show(title,'<p>'+msg+'</p><div class="actions">'+button('ok','确认','primary')+button('stay','返回')+'</div>');
   $('stay').onclick=()=>dlg.close();$('ok').onclick=()=>{dlg.close();fn();};
 }
 function leave(fn){
   if(working)return;
   if((n||photo)&&!example)ask('替换当前练习？','当前照片、作答和结果将清空。需要留存时，请先下载结果。',fn);
   else fn();
 }
 function zoom(on){
   $('photoBox').classList.toggle('large',on);
   set('zoom',on?'适应':'放大');$('photoBox').scrollTo(0,0);
 }
 function release(){
   if(photo){photo.canvas.width=photo.canvas.height=1;photo=null;}
   scan=null;points=null;items=[];n=0;index=0;key='';report=null;retry=null;attempt=[];problem='';
   dirty=false;example=false;zoom(false);$('overview').width=$('overview').height=1;
   $('strip').getContext('2d').clearRect(0,0,$('strip').width,$('strip').height);
   $('items').replaceChildren();$('report').replaceChildren();
   if(!dlg.open)dlg.replaceChildren();
   error();
 }
 async function importPhoto(file,size,answers,demo=false){
   if(working)return;
   working=true;$('busy').hidden=false;set('busy',demo?'正在读取示例…':'正在核对四角和行定位标记…');
   document.querySelector('main').inert=true;
   try{
     const image=await C.open(file,demo);
     release();photo=image;n=size;key=answers;example=demo;
     try{read();}catch(e){problem=e.message;points=[];render();}
   }catch(e){error(e.message||'照片无法打开，请先转为普通 JPEG 或 PNG。');render();}
   finally{working=false;document.querySelector('main').inert=false;$('busy').hidden=true;}
 }
 function read(pos){
   const result=S.scan(photo.frame,pos);
   scan=result;points=null;problem='';
   items=Q.start(60,scan);report=null;retry=null;attempt=[];
   index=pending()[0]??0;
   dirty=!example;zoom(false);render();
 }
 function setup(mode,file){
   const current=mode==='current';
   const title=current?'题数与参考答案':mode==='manual'?'直接作答':'读取 CK60 照片';
   show(title,'<label class="row">本次题数<input id="count" type="number" min="1" max="60" step="1" value="'+(current?n:20)+'"></label>'+
    '<p class="hint">从第 1 题连续核对，最多 60 题。只计所选题数，卡片后面的格子不参与。</p>'+
    '<label class="field">参考答案（可以答完再填）<textarea rows="4" spellcheck="false" id="key" autocapitalize="characters" maxlength="3000" placeholder="如 ABCDA　或　1.A 2.B 3.C 4.D 5.A"></textarea></label>'+
    '<p class="hint">每题 A 至 E，只选一个。用 ? 保留题号并跳过计分。支持分组，如 1-5 ABCDE 6-8 ACD。</p>'+
    '<div class="between wrap"><small id="keyHint"></small>'+button('sync','题数跟随答案','link')+'</div>'+
    button('apply',current?'应用设置':mode==='manual'?'开始作答':'识别照片','primary full'));
   $('key').value=current?key:'';
   function hint(){
     const raw=$('key').value.trim();
     try{
       const k=raw?Q.key(raw):'';
       set('keyHint',k?'共 '+k.length+' 题，计分 '+k.replaceAll('?','').length+' 题':'尚未填写参考答案');
       $('sync').disabled=!k;
     }catch(e){set('keyHint',e.message);$('sync').disabled=true;}
     error();
   }
   $('key').oninput=hint;
   $('sync').onclick=()=>safe(()=>{$('count').value=Q.key($('key').value).length;hint();});
   $('apply').onclick=()=>safe(()=>{
     const size=Q.count(Number($('count').value)),answers=$('key').value.trim()?Q.key($('key').value):'';
     if(answers&&answers.length!==size)throw Error('参考答案有 '+answers.length+' 题，请核对题数或使用「题数跟随答案」');
     dlg.close();
     if(mode==='photo')return importPhoto(file,size,answers);
     if(!current){
       release();items=Q.start(60);
     }else{
       report=null;
     }
     n=size;key=answers;index=pending()[0]??Math.min(n-1,index);
     dirty=!example;render();
     if(mode==='manual')$('editor').scrollIntoView({block:'nearest'});
   });
   hint();
 }
 function photoPanel(){
   $('photo').hidden=!photo||!!retry;
   if(!photo||retry)return;
   const picking=!!points;
   $('photoBox').classList.toggle('pick',picking);
   $('manualAlign').hidden=picking;$('tips').hidden=!picking;
   $('photoHint').hidden=picking;
   set('aligned',picking?'请点选四角':(scan.manual?'手动':'自动')+' · '+scan.valid+'/80');
   if(picking){
     set('pointHint','按任意顺序点选四角黑色方块的中心。已选 '+points.length+' / 4 个。可放大后点选。');
     $('exitAlign').hidden=!scan;$('backPoint').disabled=$('restart').disabled=!points.length;
     $('acceptCorners').disabled=points.length!==4;
   }
   C.draw($('overview'),photo,scan,items.slice(0,n),index,points);
 }
 function nav(){
   const all=active();
   $('items').innerHTML=all.map((r,i)=>'<button data-q="'+i+'" aria-pressed="'+(i===index)+'" class="'+(skipped(i)?'skip':r.choice?'':'pending')+
     '" aria-label="第 '+number(i)+' 题，'+(skipped(i)?'暂不计分':Q.name(r.choice))+'"><span>'+number(i)+'</span><b>'+
       (r.choice==='-'?'空':r.choice==='X'?'×':r.choice||'·')+'</b></button>').join('');
 }
 function editor(){
   const list=active(),r=list[index],left=pending();
   set('mode',retry?'错题重练':photo?'核对涂点':'直接作答');
   set('progress','待确认 '+left.length+' / '+list.length);
   $('settings').hidden=!!retry;
   $('exitRetry').hidden=!retry;
   set('which',(retry?'原第 ':'第 ')+number(index)+' 题');
   set('state',skipped(index)?'暂不计分':r.choice?(r.edited?'已记录 · ':'拟选 ')+Q.name(r.choice):Q.reasons[r.reason]);
   $('state').classList.toggle('ok',!!r.choice||skipped(index));
   $('strip').hidden=!scan||!!retry;
   if(scan&&!retry)C.detail($('strip'),photo,scan,index);
   for(const b of document.querySelectorAll('[data-option]'))b.setAttribute('aria-pressed',String(r.choice===b.dataset.option));
   $('reset').disabled=!r.edited;
   $('invalid').hidden=!photo||!!retry;
   const explanations={
     multiple:'有不止一处涂黑。请看原图，选择实际答案或记为多涂无效。',
     empty:'没有读到明显涂点。确认未作答时请选择「记为空题」。',
     faint:'涂点较浅或可能有擦痕。请查看照片后手动确认。',
     geometry:'本行定位不稳定。请对照纸面题号和原图，手动录入。',
     single:'特写来自照片，依次对应下方 A 至 E。看错时可直接改选。',
     manual:retry?'请回到原试卷，独立作答。按左右键可换题。':'可用键盘 A 至 E 作答，左右键换题。下一待核对会跳到未填题。'
   };
   set('explain',skipped(index)?'参考答案是 ?，本题不计分。':explanations[r.reason]);
   $('prev').disabled=!index;$('next').disabled=index===list.length-1;
   $('unsure').disabled=!left.length||left.length===1&&left[0]===index;
   set('unsure',retry||!photo?'下一未答':'下一待核对');
   set('keyStatus',retry?'只重练原错题':key?'已填 '+key.length+' 题答案':'未填参考答案');
   set('caution',left.length?'还有 '+left.length+' 题需要确认。'+(photo&&!retry?'空题、多涂和存疑项均不自动选答案。':'空题请手动标记。'):
     retry?'完成后可对照第一次的作答。':!key?'作答已记录。填入参考答案后才能核对。':photo?
     '待确认项已处理。请检查其余涂点和题号是否与纸面一致，再查看结果。':'全部题目已记录，请核对后查看结果。');
   set('finish',left.length?'前往待确认题':retry?'查看重练结果':key?'核对完毕，查看结果':'填写参考答案');
   nav();
 }
 function render(){
   $('demo').hidden=!example;set('demo','示例 · '+n+' 题');
   $('grid').hidden=!!report;
   $('grid').classList.toggle('simple',!photo||!!retry);
   $('grid').classList.toggle('aligning',!!points);
   $('report').hidden=!report;
   $('clear').disabled=!n;
   if(report)return results();
   const canWork=n&&items.length&&!points;
   $('editor').hidden=!canWork;$('unreadable').hidden=!!canWork;
   if(!canWork){
     $('unreadable').querySelector('h2').textContent=!n?'开始一次自测':'核对卡片位置';
     set('why',!n?'先打印空卡，或直接点选作答。':problem||'请在原图中点出四角定位点。');
     $('why').className=problem?'error':'note';
   }
   photoPanel();
   if(canWork)editor();
 }

 function results(){
   const z=report,t=z.totals,again=!!retry;
   const metric=(label,v)=>'<div><b>'+v+'</b><small>'+label+'</small></div>';
   const rows=z.entries.map(r=>'<tr class="'+(['right','skip'].includes(r.status)?'':'bad')+'"><td>'+(r.original||r.number)+
     '</td><td>'+Q.name(r.choice)+'</td><td>'+(r.target==='?'?'–':r.target)+'</td><td>'+Q.outcome[r.status]+'</td></tr>').join('');
   const chips=z.revisit.map(r=>'<button data-miss="'+(r.number-1)+'"><b>第 '+(r.original||r.number)+' 题</b>'+
     Q.name(r.choice)+' → <b class="correct">'+r.target+'</b></button>').join('');
   $('report').innerHTML='<div class="between wrap"><h2>'+(again?'重练结果':'本次自测')+'</h2>'+
    '<div class="actions">'+button('revise',again?'核对重练作答':'返回核对','link')+button('allCsv','下载明细')+'</div></div>'+
    '<div class="results">'+metric('正确 / 计分',t.right+'<em> / '+z.graded+'</em>')+metric('正确率',z.percent+'%')+
    metric('答错',t.wrong)+metric('空题 / 无效',t.blank+'<em> / '+t.invalid+'</em>')+'</div>'+
    '<p class="hint">'+(again?'保留原题号，初次有 '+retry.revisit.length+' 题需复习。':
    '单选每题 1 分，空题和无效作答记 0 分。跳过 '+t.skip+' 题。仅供个人练习。')+'</p>'+
    (chips?'<h3>需要再看的 '+z.revisit.length+' 题</h3><div class="miss">'+chips+'</div>'+
      '<p class="hint">左侧为作答，右侧为参考答案。点题号返回核对。</p>':'<p class="note">这次计分的题目全部答对了。</p>')+
    '<details><summary>逐题明细</summary><div class="scroll"><table><thead><tr><th>题号</th><th>作答</th><th>参考</th><th>结果</th></tr></thead><tbody>'+rows+'</tbody></table></div></details>'+
    '<div class="actions">'+(again?button('first','返回初次结果','soft'):'')+
    (chips?button('missCsv','下载错题 CSV'):'')+
    (again||chips?button('retry',again?'再练原错题':'只重练错题','primary'):'')+'</div>';
   $('allCsv').onclick=()=>download(again?'重练明细.csv':'自测明细.csv',Q.csv(z),'text/csv;charset=utf-8');
   if(chips)$('missCsv').onclick=()=>download(again?'重练错题.csv':'自测错题.csv',Q.csv(z,true),'text/csv;charset=utf-8');
   const reopen=i=>{report=null;index=i;render();$('editor').scrollIntoView({block:'nearest'});};
   $('revise').onclick=()=>reopen(0);
   for(const b of $('report').querySelectorAll('[data-miss]'))b.onclick=()=>reopen(Number(b.dataset.miss));
   if(again)$('first').onclick=first;
   if(again||chips)$('retry').onclick=()=>{
     if(!retry)retry=report;
     attempt=Q.start(retry.revisit.length);report=null;index=0;
     $('report').replaceChildren();$('strip').getContext('2d').clearRect(0,0,615,120);
     render();$('editor').scrollIntoView({block:'nearest'});
   };
 }
 function first(){
   report=retry;retry=null;attempt=[];index=0;render();$('report').scrollIntoView({block:'start'});
 }
 $('exitRetry').onclick=()=>{
   if(attempt.some(t=>t.choice))ask('退出重练？','本轮重练的选项将清空，保留初次结果。',first);
   else first();
 };
 function goto(i,scroll=false){
   if(i<0||i>=active().length)return;
   index=i;render();
   if(scroll)$('inspector').scrollIntoView({block:'nearest'});
 }
 function answer(value){
   const list=retry?attempt:items;
   if(report||!list[index]||points||working)return;
   list[index]=value===null?Q.reset(list[index]):Q.choose(list[index],value);
   dirty=!example;
   if(value!==null&&(retry||!scan)&&index<active().length-1)index++;
   render();
 }
 $('answers').innerHTML=[...Q.options].map(s=>'<button data-option="'+s+'">'+s+'</button>').join('');
 for(const b of document.querySelectorAll('[data-option]'))b.onclick=()=>answer(b.dataset.option);
 $('reset').onclick=()=>answer(null);
 $('prev').onclick=()=>goto(index-1);$('next').onclick=()=>goto(index+1);
 $('items').onclick=e=>{
   const b=e.target.closest('[data-q]');
   if(b)goto(Number(b.dataset.q),true);
 };
 $('unsure').onclick=()=>{
   const list=pending();if(list.length)goto(list.find(i=>i>index)??list[0],true);
 };
 $('settings').onclick=()=>setup('current');
 $('finish').onclick=()=>safe(()=>{
   const left=pending();
   if(left.length)return goto(left[0],true);
   if(!key&&!retry)return setup('current');
   if(retry)report=Q.retry(retry,attempt.map(t=>t.choice));
   else report=Q.grade(active(),key);
   render();$('report').scrollIntoView({block:'start'});
 });
 window.addEventListener('keydown',e=>{
   if(dlg.open||working||report||!items.length||points||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault();goto(index+(e.key==='ArrowLeft'?-1:1));
   }else if(/^[a-e]$/i.test(e.key)){e.preventDefault();answer(e.key.toUpperCase());}
 });
 $('zoom').onclick=()=>zoom(!$('photoBox').classList.contains('large'));
 $('overview').onclick=e=>{
   if(!photo)return;
   const box=e.currentTarget.getBoundingClientRect();
   const p=[(e.clientX-box.left)/box.width*photo.frame.w,(e.clientY-box.top)/box.height*photo.frame.h];
   if(points){
     if(points.length>=4)return toast('已选 4 个定位点，可以核对或撤销');
     if(points.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<16))return toast('此处已有定位点');
     points.push(p);photoPanel();
   }else if(scan){
     const i=C.hit(scan,p,n);
     if(i>=0)goto(i,true);else toast('请点击本次题数范围内的涂点行');
   }
 };
 $('manualAlign').onclick=()=>{points=[];problem='';render();};
 $('backPoint').onclick=()=>{points.pop();photoPanel();};
 $('restart').onclick=()=>{points=[];problem='';render();};
 $('exitAlign').onclick=()=>{points=null;problem='';render();};
 $('acceptCorners').onclick=()=>{
   const check=()=>{
     try{read(points);$('editor').scrollIntoView({block:'nearest'});}
     catch(e){problem=e.message;render();toast('定位失败，请重选或重拍');}
   };
   if(scan&&items.some(r=>r.edited))ask('按新位置重新读取？','成功定位后，会重新识别所有涂点并重置手动修改。定位失败时可取消并保留之前的作答。',check);
   else check();
 };
 $('open').onclick=()=>$('file').click();
 $('file').onchange=()=>{
   const f=$('file').files[0];$('file').value='';
   if(f)leave(()=>setup('photo',f));
 };
 $('manual').onclick=()=>leave(()=>setup('manual'));
 $('clear').onclick=()=>leave(()=>{release();render();});
 $('example').onclick=()=>leave(()=>importPhoto(null,F.key.length,F.key,true));
 $('paper').innerHTML=F.card();
 $('print').onclick=()=>show('打印空白自测卡',
   '<p>使用 A4 纵向纸，每面一页，关闭页眉页脚，按实际大小或等比缩放打印。也可以保存为 PDF。</p>'+
   '<p>每张卡固定 60 题。从左列开始，按列由上到下涂满圆圈。只做本次题数，其他留空。拍照时保留黑色方块和定位条。</p>'+
   '<p class="note">只打印空白模板，不含作答、照片或参考答案。</p>'+button('goPrint','打印空卡','primary'));
 dlg.addEventListener('click',e=>{if(e.target.id==='goPrint'){dlg.close();window.print();}});
 $('help').onclick=()=>show('如何使用纸笔自测',
   '<ol><li>选择 1 至 60 道单选题，每题 A 至 E。题干请使用自己的练习材料。打印空卡或直接点选作答。</li>'+
   '<li>只识别本工具的 CK60 卡。深色笔涂满圆，保持纸张平整，正上方拍摄整张卡片，避开反光。导入 24 MiB、3600 万像素以内的 JPEG、PNG 或 WebP 静态照片。</li>'+
   '<li>蓝框是当前题，绿色描边为已记录的选项。请对照原照片核实题号和答案，空题也需主动确认。扭曲、反光、浅涂和压缩可能导致误读。</li>'+
   '<li>可先答完再填参考答案。题号需要从 1 连续排列。不计分的题用 ? 占位。查看结果后可单独重练错题，重练时请回到原练习材料。</li></ol>'+
   '<p class="note">仅供个人练习，不用于正式评卷。内容在本机处理，刷新清空。下载表格含选项与参考答案，请妥善保管。</p>');
 window.addEventListener('beforeunload',e=>{if(dirty&&!example){e.preventDefault();e.returnValue=true;}});
 importPhoto(null,F.key.length,F.key,true);
})();
