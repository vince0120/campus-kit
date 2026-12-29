'use strict';
const LoopMenu=(()=>{
 const {$,h,icon,download}=Kit,{en,t,btn,row,note,field,choices,on,show,close}=LoopUI;
 const {id}=LoopInk,X=LoopExamples,L=LoopSet,R=LoopRoute;
 const json=d=>download('Loop-set.json',L.json(d),'application/json');
 const setup=number=>field(t('轮次 · 同一轮可复现','Round · reuse to replay'),'<input id="round" type="number" min="1" max="9999" value="'+number+'">');
 function choose(deck,start,launch){
   const names=X.names.map(k=>[k,X.sample(k,en()).title]);
   if(!deck.preset)names.unshift(['custom',deck.title]);
   show(t('换一局','Choose a round'),
     field(t('选择题组','Choose a set'),'<select id="preset">'+choices(deck.preset||'custom',names)+'</select>')+
     field(t('从哪一站出发','Start at'),'<select id="start"></select>')+
     '<div id="roundBox">'+setup(deck.round||1)+'</div>'+
     note(t('开始后重置本局分数。换轮次会重新排路线，小题组可能重复。自编题组先下载，再切换。','A new game resets the score. Changing rounds rearranges the route. Small sets can repeat. Save custom sets before switching.'))+
     (deck.preset?'':btn('saveFirst',icon('download')+t('保存自编题组','Save custom set'))),
     btn('begin',t('从选定站开始','Start here'),'primary'));
   function populate(initial=false){
     const key=$('preset').value,custom=key==='custom';
     $('roundBox').hidden=custom;
     const n=custom?deck.items.length:X.sample(key,en()).items.length;
     $('start').innerHTML=choices(String(initial?start:0),R.ids(n).map(i=>[String(i),id(i)]));
   }
   populate(true);on('preset',()=>populate(),'change');
   on('saveFirst',()=>json(deck));
   on('begin',()=>{
     const key=$('preset').value;
     launch(key==='custom'?deck:X.sample(key,en(),$('round').valueAsNumber),Number($('start').value));
   });
 }
 function edit(d,launch){
   let saved=null,attempt=0;
   const body=field(t('题组标题','Set title'),'<input id="setTitle" autocomplete="off" maxlength="100">')+
     field(t('题目　答案　解析（选填）','Question　Answer　Explanation (optional)'),
       '<textarea id="rows" spellcheck="false" rows="7" maxlength="65536" wrap="off"></textarea>')+
     row(btn('fill',t('填入当前题组','Use current questions'),'link')+btn('addTab',t('插入 Tab','Insert Tab'))+
       btn('load',t('打开 JSON','Open JSON'))+'<input hidden id="file" type="file" accept=".json,application/json">')+
     note(t('从表格复制 2 或 3 列，3–24 行，去掉表头。每行一题，列间用 Tab。每题最多 180 字，答案 36 字，解析 220 字。','Paste 2 or 3 columns from a spreadsheet, 3–24 rows without a header. Use tabs. Limits per row are 180 characters for the question, 36 for the answer and 220 for the explanation.'))+
     '<div id="setup">'+setup(1)+'</div><div id="preserve" hidden>'+note(t('保留文件或当前题组的路线。改题后按所选轮次重新排。','Keeping the loaded route. Editing uses the round selector instead.'))+btn('remix',t('按轮次重排','Reorder by round'),'link')+'</div><div id="confirm" class="stack" role="status"></div>'+
     note(t('题目请用公开练习或自编材料。JSON 内有答案，注意接收人。离开网页后请重新载入文件。','Use your own practice material or public exercises. JSON includes the answers. Save it to reload after you leave.'));
   show(t('自己出题','Make a set'),body,btn('save',icon('download')+t('保存当前题组','Save current set'))+btn('validate',t('检查新题','Check new set'),'primary'),'roomy',()=>{attempt++;});
   $('rows').placeholder=t('2 的平方是几？\t4\t2 × 2 = 4\n一打有几个？\t12\n一周有几天？\t7','What is 2 squared?\t4\t2 × 2 = 4\nHow many in a dozen?\t12\nDays in a week?\t7');
   function reset(){attempt++;saved=null;$('preserve').hidden=true;$('setup').hidden=false;$('confirm').replaceChildren();$('validate').hidden=false;}
   function populate(set){
     reset();$('setTitle').value=set.title;$('rows').value=L.tsv(set);
     saved=set;$('preserve').hidden=false;$('setup').hidden=true;
   }
   if(!d.preset)populate(d);
   function review(){
     const value=saved||L.parse($('setTitle').value,$('rows').value,$('round').valueAsNumber);
     const {warnings:w,items}=value;
     $('validate').hidden=true;
     let s=note(h(value.title)+' · '+items.length+t(' 题 · 路线已连通',' questions · one loop'),'note');
     if(w.length){
       s+=note(t('有 '+w.length+' 对答案可能等价。请逐对检查，需要时修改上面的题目。','Found '+w.length+' potentially equivalent pairs. Review each pair or edit above.'),'error')+
         '<ul class="pairs">'+w.map(({i,j,k})=>'<li>'+id(j)+' / '+id(i)+' · '+h(items[j].a)+' ↔ '+h(items[i].a)+' · '+
           (k==='numeric'?t('数值相等','Same value'):t('写法相近','Similar spelling'))+'</li>').join('')+'</ul>'+
         '<label><input type="checkbox" id="reviewed"> '+t('已逐对检查，能区分这些答案','I checked each pair and can distinguish these answers.')+'</label>';
     }
     s+=note(t('请再检查同义词、单位和解法。使用后会重置当前进度。','Check synonyms, units and reasoning. Starting resets the current game.'))+
       row(btn('use',t('使用新题组','Use this set'),'primary',w.length?'disabled':'')+
         btn('saveNew',t('下载新题组','Save new set'),'',w.length?'disabled':''));
     $('confirm').innerHTML=s;
     on('reviewed',()=>{$('use').disabled=$('saveNew').disabled=!$('reviewed').checked;},'change');
     on('use',()=>launch(value,0));on('saveNew',()=>json(value));
     $('confirm').scrollIntoView({block:'nearest'});
   }
   for(const k of ['rows','setTitle','round'])on(k,reset,'input');
   on('remix',reset);on('fill',()=>populate(d));on('validate',review);
   on('save',()=>json(d));on('load',()=>$('file').click());
   on('addTab',()=>{
     const box=$('rows');box.setRangeText('\t',box.selectionStart,box.selectionEnd,'end');box.focus();reset();
   });
   on('file',async()=>{
     const f=$('file').files[0];$('file').value='';if(!f)return;
     R.invalid(f.size>0&&f.size<=131072,'size');
     const a=++attempt,raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());if(attempt!==a)return;
     populate(L.restore(raw));review();
   },'change');
 }
 function invite(d,start){
   if(!d.preset){
     show(t('保存自编题组','Save custom set'),note(t('自编内容不会进入网址或二维码。下载的 JSON 包含全部题目、答案、解析和路线，不含分数。发给同学前请先核对。','No custom content goes into a URL or QR code. JSON includes all questions, answers, explanations and the route, without scores. Check before sharing.'),'note')+
       note(t('在另一台设备打开解题接龙，点击「自己出题 → 打开 JSON」。','On another device open Loop Cards, then Make a set → Open JSON.')),
       btn('saveJson',icon('download')+t('保存题组','Save set'),'primary'));
     on('saveJson',()=>json(d));return;
   }
   const {canvas,mark}=LoopInvite.draw(d,start,en());
   show(t('邀请同学来一局','Invite a classmate'),'<div id="invitation"></div>'+
     note(t('扫码从 '+id(start)+' 站开始一局。只分享内置题组、轮次、起点和语言。','Scan for a new game at stop '+id(start)+'. Only the built-in set, round, start and language are shared.'))+
     '<a class="url" target="_blank" rel="noreferrer noopener" href="'+h(mark.url)+'">'+h(mark.url)+'</a>',
     btn('copy',icon('copy')+t('复制开局链接','Copy game link'))+btn('png',icon('download')+t('下载邀请图','Save PNG'),'primary'),'roomy');
   $('invitation').append(canvas);
   on('copy',()=>Kit.copy(mark.url,t('已复制开局链接，不含分数','Game link copied without scores')));
   on('png',async()=>download('Loop-'+d.preset+'-'+id(start)+'.png',await LoopPaper.blob(canvas),'image/png'));
 }
 // Retrieval without stop numbers or multiple-choice cues. A student
 // checks their own reasoning. This never rewrites the first-pass score.
 function drill(deck,misses){
   const pending=misses.slice();
   let tries=0;
   function ask(){
     if(!pending.length){
       show(t('复习完成','Review complete'),
         note(t('复习了 '+misses.length+' 道题，共翻看 '+tries+' 次答案。首答记录保持不变。','Reviewed '+misses.length+' stops in '+tries+' reveals. Your first-try total is unchanged.'),'note'),
         btn('back',t('回到结果','Back to results'),'primary'));
       on('back',close);return;
     }
     const i=pending[0],v=deck.items[i];
     show(t('再想一遍','Recall without choices')+' · '+pending.length+t(' 题',' left'),
       note(h(v.q),'lead')+note(t('先在心里或纸上答题，再翻开核对。','Answer in your head or on paper before checking.'))+
       '<div class="stack" id="checkBack" hidden>'+note(h(v.a),'note')+note(h(v.why),'lead')+
       row(btn('repeat',t('稍后再来','Ask again'))+btn('remembered',t('记住了','Got it'),'primary'))+'</div>',
       btn('flip',t('翻开答案','Show answer'),'primary'));
     on('flip',()=>{
       tries++;$('bottom').hidden=true;$('checkBack').hidden=false;$('repeat').focus();
     });
     on('repeat',()=>{pending.push(pending.shift());ask();});
     on('remembered',()=>{pending.shift();ask();});
     $('flip').focus();
   }
   ask();
 }
 function help(){
   show(t('怎么玩','How to play'),
     '<h3>'+t('自己练','Play on your own')+'</h3>'+
     note(t('点正确答案进入下一站。答错可以重试，查看答案或选错会把这一站记到复习单。回到起点看首答结果。','Choose an answer to find the next stop. Wrong picks and reveals put that stop on your review list. Return to the start to see your first-try total.'),'lead')+
     '<h3>'+t('小组练','Run a classroom loop')+'</h3>'+
     note(t('从表格粘贴题目、答案和可选解析。先查答案是否唯一，再分别打印题卡、小组记录条和教师答案。把题卡分散贴好，按记录条上的起点出发。','Paste questions, answers and optional explanations. Check for distinct answers, print the cards, route slips and teacher key separately, and post the cards. Begin at the stop printed on each slip.'),'lead')+
     note(t('每张卡上方写着上一题的答案。读本站题目，到卡顶写着正确答案的站，记下站号，直到第一次回到起点。二维码会新开一局，纸上接龙只看题卡即可。','Each top strip has another question’s answer. Solve the current card, find that answer at the top of the next and record its number. Stop on the first return. QR codes start fresh online games. Paper play needs no phone.'),'lead')+
     note(t('仅供平时练习。不会验证题意或评定成绩。页面不保存进度，重要题组请下载 JSON。','Practice only. Check the meaning and grading yourself. Progress stays on this page. Save sets as JSON.'),'note'),
     btn('ok',t('继续','Continue'),'primary'));
   on('ok',close);
 }
 return {choose,help,edit,invite,drill};
})();
