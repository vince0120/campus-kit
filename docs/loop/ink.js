'use strict';
// All type is measured in the same canvas that is sent to the printer.
// A failed fit should stop this page, never silently truncate a question.
const LoopInk=(()=>{
 const dark='#0b3d40',slate='#325359',mint='#cbf5d5',lime='#e3f99a',white='#ffffff';
 const paper=['#ceefea','#ffdbbf','#e0e3ff','#e0f3ae','#fbd8e9','#c9e5ff'];
 const font='Arial,"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
 const id=n=>String(n+1).padStart(2,'0');
 const canvas=(w,h)=>{
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const x=c.getContext('2d',{alpha:false});
   x.fillStyle=white;x.fillRect(0,0,w,h);
   return x;
 };
 function rect(c,x,y,w,h,r=0,bg=dark,line=null,width=2){
   c.beginPath();
   if(r)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
   if(bg){c.fillStyle=bg;c.fill();}
   if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
 }
 function rule(c,x,y,a,b,color=slate,dash=[],weight=2){
   c.save();c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=weight;
   c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();c.restore();
 }
 function wrap(c,s,w){
   const pieces=s.match(/[A-Za-z0-9]+(?:[.:/‐'’-][A-Za-z0-9]+)*|./gu)||[];
   const ok=t=>c.measureText(t).width<=w;
   const out=[];let line='';
   for(let t of pieces){
     if(ok(line+t)){line+=t;continue;}
     if(/^[，。！？：；、）”’」】,.!?:;)]$/u.test(t)&&line.trim()){
       const previous=Array.from(line.trimEnd());
       const last=previous.pop();
       if(previous.length&&ok(last+t)){
         out.push(previous.join('').trimEnd());line=last+t;continue;
       }
     }
     if(line.trim())out.push(line.trimEnd());
     line=t.trimStart();
     if(!ok(line)){
       line='';
       for(const ch of t){
         if(!ok(line+ch)){out.push(line);line='';}
         line+=ch;
       }
     }
   }
   if(line.trim())out.push(line.trimEnd());
   return out;
 }
 function label(c,s,x,y,w,h,large,small,opts={}){
   const {color=dark,bold=700,align='left',top=false,spacing=1.28,lines=999,at=0}=opts;
   if(!s)return;
   for(let z=large;z>=small;z--){
     c.font=bold+' '+z+'px '+font;
     const text=wrap(c,s,w),step=Math.ceil(z*spacing),used=step*text.length;
     if(used>h||text.length>lines)continue;
     const measured=text.map(v=>c.measureText(v));
     if(measured.some(v=>v.width>w||v.actualBoundingBoxAscent+v.actualBoundingBoxDescent>step+1))continue;
     c.fillStyle=color;c.textAlign=align;c.textBaseline='alphabetic';
     const start=x+(align==='center'?w/2:align==='right'?w:0);
     const baseline=y+(top?0:(h-used)/2)+step*.5;
     text.forEach((v,i)=>{
       const m=measured[i];
       c.fillText(v,start,baseline+i*step+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
     });
     return {size:z,lines:text.length};
   }
   throw Object.assign(Error('fit'),{at});
 }
 function qr(c,url,x,y,area){
   const code=LinkCards.make(url),m=Math.floor(area/code.side),w=code.side*m;
   if(m<3)throw Error('qr');
   const u=Math.round(x+(area-w)/2),v=Math.round(y+(area-w)/2);
   rect(c,u,v,w,w,0,white);
   c.fillStyle='#000';
   for(const [a,b,n] of code.runs)c.fillRect(u+m*a,v+m*b,m*n,m);
   return {x:u,y:v,w,url};
 }
 return {dark,slate,lime,mint,white,paper,font,canvas,rect,rule,label,id,qr};
})();
