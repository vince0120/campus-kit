'use strict';
// The source is our own spoken pendulum exercise, also used by Pause Skipper.
// Two simulated devices, one with two missing sections. No microphone.
function MendExample(pcm){
 const rate=16000,delay=2460,speed=1.00135;
 const a=new Int16Array(pcm.length);
 const b=new Int16Array(Math.ceil(pcm.length*speed)+delay*16+4800);
 let seed=74018;
 const noise=()=>{
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return seed/2147483648-1;
 };
 const clip=x=>Math.min(32767,Math.max(-32768,Math.round(x)));
 function sample(at){
   const i=Math.floor(at),f=at-i;
   return (pcm[i]||0)*(1-f)+(pcm[i+1]||0)*f;
 }
 for(let i=0;i<a.length;i++){
   const off=(i>=9600*16&&i<11300*16)||(i>=24400*16&&i<28300*16);
   a[i]=off?0:clip(pcm[i]+noise()*15);
 }
 for(let i=0;i<b.length;i++){
   const j=(i-delay*16)/speed;
   b[i]=clip(.67*sample(j)+.09*sample(j-323)+noise()*58);
 }
 return {a,b,rate};
}
if(typeof module!=='undefined')module.exports=MendExample;
