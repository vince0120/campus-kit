'use strict';
// The challenge always uses the built-in clip at its default settings.
// Only the public demo URL is shared. Scores and answers live in the dialog.
const GapQuiz=(()=>{
 const {t,english}=GapWords,{$,h,copy,icon}=Kit,T=CueTiming,W=GapWave;
 const time=ms=>T.clock(ms).replace(/0$/,'');
 const tag=(id,title,cls='')=>'<button id="'+id+'" type="button" class="'+cls+'">'+title+'</button>';
 async function prepare(source,signal){
   const {src,map,doc}=source;
   const blob=await W.wav(src,map,{signal}),excerpts=[];
   for(const i of [1,2,5]){
     const cue=doc.cues[i],a=cue.a,b=cue.b;
     const raw=await src.read(W.slice(src,Math.max(0,a-220)),W.slice(src,Math.min(src.duration,b+180)));
     excerpts.push({cue,review:map.forward(a).ms,
       wav:new Blob([W.header(src.rate,1,raw[0].length),W.encode(raw)],{type:'audio/wav'})});
   }
   return {blob,excerpts};
 }
 function open(data,show){
   const questions=[
     {prompt:t('讲者让你数几个完整的周期？','How many complete cycles should you count?'),
       options:['6','10','16'],ok:1,
       tip:t('听清 ten complete cycles。后面还有一个读数，单位是秒。','Listen for “ten complete cycles”. A later number is a reading in seconds.')},
     {prompt:t('那句轻声的提醒说，每次经过中心时，什么要相同？','In the quiet reminder, what should match each time the bob passes the center?'),
       options:[t('读数','The clock reading'),t('累计次数','The count so far'),t('经过的方向','The direction')],ok:2,
       tip:t('只听到 center 容易漏掉 direction。来回各经过一次中心，方向相反。','Listen for “direction”. The bob passes the center twice per cycle, in opposite directions.')},
     {prompt:t('讲者算出的一个周期是多久？','What period does the speaker report?'),
       options:['1.6 s','0.625 s','16 s'],ok:0,
       tip:t('10 个周期共 16 秒，16 ÷ 10 得 1.6 秒。','Ten cycles take sixteen seconds. Divide 16 by 10 to get 1.6 seconds.')}
   ];
   const urls=[data.blob,...data.excerpts.map(x=>x.wav)].map(b=>URL.createObjectURL(b));
   const link='https://vince0120.github.io/campus-kit/gap/?'+(english()?'lang=en&':'')+'listen=1';
   show(t('24 秒听力挑战','24-second listening quiz'),
    '<div class="listenBox"><div class="between wrap"><strong>'+t('单摆实验','The pendulum')+'</strong><span>'+t('40 秒 → 23.86 秒','40 s → 23.86 s')+'</span></div>'+
    '<p>'+t('先听一遍，留意录音中间那句轻声提醒。','Listen once. Catch the quiet reminder in the middle.')+'</p>'+
    '<audio id="listenPlayer" aria-label="'+t('精听版','Review audio')+'" controls preload="metadata"></audio></div>'+
    '<div class="stack" id="quizBody"></div>'+
    '<div class="between wrap" id="quizBottom">'+tag('shareListen',t('复制挑战链接','Copy challenge link'),'link')+
    '<span class="hint" id="copied">'+t('只分享示例','Sample only')+'</span></div>');
   const audio=$('listenPlayer'),box=$('quizBody');
   audio.src=urls[0];
   const silence=()=>{
     audio.pause();
     const el=$('clip');if(el)el.pause();
   };
   $('modal').addEventListener('close',()=>{
     silence();
     for(const u of urls)URL.revokeObjectURL(u);
   },{once:true});
   $('shareListen').onclick=async()=>{
     const msg=t('已复制示例链接','Sample link copied');
     const before=$('copied');
     try{await navigator.clipboard.writeText(link);before.textContent=msg;}
     catch{await copy(link,msg);}
   };
   let order=[0,1,2],idx=0,answers=[];
   const focus=id=>{$(id).focus({preventScroll:true});$('modal').scrollTop=0;};
   function round(){
     const i=order[idx],q=questions[i];
     box.innerHTML='<div class="between wrap"><span class="tag">'+t('第 ','Question ')+(idx+1)+' / '+order.length+'</span>'+
       tag('restartAudio','↺ '+t('从头听','Replay all'),'link')+'</div>'+
       '<h3 id="quizQ" tabindex="-1">'+h(q.prompt)+'</h3><div id="choices" class="stack" role="group" aria-labelledby="quizQ">'+
       q.options.map((x,j)=>'<button type="button" data-choice="'+j+'"><b>'+('ABC'[j])+'</b> '+h(x)+'</button>').join('')+'</div>'+
       '<div id="explain" class="stack" hidden></div>';
     $('restartAudio').onclick=()=>{silence();audio.currentTime=0;audio.play().catch(()=>audio.focus());};
     const row=$('choices');
     row.onclick=e=>{
       const b=e.target.closest('button');
       if(!b||b.disabled)return;
       silence();
       const a=+b.dataset.choice;
       answers[i]=a===q.ok;
       for(const [j,el] of [...row.children].entries()){
         el.disabled=true;
         if(j===q.ok)el.classList.add('right');
         else if(j===a)el.classList.add('miss');
         else el.hidden=true;
       }
       const {cue,review}=data.excerpts[i],feedback=$('explain');
       feedback.innerHTML='<div class="answerBox"><b id="feedback" tabindex="-1">'+
         (answers[i]?t('答对了','Correct'):t('正确答案是 ','Answer ')+h(q.options[q.ok]))+'</b>'+
         '<p>'+h(q.tip)+'</p><blockquote>'+h(cue.title)+'</blockquote>'+
         '<small>'+t('原声 ','Original ')+time(cue.a)+' → '+t('精听版 ','Review ')+time(review)+'</small>'+
         '<audio controls id="clip" aria-label="'+t('重听原句','Replay original excerpt')+'" preload="metadata"></audio></div>'+
         tag('nextQuestion',idx===order.length-1?t('看成绩','See score'):t('下一题','Next question'),'primary');
       feedback.hidden=false;
       const clip=$('clip');clip.src=urls[i+1];
       clip.onplay=()=>audio.pause();audio.onplay=()=>clip.pause();
       $('nextQuestion').onclick=()=>{
         silence();audio.onplay=null;
         if(++idx<order.length)round();else finish();
       };
       $('feedback').focus({preventScroll:true});feedback.scrollIntoView({block:'nearest'});
     };
     focus('quizQ');
   }
   function finish(){
     const wrong=questions.map((_,i)=>i).filter(i=>!answers[i]);
     box.innerHTML='<div class="quizScore"><b tabindex="-1" id="total">'+(3-wrong.length)+' / 3</b><p>'+
       (wrong.length?t('再听一次没听清的句子。','Try the missed lines once more.'):
        t('三句都听清了。可以用自己的课堂录音试试。','All three correct. Try the tool with a recording of your own.'))+'</p></div>'+
       (wrong.length?tag('retryQuiz',t('只练错题','Retry missed questions'),'soft'):'')+
       tag('backToAudio',t('打开时间互查','Explore the timeline'),'primary')+
       '<a class="quizStar" href="https://github.com/vince0120/campus-kit" target="_blank" rel="noopener noreferrer">'+icon('star',16)+
       t('觉得有用？去 GitHub 点个 Star','Useful? Star CampusKit on GitHub')+' ↗</a>';
     if(wrong.length)$('retryQuiz').onclick=()=>{order=wrong;idx=0;round();};
     $('backToAudio').onclick=()=>{
       $('modal').close();$('lookupTime').focus();$('lookupTime').select();
       document.querySelector('.finder').scrollIntoView({block:'center'});
     };
     focus('total');
   }
   round();
 }
 return {prepare,open};
})();
