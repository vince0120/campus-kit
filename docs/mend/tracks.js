'use strict';
const MendTracks=(()=>{
 const L=MendAlign,T=CueTiming;
 const cap=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const stamp=ms=>T.clock(Math.max(0,Math.round(ms))).replace(/\.000$/,'');
 function surface(el){
   const {width:w,height:h}=el.getBoundingClientRect();
   const density=Math.min(3,devicePixelRatio||1);
   if(!w||!h)return null;
   el.width=Math.round(w*density);el.height=Math.round(h*density);
   const c=el.getContext('2d');
   c.scale(density,density);
   return {c,w,h};
 }
 // One bar per screen column, aggregating 10 ms peak levels (not raw PCM).
 function bars(c,w,y,height,src,from,to,color){
   const span=Math.max(1,Math.min(3,w*10/Math.max(1,to-from)));
   const low=Math.max(-88,Math.min(src.stats.speech-35,src.stats.floor+2));
   const high=Math.max(low+26,src.stats.peak+1);
   c.fillStyle=color;
   for(let x=0;x<w;x+=span){
     const a=Math.floor((from+(to-from)*x/w)/10);
     const b=Math.ceil((from+(to-from)*(x+span)/w)/10);
     if(b<0||a>=src.env.length)continue;
     let db=-120;
     for(let i=Math.max(a,0);i<Math.min(b,src.env.length);i++)db=Math.max(db,src.env[i]);
     const amp=Math.max(.65,Math.pow(cap((db-low)/(high-low),0,1),1.65)*height*.47);
     c.fillRect(x,y-amp,span>.99?Math.max(.9,span-.32):span,amp*2);
   }
 }
 function line(c,x,y,x2,y2,color,width=1){
   c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
 }
 function paint(el,{a,b,map,view,patch,saved,candidates,drag}){
   const s=surface(el);if(!s)return;
   const {c,w,h}=s,H=h-24,half=H/2;
   const {start,end}=view,span=end-start,x=t=>w*(t-start)/span;
   const active=drag||patch;
   const shade=(u,v,y,height,color)=>{
     if(v<start||end<u)return;
     c.fillStyle=color;
     const l=cap(x(u),0,w),r=cap(x(v),0,w);
     c.fillRect(l,y,Math.max(2,r-l),height);
   };
   const ticks=[50,100,200,500,1000,2000,3000,5000,10000,15000,30000,60000,120000,300000,600000,1200000,1800000,3600000,7200000];
   const unit=ticks.find(n=>n>=span/Math.max(1,w/85))||10800000;
   c.font='11px ui-monospace, Consolas, monospace';
   for(let i=Math.ceil(start/unit)*unit;i<=end;i+=unit){
     const xx=x(i),label=stamp(i),width=c.measureText(label).width;
     line(c,xx,0,xx,H,'#ccf3e321');
     c.fillStyle='#b3ccc6';
     if(xx+width/2<w||xx>=w-2)c.fillText(label,cap(xx-width/2,0,w-width),h-5);
   }
   line(c,0,half,w,half,'#c2e1d62e');
   if(map){
     const {start:lo,end:hi}=L.overlap(map,a.duration,b.duration);
     shade(0,lo,half,half,'#061b1ead');
     shade(hi,a.duration,half,half,'#061b1ead');
     for(const q of candidates)shade(q.start,q.end,3,4,'#ffc678');
     for(const q of saved)shade(q.start,q.end,0,H,'#74eda432');
     if(active)shade(active.start,active.end,0,H,'#eafd9829');
   }
   bars(c,w,half/2,half-9,a,start,end,'#89efcf');
   bars(c,w,half*1.5,half-9,b,map?L.toB(map,start)+(patch?.trim||0):start,
     map?L.toB(map,end)+(patch?.trim||0):end,'#ffbe7e');
   if(map&&active){
     for(const t of [active.start,active.end]){
       const xx=x(t);
       if(xx<0||xx>w)continue;
       line(c,xx,0,xx,H,'#e7fc9e',1.8);
       c.fillStyle='#e7fc9e';c.fillRect(xx-3,0,6,7);c.fillRect(xx-3,H-7,6,7);
     }
     const left=cap(x(active.start),0,w),right=cap(x(active.end),0,w);
     if(right-left>38){
       const center=(left+right)/2;
       line(c,center,half+6,center,half-7,'#efffb9',2);
       line(c,center,half-7,center-4.5,half-2,'#efffb9',2);
       line(c,center,half-7,center+4.5,half-2,'#efffb9',2);
     }
   }
 }
 function pick(el,src,at,span){
   const s=surface(el);if(!s)return;
   const {c,w,h}=s;
   bars(c,w,h/2,h-4,src,at-span/2,at+span/2,'#1c765d');
   line(c,w/2,0,w/2,h,'#c45b23',2);
 }
 function bind(el,current,draw,select){
   let down;
   const time=e=>{
     const r=el.getBoundingClientRect(),{view}=current();
     return Math.round(view.start+cap((e.clientX-r.left)/r.width,0,1)*(view.end-view.start));
   };
   const region=e=>{
     const u=time(e);
     return u<down.at?{start:u,end:down.at}:{start:down.at,end:u};
   };
   el.onpointerdown=e=>{
     if(!current().map||e.button!==0||down)return;
     el.setPointerCapture(e.pointerId);
     down={at:time(e),x:e.clientX,id:e.pointerId};
   };
   el.onpointermove=e=>{
     if(down?.id===e.pointerId&&Math.abs(e.clientX-down.x)>4)draw(region(e));
   };
   el.onpointerup=e=>{
     if(down?.id!==e.pointerId)return;
     const hit=region(e),tap=Math.abs(e.clientX-down.x)<=4,at=down.at;
     down=null;draw();
     select(hit,tap?at:null);
   };
   el.onpointercancel=el.onlostpointercapture=()=>{if(down){down=null;draw();}};
 }
 return {paint,pick,bind,stamp};
})();
