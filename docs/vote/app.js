'use strict';
(()=>{
 const {$,h,icon,pad,toast}=Kit,C=VoteCard,P=CardPoll,V=VoteCapture,A=C.letters;
 const modal=$('modal'),url=new URL(location.href);
 let en=url.searchParams.get('lang')==='en';
 const tr=(cn,eng)=>en?eng:cn;
 const topic=()=>en?['A price rises 25%, then falls 20%. How does it compare with the original price?','Higher','The same','Lower','Cannot tell']:
   ['先涨价 25%，再降价 20%，现价和原价相比？','更高','相同','更低','无法判断'];
 const lang=document.createElement('button');
 lang.id='lang';lang.className='link';document.querySelector('nav').prepend(lang);
 let setup={q:topic(),count:12,key:'B',demo:true};
 let step=0,polls=[new Map(),new Map()],projector=null;
 let practice=structuredClone(P.demo),generation=0,video=null,stream=null,clock=0,callback=null;
 const active=()=>polls[step===2?1:0];
 const collect=()=>step===0||step===2;
 const yes=()=>!(polls[0].size+polls[1].size)||confirm(tr('这会清空两轮记录。确定继续？','Discard both rounds and continue?'));
 const button=(id,label,cls='',disabled=false)=>'<button type="button" id="'+id+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
 const name=()=>tr('举卡讨论','Card Poll');
 const phases=()=>[tr('独立作答','First vote'),tr('同伴讨论','Discuss'),tr('再次作答','Revote'),tr('对照结果','Compare')];
 function warn(msg){
   $('alert').textContent=msg;$('alert').hidden=!msg;
   if(msg)$('alert').scrollIntoView({block:'nearest'});
 }
 function stopCamera(){
   clearTimeout(clock);
   if(callback!==null&&video)video.cancelVideoFrameCallback(callback);
   callback=null;
   if(stream)for(const track of stream.getTracks())track.stop();
   if(video){video.pause();video.srcObject=null;}
   video=null;stream=null;
 }
 function close(){
   generation++;stopCamera();
   if(modal.open)modal.close();
   modal.replaceChildren();modal.className='';
 }
 function show(title,html,cls=''){
   close();
   modal.className=cls;
   modal.innerHTML='<div class="body"><div class="between"><h2 id="modalTitle">'+title+'</h2>'+button('x',icon('close',20),'close')+'</div>'+html+'</div>';
   modal.setAttribute('aria-labelledby','modalTitle');
   $('x').ariaLabel=tr('关闭','Close');$('x').onclick=close;
   modal.showModal();modal.scrollTop=0;
   return generation;
 }
 modal.oncancel=e=>{e.preventDefault();close();};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&modal.classList.contains('camera'))close();});
 addEventListener('pagehide',()=>{close();if(projector&&!projector.closed)projector.close();});
 function change(next){
   setup=next;step=0;polls=[new Map(),new Map()];
   practice=structuredClone(P.demo);
   close();warn('');render();
   if(location.hash)try{history.replaceState(null,'',location.href.split('#')[0]);}catch{}
 }
 function renderHeader(){
   document.documentElement.lang=en?'en':'zh-CN';
   document.title=name()+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent=name();
   lang.textContent=tr('EN','中文');
   $('help').innerHTML=icon('info')+tr('使用说明','Help');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   $('mode').textContent=setup.demo?tr('模拟课堂','Practice'):tr('现场','Live');
   $('subtitle').textContent=tr('一人一张纸卡。先独立作答，再讨论，看看有多少人改选。','One card per student. Vote twice and compare the same cards after discussion.');
   $('paper').innerHTML=icon('grids')+tr('打印卡片','Print cards');
   $('project').textContent=tr('投屏窗口','Projector');
   $('setup').innerHTML=icon('plus')+tr('发起投票','New poll');
   $('share').textContent=tr('分享题面','Share question');
   $('demo').textContent=tr('重放示例','Reset demo');
   $('empty').textContent=tr('清空','Clear');
   $('privacy').textContent=tr('卡号不绑定姓名。照片只在本机处理，刷新清空。仅供课堂讨论。','No roster. Images stay local. Reloading clears the poll. For classroom discussion only.');
 }
 function board(){
   return '<div class="between wrap"><span class="kicker">CK64 &nbsp; / &nbsp; '+tr('课堂提问','CLASS QUESTION')+'</span><span class="phase">'+(setup.demo?tr('模拟 · ','Demo · '):'')+phases()[step]+'</span></div>'+
    '<h2>'+h(setup.q[0])+'</h2><div class="options">'+A.map((x,i)=>'<div><b>'+x+'</b><span>'+h(setup.q[i+1])+'</span></div>').join('')+'</div>';
 }
 function render(){
   renderHeader();
   $('flow').innerHTML=phases().map((label,i)=>'<div class="phaseItem '+(i===step?'now':i<step?'past':'')+'"'+(i===step?' aria-current="step"':'')+'><span class="num">'+(i<step?icon('check',14):pad(i+1))+'</span>'+label+'</div>').join('');
   $('board').innerHTML=board();
   $('workspace').classList.toggle('final',step===3);
   if(collect())collection();
   if(step===1)discuss();
   if(step===3)result();
   sync();
 }
 function go(i){close();warn('');step=i;render();$('flow').scrollIntoView({block:'nearest'});}
 function collection(){
   const votes=active(),count=setup.count,ids=Array.from({length:count},(_,i)=>i+1);
   if(setup.demo){
     const tags=practice[step/2];
     $('stage').innerHTML='<div class="between wrap"><h2>'+tr('模拟举卡','Practice with paper cards')+'</h2>'+button('readDemo',tr('识别这组卡','Scan sample')+icon('arrow'),'primary')+'</div>'+
       '<p class="hint">'+tr('点击旋转纸卡，朝上的字母就是选项。模拟卡与打印卡使用同一套识别程序。','Tap a card to rotate it. The letter at the top is the vote. This runs the real scanner.')+'</p>'+
       '<div id="practice">'+tags.map(({id,choice},i)=>'<button data-spin="'+i+'" style="--angle:'+((i*7)%13-6)+'deg" aria-label="'+pad(id)+' '+choice+'">'+C.svg(id,choice)+'</button>').join('')+'</div>';
     for(const el of document.querySelectorAll('[data-spin]'))el.onclick=()=>{
       const card=tags[+el.dataset.spin];card.choice=A[(A.indexOf(card.choice)+1)%4];
       el.innerHTML=C.svg(card.id,card.choice);el.ariaLabel=pad(card.id)+' '+card.choice;
     };
     $('readDemo').onclick=()=>read(()=>V.practice(tags));
   }else{
     $('stage').innerHTML='<div class="scanIntro">'+C.svg(1,'B')+'<div><h2>'+tr('选项朝上，按区扫描','Hold the answer at the top')+'</h2><p class="hint">'+
       tr('让每人保留同一卡号。保持纸面平整，黑框完整，尽量只拍卡片。先取得同意，避免拍到人脸。','Keep the same card for both rounds. Scan a few at a time. Keep the border visible. Ask permission and avoid faces.')+'</p>'+
       '<div class="actions">'+button('live',tr('开启相机','Start camera'),'primary')+button('open',icon('upload')+tr('导入照片','Load photo'))+'</div></div></div>';
     $('live').onclick=camera;
     $('open').onclick=()=>$('file').click();
   }
   const unmatched=step===2?ids.filter(i=>polls[0].has(i)&&!votes.has(i)):[];
   $('panel').innerHTML='<div class="between wrap"><h2>'+tr('本轮回收','This round')+'</h2><span class="tag">'+icon('lock',13)+' '+tr('暂不显示选项','Votes hidden')+'</span></div>'+
     '<div class="n"><strong>'+votes.size+'</strong><span> / '+count+' '+tr('张','cards')+'</span></div>'+
     '<div class="meter"><div style="width:'+(100*votes.size/count)+'%"></div></div>'+
     '<div class="between wrap"><h3>'+tr('卡号','Card numbers')+'</h3><small>'+tr('点卡号补录或更正','Tap to enter or edit')+'</small></div>'+
     '<div id="cards">'+ids.map(id=>'<button data-card="'+id+'" class="'+(votes.has(id)?'got':unmatched.includes(id)?'missing':'')+'" aria-label="'+pad(id)+' '+(votes.has(id)?tr('已收','received'):tr('未收','missing'))+'">'+pad(id)+'</button>').join('')+'</div>'+
     '<p class="hint legend">'+tr('绿色已收 · 灰色未收','Green received · Gray pending')+(step===2?tr(' · 橙色待配对',' · Amber awaiting pair'):'')+'</p>'+
     (step===2?'<p class="note">'+tr('已有 ','Paired ')+P.report(...polls).pairs+tr(' 张两轮都参加。单轮记录会分开列出。',' cards so far. Single-round cards are counted separately.')+'</p>':
       '<p class="note">'+tr('讨论前先保密。第一轮结束后，邀请同学两两交换理由。','Keep the vote private. After this round, ask neighbors to explain their choices.')+'</p>')+
     button('next',(step===0?tr('进入讨论','Discuss in pairs'):tr('对照两轮','Compare rounds'))+icon('arrow'),'primary full',!votes.size);
   for(const el of document.querySelectorAll('[data-card]'))el.onclick=()=>edit(+el.dataset.card);
   $('next').onclick=()=>go(step+1);
 }
 function edit(id){
   const votes=active();
   show(tr('核对卡号 ','Review card ')+pad(id),'<p class="hint">'+phases()[step]+tr(' · 手动选择会覆盖本卡原记录。',' · This replaces this card’s earlier vote.')+'</p><div id="manual">'+A.map(x=>button('pick'+x,x,votes.get(id)===x?'primary':'')).join('')+'</div>'+
     button('remove',tr('撤销这张卡','Remove vote'),'link',!votes.has(id)));
   for(const x of A)$('pick'+x).onclick=()=>{votes.set(id,x);close();render();};
   $('remove').onclick=()=>{votes.delete(id);close();render();};
 }
 function discuss(){
   $('stage').innerHTML='<div class="pairPrompt"><span>'+icon('people',32)+'</span><div><h2>'+tr('两人一组，互相解释','Explain your choice to a neighbor')+'</h2><p>'+tr('你的理由是什么？哪一步最容易出错？什么证据会让你改变主意？','What led you to this answer? Where might you be wrong? What would change your mind?')+'</p></div></div>';
   $('panel').innerHTML='<h2>'+tr('第一轮结束','First round closed')+'</h2><div class="n"><strong>'+polls[0].size+'</strong> '+tr('张已收','cards received')+'</div>'+
     '<p class="note">'+tr('先不公布分布。请保留原卡，讨论后每人重新独立举卡。','Keep the results hidden. Everyone keeps the same card and votes independently after discussion.')+'</p>'+
     button('revote',tr('开始第二轮','Start second round')+icon('arrow'),'primary full')+button('back',tr('返回核对第一轮','Review first round'),'link full');
   $('revote').onclick=()=>go(2);$('back').onclick=()=>go(0);
 }

 function chart(r){
   if(!r.pairs)return '<h2>'+tr('暂无可对照的卡片','No matching cards')+'</h2><p class="hint">'+tr('请核对两轮是否使用了同一卡号。','Check that voters kept the same cards.')+'</p>';
   return '<div class="between wrap"><h2>'+tr('配对选择','Paired votes')+'</h2><div class="key"><span>'+tr('讨论前','Before')+'</span><span>'+tr('讨论后','After')+'</span></div></div>'+
     A.map((a,i)=>'<div class="bars"><b>'+a+'</b><div>'+[r.before,r.after].map((v,j)=>'<div aria-label="'+(j?'2':'1')+' · '+a+' · '+v[i]+'"><i style="width:'+v[i]/r.pairs*100+'%"></i><strong>'+v[i]+'</strong></div>').join('')+'</div></div>').join('')+
     (setup.key?'<p class="note" id="answer">'+tr('参考选项 ','Reference ')+setup.key+' &nbsp; · &nbsp; '+r.before[A.indexOf(setup.key)]+' → '+r.after[A.indexOf(setup.key)]+tr(' 张',' cards')+'</p>':'');
 }
 function counts(r){
   return '<div class="totals">'+[[r.pairs,tr('配对','Paired')],[r.changed,tr('改选','Switched')],[r.kept,tr('未变','Stayed')]].map(([n,t])=>'<div><strong>'+n+'</strong>'+t+'</div>').join('')+'</div>'+
     '<p class="hint">'+tr('只投第一轮 ','First only ')+r.firstOnly+tr(' 张 · 只投第二轮 ',' · Second only ')+r.lastOnly+tr(' 张。两者均不计入对照。',' · Both excluded from comparison.')+'</p>';
 }
 function result(){
   const r=P.report(...polls);
   $('stage').innerHTML=chart(r);
   $('panel').innerHTML='<div class="between wrap"><h2>'+tr('两轮去向','Vote transitions')+'</h2><span class="tag">'+tr('只比较同一卡号','Matched cards only')+'</span></div>'+
     counts(r)+'<table><caption>'+tr('行是第一轮，列是第二轮。对角线为未变。','Rows show the first choice, columns the second. Diagonal cells stayed the same.')+
     '</caption><thead><tr><th>1 ↓ 2 →</th>'+A.map(a=>'<th scope="col">'+a+'</th>').join('')+'</tr></thead><tbody>'+
     r.grid.map((line,i)=>'<tr><th scope="row">'+A[i]+'</th>'+line.map((v,j)=>'<td class="'+(i===j?'held':'')+'" style="--shade:'+(v ? .12+.48*v/Math.max(...r.grid.flat()) : .02)+'">'+v+'</td>').join('')+'</tr>').join('')+
     '</tbody></table><p class="hint">'+tr('数字表示卡片数量。改选可能有多种原因，不能据此判断个人表现。','Counts are cards. A switch alone does not measure learning.')+'</p>'+
     button('export',icon('download')+tr('导出汇总 CSV','Export aggregate CSV'),'primary full')+
     '<div class="actions fix">'+button('first',tr('核对第一轮','Edit first'),'link')+button('last',tr('核对第二轮','Edit second'),'link')+'</div>';
   $('export').onclick=()=>Kit.download('CampusKit-CK64'+(setup.demo?'-demo':'')+'.csv',P.csv(r),'text/csv;charset=utf-8');
   $('first').onclick=()=>go(0);$('last').onclick=()=>go(2);
 }
 function sync(){
   if(!projector)return;
   try{
     if(projector.closed){projector=null;return;}
     const doc=projector.document;
     if(!doc.querySelector('#slide'))return;
     const r=P.report(...polls);
     doc.documentElement.lang=en?'en':'zh-CN';
     doc.title=name()+' · CampusKit';
     doc.querySelector('#slide').innerHTML='<section id="board">'+board()+'</section>'+
       (collect()?'<section id="prompt">'+tr('将所选字母朝上，保持纸卡竖直','Face the chosen letter up and hold still')+'<strong>'+active().size+' / '+setup.count+'</strong></section>':
       step===1?'<section id="prompt">'+tr('与身边同学交换理由，保留这张纸卡。','Explain your reasoning to a neighbor. Keep your card.')+'</section>':
         '<section id="summary"><div>'+chart(r)+'</div><div>'+counts(r)+'</div></section>');
   }catch{projector=null;}
 }
 $('project').onclick=()=>{
   warn('');
   if(projector&&!projector.closed){projector.focus();return;}
   const child=window.open('','_blank','popup,width=1152,height=820');
   if(!child){warn(tr('浏览器拦截了投屏窗口，请允许本页弹窗。','Allow pop-ups to open the projector window.'));return;}
   child.opener=null;
   const doc=child.document;
   for(const el of document.querySelectorAll('link[rel="stylesheet"],style')){
     const css=el.cloneNode(true);if(el.tagName==='LINK')css.href=el.href;
     doc.head.append(css);
   }
   doc.body.innerHTML='<main id="slide"></main>';
   projector=child;sync();warn('');
   toast(tr('将新窗口拖到投影屏。主窗口含个人信息，请勿投屏。','Project the new window only. Keep the host window private.'));
 };
 function check(hits,skip=0){
   const votes=active(),b=P.batch(hits,setup.count,votes);
   const ids=a=>a.map(v=>pad(v.id)).join(', ');
   const flag=(list,label)=>list.length?'<p class="hint">'+label+' '+ids(list)+'</p>':'';
   $('review').innerHTML='<div class="row wrap" id="fresh">'+(b.add.map(v=>'<label><input type="checkbox" data-add="'+v.id+'" checked> '+pad(v.id)+' '+v.choice+'</label>').join('')||'<p class="hint">'+tr('没有新卡片。可以重新拍摄或手动点卡号。','No new cards. Retry or tap a number for manual entry.')+'</p>')+'</div>'+
     (b.conflict.length?'<div class="error"><b>'+tr('与本轮已收记录冲突。只替换勾选项。','Conflict with this round. Check only the replacements you want.')+'</b><div class="row wrap">'+b.conflict.map(v=>'<label><input type="checkbox" data-replace="'+v.id+'"> '+pad(v.id)+' '+votes.get(v.id)+' → '+v.choice+'</label>').join('')+'</div></div>':'')+
     flag(b.same,tr('已收，跳过','Already received'))+flag(b.duplicate,tr('同一画面有重号，跳过','Duplicate in frame, skipped'))+flag(b.outside,tr('超出本次卡号范围，跳过','Outside range, skipped'))+
     (skip?'<p class="hint">'+tr('未稳定或重号，跳过 ','Unstable or duplicated, skipped ')+skip+'</p>':'')+
     '<div class="actions">'+button('accept','','primary')+button('cancel',tr('取消','Cancel'))+'</div>';
   $('explain').textContent=tr('请核对标记。只会录入勾选的卡片，可回到主界面手动修改。','Check each reading. Only checked cards will be added. Corrections are possible later.');
   $('cancel').onclick=close;
   function selected(){return [...$('review').querySelectorAll('input:checked')].map(el=>Number(el.dataset.add||el.dataset.replace));}
   function caption(){
     const n=selected().length;
     $('accept').disabled=!n;
     $('accept').textContent=tr('确认录入 ','Confirm ')+n+tr(' 张',' cards');
   }
   caption();$('review').onchange=caption;
   $('accept').onclick=()=>{
     const take=selected();
     for(const v of [...b.add,...b.conflict])if(take.includes(v.id))votes.set(v.id,v.choice);
     close();render();
     toast(tr('已确认 ','Confirmed ')+take.length+tr(' 张卡片',' cards'));
   };
 }
 function preview(title,live=false){
   warn('');
   return show(title,'<p class="hint" id="explain">'+tr('正在准备…','Preparing…')+'</p><canvas id="photo" width="1" height="1" hidden></canvas><div id="review" class="stack" role="status"></div>',live?'preview camera':'preview');
 }
 async function read(source){
   const token=preview(tr('核对照片','Review scan'));
   try{
     const image=await source();
     if(token!==generation)return;
     const canvas=$('photo');
     const hits=V.scan(image,canvas);
     canvas.hidden=false;V.mark(canvas,hits);
     check(hits);
   }catch{
     if(token===generation){close();warn(tr('无法打开照片。请使用 24 MiB、3600 万像素以内的静态 JPG、PNG 或 WebP。','Use a still JPG, PNG or WebP up to 24 MiB and 36 megapixels.'));}
   }
 }
 $('file').onchange=()=>{
   const file=$('file').files[0];$('file').value='';
   if(file&&collect()&&!setup.demo)read(()=>V.photo(file));
 };
 async function camera(){
   const token=preview(tr('对准纸卡','Point at the cards'),true);
   const canvas=$('photo');
   $('explain').textContent=tr('仅请求视频。连续三帧读数一致后可暂停核对。','Video only. Hold for three matching readings, then freeze to review.');
   const fail=()=>{
     if(token!==generation)return;
     close();warn(tr('无法读取相机。请检查 HTTPS 和相机权限，或改用照片、手动录入。','Camera unavailable. Check HTTPS and permission, or use a photo or manual entry.'));
   };
   try{
     const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1600},height:{ideal:1200}}});
     if(token!==generation||document.hidden){media.getTracks().forEach(t=>t.stop());if(token===generation)close();return;}
     stream=media;video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=media;
     for(const track of media.getVideoTracks())track.onended=()=>{if(stream===media)fail();};
     await video.play();
     if(token!==generation)return;
     let history=new Map(),ready=[],dropped=0;
     $('review').innerHTML='<div class="actions">'+button('freeze','','primary',true)+button('stop',tr('关闭相机','Stop camera'))+'</div>';
     $('stop').onclick=close;
     $('freeze').onclick=()=>{
       stopCamera();modal.classList.remove('camera');
       $('modalTitle').textContent=tr('核对本次扫描','Review scan');
       V.mark(canvas,ready);check(ready,dropped);
     };
     let lastTime=-1;
     function queue(){
       if(generation!==token||stream!==media)return;
       if(video.requestVideoFrameCallback)callback=video.requestVideoFrameCallback((_,info)=>frame(info.mediaTime));
       else frame(video.currentTime);
     }
     function frame(time){
       if(generation!==token||stream!==media)return;
       callback=null;
       try{
         if(video.readyState>=2&&time!==lastTime){
           lastTime=time;
           const found=V.scan(video,canvas,1280);
           history=P.stable(history,found);
           ready=[...history.values()].filter(v=>v.frames>=3);
           dropped=found.length-ready.length;
           canvas.hidden=false;V.mark(canvas,[...history.values()],true);
           $('freeze').disabled=!ready.length;
           $('freeze').textContent=tr('暂停核对 · ','Freeze · ')+ready.length;
         }
         clock=setTimeout(queue,115);
       }catch{fail();}
     }
     queue();
   }catch{fail();}
 }
 $('setup').onclick=()=>{
   show(tr('发起投票','New poll'),'<div class="fields"><label class="field">'+tr('题目','Prompt')+'<textarea id="q0" rows="2" maxlength="240"></textarea></label>'+
     A.map((a,i)=>'<label class="row"><b>'+a+'</b><input id="q'+(i+1)+'" maxlength="70"></label>').join('')+
     '<div class="settings"><label class="field">'+tr('卡数 1–64','Cards 1–64')+'<input type="number" id="count" min="1" max="64" value="'+setup.count+'"></label><label class="field">'+tr('参考选项','Reference')+
     '<select id="key"><option value="">'+tr('不设置','None')+'</option>'+A.map(a=>'<option>'+a+'</option>').join('')+'</select></label></div></div>'+
     '<p class="hint">'+tr('现场使用 01 号到指定卡数。参考选项只在结果页显示。发起新投票会清空旧记录。','Use cards from 01 to the count above. The reference is revealed with results. A new poll clears existing votes.')+'</p><p class="error" id="invalid" hidden></p>'+
     '<div class="actions">'+button('begin',tr('开始第一轮','Start first round'),'primary')+button('blank',tr('清空题面','Blank question'),'link')+'</div>');
   setup.q.forEach((v,i)=>$('q'+i).value=v);
   $('blank').onclick=()=>{for(let i=0;i<5;i++)$('q'+i).value='';$('key').value='';$('q0').focus();};
   $('begin').onclick=()=>{
     const count=+$('count').value;
     let q;
     try{
       q=P.question(setup.q.map((_,i)=>$('q'+i).value));
       if(!C.ok(count))throw Error('count');
     }catch{
       $('invalid').textContent=tr('请填好题目与四个选项。卡数应为 1–64 的整数。','Enter a question, four choices and an integer card count from 1 to 64.');
       $('invalid').hidden=false;return;
     }
     if(yes())change({q,count,key:$('key').value,demo:false});
   };
 };
 $('paper').onclick=()=>{
   show(tr('打印可重复使用的 CK64 卡','Print reusable CK64 cards'),'<div class="printSample">'+C.svg(1,'C')+
     '<p>'+tr('把所选字母转到最上方，图案朝向老师。捏住白边，别遮黑框。两轮保留同一张卡。','Turn the chosen letter to the top. Show the pattern to the instructor. Hold only the white margin. Keep your card for both rounds.')+'</p></div>'+
     '<div class="settings"><label class="field">'+tr('起始卡号','First card')+'<input type="number" id="from" min="1" max="64" value="1"></label><label class="field">'+tr('结束卡号','Last card')+'<input type="number" id="to" min="1" max="64" value="'+setup.count+'"></label></div>'+
     '<label class="field">'+tr('A4 每页张数','Cards per A4 sheet')+'<select id="per"><option>1</option><option selected>2</option><option>4</option></select></label>'+
     '<p class="hint">'+tr('建议单面、不加页眉页脚。沿虚线裁开。远距离请选大卡，先试扫一页。','Print one-sided without headers or footers. Cut on dotted lines. Choose large cards for distance and test one sheet first.')+
     '</p><p class="error" id="range" hidden></p>'+button('print',tr('打印或另存 PDF','Print or save PDF'),'primary'));
   $('print').onclick=()=>{
     const start=+$('from').value,last=+$('to').value,n=+$('per').value;
     if(!C.ok(start)||!C.ok(last)||start>last){
       $('range').textContent=tr('请填写 1–64 以内的连续卡号。','Choose a range from 1 to 64.');$('range').hidden=false;return;
     }
     let html='';
     for(let i=start;i<=last;i+=n){
       html+='<article class="sheet s'+n+'">';
       for(let k=i;k<=last&&k<i+n;k++)html+='<div>'+C.svg(k)+'</div>';
       html+='</article>';
     }
     close();$('sheets').innerHTML=html;
     window.print();
   };
 };
 addEventListener('afterprint',()=>$('sheets').replaceChildren());
 $('demo').onclick=()=>{if(yes())change({q:topic(),count:12,key:'B',demo:true});};
 $('empty').onclick=()=>{if(yes())change({q:topic(),count:setup.count,key:'',demo:false});};
 $('share').onclick=()=>{
   const address='https://vince0120.github.io/campus-kit/vote/'+(en?'?lang=en':'')+'#CK64-'+Kit.encode(JSON.stringify(setup.q));
   show(tr('分享题面','Share question'),'<p>'+tr('链接只包含题目和四个选项，收件人可另开一场。链接中的文字可被读取，请勿加入私人信息或保密试题。','This link contains just the prompt and choices. Recipients can start their own poll. Anyone with the link can read it. Leave out private or confidential material.')+'</p>'+
     '<textarea id="address" readonly rows="4" aria-label="URL"></textarea>'+button('copy',icon('copy')+tr('复制链接','Copy link'),'primary'));
   $('address').value=address;
   $('copy').onclick=async()=>{
     try{await navigator.clipboard.writeText(address);close();toast(tr('题面链接已复制','Question link copied'));}
     catch{$('address').select();$('copy').textContent=tr('请手动复制选中文本','Copy the selected text manually');}
   };
 };
 $('help').onclick=()=>show(name(),[
   tr('1. 打印不同编号的卡，每人一张。点「发起投票」设置现场题目和卡数。','1. Print unique cards. Give one to each student and choose New poll.'),
   tr('2. 同学选 A–D，把对应字母转到最上方。用相机分区扫描，导入照片或点卡号录入。保持画面正向，避免倾斜、反光和遮挡。','2. Put your chosen letter at the top. Scan sections, import photos or tap a card number. Keep the camera upright and avoid glare, tilt and occlusion.'),
   tr('3. 核对后才计入。重号跳过，改选须主动确认。识别可能出错，请核对人数和读数。投影时只投新开的窗口。','3. Review readings and totals. Duplicates are skipped and replacements need confirmation. Project only the separate window.'),
   tr('4. 第一轮后请同伴讨论，再用原卡投一次。只有同一卡号的两次记录会进入对照，CSV 只含汇总。','4. Discuss and vote again using the same card. Only pairs are compared. CSV contains aggregates only.'),
   tr('请事先征得同意，避免拍到人脸。纸卡会被周围人看到，不适合敏感议题、正式表决或计分考试。','Ask consent first and keep faces out. Others can see the cards. Avoid sensitive questions, binding decisions and grading.')
 ].map(p=>'<p>'+p+'</p>').join('')+button('ok',tr('知道了','Done'),'primary'));
 modal.addEventListener('click',e=>{if(e.target.id==='ok')close();});
 lang.onclick=()=>{
   en=!en;
   if(setup.demo)setup.q=topic();
   const next=new URL(location.href);if(en)next.searchParams.set('lang','en');else next.searchParams.delete('lang');
   try{history.replaceState(null,'',next.href);}catch{}
   render();
 };
 function fromLink(hash){
   if(!hash.startsWith('#CK64-'))throw Error();
   const q=P.question(JSON.parse(Kit.decode(hash.slice(6))));
   return {q,count:12,key:'',demo:false};
 }
 addEventListener('hashchange',()=>{
   if(!location.hash)return;
   try{
     const linked=fromLink(location.hash);
     if(yes())change(linked);
   }catch{warn(tr('题面链接不完整，保留现有记录。','Invalid question link. Kept existing votes.'));}
 });
 if(url.hash){
   try{
     setup=fromLink(url.hash);
   }catch{warn(tr('题面链接不完整，已打开模拟课堂。','Invalid question link. Showing practice instead.'));}
 }
 render();
})();
