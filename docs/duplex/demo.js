'use strict';
// Original synthetic scans, drawn at the required resolution. No external assets.
const SheetDemo=(()=>{
 const colors=['#156759','#156759','#895324','#895324','#305d95','#305d95','#775490','#775490'];
 const headings=['单摆计时','先找起点','记录原始值','除以十次','方向与速度','一轮往返','检查方式','实验结论'];
 const titles=['Pendulum lab','Starting point','Timing log','Ten cycles','Velocity','Full period','Cross-check','Conclusion'];
 function source(face,en){
   return {kind:'sample',face,en,w:432,h:576,rotation:0,number:face};
 }
 function paint(p,c){
   const {en,face}=p,u=c.getContext('2d');
   const fg=colors[face-1],pale=['#e0f4ed','#fcf1dd','#e8f1ff','#f5ecfb'][Math.floor((face-1)/2)];
   u.save();u.scale(c.width/432,c.height/576);
   u.fillStyle='white';u.fillRect(0,0,432,576);
   const rect=(x,y,w,h,color='#e8edea',r=3)=>{
     u.fillStyle=color;u.beginPath();u.roundRect(x,y,w,h,r);u.fill();
   };
   const label=(txt,x,y,z=24,bold=650,ink=fg,align='left')=>{
     u.fillStyle=ink;u.font=bold+' '+z+'px system-ui, sans-serif';u.textAlign=align;u.textBaseline='middle';
     u.fillText(txt,x,y);
   };
   const line=(points,color=fg,width=4)=>{
     u.strokeStyle=color;u.lineJoin='round';u.lineCap='round';u.lineWidth=width;
     u.beginPath();points.forEach(([x,y],i)=>i?u.lineTo(x,y):u.moveTo(x,y));u.stroke();
   };
   const circle=(x,y,r,ink)=>{
     u.fillStyle=ink;u.beginPath();u.arc(x,y,r,0,2*Math.PI);u.fill();
   };
   rect(0,0,432,14,fg,0);
   label(en?'SAMPLE   /   PHYSICS':'示例   /   大学物理',34,48,18,650);
   label((en?titles:headings)[face-1],32,101,en?42:46,760);
   rect(32,154,368,235,pale,15);
   const mid=(s,y,z=39)=>label(s,216,y,z,720,fg,'center');
   switch(face){
     case 1:
     case 2:{
       line([[155,182],[277,182]],fg,9);
       u.setLineDash([6,9]);line([[216,183],[216,368]],'#8db2ab',2);
       line(Array.from({length:31},(_,i)=>{
         const theta=(i-15)*.041;
         return [216+174*Math.sin(theta),182+174*Math.cos(theta)];
       }),'#679e91',3);u.setLineDash([]);
       const dir=face===1?-1:1;
       line([[216,182],[216+dir*91,330]],fg,5);
       circle(216,182,9,'#243e39');circle(216+dir*91,330,25,fg);
       circle(209+dir*91,321,5,'#dcf78c');
       label(face===1?'0 s':'0.90 s',face===1?270:55,280,31);break;
     }
     case 3:{
       for(let i=0;i<=4;i++)line([[66,179+46*i],[366,179+46*i]],fg,2);
       line([[185,179],[185,363]],fg,2);
       ['10 T','01','02','03'].forEach((s,i)=>{
         label(s,125,202+46*i,26,650,fg,'center');
         label(['t / s','17.9','18.0','18.1'][i],275,202+46*i,27,650,fg,'center');
       });break;
     }
     case 4:
       mid('18.0 s',204,43);line([[112,240],[320,240]],fg,4);mid('10',272,35);mid('= 1.80 s',339,42);break;
     case 5:
     case 6:{
       line([[62,179],[62,361]],fg,3);line([[62,271],[370,271]],fg,3);
       const y=k=>face===5?Math.sin(k):Math.abs(Math.sin(k));
       line(Array.from({length:241},(_,i)=>[63+1.25*i,271-y(Math.PI*2*i/240)*77]),fg,8);
       label(face===5?'v':'|v|',87,face===5?327:322,29);
       if(face===6){line([[75,340],[349,340]],fg,4);mid('T',311,27);}
       circle(213,271,8,'#d77825');break;
     }
     case 7:
       mid('T = 2π √(L/g)',231,42);
       mid('L ≈ 0.805 m',315,35);break;
     case 8:
       mid('T = 1.80 s',236,49);line([[113,315],[159,349],[305,290]],fg,14);break;
   }
   rect(35,415,353,10,'#d9dfdf');rect(35,441,(face*53)%135+180,10,'#d9dfdf');
   rect(32,481,368,2,'#d9dfdf');
   label(en?'Example':'示例',35,524,18);label('CK',389,524,19,750,fg,'right');
   circle(216,527,37,fg);label(String(face),216,525,48,800,'white','center');u.restore();
 }
 function example(en,variant){
   const front=[1,3,5,7],back=variant==='extra'?[8,6,6,2]:variant==='full'?[8,6,4,2]:[8,6,2];
   return [front,back].map((arr,k)=>arr.map((v,i)=>({...source(v,en),id:(k?'B':'A')+(i+1)})));
 }
 return {paint,source,example};
})();
