'use strict';
// Day card is generated entirely from the selected route. The QR links to
// the public tool, never to a schedule, room list, device path or ICS data.
const RoomCard=(()=>{
 const {fmt}=StudyRoutes;
 const base='https://vince0120.github.io/campus-kit/rooms/';
 function copy(cfg,plan,en=false,demo=false){
   const title=(demo?(en?'Demo · ':'示例 · '):'')+(en?'Study plan':'自习路线');
   return [title+' · '+cfg.date+' · UTC+8',
     fmt(cfg.start)+(en?' Start ':' 出发 ')+(cfg.pin?.name||cfg.from),
     ...plan.stops.map((s,i)=>(i+1)+'. '+fmt(s.start)+'–'+fmt(s.end)+'  '+s.area+' · '+s.name+
       (en?' · leave by ':' · 离开 ')+fmt(s.leave)+
       (en?' · walk before stop ':' · 此前步行 ')+s.leg+(en?' min':' 分钟')+
       (s.wait?(en?' · wait ':' · 等待 ')+s.wait+(en?' min':' 分钟'):'')),
     (en?'Walk ':'步行 ')+plan.finalLeg+(en?' min · ':' 分钟 · ')+fmt(plan.arrival)+' '+(cfg.to||(en?'Finish':'结束')),
     en?'Check room access and seating when you arrive.':'请在现场确认开放情况和座位。'].join('\n');
 }
 function qr(g,url,x,y,w){
   const item=qrcode(0,'M');
   item.addData(url,'Byte');item.make();
   const n=item.getModuleCount(),m=Math.floor(w/(n+8)),pad=Math.floor((w-m*n)/2);
   g.fillStyle='white';g.fillRect(x,y,w,w);g.fillStyle='#103d35';
   for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(item.isDark(j,i))g.fillRect(x+pad+i*m,y+pad+j*m,m,m);
 }
 function draw(cfg,plan,canvas,en=false,demo=false){
   const tr=(cn,eng)=>en?eng:cn;
   const w=1080,items=plan.stops;
   const head=286,room=222,tail=394;
   const height=head+room*items.length+tail;
   canvas.width=w;canvas.height=height;
   const g=canvas.getContext('2d');
   const ink='#143932',forest='#104e42',lime='#e1ff97',muted='#4c6761',dim='#cde9db';
   function block(x,y,width,h,r,color){
     g.beginPath();g.roundRect(x,y,width,h,r);g.fillStyle=color;g.fill();
   }
   function line(s,x,y,size,weight,color,maxWidth,align='left'){
     g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
     g.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei",system-ui,sans-serif';
     g.fillText(s,x,y,maxWidth);
   }
   function names(s,x,y,width,largest=38,maxHeight=87){
     const glyphs=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s)].map(v=>v.segment):[...s];
     for(let size=largest;size>=14;size--){
       g.font='650 '+size+'px "Segoe UI","Microsoft YaHei",system-ui,sans-serif';
       let part='',lines=[];
       for(const t of glyphs){
         if(part&&g.measureText(part+t).width>width){lines.push(part);part='';}
         part+=t;
       }
       if(part)lines.push(part);
       const dy=Math.ceil(size*1.25);
       if(lines.length*dy>maxHeight)continue;
       lines.forEach((text,i)=>line(text,x,y+dy*(i-(lines.length-1)/2),size,650,ink,width));
       return;
     }
     line(s,x,y,16,600,ink,width);
   }
   g.fillStyle='#f3f6ef';g.fillRect(0,0,w,height);
   block(0,0,w,head+8,0,forest);
   line('CampusKit   /   '+tr('自习接力','Study Stops'),62,64,34,650,dim,690);
   if(demo){block(865,35,150,59,28,lime);line(tr('示例','DEMO'),940,65,28,700,forest,112,'center');}
   line(cfg.date,61,154,62,700,'#fff',600);
   line(plan.minutes+tr(' 分钟',' min'),1014,154,60,700,lime,397,'right');
   line('UTC+8   ·   '+tr('按已知时段安排，出发前请确认开放情况和座位。','Check access and seating before setting out.'),63,228,28,500,dim,955);
   items.forEach((s,i)=>{
     const top=head+i*room+20;
     block(44,top,w-88,room-19,26,'#fff');
     block(72,top+31,64,64,18,'#dff3e8');
     line(String(i+1).padStart(2,'0'),104,top+63,30,700,forest,55,'center');
     line(fmt(s.start)+' – '+fmt(s.end),161,top+63,44,700,ink,480);
     line(tr('离开 ','Leave by ')+fmt(s.leave),968,top+64,32,650,forest,305,'right');
     names(s.area+' · '+s.name,78,top+139,w-159);
   });
   const y=head+items.length*room+33;
   block(44,y,w-88,326,25,'#ddeddd');
   const unit=tr(' 分',' min');
   names(fmt(cfg.start)+tr(' 出发 · ',' Start · ')+(cfg.pin?.name||cfg.from||tr('起点','Start'))+
     tr(' · 步行 ',' · Walk ')+items[0].leg+unit,79,y+47,690,31,70);
   const transitions=items.slice(1).map((s,i)=>String(i+1)+' → '+String(i+2)+'   '+s.leg+tr(' 分',' min')).join('     ');
   line(transitions?tr('步行  ','Walk  ')+transitions:tr('全程不换教室','One room for the whole route'),79,y+106,28,550,muted,681);
   line(tr('每次收拾 ','Pack each time ')+cfg.pack+unit+tr(' · 最后步行 ',' · Final walk ')+plan.finalLeg+unit,79,y+155,28,500,muted,675);
   names(fmt(plan.arrival)+' '+(cfg.to||tr('完成','Finish'))+tr(' · 还剩 ',' · Spare ')+plan.slack+unit,
     79,y+218,690,31,70);
   line(tr('扫码打开工具，二维码不含路线','Scan to open the tool. No route data in QR.'),79,y+283,25,600,forest,698);
   qr(g,base+(en?'?lang=en':''),805,y+55,213);
 }
 return {draw,copy};
})();
