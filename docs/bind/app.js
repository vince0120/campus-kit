'use strict';
(() => {
  const {$,h,icon,download,toast}=Kit,B=Binder;
  let pages=[],which=0,demo=true,mode='',drag=null,dragPage=null,working=false,cancelled=false,result,previewURL='',stageId=0;
  const current=()=>pages[which];
  const area=$('canvas'),dlg=$('dialog');
  const message=(s,bad=false)=>{$('message').textContent=s;$('message').className=bad?'error':'note';$('message').hidden=!s;};
  const encode=(canvas,q)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b&&b.type==='image/jpeg'?resolve(b):reject(Error('浏览器无法编码此图片')),'image/jpeg',q));
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  function sample(i) {
    const c=canvas(1200,1660),x=c.getContext('2d');
    x.fillStyle='#fffefa';x.fillRect(0,0,c.width,c.height);
    x.strokeStyle='#dbe9f5';x.lineWidth=2;
    for(let y=310;y<1580;y+=82){x.beginPath();x.moveTo(63,y);x.lineTo(1137,y);x.stroke();}
    x.fillStyle='#253f65';x.font='600 54px Microsoft YaHei';x.fillText('高等数学 · 练习四',82,126);
    x.fillStyle='#6b7b93';x.font='32px Microsoft YaHei';x.fillText('课堂练习　/　示例页 '+(i+1),84,194);
    x.fillText('学号　00000000',815,128);
    x.fillStyle='#275999';x.font='bold 40px Microsoft YaHei';
    const topics=['求曲线和横轴围成的面积','用导数判断函数的极值','求数列的极限'];
    x.fillText('0'+(i+1)+'　'+topics[i],86,292);
    x.font='48px Cambria, serif';x.fillStyle='#223961';
    const lines=[
      ['f(x) = 4 − x²','4 − x² = 0     ⇒     x = ±2','S = ∫₋₂² (4 − x²) dx','   = [ 4x − x³ / 3 ]₋₂²','   = 32 / 3'],
      ['f(x) = x² − 4x + 3','f′(x) = 2x − 4','f′(x) = 0     ⇒     x = 2','f″(2) = 2 > 0','f(2) = −1'],
      ['aₙ = (3n + 1) / (2n + 5)','     = (3 + 1/n) / (2 + 5/n)','1/n → 0,    5/n → 0','aₙ → 3 / 2']
    ];
    lines[i].forEach((s,j)=>x.fillText(s,150,440+98*j));
    const axis=[580,320,200][i];
    x.lineWidth=4;x.strokeStyle='#536986';x.beginPath();x.moveTo(200,1370);x.lineTo(990,1370);x.moveTo(axis,970);x.lineTo(axis,1510);x.stroke();
    x.fillStyle='#7ea4df55';x.strokeStyle='#235fa6';x.lineWidth=6;x.beginPath();
    if(i<2) {
      for(let t=-300;t<=300;t+=2) {
        const y=i===0?1370-280*(1-(t/260)**2):1440-250*(t/260)**2;
        if(!i&&Math.abs(t)>260)continue;
        x.lineTo(580+t,y);
      }
      x.stroke();if(!i)x.fill();
    }else{
      for(let n=1;n<=14;n++){
        x.fillStyle='#275999';x.beginPath();x.arc(200+n*52,1370-220*(3*n+1)/(2*n+5),7,0,Math.PI*2);x.fill();
      }
    }
    x.font='italic 38px Cambria';x.fillStyle='#284872';x.fillText(i===2?'n':'x',1004,1380);x.fillText(i===2?'aₙ':'y',axis-26,955);
    return c;
  }
  function statePage(blob,width,height){return {blob,width,height,state:B.start(),history:[],thumb:''};}
  async function draw(p,target,longest,gray=false){
    const g=B.geometry(p.width,p.height,p.state,longest);
    const source=await createImageBitmap(p.blob,{imageOrientation:'from-image'});
    try {
      target.width=g.outW;target.height=g.outH;
      const ctx=target.getContext('2d',{alpha:false});
      ctx.fillStyle='#fff';ctx.fillRect(0,0,target.width,target.height);
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      ctx.setTransform(...g.matrix);ctx.drawImage(source,0,0);ctx.resetTransform();
      if(gray){
        const pixels=ctx.getImageData(0,0,target.width,target.height),d=pixels.data;
        for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=Math.round(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2]);
        ctx.putImageData(pixels,0,0);
      }
      ctx.fillStyle='#101010';for(const rect of g.masks)ctx.fillRect(...rect);
    }finally{source.close();}
  }
  function fitStage(){
    const w=$('stage').clientWidth-40,h=$('stage').clientHeight-40;
    const scale=Math.min(w/area.width,h/area.height);
    $('sheet').style.width=Math.floor(scale*area.width)+'px';
    $('sheet').style.height=Math.floor(scale*area.height)+'px';
  }
  new ResizeObserver(fitStage).observe($('stage'));
  function invalidate(){
    result=null;$('view').hidden=true;$('report').hidden=true;
  }
  function setMode(value){
    mode=value;drag=null;$('rect').hidden=true;
    for(const k of ['crop','mask'])$(k).setAttribute('aria-pressed',String(k===mode));
    $('sheet').classList.toggle('editing',!!mode);
    $('hint').textContent=mode==='crop'?'拖出要保留的区域。松开后立即裁剪。':mode==='mask'?'拖出要遮住的区域。可连续框选，再点“遮盖”退出。':
      pages.length?'点“裁剪”或“遮盖”后，在图上拖出矩形。':'支持拖放文件，也可以按 Ctrl + V 粘贴截图。';
  }
  function stats(){
    $('count').textContent=pages.length+' 页';
    $('demo').hidden=!demo;
    $('weight').textContent=B.format(pages.reduce((n,p)=>n+p.blob.size,0));
    $('current').textContent=pages.length?(which+1)+' / '+pages.length:'';
    $('up').disabled=!which;$('down').disabled=which>=pages.length-1;
    $('undo').disabled=!current()?.history.length;
    for(const id of ['rotate','reset','mask','crop','delete','build'])$(id).disabled=!pages.length;
    $('empty').hidden=!!pages.length;
    $('more').disabled=pages.length>=32;
    $('more').textContent=demo?'换图':'添加';
  }
  function rail(){
    $('pages').innerHTML=pages.map((p,i)=>'<button class="thumb" aria-pressed="'+(which===i)+'" data-i="'+i+'" draggable="true"><img alt="" draggable="false" src="'+p.thumb+'"><span>第 '+(i+1)+' 页'+(p.state.masks.length?' · 已遮':'')+'</span></button>').join('');
    const list=$('pages'),b=list.querySelector('[aria-pressed=true]');
    if(b){
      const a=list.getBoundingClientRect(),r=b.getBoundingClientRect();
      if(r.top<a.top)list.scrollTop-=a.top-r.top;
      if(r.bottom>a.bottom)list.scrollTop+=r.bottom-a.bottom;
      if(r.left<a.left)list.scrollLeft-=a.left-r.left;
      if(r.right>a.right)list.scrollLeft+=r.right-a.right;
    }
    stats();
  }
  async function display(){
    const token=++stageId,p=current();
    $('sheet').hidden=true;stats();
    if(!p)return;
    try{
      const tmp=canvas(1,1);
      await draw(p,tmp,1760,$('gray').checked);
      if(token!==stageId)return;
      area.width=tmp.width;area.height=tmp.height;
      area.getContext('2d').drawImage(tmp,0,0);
      tmp.width=tmp.height=1;
      fitStage();$('sheet').hidden=false;
      const thumb=canvas(1,1);
      const z=160/Math.max(area.width,area.height);
      thumb.width=Math.max(1,Math.round(area.width*z));thumb.height=Math.max(1,Math.round(area.height*z));
      thumb.getContext('2d').drawImage(area,0,0,thumb.width,thumb.height);
      p.thumb=thumb.toDataURL('image/jpeg',0.78);rail();
    }catch(e){message(e.message,true);}
  }
  function choose(i){
    which=Math.max(0,Math.min(i,pages.length-1));setMode('');rail();display();
  }
  function update(state,record=true){
    const p=current();if(!p)return;
    const g=B.geometry(p.width,p.height,state,1760);
    if(g.outW<20||g.outH<20)throw Error('选择过小，请重新框选');
    if(record){p.history.push(p.state);if(p.history.length>40)p.history.shift();}
    p.state=state;invalidate();display();
  }
  function reorder(from,to){
    if(to<0||to>=pages.length||from===to)return;
    const p=pages.splice(from,1)[0];pages.splice(to,0,p);invalidate();choose(to);
  }
  async function input(list){
    if(working||!list.length)return;
    const files=Array.from(list),free=demo?32:32-pages.length;
    if(files.length>free){message('最多 32 页，本次还可以添加 '+free+' 张。',true);return;}
    working=true;
    const added=[],invalid=[];
    $('work').inert=true;$('open').disabled=true;$('clean').disabled=true;$('more').disabled=true;$('build').disabled=true;
    try{
      for(const [i,f] of files.entries()){
        message('正在读取第 '+(i+1)+' / '+files.length+' 张照片…');
        try{
          if(!/^image\/(jpeg|png|webp)$/i.test(f.type)||f.size>25*1024*1024)throw Error('格式或大小不符合要求');
          const bitmap=await createImageBitmap(f,{imageOrientation:'from-image'});
          try{
            const w=bitmap.width,h=bitmap.height;
            if(w*h>50000000||Math.min(w,h)<25||Math.max(w,h)/Math.min(w,h)>24)throw Error('图片尺寸不支持');
            const p=statePage(f,w,h),s=160/Math.max(w,h);
            const thumb=canvas(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)));
            thumb.getContext('2d').drawImage(bitmap,0,0,thumb.width,thumb.height);
            p.thumb=thumb.toDataURL('image/jpeg',.75);added.push(p);
          }finally{bitmap.close();}
        }catch{invalid.push(i+1);}
      }
      if(added.length) {
        if(demo)pages=[];
        const pos=pages.length;pages.push(...added);demo=false;invalidate();choose(pos);
      }
      message(invalid.length?'已加入 '+added.length+' 张。第 '+invalid.join('、')+' 张未读入，请检查格式和大小。':'',!!invalid.length);
    }finally{
      $('work').inert=false;$('open').disabled=$('clean').disabled=false;working=false;stats();
    }
  }
  for(const k of ['open','pick','more'])$(k).onclick=()=>$('files').click();
  $('files').onchange=()=>{input(Array.from($('files').files));$('files').value='';};
  window.addEventListener('paste',e=>{
    if(dlg.open||e.target.matches('input,textarea')||!e.clipboardData?.files.length)return;
    e.preventDefault();input(e.clipboardData.files);
  });
  window.addEventListener('dragover',e=>{e.preventDefault();if(!dlg.open&&dragPage===null)document.body.classList.add('hover');});
  window.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('hover');});
  window.addEventListener('drop',e=>{
    e.preventDefault();document.body.classList.remove('hover');
    if(!dlg.open&&dragPage===null)input(e.dataTransfer.files);
  });
  $('pages').onclick=e=>{const b=e.target.closest('[data-i]');if(b&&!working)choose(+b.dataset.i);};
  $('pages').ondragstart=e=>{const b=e.target.closest('[data-i]');if(!b||working)return;dragPage=+b.dataset.i;e.dataTransfer.setData('text/plain',String(dragPage));};
  $('pages').ondragover=e=>{
    e.preventDefault();if(dragPage===null)return;
    for(const el of $('pages').children)el.classList.toggle('drag',el===e.target.closest('[data-i]'));
  };
  $('pages').ondragend=()=>{dragPage=null;for(const el of $('pages').children)el.classList.remove('drag');};
  $('pages').ondrop=e=>{
    const b=e.target.closest('[data-i]');if(!b||dragPage===null)return;
    e.preventDefault();e.stopPropagation();reorder(dragPage,+b.dataset.i);dragPage=null;
    for(const el of $('pages').children)el.classList.remove('drag');
  };
  $('up').onclick=()=>reorder(which,which-1);
  $('down').onclick=()=>reorder(which,which+1);
  $('delete').onclick=()=>{if(!current())return;pages.splice(which,1);invalidate();choose(which);};
  $('clean').onclick=()=>{
    if(!demo&&pages.length&&!confirm('清空当前页序和所有编辑？原图不受影响。'))return;
    demo=false;pages=[];invalidate();choose(0);message('');
  };
  $('rotate').onclick=()=>{setMode('');update(B.turn(current().state));};
  $('undo').onclick=()=>{setMode('');const p=current();if(p.history.length)update(p.history.pop(),false);};
  $('reset').onclick=()=>{setMode('');update(B.start());};
  for(const k of ['mask','crop'])$(k).onclick=()=>setMode(k===mode?'':k);
  function point(e){
    const r=area.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
  }
  area.onpointerdown=e=>{
    if(!mode||e.button!==0||!e.isPrimary)return;
    e.preventDefault();drag={id:e.pointerId,p:point(e)};
    area.setPointerCapture(e.pointerId);
    $('rect').className=mode==='mask'?'black':'';
  };
  area.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const b=B.box(...drag.p,...point(e));
    Object.assign($('rect').style,{left:b.x*100+'%',top:b.y*100+'%',width:b.w*100+'%',height:b.h*100+'%'});
    $('rect').hidden=false;
  };
  area.onpointercancel=area.onlostpointercapture=()=>{drag=null;$('rect').hidden=true;};
  area.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const b=B.box(...drag.p,...point(e));drag=null;$('rect').hidden=true;
    if(b.w*area.clientWidth<4||b.h*area.clientHeight<4){toast('请拖出更大的矩形');return;}
    const state=current().state,rect=B.mapSelection(state.crop,b);
    try{
      if(mode==='crop'){update({...state,crop:rect});setMode('');}
      else if(mode==='mask')update({...state,masks:[...state.masks,rect]});
    }catch(err){toast(err.message);}
  };
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dlg.open)setMode('');});
  const limits=()=>{for(const b of $('presets').children)b.setAttribute('aria-pressed',String(+b.dataset.limit===+$('limit').value));};
  $('presets').onclick=e=>{if(e.target.dataset.limit){$('limit').value=e.target.dataset.limit;limits();invalidate();}};
  $('limit').oninput=()=>{limits();invalidate();};
  $('numbers').onchange=$('orientation').onchange=invalidate;
  $('gray').onchange=()=>{invalidate();display();};
  function cleanURL(){if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';}
  dlg.addEventListener('close',cleanURL);
  function popup(heading,body,style=''){
    dlg.className=style;
    dlg.innerHTML='<div class="body"><div class="between"><h2 id="popupTitle">'+heading+'</h2><button class="close" id="close" aria-label="关闭">'+icon('close')+'</button></div>'+body+'</div>';
    dlg.setAttribute('aria-labelledby','popupTitle');
    $('close').onclick=()=>{if(working)cancelled=true;else dlg.close();};
    if(!dlg.open)dlg.showModal();
  }
  dlg.addEventListener('cancel',e=>{if(working){e.preventDefault();cancelled=true;}});
  function preview(){
    if(!result)return;
    const {bytes,pages:imgs}=result;
    const low=imgs.some(p=>p.level>=6||Math.max(p.width,p.height)<1000);
    popup('检查生成结果',
      '<div class="between wrap"><div class="row"><button id="prev" aria-label="查看上一页">'+icon('left')+'</button><strong id="page"></strong><button id="next" aria-label="查看下一页">'+icon('right')+'</button></div>'+
      '<button class="link" id="zoom">查看原始像素</button></div>'+
      '<div id="viewer"><img id="encoded" alt="最终写入 PDF 的压缩图片"></div><p id="stats"></p>'+
      (low?'<p class="error">部分页面分辨率较低或压缩较强，请检查细小文字。</p>':'')+
      '<div class="between wrap"><div><strong>'+B.format(bytes.length)+'</strong><p class="hint">'+bytes.length.toLocaleString('zh-CN')+' 字节 · '+imgs.length+' 页 · A4</p></div>'+
      '<button id="savePdf" class="primary">'+icon('download')+'下载 PDF</button></div>','preview');
    let i=0;
    function setZoom(on){
      $('viewer').classList.toggle('zoom',on);
      $('zoom').textContent=on?'适合窗口':'查看原始像素';
      $('viewer').scrollTop=$('viewer').scrollLeft=0;
    }
    function show(){
      const p=imgs[i];cleanURL();setZoom(false);
      previewURL=URL.createObjectURL(new Blob([p.bytes],{type:'image/jpeg'}));
      $('encoded').src=previewURL;
      $('page').textContent=(i+1)+' / '+imgs.length;
      $('prev').disabled=i===0;$('next').disabled=i===imgs.length-1;
      $('stats').textContent=p.width+' × '+p.height+' 像素 · '+B.format(p.bytes.length)+' · '+pages[i].state.masks.length+' 处遮盖操作。预览为嵌入图片，不含页边距与页码。';
    }
    $('prev').onclick=()=>{i--;show();};
    $('next').onclick=()=>{i++;show();};
    $('zoom').onclick=$('encoded').onclick=()=>setZoom(!$('viewer').classList.contains('zoom'));
    $('savePdf').onclick=()=>{
      if(!result||result.bytes.length>Math.round(+$('limit').value*1000000))return;
      download(B.normalizeName($('name').value),result.bytes,'application/pdf');
    };
    show();
  }
  $('view').onclick=preview;
  $('build').onclick=async()=>{
    if(working||!pages.length)return;
    const max=Math.round(+$('limit').value*1000000);
    if(!$('limit').validity.valid||max<50000||max>50000000){$('limit').focus();toast('请输入 0.05 到 50 之间的数字，最多两位小数');return;}
    working=true;cancelled=false;invalidate();setMode('');
    popup('正在整理图片','<progress id="progress"></progress><p id="progressLabel" class="hint"></p><button id="abort">取消生成</button>');
    $('abort').onclick=()=>{cancelled=true;};
    const check=()=>{if(cancelled)throw Error('已取消生成');};
    try{
      result=await B.fit(pages.length,max,async(i,longest,q)=>{
        check();
        const target=canvas(1,1);
        try{
          await draw(pages[i],target,longest,$('gray').checked);check();
          const jpeg=await encode(target,q);check();
          return {bytes:new Uint8Array(await jpeg.arrayBuffer()),width:target.width,height:target.height};
        } finally {target.width=target.height=1;}
      },$('orientation').value,$('numbers').checked,(i,level)=>{
        $('progressLabel').textContent=(level?'正在调整压缩，':'')+'处理第 '+(i+1)+' 页，共 '+pages.length+' 页';
      });
      check();
      $('report').className='note';$('report').textContent='PDF 共 '+pages.length+' 页，'+B.format(result.bytes.length)+'，在上限内。';
      $('report').hidden=false;$('view').hidden=false;
      preview();
    }catch(e){
      result=null;dlg.close();$('report').hidden=false;
      $('report').className='error';$('report').textContent=e.message;
      $('report').scrollIntoView({block:'nearest'});
    }finally{working=false;}
  };
  $('help').onclick=()=>popup('整理作业照片',
    '<p>选择 JPG、PNG 或 WebP 图片，也可拖入或粘贴。第一次加入会替换全部示例。后续操作只改变当前工作区。最多 32 页，每张不超过 25 MB 和 5000 万像素。</p>'+
    '<p>桌面上可拖动缩略图排序，手机可用前移和后移。按需旋转、裁掉空白或手动遮盖。裁剪只保留框内，遮盖把框内写成深色。请多留边缘并核对。</p>'+
    '<p>设置文件名和大小，生成后点击图片查看原始像素。以实际 PDF 字节数判定是否达标，每页一张图。文件接近上限时可适当留量。</p>'+
    '<div class="note">重新编码会有画质损失，导出文件为图片型 PDF。只处理允许转为图片的材料。不会识别个人信息或自动提交。页面刷新后需重新选择照片。</div>');
  for(const [k,s] of Object.entries({open:'plus',up:'left',down:'right',delete:'trash',build:'download'}))$(k).innerHTML=icon(s)+$(k).textContent;
  async function boot(){
    limits();setMode('');stats();
    const samples=[];
    for(let i=0;i<3;i++){
      const c=sample(i);
      const p=statePage(await encode(c,.92),c.width,c.height);
      const thumb=canvas(112,155);
      thumb.getContext('2d').drawImage(c,0,0,112,155);
      p.thumb=thumb.toDataURL('image/jpeg',.8);samples.push(p);
      c.width=c.height=1;
    }
    if(demo&&!working){pages=samples;choose(0);}
  }
  boot().catch(e=>{demo=false;choose(0);message(e.message,true);});
})();
