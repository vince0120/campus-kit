'use strict';
const RallyImage=(({t},B,F)=>{
 function make(s,at,full,pick){
   const c=document.createElement('canvas'),g=c.getContext('2d');
   const cols=full?3:8;
   const count=s.courts.length+Number(!!pick);
   c.width=1320;c.height=278+count*123+Math.max(1,Math.ceil(s.queue.length/cols))*64;
   const rect=(x,y,w,h,color,radius=0)=>{
     g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,radius);g.fill();
   };
   function write(v,x,y,w,size,color='#152f34',weight=650){
     g.font=weight+' '+size+'px "Segoe UI", "Microsoft YaHei", sans-serif';
     g.fillStyle=color;g.textBaseline='middle';g.fillText(v,x,y,w);
   }
   const team=(ids,y,offset)=>{
     for(let j=0;j<2;j++){
       const id=ids[j],x=offset+j*217;
       rect(x,y-28,51,56,'#e2f2da',10);
       write(B.code(id),x+7,y,39,28,'#13543b',750);
       if(full)write(s.players[id].name,x+61,y,145,27);
       else write(j===0?'＋':'',x+124,y,40,38,'#476b69');
     }
   };
   rect(0,0,c.width,c.height,'#f3f5eb');
   rect(0,0,c.width,117,'#103d39');
   write('CampusKit  /  '+t('双打叫场','Doubles Queue'),47,58,890,45,'#f2ffde');
   write(B.duration(at),1050,58,228,41,'#d7ee64');
   const line=(i,m,title,status,proposed=false)=>{
     const y=139+i*123;
     rect(36,y,1248,109,proposed?'#e0f390':'#fff',18);
     write(title,62,y+37,205,36);
     write(status,62,y+81,205,26,'#385858',500);
     if(m){
       if(full){team(m.ids.slice(0,2),y+55,296);team(m.ids.slice(2),y+55,821);}
       else{
         write(B.side(s,m.ids.slice(0,2)),390,y+55,275,54);
         write(B.side(s,m.ids.slice(2)),923,y+55,275,54);
       }
       write('VS',742,y+55,58,32,'#407364',750);
     }else write('—',739,y+55,65,42,'#78918a');
   };
   s.courts.forEach((court,i)=>{
     const m=court.match;
     line(i,m,F.number(i),court.closed?t('停用','Closed'):m?B.duration(at-m.start):t('空场','Open'));
   });
   if(pick)line(s.courts.length,pick,t('下一组','Next four'),t('待确认','Suggested'),true);
   const bottom=139+count*123;
   write(t('候场顺序','Waiting order')+'  ·  '+s.queue.length,48,bottom+43,980,33);
   const w=1230/cols;
   s.queue.forEach((id,k)=>{
     const x=43+w*(k%cols),y=bottom+80+64*Math.floor(k/cols);
     rect(x,y,w-10,54,'#fff',9);
     write(B.label(s,id,full),x+18,y+28,w-42,28);
   });
   if(!s.queue.length)write('—',55,bottom+104,150,34);
   return c;
 }
 return {make};
})(RallyUI,RallyBook,RallyForms);
