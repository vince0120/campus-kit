'use strict';
// Original vector poster. All dimensions are millimetres on A2.
async function posterSample(){
 const P=typeof module==='undefined'?PDFLib:require('../handout/vendor/pdf-lib.js');
 const m=72/25.4,doc=await P.PDFDocument.create({updateMetadata:false});
 const page=doc.addPage([420*m,594*m]);
 const bold=await doc.embedFont(P.StandardFonts.HelveticaBold),plain=await doc.embedFont(P.StandardFonts.Helvetica);
 const mono=await doc.embedFont(P.StandardFonts.CourierBold);
 const rgb=s=>P.rgb(...s.match(/../g).map(v=>parseInt(v,16)/255));
 const sea=rgb('112f49'),dark=rgb('10243c'),mint=rgb('83d8c3'),cream=rgb('fff2cb'),orange=rgb('fa7848'),coral=rgb('ffad62');
 const x=v=>v*m,y=v=>(594-v)*m;
 const rect=(l,t,w,h,color)=>page.drawRectangle({x:x(l),y:y(t+h),width:x(w),height:x(h),color});
 const line=(l,t,r,b,color,width=.9)=>page.drawLine({start:{x:x(l),y:y(t)},end:{x:x(r),y:y(b)},color,thickness:x(width)});
 const dot=(l,t,r,color)=>page.drawCircle({x:x(l),y:y(t),size:x(r),color});
 const txt=(str,l,t,s,color,font=bold)=>page.drawText(str,{x:x(l),y:y(t),size:x(s),color,font});
 const path=(d,c)=>page.drawSvgPath(d,{x:0,y:y(0),scale:m,color:c});
 const star=(l,t,r,c)=>page.drawSvgPath('M 0 -10 Q 1 -1 8 0 Q 1 1 0 10 Q -1 1 -8 0 Q -1 -1 0 -10 Z',{x:x(l),y:y(t),scale:r*m/10,color:c});
 rect(0,0,420,594,sea);
 let seed=3401;
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 for(let i=0;i<150;i++){
   const l=rnd()*416+2,t=rnd()*366+58;
   if(l<266&&t<212)continue;
   dot(l,t,rnd()*1.1+.32,i%6?mint:cream);
 }
 line(25,46,395,46,mint,1.4);
 dot(34,27,9.5,mint);dot(38,24,8,sea);
 txt('CAMPUS ASTRONOMY CLUB',52,31,12,mint,mono);
 txt('01 / 04',338,31,12,mint,mono);
 txt('NIGHT',19,133,98,cream);
 txt('SKY',20,222,107,cream);
 star(357,111,28,coral);
 star(327,155,10,mint);
 dot(378,158,3,cream);
 txt('OPEN-AIR OBSERVATION',25,258,13,mint,mono);
 page.drawEllipse({x:x(245),y:y(339),xScale:x(169),yScale:x(47),rotate:P.degrees(23),
   borderColor:cream,borderWidth:x(1.4)});
 dot(247,337,86,orange);
 dot(266,323,65,coral);
 dot(280,315,49,orange);
 page.drawSvgPath('M -164 -3 C -165 40 -57 57 0 57 C 83 57 154 32 169 5 C 154 49 75 70 0 70 C -77 70 -164 42 -164 -3 Z',
   {x:x(245),y:y(339),scale:m,rotate:P.degrees(23),color:cream});
 star(267,302,18,cream);star(301,275,6,cream);
 dot(116,354,10,mint);dot(93,330,3,cream);
 star(64,299,13,coral);
 path('M 0 444 L 48 393 L 87 419 L 152 381 L 221 435 L 269 406 L 299 417 L 372 364 L 420 391 L 420 500 L 0 500 Z',mint);
 path('M 0 417 L 37 431 L 100 405 L 166 451 L 240 414 L 308 437 L 360 404 L 393 422 L 420 406 L 420 508 L 0 508 Z',dark);
 rect(0,488,420,106,cream);
 // A deliberately centered demo code for trying seam protection.
 // Only the built-in sample includes this link.
 const factory=typeof module==='undefined'?qrcode:require('../links/vendor/qrcode.js');
 const qr=factory(0,'M');
 qr.addData('https://vince0120.github.io/campus-kit/poster/','Byte');qr.make();
 const n=qr.getModuleCount(),unit=42/(n+8);
 rect(189,431,42,42,rgb('ffffff'));
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))
   rect(189+(j+4)*unit,431+(i+4)*unit,unit+.01,unit+.01,dark);
 txt('SAMPLE QR',196,482,5,cream,mono);
 line(222,507,222,572,sea,1.2);
 txt('FRIDAY  /  19:30',24,533,22,dark);
 txt('NORTH LAWN',24,566,20,sea);
 txt('Bring a warm layer',240,530,15,dark);
 txt('and a curious friend.',240,552,15,dark,plain);
 txt('DEMO  /  CAMPUSKIT',241,574,8,sea,mono);
 return doc.save({addDefaultPage:false});
}
if(typeof module!=='undefined')module.exports=posterSample;
