'use strict';
const MendTime=(()=>{
 const {$,h}=Kit,{t}=MendWords,W=GapWave,L=MendAlign,M=MendMix,T=CueTiming,C=MendTracks;
 const {btn,row,between,note,field,input,check,signed,seconds,on,show,task,play}=MendUI;
 const valid=(v,k='mark')=>{if(!v)throw Error(k);};
 const when=(map,a,b)=>{
   const {start}=L.overlap(map,a.duration,b.duration);
   return 'A '+T.clock(start)+' ↔ B '+T.clock(Math.round(L.toB(map,start)));
 };
 const reason=why=>({
   quiet:t('共同的声音变化太少。','Too little variation in the two tracks.'),
   few:t('没有足够多能相互印证的声音。','Too few distinctive sounds agree.'),
   short:t('吻合处集中在一小段，推不到整堂课。','The matching sounds cover too little of the recording.'),
   broken:t('两路时间不一致，可能剪过或中途暂停过。','The clocks disagree. A recording may have paused or been edited.')
 })[why]||'';
 function report(s){
   const {map,anchors,why,extended}=s.automatic;
   const rows=anchors.filter(p=>p.used);
   const explain=map?(extended?t('多处较弱证据一致，请核对远端。','Several weaker matches agree. Check distant sections.'):
     t('根据多处声音变化估计，并非逐字核对。','Estimated from changes in sound level. Check the words by ear.')):reason(why);
   const proof=map?'<details><summary>'+t('查看吻合点','Matched sounds')+' · '+rows.length+'</summary>'+
     '<table><thead><tr><th>A</th><th>B</th><th>'+t('残差','Residual')+'</th></tr></thead><tbody>'+
     rows.map(p=>'<tr><td>'+T.clock(p.a)+'</td><td>'+T.clock(p.b)+'</td><td>'+signed(p.error)+' ms</td></tr>').join('')+
     '</tbody></table>'+note(t('残差是匹配点与拟合时间的差，不能代表其余片段的误差。','Residuals compare matches to the fitted line. Other parts may differ.'))+'</details>':'';
   return note((map?when(map,s.a,s.b)+' · '+signed(L.ppm(map))+' ppm<br>':'')+explain,'note')+proof;
 }
 function align(s,apply){
   const {a,b,map}=s;
   const bound=(src,at)=>Math.min(src.duration-1,Math.max(0,Math.round(at)));
   const marks=s.points||s.automatic.anchors.filter(p=>p.used);
   const first=marks[0]||{a:0,b:0},last=marks.length>1?marks[marks.length-1]:null;
   const second=last||{a:bound(a,a.duration*.8),b:bound(b,map?L.toB(map,a.duration*.8):b.duration*.8)};
   function strip(id,kind,at){
     const title=(kind==='a'?'A · '+t('主录音','Main'):'B · '+t('备份','Backup'));
     return '<div class="pin">'+field(title,input(id,T.clock(at),'inputmode="text"'))+
       '<canvas id="'+id+'Wave" aria-hidden="true"></canvas>'+
       row(btn(id+'Minus','−0.1 s')+btn(id+'Play',t('听','Play'),'soft')+btn(id+'Plus','+0.1 s'),'pinBtns')+'</div>';
   }
   const pair=(n,p)=>row(strip('a'+n,'a',p.a)+strip('b'+n,'b',p.b),'points');
   const reset=s.automatic.map?btn('auto',t('用自动结果','Use automatic')):'';
   show(t('对齐两份录音','Sync recordings'),
     report(s)+
     note(t('在两边找到同一声。填秒数或分:秒，点小波形精调，橙线是标记，试听从标记前一秒开始。','Find the same sound on both tracks. Enter seconds or mm:ss. Tap the waveform to move the orange mark. Playback starts one second before it.'))+
     pair(1,first)+
     row(check('second',t('再加一对，校正时钟偏差','Use two pairs to correct clock drift'),s.points?.length===2)+
       btn('detail',t('精调 ±1 秒','Fine ±1 s'),'link'))+
     '<div id="tail" hidden>'+pair(2,second)+'</div>'+
     '<audio id="probe" controls controlslist="nodownload"></audio>'+note('', 'hint probeName')+
     note(t('一对标记只校正起点。两对要尽量隔远，假设录音中间没有跳时。若剪过，只核对标记附近。','One pair adjusts the offset only. Keep two pairs far apart. If either file was cut, use only the area near the marks.'))+
     (s.saved.length?note(t('改动对齐会清空成品列表，可撤销。','Changing sync clears saved patches. Undo is available.'),'error'):''),
     reset+btn('apply',t('采用手动标记','Use manual marks'),'primary'));
   let width=10000;
   const time=(id,src)=>{
     const at=T.time($(id).value);
     valid(at<src.duration);
     return at;
   };
   const items=[['a1',a],['b1',b],['a2',a],['b2',b]];
   function draw(id,src){
     const canvas=$(id+'Wave');
     try{C.pick(canvas,src,time(id,src),width);}
     catch{canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);}
   }
   function redraw(){
     $('tail').hidden=!$('second').checked;
     for(const args of items)draw(...args);
   }
   for(const [id,src] of items){
     function shift(d){
       $(id).value=T.clock(bound(src,time(id,src)+d));draw(id,src);
     }
     on(id,()=>draw(id,src),'input');
     on(id+'Minus',()=>shift(-100));on(id+'Plus',()=>shift(100));
     on(id+'Wave',e=>{
       const r=e.currentTarget.getBoundingClientRect();
       shift(((e.clientX-r.left)/r.width-.5)*width);
     });
     on(id+'Play',async()=>{
       const at=time(id,src),start=Math.max(0,at-1000),end=Math.min(at+2200,src.duration);
       const result=await task(t('准备试听','Preparing audio'),signal=>M.render(src,src,{offset:0,speed:1},[],{start,end,signal}));
       if(!result)return;
       document.querySelector('.probeName').textContent=id.toUpperCase()+' · '+T.clock(at)+' · '+t('标记在播放器的 ','Mark in player at ')+seconds(at-start);
       play($('probe'),result.blob);
     });
   }
   on('detail',()=>{
     width=width===10000?2000:10000;
     $('detail').textContent=width===10000?t('精调 ±1 秒','Fine ±1 s'):t('查看 ±5 秒','View ±5 s');
     redraw();
   });
   on('second',redraw,'change');
   on('apply',()=>{
     const points=($('second').checked?[1,2]:[1]).map(i=>({a:time('a'+i,a),b:time('b'+i,b)}));
     apply(L.manual(points,a.duration,b.duration),points);
   });
   on('auto',()=>apply(s.automatic.map,null));
   redraw();
 }
 return {align,reason,when};
})();
