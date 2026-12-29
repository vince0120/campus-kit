'use strict';
const SwingDraw=(()=>{
 const {$,h}=Kit,{t}=SwingWords;
 const cols={A:'#08725e',B:'#b34f14'},pale={A:'#e1f3ea',B:'#ffeedf'};
 const num=x=>Number(x.toFixed(2)),fmt=(x,n=3)=>Number.isFinite(x)?Number(x.toFixed(n)).toString():'—';
 const clip=(x,a,b)=>Math.min(b,Math.max(a,x));
 function startAt(t,v){
   let a=0,b=t.length;
   while(a<b){const m=(a+b)>>1;if(t[m]<v)a=m+1;else b=m;}
   return a;
 }
 function line(x1,y1,x2,y2,color,w=1,dash=''){
   return '<line x1="'+num(x1)+'" y1="'+num(y1)+'" x2="'+num(x2)+'" y2="'+num(y2)+'" stroke="'+color+'" stroke-width="'+w+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
 }
 function text(x,y,value,align='middle',color='#576e66',size=12,weight=500){
   return '<text x="'+num(x)+'" y="'+num(y)+'" text-anchor="'+align+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'">'+h(value)+'</text>';
 }
 function rect(x,y,width,height,fill,r=0){
   return '<rect x="'+num(x)+'" y="'+num(y)+'" width="'+num(width)+'" height="'+num(height)+'" rx="'+r+'" fill="'+fill+'"/>';
 }
 function dot(x,y,color,r=3.4,stroke='white',w=1.4,id=''){
   return '<circle '+(id?'id="'+id+'" ':'')+'cx="'+num(x)+'" cy="'+num(y)+'" r="'+r+'" fill="'+color+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
 }
 function scale(values,l,r,top,btm,overlay=null){
   let min=Infinity,max=-Infinity;
   for(let k=l;k<=r;k++)if(Number.isFinite(values[k])){min=Math.min(min,values[k]);max=Math.max(max,values[k]);}
   if(overlay){
     for(let i=Math.max(0,l-overlay.start);i<=Math.min(overlay.t.length-1,r-overlay.start);i++){
       min=Math.min(min,overlay.filtered[i],overlay.baseline[i]);
       max=Math.max(max,overlay.filtered[i],overlay.baseline[i]);
     }
   }
   if(!Number.isFinite(min)){min=-1;max=1;}
   if(max===min){min-=Math.max(1,Math.abs(min)*.1);max+=Math.max(1,Math.abs(max)*.1);}
   return {min,max,y:v=>btm-(v-min)/(max-min)*(btm-top)};
 }
 function tick(x){
   const n=Math.abs(x);
   return n>=1e3||n>0&&n<.01?x.toExponential(1):fmt(x,n<1?3:2);
 }
 // Preserve extrema in time order at screen resolution. No strokes between
 // different acquisition runs or across missing readings.
 function trace(d,key,l,r,x,y,color,weight=1.9){
   const t=d.t,values=d[key],path=[];
   let drawing=false;
   let k=l;
   while(k<=r){
     if(!Number.isFinite(values[k])){k++;drawing=false;continue;}
     if(k>l&&t[k]-t[k-1]>d.gapLimit)drawing=false;
     const bin=Math.floor(x(t[k]));
     let j=k+1,lo=k,hi=k;
     while(j<=r&&Math.floor(x(t[j]))===bin&&Number.isFinite(values[j])&&t[j]-t[j-1]<=d.gapLimit){
       if(values[j]<values[lo])lo=j;
       if(values[j]>values[hi])hi=j;
       j++;
     }
     const draw=n=>{
       path.push((drawing?'L':'M')+num(x(t[n]))+' '+num(y(values[n])));
       drawing=true;
     };
     if(j-k<=4){for(let n=k;n<j;n++)draw(n);}
     else for(const n of new Set([k,Math.min(lo,hi),Math.max(lo,hi),j-1]))draw(n);
     k=j;
   }
   return '<path d="'+path.join('')+'" fill="none" stroke="'+color+'" stroke-width="'+weight+'" stroke-linejoin="round" stroke-linecap="round"/>';
 }
 function bounds(svg,w,H){
   svg.setAttribute('viewBox','0 0 '+w+' '+H);svg.setAttribute('width','100%');svg.setAttribute('height',H);
 }
 function getAt(d,key,at){
   const j=startAt(d.t,at);
   if(j>=d.t.length)return NaN;
   if(d.t[j]===at)return d[key][j];
   if(!j||d.t[j]-d.t[j-1]>d.gapLimit)return NaN;
   const a=d[key][j-1],b=d[key][j],r=(at-d.t[j-1])/(d.t[j]-d.t[j-1]);
   return a+(b-a)*r;
 }
 function wave({data:d,channel,from,to,item,quiz,overlay}){
   const svg=$('wave'),w=Math.max(220,Math.floor($('zoom').clientWidth)),mobile=w<480;
   const keys=d.B?['A','B']:['A'];
   const H=keys.length===1?227:mobile?259:294;
   const left=mobile?40:56,right=w-14,plot=right-left;
   const block=(H-33)/keys.length;
   const low=item?item.a.at:from,high=item?item.b.at:to;
   const offset=(high-low)*(mobile ? .095 : .23);
   const a=Math.max(from,low-offset),b=Math.min(to,high+offset);
   const l=startAt(d.t,a),upper=startAt(d.t,b);
   const r=Math.min(d.t.length-1,upper-(d.t[upper]>b?1:0));
   const x=v=>left+(v-a)/(b-a)*plot;
   const span=x(high)-x(low);
   bounds(svg,w,H);
   const labels=[];
   const positions={};
   const markerCol=cols[channel];
   const view=[rect(0,0,w,H,'#fcfdfa',12),rect(x(low),6,span,H-33,pale[channel],3)];
   const digits=[low,high].map(n=>fmt(n,2).length).reduce((a,b)=>Math.max(a,b));
   const ticks=plot/(7*digits+17)>=4&&!mobile?4:plot/(7*digits+17)>=2?2:1;
   for(let j=0;j<=ticks;j++){
     const u=low+(high-low)*j/ticks,k=x(u);
     view.push(line(k,7,k,H-27,j===0||j===ticks?markerCol:'#bccfc6',1,'3 4'));
     const value=fmt(quiz?u-low:u,2);
     const align=j===ticks&&k+value.length*4>w-12?'end':j===0&&k<value.length*4?'start':'middle';
     view.push(text(k,H-9,value+(j===ticks?' s':''),align,'#485d55',mobile?11:12));
   }
   for(const gap of d.gaps){
     if(gap.t>=b||gap.end<=a)continue;
     const x0=x(Math.max(a,gap.t)),x1=x(Math.min(b,gap.end));
     if(x1-x0>=.7)view.push(rect(x0,6,x1-x0,H-33,'#e6e6e2'));
   }
   for(const [i,key] of keys.entries()){
     const top=13+i*block,btm=top+block-18;
     const active=overlay&&key===channel;
     const {min,max,y}=scale(d[key],l,r,top+7,btm-5,active?overlay:null);
     positions[key]=y;
     const color=cols[key];
     view.push(line(left,top+7,right,top+7,'#c6d7d0',1,'2 4'),
       line(left,btm-5,right,btm-5,'#c6d7d0',1,'2 4'));
     if(min<0&&max>0)view.push(line(left,y(0),right,y(0),'#a9c5b9'));
     for(const n of [max,min])view.push(text(left-6,y(n)+3,tick(n),'end','#50655b',mobile?10:11));
     view.push(rect(6,(top+btm)/2-10,21,20,color,6),
       text(16.5,(top+btm)/2+4,key,'middle','white',12,650));
     view.push(trace(d,key,l,r,x,y,active?'#a5b6af':color,active?1.2:mobile?1.8:2.3));
     if(active){
       const start=Math.max(0,l-overlay.start),end=Math.min(overlay.t.length-1,r-overlay.start);
       view.push(trace(overlay,'filtered',start,end,x,y,color,mobile?2:2.5));
       view.push('<g stroke-dasharray="5 4">'+trace(overlay,'baseline',start,end,x,y,'#53447c',1.7)+'</g>');
     }
     if(item&&key===channel){
       for(const e of [item.a,item.b]){
         const v=e.at,val=active?e.baseline:getAt(d,key,v);
         if(Number.isFinite(val))view.push(dot(x(v),y(val),color,4.6));
       }
     }
     labels.push(key+' '+tick(min)+' – '+tick(max));
   }
   const head=x(low);
   view.push('<line id="ruler" x1="'+head+'" x2="'+head+'" y1="5" y2="'+(H-26)+'" stroke="#273c35" stroke-width="1.6"/>');
   for(const key of keys)view.push(dot(head,0,'white',5,cols[key],2.6,'dot'+key));
   svg.innerHTML=view.join('');
   svg.setAttribute('aria-label',t('原始曲线 ','Raw traces ')+labels.join(', '));
   return {low,high,positions,x,w,a,b,left,right,keys,quiz,channel,overlay};
 }

 function marker(chart,d,portion){
   const at=chart.low+portion*(chart.high-chart.low);
   const x=chart.x(at);
   for(const a of ['x1','x2'])$('ruler').setAttribute(a,x);
   for(const key of chart.keys){
     const value=chart.overlay&&key===chart.channel?getAt(chart.overlay,'filtered',at):getAt(d,key,at),node=$('dot'+key);
     if(!Number.isFinite(value)){node.setAttribute('visibility','hidden');continue;}
     node.setAttribute('visibility','visible');node.setAttribute('cx',x);
     node.setAttribute('cy',chart.positions[key](value));
   }
   if(chart.quiz){
     const degrees=-SwingSample.angle(portion*SwingSample.T)*180/Math.PI;
     $('pendulum').setAttribute('transform','rotate('+degrees+' 146 12)');
   }
   $('clock').textContent=(portion*(chart.high-chart.low)).toFixed(2)+' s';
   $('cursor').value=Math.round(portion*1000);
   $('cursor').setAttribute('aria-valuetext',$('clock').textContent);
 }
 function overview(svg,d,key,from,to,it=null,tall=false){
   const w=Math.max(200,Math.floor(svg.parentElement.clientWidth)),H=tall?142:64;
   const start=d.t[0],end=d.t.at(-1);
   const x=v=>5+(w-10)*(v-start)/(end-start);
   const {y}=scale(d[key],0,d.t.length-1,8,H-8);
   bounds(svg,w,H);
   const content=[rect(0,0,w,H,'#f3f5f2',9),rect(x(from),1,x(to)-x(from),H-2,pale[key],3)];
   for(const g of d.gaps){
     const span=x(g.end)-x(g.t);
     if(span>.9)content.push(rect(x(g.t),1,span,H-2,'#e0e2dc'));
   }
   content.push(trace(d,key,0,d.t.length-1,x,y,cols[key],tall?1.6:1.2));
   if(it){
     content.push(rect(x(it.a.at),1,Math.max(2,x(it.b.at)-x(it.a.at)),H-2,'#24373026',2));
     content.push(line(x(it.a.at),3,x(it.b.at),3,'#173e35',4));
   }
   for(const a of [x(from),x(to)])content.push(line(a,1,a,H-1,cols[key],2));
   const shade='#ffffffa5';
   if(from>start)content.push(rect(0,0,x(from)-1,H,shade));
   if(to<end)content.push(rect(x(to)+1,0,Math.max(0,w-x(to)-1),H,shade));
   svg.innerHTML=content.join('');
   svg.setAttribute('aria-label',t('整段记录，选取 ','Record with selection ')+fmt(from)+' – '+fmt(to)+' s');
   return {w,x,time:x=>clip(start+(x-5)/(w-10)*(end-start),start,end)};
 }
 function bars(svg,entries,selected,key,omit){
   const w=Math.max(220,Math.floor(svg.parentElement.clientWidth)),H=100,L=41,W=w-L-7;
   const range=entries.reduce((a,v)=>[Math.min(a[0],v.span),Math.max(a[1],v.span)],[Infinity,0]);
   const pad=Math.max((range[1]-range[0])*.1,range[1]*.012);
   const min=Math.max(0,range[0]-pad),max=range[1]+pad;
   const x=i=>L+W*(i+.5)/entries.length;
   const y=value=>H-14-(H-30)*(value-min)/(max-min);
   const color=cols[key];
   bounds(svg,w,H);
   const content=[];
   for(const value of [min,(min+max)/2,max]){
     content.push(line(L,y(value),w-7,y(value),'#d1dfd6',1,'3 3'));
     content.push(text(L-5,y(value)+3,fmt(value,3),'end','#576e65',11));
   }
   const r=clip(.28*W/entries.length,1.4,4.5);
   // Long logs can have thousands of intervals in a few hundred pixels.
   // Use unconnected subpaths for the readings, grouped only by status.
   // Keep each point at its own coordinate and the original hit map.
   const dense=entries.length>1.5*W;
   const points=[[],[],[]];
   let last;
   for(let i=0;i<entries.length;i++){
     const it=entries[i],skipped=it.reason||omit.has(i);
     const a=x(i),b=y(it.span);
     if(dense){
       points[it.reason?2:skipped?1:0].push('M'+num(a)+' '+num(b)+'h.01');
       continue;
     }
     if(!skipped&&last&&last.group===it.group)content.push(line(last.a,last.b,a,b,'#8cafa1',1.4));
     const c=it.reason?'#c3612b':omit.has(i)?'#858f88':color;
     content.push(dot(a,b,c,r,c,0));
     if(skipped)content.push(line(a-3,b-3,a+3,b+3,'white',1.2));
     last=skipped?null:{a,b,group:it.group};
   }
   for(const [i,stroke] of [color,'#858f88','#c3612b'].entries()){
     if(points[i].length)content.push('<path d="'+points[i].join('')+'" fill="none" stroke="'+stroke+'" stroke-linecap="round" stroke-width="'+(i?3:2)+'"/>');
   }
   if(entries[selected]){
     const a=x(selected),b=y(entries[selected].span);
     content.push(line(a,3,a,H-1,'#152f27',1.3,'2 3'),dot(a,b,'#ddf691',5.6,'#17483e',2));
   }
   svg.innerHTML=content.join('');
   svg.setAttribute('aria-label',t('按时间排列的单轮时长，单位秒','Durations in order, in seconds'));
   return px=>clip(Math.floor((px-L)*entries.length/W),0,entries.length-1);
 }
 return {wave,marker,overview,bars,fmt,clip,startAt,cols};
})();
