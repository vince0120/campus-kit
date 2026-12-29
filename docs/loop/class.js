'use strict';
const LoopClass=(()=>{
 const {$,h,icon,download}=Kit;
 const {en,t,btn,row,between,note,field,choices,on,show,close,clear,error}=LoopUI;
 const P=LoopPaper,R=LoopRoute,L=LoopSet,{id}=LoopInk;
 const path=s=>s.map(id).join(' → ');
 function print(deck){
   let page=0,alive=true,busy=false,active=null;
   const select=field(t('印什么','Print'),'<select id="kind">'+choices('cards',[
      ['cards',t('学生题卡 · 每页 4 站','Cards · 4 per sheet')],
      ['poster',t('大题卡 · 每页 1 站','Poster · 1 per sheet')],
      ['slips',t('小组记录条 · 每页 6 组','Route slips · 6 per sheet')],
      ['key',t('教师答案 · 含解析','Teacher key · with explanations')]
   ])+'</select>');
   const sizes=field(t('纸张','Paper'),'<select id="size"><option>A4</option><option>Letter</option></select>');
   show(t('打印题卡','Print a set'),'<div class="printing"><div id="options" class="stack">'+
     '<b>'+h(deck.title)+'</b>'+select+sizes+
     '<div id="forGroups" hidden>'+field(t('组数','Number of groups'),'<input id="groups" type="number" min="1" max="48" value="'+Math.min(deck.items.length,6)+'">')+'</div>'+
     '<div id="brief"></div>'+note(t('先查看各页的字体和符号，再单面打印，按边框裁开。教师答案请单独保管。','Check fonts and symbols on each page. Print one-sided, cut along the outlines and keep the teacher key separate.'))+
     btn('pdf',t('下载 PDF','Save PDF'),'primary')+'</div><div id="printPane"><div id="paper"></div>'+
     between(btn('earlier',icon('left')+t('上页','Back'))+'<b id="current"></b>'+btn('later',t('下页','Next')+icon('right')))+
     '</div></div>','','wide',()=>{alive=false;});
   function preview(){
     if(busy)return;
     clear();active=null;$('paper').replaceChildren();$('pdf').disabled=true;
     $('earlier').disabled=$('later').disabled=true;$('current').textContent='—';
     const kind=$('kind').value,size=$('size').value,teams=kind==='slips'?$('groups').valueAsNumber:6;
     $('forGroups').hidden=kind!=='slips';$('brief').innerHTML='';
     if(kind==='slips'){
       const list=R.groups(deck.order,teams);
       $('brief').innerHTML=note(t('各组起点','Group starts')+' · '+list.map(id).join(' / '),'note');
     }else if(kind==='key'){
       $('brief').innerHTML=note(t('仅供老师。包含正确路线、答案和解析。','Staff only. Includes the route, answers and explanations.'),'error');
     }else{
       $('brief').innerHTML=note(t('卡片上方是上一题的答案。下方是本站要答的问题。','Top strip = previous answer. Read the question underneath.')+' '+
         (deck.preset?t('扫本页各码，分别从对应站重新开始线上练习。','Each code starts a fresh online game at its stop.'):t('自编题卡不会生成二维码。','Custom cards have no QR codes.')),'note');
     }
     const settings={kind,size,teams,en:en()};
     const {canvas,total}=P.draw(deck,settings,page);
     active=settings;$('paper').append(canvas);
     $('earlier').disabled=!page;$('later').disabled=page+1>=total;
     $('current').textContent=(page+1)+' / '+total;
     $('pdf').innerHTML=icon('download')+t('下载 PDF · '+total+' 页','Save PDF · '+total+' pp');$('pdf').disabled=false;
   }
   for(const x of ['kind','size','groups'])on(x,()=>{page=0;preview();},x==='groups'?'input':'change');
   on('earlier',()=>{page--;preview();});on('later',()=>{page++;preview();});
   on('pdf',async()=>{
     if(busy||!active)return;
     busy=true;
     const body=$('content');body.inert=true;body.setAttribute('aria-busy','true');
     try{
       const data=await P.pdf(deck,active,(j,n)=>{
         if(!alive)throw Error('cancel');
         $('pdf').textContent=t('生成中 ','Rendering ')+j+' / '+n;
       });
       if(alive)download('Loop-'+active.kind+'-'+active.size+'.pdf',data,'application/pdf');
     }catch(e){if(alive)error(e);}
     finally{
       busy=false;body.inert=false;body.removeAttribute('aria-busy');
       if(alive)$('pdf').textContent=t('下载 PDF','Save PDF');
     }
   });
   preview();
 }
 function audit(d){
   const sample=d.order.slice(0,2).concat(d.order[0]);
   show(t('核对小组路线','Check a group route'),'<b>'+h(d.title)+' · '+d.items.length+t(' 站',' stops')+'</b>'+
     field(t('按记录条填写站号，记得写回到起点的那一格','Enter the route, including the return stop'),
       '<textarea id="trace" rows="3" maxlength="2048" placeholder="'+path(sample)+'"></textarea>')+
     note(t('可从任意一站出发。用空格、逗号或箭头分隔，按当前题组的路线核对。','Start anywhere. Separate numbers with spaces, commas or arrows. Uses the current set.'))+
     row(btn('early',t('试试提前返回','Try an early return'),'link')+btn('check',t('核对','Check'),'primary'))+
     '<div id="verdict" role="status" class="stack"></div>');
   function run(){
     $('verdict').replaceChildren();
     const report=R.replay(d.order,R.trace($('trace').value));
     const {reason:r,i,need,to,from,visited,unseen}=report;
     const messages={
       done:t('完整一圈，已回到起点。','Full loop, back at the start.'),
       partial:t('目前都对，路线还没走完。','Correct so far. Still in progress.'),
       close:t('每站都去过了，还差返回起点。','Every stop visited. Return to the start to finish.'),
       outside:t('站号超出范围。','Stop number out of range.'),
       early:t('提前回到了起点。','Returned too soon.'),
       repeat:t('重复经过同一站。','Repeated a stop.'),
       wrong:t('走到了别的站。','Incorrect next stop.'),
       past:t('已经走完一圈，后面多记了站号。','Extra stop after a complete loop.')
     };
     const wrong=to!==undefined;
     let s=note((wrong?t('第 '+(i+1)+' 格 · '+id(to)+' · ','Box '+(i+1)+' · '+id(to)+' · '):'')+messages[r],wrong?'error':'note');
     if(need!==null)s+=note(t('从 '+id(from)+' 应到 '+id(need)+'。','From '+id(from)+' go to '+id(need)+'.'),'lead');
     if(visited.length)s+=note(t('已核对 ','Verified ')+visited.length+' / '+d.items.length+' · '+path(visited));
     if(unseen.length)s+=note(t('还没核对 ','Not verified ')+unseen.map(id).join(', '));
     $('verdict').innerHTML=s;
   }
   on('early',()=>{$('trace').value=path(sample);run();});
   on('trace',()=>$('verdict').replaceChildren(),'input');on('check',run);
 }
 function labels(d,launch){
   let replacement=null;
   const n=d.items.length;
   show(t('检查答案条','Check the answer strips'),'<b>'+h(d.title)+' · '+n+t(' 站',' stops')+'</b>'+
     field(t('从 01 站到 '+id(n-1)+' 站，每行照抄卡顶的一条答案','In stop order 01 to '+id(n-1)+', copy the answer on top of each card, one per line'),
       '<textarea id="heads" spellcheck="false" rows="6"></textarea>')+
     row(btn('muddle',t('试试贴错两条','Swap two strips'),'link')+btn('original',t('填入原版','Original'),'link')+
       btn('inspect',t('检查','Check'),'primary'))+
     '<div id="report" class="stack" role="status"></div>','','roomy');
   function reset(){replacement=null;$('report').replaceChildren();}
   function inspect(){
     reset();
     const z=L.examine(d,$('heads').value),c=z.cycles.length,k=z.swaps.length;
     if(!z.changed.length){
       $('report').innerHTML=note(t('全部对得上。走一圈会经过每一站。','All strips match. One tour covers every stop.'),'note')+
         note(P.path(d.order),'route');return;
     }
     const bad=c>1;
     let s=note(bad?t('答案各用一次，却分成了 '+c+' 个小圈。','Each answer appears once, but there are '+c+' separate loops.'):
       t('能走完一圈，走法与当前答案不同。','One complete loop, but it uses a different key.'),bad?'error':'note')+
       z.cycles.map(v=>note(P.path(v),'route')).join('');
     s+='<h3>'+t('沿用原教师答案','To keep the original key')+'</h3>'+
       note(t('将这些站的卡顶恢复为下列内容。','Restore the following top strips.'))+
       '<ul>'+z.changed.map(i=>'<li>'+id(i)+' · '+h(d.items[d.heads[i]].a)+'</li>').join('')+'</ul>';
     const route=R.examine(z.fixed).cycles[0];
     replacement=L.make(d.title,d.items,route);
     if(bad)s+='<h3>'+t('只想连成一圈','To join the loops')+'</h3>'+
       note(t('按顺序交换下列站的卡顶，最少 '+k+' 次。','Swap the strips in this order. Minimum swaps · '+k+'.'))+
       '<ol>'+z.swaps.map(([a,b])=>'<li>'+id(a)+' ↔ '+id(b)+'</li>').join('')+'</ol>';
     s+=note(t('调整后 ','Result ')+P.path(route),'route');
     if(replacement.heads.every((v,i)=>v===d.heads[i]))s+=note(t('与原版路线相同。','Matches the original key.'),'note');
     else s+=note(t('如采用这条路线，请重打教师答案，遮住旧二维码。新路线按自编题组处理，开始时会重置进度。','If you adopt this route, reprint the key and cover any old QR codes. This starts a custom set with a fresh score.'))+
       btn('adopt',t('改用上面的路线','Use the resulting route'),'primary');
     $('report').innerHTML=s;
     on('adopt',()=>{if(replacement)launch(replacement,0);});
   }
   on('heads',reset,'input');on('inspect',inspect);
   on('muddle',()=>{
     const v=d.heads.slice(),a=d.order[0],b=d.order[Math.floor(n/2)];
     [v[a],v[b]]=[v[b],v[a]];$('heads').value=L.headings(d,v);inspect();
   });
   on('original',()=>{$('heads').value=L.headings(d);inspect();});
 }
 return {print,audit,labels};
})();
