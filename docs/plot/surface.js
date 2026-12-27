'use strict';
function PlotSurface(api){
 const {$}=Kit,canvas=$('pic'),glass=$('glass');
 const green='#08624b',blue='#2558c4',plum='#762cac',red='#ac3421';
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const bound=p=>p.map(n=>clamp(n,0,1));
 let zoom=1,center=[.5,.5],down=null,cursor=null,frame=null,call=null;
 function geometry(W,H,state,z=zoom,c=center){
   const {width:w,height:h}=state.doc,scale=Math.min(W/w,H/h)*z;
   const dx=w*scale,dy=h*scale;
   const anchor=(max,size,v)=>size<=max?(max-size)/2:clamp(max/2-size*v,max-size,0);
   const left=anchor(W,dx,c[0]),top=anchor(H,dy,c[1]);
   const at=p=>[left+p[0]*dx,top+p[1]*dy];
   const from=(x,y)=>[(x-left)/dx,(y-top)/dy];
   return {W,H,dx,dy,left,top,at,from,scale};
 }
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function overlay(g,f,state,save=false){
   const {s,mode,model,draft,corner,selected,target,grid,preview,sample}=state;
   const {at}=f;
   const cal=mode==='cal'&&!save;
   const line=(pts,c,width=1,dash=[])=>{
     g.save();g.beginPath();g.setLineDash(dash);g.strokeStyle=c;g.lineWidth=width;
     pts.forEach((p,i)=>i?g.lineTo(...at(p)):g.moveTo(...at(p)));
     g.stroke();g.restore();
   };
   const dot=(p,c,r=5,stroke=2,fill='#fffe')=>{
     g.beginPath();g.arc(...at(p),r,0,Math.PI*2);
     if(fill){g.fillStyle=fill;g.fill();}
     g.strokeStyle=c;g.lineWidth=stroke;g.stroke();
   };
   const tag=(p,c,label,dx=10,dy=-26)=>{
     g.save();g.font='bold 12px Arial, sans-serif';
     const [x,y]=at(p),width=g.measureText(label).width+12;
     const a=clamp(x+dx,1,f.W-width-1),b=clamp(y+dy,1,f.H-20);
     g.fillStyle=c;g.beginPath();g.roundRect(a,b,width,19,5);g.fill();
     g.fillStyle='#fff';g.textBaseline='middle';g.fillText(label,a+6,b+10);g.restore();
   };
   const q=cal?draft.quad:s.cal.quad;
   if(model&&(cal||(grid&&mode!=='check'&&!save))){
     for(let i=1;i<10;i++){
       const t=i/10;
       line([model.project(t,0),model.project(t,1)],'#2745bb65',1,[4,4]);
       line([model.project(0,t),model.project(1,t)],'#2745bb65',1,[4,4]);
     }
   }
   if(cal||grid||mode==='check'||save)line([...q,q[0]],model?blue:red,cal?2:1,[6,4]);
   if(cal){
     q.forEach((p,i)=>{
       dot(p,i===corner?green:blue,i===corner?8:6,2);
       dot(p,i===corner?green:blue,1.45,1,null);
       tag(p,i===corner?green:blue,i+1,i===1||i===2?-31:9,i<2?-26:7);
     });
     return;
   }
   const thin=!save&&s.points.length>42;
   const focus=s.points.find(pt=>pt.id===selected);
   for(const pt of s.points){
     const active=pt===focus&&mode==='read'&&!save;
     if(!active&&mode==='color'&&!save)continue;
     const r=model.measure(pt);
     const color=active?plum:pt.trace?blue:green;
     const p=pt.p;
     if(active&&['up','down'].includes(target)){
       const u=model.uv(p)[0];
       line([model.project(u,0),model.project(u,1)],plum,1,[3,4]);
     }
     for(const side of ['up','down']){
       if(!r[side])continue;
       const t=r[side].p;
       line([t,p],color,1.6);
       const [x,y]=at(t);
       g.fillStyle=color;g.fillRect(x-7,y-1,14,2);
       if(active&&target===side)dot(t,plum,5,2,'#fcf1ff');
     }
     if(!active){
       dot(p,color,thin||pt.trace?2.9:5,1.7,'#fffa');
       if(!thin&&!pt.trace&&(save||s.points.length<=24))tag(p,color,pt.id);
     }
   }
   if(focus&&mode==='read'&&!save){
     const p=focus.p,[u,v]=model.uv(p);
     line([model.project(0,v),p,model.project(u,1)],plum,1.1,[4,4]);
     dot(p,'white',10,3,null);dot(p,plum,9,2.3,null);
     dot(p,plum,2.4,1,plum);tag(p,plum,focus.id,12,-28);
   }
   for(let i=0;i<s.checks.length;i++){
     const q=s.checks[i],r=model.check(q.p,q.known),col=r.pixels>2?red:blue;
     line([q.p,r.expected],col,1.7);dot(r.expected,col,7,1.7,null);
     dot(q.p,col,2.6,1,col);
     if(mode==='check'||save)tag(q.p,col,'C'+(i+1));
   }
   if(mode==='color'&&!save){
     if(sample){dot(sample,'#fff',9,3,null);dot(sample,plum,8,2,null);}
     if(preview)for(const col of preview.columns){
       if(state.skipEdges&&(col.u===0||col.u===1))continue;
       if(col.p)dot(col.p,blue,3.4,1.6,'#fffc');
       else{
         const a=model.project(col.u,.97),b=model.project(col.u,1);
         line([a,b],red,3);
       }
     }
   }
 }

 function paint(){
   const state=api.get();
   if(!state?.doc)return;
   const {doc}=state;
   const ratio=clamp(doc.width/doc.height,.88,2.35);
   canvas.style.aspectRatio=String(ratio);
   const W=canvas.clientWidth,H=canvas.clientHeight;
   if(!W||!H)return;
   const dpr=Math.min(3,devicePixelRatio||1);
   const w=Math.round(W*dpr),h=Math.round(H*dpr);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   const g=canvas.getContext('2d');
   g.setTransform(w/W,0,0,h/H,0,0);
   const f=frame=geometry(W,H,state);
   center=f.from(W/2,H/2);
   g.fillStyle='#edf1ec';g.fillRect(0,0,W,H);
   g.imageSmoothingEnabled=f.scale<2;
   g.imageSmoothingQuality='high';g.drawImage(doc,f.left,f.top,f.dx,f.dy);
   overlay(g,f,state);
   if(cursor){
     const [x,y]=f.at(cursor);
     g.save();g.strokeStyle='#8036ae';g.lineWidth=1.25;
     g.beginPath();g.moveTo(x-11,y);g.lineTo(x+11,y);g.moveTo(x,y-11);g.lineTo(x,y+11);g.stroke();g.restore();
   }
   $('fit').textContent=Math.round(zoom*100)+'%';
   $('out').disabled=zoom<=1;$('in').disabled=zoom>=8;
 }
 function request(){if(call==null)call=requestAnimationFrame(()=>{call=null;paint();});}
 function marked(){
   const state=api.get(),{doc}=state;
   const target=document.createElement('canvas');
   target.width=doc.width;target.height=doc.height;
   const g=target.getContext('2d');
   g.drawImage(doc,0,0);
   const k=clamp(doc.width/950,.5,4);
   g.scale(k,k);
   overlay(g,geometry(doc.width/k,doc.height/k,state,1,[.5,.5]),state,true);
   return target;
 }
 function magnify(p){
   if(!p||!frame){glass.hidden=true;return;}
   const {doc}=api.get();
   const g=glass.getContext('2d');
   g.fillStyle='#e4ebe8';g.fillRect(0,0,280,280);
   const z=clamp(frame.scale*9,5,16);
   g.imageSmoothingEnabled=false;
   g.drawImage(doc,140-z*p[0]*doc.width,140-z*p[1]*doc.height,z*doc.width,z*doc.height);
   for(const [c,w] of [['#fff',4],['#502481',2]]){
     g.strokeStyle=c;g.lineWidth=w;g.beginPath();
     for(const k of [-1,1]){
       g.moveTo(140+k*7,140);g.lineTo(140+k*138,140);
       g.moveTo(140,140+k*7);g.lineTo(140,140+k*138);
     }
     g.stroke();
   }
   glass.style.left=frame.at(p)[0]>frame.W/2?'8px':'auto';
   glass.hidden=false;
 }
 function locate(e){
   const b=canvas.getBoundingClientRect();
   return [e.clientX-b.left,e.clientY-b.top];
 }
 function grabAt(pos,e){
   const {mode,s,draft,target,selected,model}=api.get();
   const limit=e.pointerType==='touch'?15:9;
   const candidates=[];
   function add(p,action,r=limit){
     const d=dist(pos,frame.at(p));
     if(d<=r)candidates.push({d,p,action});
   }
   if(mode==='cal')draft.quad.forEach((p,i)=>add(p,{i},limit+4));
   if(mode==='read'&&target==='p'){
     for(const row of s.points)add(row.p,{id:row.id,part:'p'});
   }
   if(mode==='read'&&target!=='p'){
     const row=s.points.find(x=>x.id===selected);
     if(row?.[target])add(model.measure(row)[target].p,{id:selected,part:target});
   }
   return candidates.sort((a,b)=>a.d-b.d)[0];
 }
 canvas.addEventListener('pointerdown',e=>{
   if(!frame||down||e.button!==0||!e.isPrimary)return;
   const pos=locate(e),p=frame.from(...pos);
   if(!PlotMath.inside(p))return;
   const grab=grabAt(pos,e);
   canvas.setPointerCapture(e.pointerId);
   down={id:e.pointerId,pos,p,grab,c:center.slice(),drag:false};
   cursor=grab?.p||p;magnify(cursor);request();
 });
 function move(e){
   if(!down||down.id!==e.pointerId)return;
   const pos=locate(e),{p,grab}=down;
   if(dist(pos,down.pos)>(e.pointerType==='touch'?4:2))down.drag=true;
   if(down.drag&&zoom>1&&!grab){
     center=[down.c[0]-(pos[0]-down.pos[0])/frame.dx,down.c[1]-(pos[1]-down.pos[1])/frame.dy];
     magnify(null);cursor=null;request();return;
   }
   if(down.drag){
     const q=frame.from(...pos),o=grab?.p||p;
     cursor=bound([q[0]+o[0]-p[0],q[1]+o[1]-p[1]]);
   }
   magnify(cursor);request();
 }
 canvas.addEventListener('pointermove',move);
 function cancel(){magnify(null);down=null;cursor=null;request();}
 canvas.addEventListener('pointercancel',cancel);
 canvas.addEventListener('lostpointercapture',()=>{if(down)cancel();});
 canvas.addEventListener('pointerup',e=>{
   if(down?.id!==e.pointerId)return;
   move(e);
   const p=cursor,{grab,drag}=down;
   cancel();
   if(p)api.pick(p,grab?.action,drag);
 });

 function change(next,p){
   if(!frame)return;
   if(p)center=p.slice();
   zoom=clamp(next,1,8);cancel();paint();
 }
 function reveal(p){
   if(!p||!frame||zoom===1)return;
   const [x,y]=frame.at(p);
   if(x<12||y<12||x>frame.W-12||y>frame.H-12)change(zoom,p);
 }
 function nudge(dir,step=1){
   const [x,y]={Left:[-1,0],Right:[1,0],Up:[0,-1],Down:[0,1]}[dir];
   const {doc}=api.get();
   const fixed=api.focus();
   const p=cursor||fixed||center;
   const q=bound([p[0]+x*step/doc.width,p[1]+y*step/doc.height]);
   reveal(q);
   if(!fixed||cursor){cursor=q;magnify(q);request();}
   else api.nudge(q);
 }
 canvas.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.altKey||e.metaKey||down)return;
   if(e.key.startsWith('Arrow')){e.preventDefault();nudge(e.key.slice(5),e.shiftKey?10:1);}
   else if(e.key==='Escape')cancel();
   else if(e.key==='Enter'){e.preventDefault();const p=cursor||api.focus()||center;cancel();api.pick(p);}
 });
 canvas.addEventListener('blur',()=>{if(!down)cancel();});
 $('fit').onclick=()=>change(1);
 $('in').onclick=()=>change(zoom*1.6,zoom===1?api.focus():null);
 $('out').onclick=()=>change(zoom/1.6);
 document.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>nudge(b.dataset.dir));
 new ResizeObserver(request).observe($('view'));
 return {paint,cancel,reveal,marked,fit:()=>change(1)};
}
