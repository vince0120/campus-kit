'use strict';
const SwingSample=(()=>{
 const T=1.8,w=2*Math.PI/T,theta=.38;
 const angle=t=>-theta*Math.cos(w*t);
 function source(rough,en){
   // Synthetic small-angle solution with signed angular velocity and its
   // magnitude. In the second record insert drift, a gap and a bad pulse.
   const s=[en?'Time (s),Angular velocity (rad/s),Absolute (rad/s)':'时间 (s),角速度 (rad/s),绝对值 (rad/s)'];
   const n=rough?4200:1800;
   for(let i=0;i<=n;i++){
     if(rough&&i>1140&&i<1410)continue;
     const t=i/100;
     let v=theta*w*Math.sin(w*t);
     if(rough){
       v*=Math.exp(-.015*t);
       v+=.045*Math.sin(t*59)+.012*Math.cos(t*198)+.002*t;
       if(t>23.9&&t<24.9)v+=2.4*Math.sin((t-23.9)*8.6);
     }
     s.push(t.toFixed(2)+','+v.toFixed(7)+','+Math.abs(v).toFixed(7));
   }
   return s.join('\n');
 }
 function video(Motion){
   // The same unit conversion, inclusion flags and CSV as the video tracker.
   const src={type:'series',width:800,height:480,count:480,fps:20,size:0};
   const origin={x:400,y:60};
   const cfg={origin,a:{x:80,y:400},b:{x:380,y:400},cm:100,along:false};
   const points=Array.from({length:src.count},(_,i)=>{
     const at=Motion.timeOf(i,src.fps),q=.4*Math.sin(2*Math.PI*(i/src.fps)/2.4);
     return {at,request:at,kind:'series',used:i!==240,
       x:i===240?123:origin.x+300*Math.sin(q),y:origin.y+300*Math.cos(q)};
   });
   return Motion.csv(Motion.project(src,cfg,points,2));
 }
 return {T,angle,source,video};
})();
if(typeof module==='object')module.exports=SwingSample;
