'use strict';
const PosterGuard=(()=>{
 const clamp=n=>Math.min(1,Math.max(0,n));
 const box=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});
 const inside=(z,x,y)=>z.x<=x&&x<=z.x+z.w&&z.y<=y&&y<=z.y+z.h;
 function location(read,w,h){
   const points=['topLeftCorner','topRightCorner','bottomLeftCorner','bottomRightCorner'].map(k=>read[k]);
   const xs=points.map(v=>v.x),ys=points.map(v=>v.y);
   const x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys);
   // Include some quiet area. Ask for visual confirmation, since codes
   // may be small, skewed or partly obscured in a source preview.
   const pad=.24*Math.max(x2-x1,y2-y1);
   return box({x:clamp((x1-pad)/w),y:clamp((y1-pad)/h)},{x:clamp((x2+pad)/w),y:clamp((y2+pad)/h)});
 }
 function detect(img,zones){
   const {width:w,height:h}=img;
   const raw=img.getContext('2d').getImageData(0,0,w,h).data;
   const found=[];
   // Never display, follow, log or retain the payload. Only locations
   // in the reduced preview are used. The source canvas is never changed.
   for(let i=0;i<4&&zones.length+found.length<12;i++){
     const result=jsQR(raw,w,h,{inversionAttempts:'attemptBoth'});
     if(!result)break;
     const z=location(result.location,w,h);
     if(!zones.some(a=>inside(a,z.x,z.y)&&inside(a,z.x+z.w,z.y+z.h)))found.push(z);
     const x1=Math.floor(z.x*w),x2=Math.min(w,Math.ceil((z.x+z.w)*w));
     for(let r=Math.floor(z.y*h);r<Math.min(h,Math.ceil((z.y+z.h)*h));r++)raw.fill(255,4*(r*w+x1),4*(r*w+x2));
   }
   return found;
 }
 // The solid edge will be visible. The tint is the underlay, which is
 // hidden by the next sheet. Use the same projection in both previews.
 function joins(ctx,p){
   if(!p||p.over)return;
   const {width:w,height:h}=ctx.canvas;
   const unit=Math.max(w,h)/550;
   ctx.save();
   ctx.fillStyle='#ffb23055';
   ctx.beginPath();
   for(const t of p.tiles){
     const x=t.normalized.x*w,y=t.normalized.y*h;
     if(t.c&&!t.r){
       ctx.fillRect(x,0,p.cfg.overlap/p.w*w,h);
       ctx.moveTo(x,0);ctx.lineTo(x,h);
     }
     if(t.r&&!t.c){
       ctx.fillRect(0,y,w,p.cfg.overlap/p.h*h);
       ctx.moveTo(0,y);ctx.lineTo(w,y);
     }
   }
   ctx.strokeStyle='#09242bd9';ctx.lineWidth=3*unit;ctx.stroke();
   ctx.strokeStyle='#fff';ctx.lineWidth=1.5*unit;ctx.stroke();
   ctx.restore();
 }
 function attach(canvas,src,zones,onChange,report){
   const h=src.height,w=src.width;
   canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d');
   let down=null,drag=null,layout;
   function draw(){
     ctx.drawImage(src,0,0);
     joins(ctx,layout);
     const size=Math.max(w,h)/52;
     for(const [j,z] of (drag?[...zones,drag]:zones).entries()){
       const x=z.x*w,y=z.y*h;
       ctx.fillStyle='#ffae0035';ctx.fillRect(x,y,z.w*w,z.h*h);
       ctx.strokeStyle='#162728';ctx.lineWidth=size*.29;ctx.strokeRect(x,y,z.w*w,z.h*h);
       ctx.strokeStyle='#ffdf66';ctx.lineWidth=size*.17;ctx.strokeRect(x,y,z.w*w,z.h*h);
       ctx.fillStyle='#ffdf66';ctx.fillRect(x,y,size*1.5,size*1.3);
       ctx.font='bold '+size+'px sans-serif';ctx.fillStyle='#102527';ctx.fillText(String(j+1),x+size*.12,y+size);
     }
   }
   function point(event){
     const b=canvas.getBoundingClientRect();
     return {x:clamp((event.clientX-b.left)/b.width),y:clamp((event.clientY-b.top)/b.height)};
   }
   canvas.onpointerdown=e=>{
     if(down||e.button!==0)return;
     if(zones.length>=12){report(Error('zone'));return;}
     down={...point(e),id:e.pointerId};canvas.setPointerCapture(e.pointerId);
   };
   canvas.onpointermove=e=>{if(down&&down.id===e.pointerId){drag=box(down,point(e));draw();}};
   canvas.onpointerup=e=>{
     if(!down||e.pointerId!==down.id)return;
     const z=box(down,point(e));down=drag=null;
     if(z.h*h>=4&&z.w*w>=4){zones.push(z);onChange();}
     else report(Error('zone'));
     draw();
   };
   canvas.onlostpointercapture=canvas.onpointercancel=()=>{down=drag=null;draw();};
   return p=>{layout=p;draw();};
 }
 return {attach,detect,location,inside,box,joins};
})();
if(typeof module!=='undefined')module.exports=PosterGuard;
