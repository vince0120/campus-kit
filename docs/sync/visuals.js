'use strict';
const SyncVisuals=(()=>{
 const {tr}=SyncLanguage,{$,h}=Kit,{clock,parse}=CueTiming;
 function example(){
   const script=[
    [2,'从连续的信号，得到一串数。','How do we turn a wave into a list of numbers?'],
    [12,'横轴是时间，纵轴是信号的振幅。','Time runs along the horizontal axis.'],
    [21,'每隔四分之一秒，记录一次振幅。','Measure the amplitude every quarter second.'],
    [32,'相邻两次采样的时间差是固定的。','Each pair of samples is equally spaced in time.'],
    [41,'每秒取四个点，采样率就是 4 Hz。','Four samples per second means a rate of 4 Hz.'],
    [59,'回到刚才的曲线。','Let’s return to the same curve.'],
    [70,'如果每秒只采一个点，会发生什么？','What if we take one sample a second?'],
    [80,'每个点都落在相同的相位上。','Every sample lands at the same phase.'],
    [91,'这些点会让变化的信号看起来像常数。','The sampled values now look constant.'],
    [98,'这就是混叠的一种情况。','That is one example of aliasing.']
   ];
   const doc=parse(script.map(([s,cn,en],i)=>[i+1,clock(1000*s,true,',')+' --> '+clock(1000*(s+5),true,','),tr(cn,en)].join('\n')).join('\n\n'));
   const state={points:[{i:0,t:3200,cut:false},{i:3,t:34400,cut:false},{i:5,t:54600,cut:true},{i:8,t:88000,cut:false}],omit:[]};
   return {doc,state,focus:2};
 }
 function slide(visible,sim,audio,slow=false){
   const root=$('slide');root.hidden=!visible;
   if(!visible)return;
   const title=sim?tr('采样与混叠','Sampling and aliasing'):audio?tr('正在听录音','Audio track'):tr('播放字幕预览','Caption preview');
   let inside='<text x="42" y="52" class="title">'+title+'</text>';
   if(sim){
     const X=t=>56+t*164,Y=t=>169-58*Math.sin(2*Math.PI*t);
     let wave='',dots='';
     for(let j=0;j<=300;j++)wave+=(j?' L':'M')+X(j/100).toFixed(1)+' '+Y(j/100).toFixed(2);
     for(let j=0;j<=12;j++){
       const t=j/4,x=X(t),y=Y(t);
       inside+='<path d="M'+x+' 92V245" stroke="#2a4d58" stroke-dasharray="3 5"/>';
       if(j%4===0)inside+='<text x="'+x+'" y="264" text-anchor="middle">'+t+' s</text>';
       if(!slow||j%4===0)dots+='<path d="M'+x+' 169V'+y+'" stroke="#ffca7f" stroke-width="2"/><circle cx="'+x+'" cy="'+y+'" r="6" fill="#ffc679" stroke="#112f3a" stroke-width="2"/>';
     }
     for(const y of [111,169,227])inside+='<path d="M34 '+y+'H566" stroke="'+(y===169?'#6e9497':'#345465')+'"/>';
     inside+='<text x="557" y="52" text-anchor="end" class="equation">x(t) = sin(2πt)</text>'+
       '<path d="'+wave+'" fill="none" stroke="#78e8cb" stroke-width="3" stroke-linecap="round"/>'+dots+
       '<g id="probe"><circle r="11" fill="#dcf78c" opacity=".28"/><circle r="5" stroke="#103242" stroke-width="2" fill="#dcf78c"/></g>';
   }else{
     inside+='<text x="42" y="95">'+(audio?tr('本机音轨','Local audio'):tr('可添加录课，也可以只看时间码','Add a recording or use timecodes alone'))+'</text>'+
      '<g id="bigClock" fill="#a6efd6"><text x="300" y="207" text-anchor="middle" style="font:46px monospace;fill:inherit"></text></g>';
   }
   root.innerHTML='<svg viewBox="0 0 600 337.5" role="img" aria-label="'+title+'"><rect width="600" height="337.5" fill="#102f3b"/>'+inside+'</svg>';
 }
 function tick(t,sim,audio){
   if($('slide').hidden)return;
   if(sim){
     const slow=t>=67000;
     if(slow!==($('slide').dataset.slow==='1')){
       slide(true,true,false,slow);$('slide').dataset.slow=slow?'1':'0';
     }
     const x=t%12000/4000;
     $('probe').setAttribute('transform','translate('+(56+164*x)+','+(169-58*Math.sin(2*Math.PI*x))+')');
   }else if($('bigClock'))$('bigClock').firstChild.textContent=clock(t);
 }
 function delta(ms){
   return (ms>0?'+':ms<0?'−':'')+(Math.abs(ms)/1000).toFixed(3).replace(/\.?0+$/,'')+' s';
 }
 function chart(doc,res,focus,jump){
   const root=$('plot'),w=Math.max(238,root.clientWidth),bottom=116,margin=49,end=w-14;
   const last=doc.cues.at(-1),span=Math.max(1000,last.b);
   const high=Math.max(1000,...res.rows.map(r=>Math.abs(r.shift)));
   const X=t=>margin+(end-margin)*t/span,Y=d=>60-42*d/high;
   const mark=n=>Math.round(n*100)/100;
   const offset=t=>(t>0?'+':t<0?'−':'')+Number((Math.abs(t)/1000).toPrecision(2))+'s';
   const times=[0,.5,1].map(x=>Math.floor(span*x/1000)*1000);
   let svg='';
   for(const t of [high,0,-high])svg+='<text x="'+(margin-8)+'" y="'+(Y(t)+4)+'" text-anchor="end">'+offset(t)+'</text><path d="M'+margin+' '+Y(t)+' H'+end+'" stroke="'+(t?'#d9e3dd':'#b9c9c3')+'" stroke-dasharray="'+(t?'3 4':'0')+'"/>';
   for(const [i,t] of times.entries()){
     if(i===1&&w<300)continue;
     svg+='<text x="'+X(t)+'" y="135" text-anchor="'+['start','middle','end'][i]+'">'+clock(t).split('.')[0]+'</text>';
   }
   const r=res.rows[focus],x=X(doc.cues[focus].a),y=Y(r.shift);
   svg+='<path d="M'+x+' 8V'+bottom+'" stroke="#a8b9b3" stroke-dasharray="3 3"/>';
   let lines='',dots='',lastColumn=-1;
   // Bound the density of labels and markers on long transcripts.
   for(const [j,sec] of res.sections.entries()){
     const from=sec.first,lastIndex=(res.sections[j+1]?.first??doc.cues.length)-1;
     const firstX=X(doc.cues[from].a),col=Math.floor(firstX);
     if(col===lastColumn&&j!==r.sec)continue;
     lastColumn=col;
     const stop=Math.min(doc.cues[lastIndex].b,doc.cues[lastIndex+1]?.a??span);
     const path=['M'+mark(firstX)+' '+mark(Y(res.rows[from].shift))];
     let prev=-1;
     for(const p of sec.pins){
       const a=mark(X(p.a)),b=mark(Y(p.t-p.a));
       if(Math.floor(a)===prev&&p.i!==focus)continue;
       prev=Math.floor(a);
       path.push('L'+a+' '+b);
       dots+='<circle cx="'+a+'" cy="'+b+'" r="4" fill="'+(p.cut?'#e9a45a':'#126752')+'" stroke="#fff" stroke-width="1.5"/>';
     }
     path.push('L'+mark(X(stop))+' '+mark(Y(res.rows[lastIndex].shift)));
     lines+='<path d="'+path.join(' ')+'" stroke="#188367" stroke-width="2.5" fill="none"/>';
     if(j)lines+='<path d="M'+firstX+' 8V'+bottom+'" stroke="#dd9b52" stroke-dasharray="4 4"/>';
   }
   const badge=delta(r.shift),bw=badge.length*7.5+14,tx=Math.max(margin+bw/2,Math.min(end-bw/2,x)),ty=y<49?y+29:y-24;
   svg+=lines+dots+'<circle cx="'+x+'" cy="'+y+'" r="6" fill="#ffbd70" stroke="#174a43" stroke-width="2"/>'+
    '<g class="selected" transform="translate('+tx+' '+ty+')"><rect x="'+(-bw/2)+'" y="-11" width="'+bw+'" height="22" rx="6" fill="#174c41"/><text text-anchor="middle" y="4">'+h(badge)+'</text></g>';
   root.innerHTML='<svg viewBox="0 0 '+w+' 140" role="img" aria-label="'+tr('横轴为原字幕时间，纵轴为移动秒数','Source time against shift in seconds')+'">'+svg+'</svg>';
   root.firstChild.onclick=e=>{
     const t=((e.clientX-root.getBoundingClientRect().left)/root.clientWidth*w-margin)*span/(end-margin);
     let i=0;
     for(let j=1;j<doc.cues.length;j++)if(Math.abs(doc.cues[j].a-t)<Math.abs(doc.cues[i].a-t))i=j;
     jump(i);
   };
 }
 return {example,slide,tick,chart,delta};
})();
if(typeof module!=='undefined')module.exports=SyncVisuals;
