'use strict';
const LoopInvite=(()=>{
 const {dark,lime,white,paper,canvas,rect,rule,label,id,qr}=LoopInk;
 function url(d,start,en){
   // Only the two built-ins are public. Do not forward location.search or any
   // user-supplied strings. The default shorter link improves small QR images.
   if(!d.preset)throw Error('preset');
   if(d.preset==='morning'&&d.round===1&&start===0)return LoopExamples.home+(en?'?lang=en':'');
   return LoopExamples.invite(d.preset,d.round,start,en);
 }
 function draw(source,start,en){
   const link=url(source,start,en),d=LoopExamples.sample(source.preset,en,source.round);
   const c=canvas(1440,740),n=d.items.length,cols=n===6?3:4,mid={align:'center'};
   rect(c,0,0,1440,740,0,dark);
   rect(c,875,26,539,688,34,'#fcf9e8');
   // A small open book in the same colours as the printable station labels.
   const dart=(x,y)=>{
     c.beginPath();c.moveTo(x,y);c.lineTo(x+28,y+10);c.lineTo(x+56,y);
     c.lineTo(x+56,y+15);c.lineTo(x+28,y+26);c.lineTo(x,y+15);c.fill();
   };
   c.fillStyle=lime;dart(52,52);c.fillStyle=white;dart(52,75);
   label(c,'CampusKit',126,41,280,69,49,38,{color:white});
   label(c,d.title+'  /  '+(en?'Stop ':'第 ')+id(start)+(en?'':' 站'),408,43,414,65,33,27,{color:lime,align:'right'});
   rule(c,52,137,822,137,'#699191',[],2);
   label(c,d.items[start].q,52,170,774,229,57,35,{color:white,spacing:1.3});
   for(let i=0;i<n;i++){
     const w=788/cols,l=52+(i%cols)*w,y=435+Math.floor(i/cols)*120;
     rect(c,l,y,w-17,103,18,paper[i%6]);
     label(c,d.items[d.heads[i]].a,l+6,y+2,w-29,99,61,35,mid);
   }
   label(c,en?'Scan to play':'扫码解题接龙',896,46,498,85,57,42,mid);
   const mark=qr(c,link,887,135,514);
   label(c,en?n+' stops. Find your way back.':'答完 '+n+' 站，回到起点',890,645,512,59,34,29,mid);
   return {canvas:c.canvas,mark};
 }
 return {draw,url};
})();
