'use strict';
function createMaskEditor(sheet,{model,pick,commit,shortcut,notify}){
 const R=Recall;
 let drag=null;
 const corner=([l,t,r,b])=>[['nw',l,t],['ne',r,t],['se',r,b],['sw',l,b]];
 function position(e){
   const r=sheet.getBoundingClientRect();
   return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
 }
 function regions(){
   const {state,page}=model();
   return state.marks.flatMap((m,i)=>m.page!==page||state.skip.includes(m.color)?[]:
     m.boxes.map((box,k)=>({box,i,k,color:m.color})));
 }
 function find(x,y){
   const {selection:s}=model();
   const all=regions().reverse(),chosen=all.find(r=>r.i===s?.i&&r.k===s.k);
   if(chosen){
     let nearest=Infinity,edge;
     for(const [id,cx,cy] of corner(chosen.box)){
       const d=Math.hypot((cx-x)*sheet.clientWidth,(cy-y)*sheet.clientHeight);
       if(d<nearest&&d<11){nearest=d;edge=id;}
     }
     // At small scales the handle targets can cover an entire word.
     // Prefer the centre for moving and the outer edges for resizing.
     const [l,t,r,b]=chosen.box;
     if(edge&&(Math.abs(x-(r+l)/2)>(r-l)*.26||Math.abs(y-(t+b)/2)>(b-t)*.26))
       return {...chosen,edge};
   }
   const inside=b=>x>=b[0]&&y>=b[1]&&x<=b[2]&&y<=b[3];
   return chosen&&inside(chosen.box)?chosen:all.find(r=>inside(r.box));
 }
 function draw(){
   const {base,state,selection:s}=model();
   if(!base)return;
   const c=sheet.getContext('2d',{alpha:false}),w=base.width,h=base.height;
   if(sheet.width!==w||sheet.height!==h){sheet.width=w;sheet.height=h;}
   c.drawImage(base,0,0);
   const px=w/Math.max(sheet.clientWidth,1);
   const all=regions();
   if(drag?.next){
     if(drag.i===undefined)all.push({box:drag.next,i:-1,k:0,color:null});
     else{
       const hit=all.find(r=>r.i===drag.i&&r.k===drag.k);
       if(hit)hit.box=drag.next;
     }
   }
   const handles=[];
   for(const r of all){
     const active=r.i===-1||(r.i===s?.i&&r.k===s.k);
     const related=r.i===s?.i;
     const [x,y,bw,bh]=R.pixelRect(r.box,w,h);
     c.fillStyle=(r.color||'#79a6ea')+'65';
     c.fillRect(x,y,bw,bh);
     c.lineWidth=px*(active?2:1.3);
     c.strokeStyle=active?'#065547':related?'#137664':r.color?'#496d61':'#245b8b';
     c.strokeRect(x,y,bw,bh);
     if(state.margin>0){
       const edge=R.pixelRect(R.expand(r.box,state.margin),w,h);
       c.save();c.setLineDash([3*px,3*px]);c.lineWidth=Math.max(1,.85*px);
       c.strokeStyle=active?'#146352':'#37665a96';c.strokeRect(...edge);c.restore();
     }
     if(active&&r.i!==-1)handles.push(...corner(r.box));
   }
   c.lineWidth=1.7*px;c.fillStyle='#fff';c.strokeStyle='#065547';
   for(const [,x,y] of handles){
     c.beginPath();c.arc(w*x,h*y,3.8*px,0,Math.PI*2);c.fill();c.stroke();
   }
 }
 function active(){
   const {editing,pan,busy,base}=model();
   return editing&&!pan&&!busy&&base;
 }
 function cancel(){
   const d=drag;drag=null;
   if(d&&sheet.hasPointerCapture(d.id))sheet.releasePointerCapture(d.id);
   if(d&&active())draw();
 }
 // A fast stroke must not be treated as a fling that consumes the next
 // tap. Leave ordinary scrolling and tap-to-reveal alone outside Draw.
 sheet.addEventListener('touchstart',e=>{
   if(active()&&e.cancelable)e.preventDefault();
 },{passive:false});
 sheet.addEventListener('pointerdown',e=>{
   if(!active()||!e.isPrimary||e.button!==0||drag)return;
   e.preventDefault();
   const [x,y]=position(e),hit=find(x,y);
   sheet.focus({preventScroll:true});sheet.setPointerCapture(e.pointerId);
   if(hit)pick({i:hit.i,k:hit.k});
   const {attach,selection}=model();
   drag={id:e.pointerId,x,y,x0:e.clientX,y0:e.clientY,join:attach?selection?.i:undefined,...hit};
   draw();
 });
 function update(e){
   if(!drag||drag.id!==e.pointerId||!active())return;
   const d=drag,[x,y]=position(e);
   const dx=x-d.x,dy=y-d.y;
   if(!d.next&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<3)return;
   if(!d.box)d.next=R.ordered(d.x,d.y,x,y);
   else if(d.edge)d.next=R.resize(d.box,d.edge,dx,dy,4/sheet.clientWidth,4/sheet.clientHeight);
   else d.next=R.move(d.box,dx,dy);
   draw();
 }
 sheet.addEventListener('pointermove',e=>{
   if(!active())return;
   if(drag){update(e);return;}
   const hit=find(...position(e));
   sheet.style.cursor=hit?.edge?hit.edge+'-resize':hit?'move':'crosshair';
 });
 sheet.addEventListener('pointerup',e=>{
   if(drag?.id!==e.pointerId)return;
   update(e);
   const d=drag;drag=null;
   if(!active())return;
   if(!d.next){if(!d.box&&!model().attach)pick(null);draw();return;}
   if(!R.validBox(d.next)||(!d.box&&((d.next[2]-d.next[0])*sheet.clientWidth<4||(d.next[3]-d.next[1])*sheet.clientHeight<4))){
     draw();notify('tiny');return;
   }
   commit(d.next,d.i,d.k,d.join);
 });
 for(const type of ['pointercancel','lostpointercapture'])sheet.addEventListener(type,e=>{if(e.pointerId===drag?.id)cancel();});
 sheet.addEventListener('keydown',e=>{
   if(!active()||e.altKey||e.metaKey||e.ctrlKey)return;
   if(e.key==='Escape'){e.preventDefault();cancel();pick(null);draw();return;}
   const {selection:s,state}=model();
   if(!s||drag)return;
   if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();if(!e.repeat)shortcut('remove');return;}
   const dir={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]}[e.key];
   if(!Array.isArray(dir))return;
   e.preventDefault();
   const box=state.marks[s.i].boxes[s.k],dx=dir[0]/sheet.clientWidth,dy=dir[1]/sheet.clientHeight;
   const next=e.shiftKey?R.resize(box,'se',dx,dy):R.move(box,dx,dy);
   commit(next,s.i,s.k);
 });
 return {draw,cancel,position,dragging:()=>!!drag};
}
