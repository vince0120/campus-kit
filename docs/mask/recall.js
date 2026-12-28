'use strict';
// Coordinates describe the displayed, clipped and rotated page, before any CSS zoom.
const Recall=(()=>{
 const LIMITS=Object.freeze({bytes:48*1024*1024,pages:240,marks:600,boxes:2400,map:1024*1024});
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const validBox=b=>Array.isArray(b)&&b.length===4&&b.every(x=>Number.isFinite(x)&&x>=0&&x<=1)
    &&b[2]-b[0]>=1e-5&&b[3]-b[1]>=1e-5;
 const colorId=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/.test(v);
 function valid(m,n){
   return m&&Number.isInteger(m.page)&&m.page>=1&&m.page<=n&&(m.color===null||colorId(m.color))&&
     Array.isArray(m.boxes)&&m.boxes.length>0&&m.boxes.length<=LIMITS.boxes&&m.boxes.every(validBox);
 }
 function assert(ok,code='format'){if(!ok)throw Error(code);}
 function limits(marks,n){
   assert(Number.isInteger(n)&&n>=1&&n<=LIMITS.pages,'pages');
   assert(Array.isArray(marks));
   assert(marks.length<=LIMITS.marks,'limit');
   let count=0;
   for(const m of marks){
     assert(valid(m,n));
     count+=m.boxes.length;
     assert(count<=LIMITS.boxes,'limit');
   }
 }
 function ordered(x1,y1,x2,y2){
   return [clamp(Math.min(x1,x2)),clamp(Math.min(y1,y2)),clamp(Math.max(x1,x2)),clamp(Math.max(y1,y2))];
 }
 function fromQuad(points,view){
   if(!points||points.length!==8)return null;
   const {width,height,transform:[a,b,c,d,e,f]}=view;
   if(!(width>0&&height>0&&Number.isFinite(width+height)))return null;
   const x=[],y=[];
   for(let k=0;k<8;k+=2){
     const u=points[k],v=points[k+1];
     if(!Number.isFinite(u)||!Number.isFinite(v))return null;
     x.push((a*u+c*v+e)/width);y.push((b*u+d*v+f)/height);
   }
   const r=ordered(Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y));
   return validBox(r)?r:null;
 }
 function fromAnnotation(item,view,page){
   // Only standard, visible Highlight annotations. Never copy comment text,
   // authors, IDs, supplied appearance streams, URLs or actions into a map.
   if(!item||item.subtype!=='Highlight'||(item.annotationFlags&(2|32))||item.opacity===0)return null;
   const q=item.quadPoints;
   if(!q||!(Array.isArray(q)||ArrayBuffer.isView(q))||!q.length||q.length%8)return null;
   assert(q.length<=LIMITS.boxes*8,'limit');
   const boxes=[];
   for(let i=0;i<q.length;i+=8){
     const b=fromQuad(q.slice(i,i+8),view);
     if(b)boxes.push(b);
   }
   if(!boxes.length)return null;
   const rgb=item.color?.length===3?Array.from(item.color):null;
   const color=rgb?.every(i=>Number.isInteger(i)&&i>=0&&i<=255)?
    '#'+rgb.map(i=>i.toString(16).padStart(2,'0')).join(''):'#fff176';
   return {page,color,boxes};
 }
 function move(box,dx,dy){
   const [l,t,r,b]=box;
   const x=clamp(dx,-l,1-r),y=clamp(dy,-t,1-b);
   return [clamp(l+x),clamp(t+y),clamp(r+x),clamp(b+y)];
 }
 function resize([l,t,r,b],edge,dx,dy,minX=.002,minY=.002){
   const w=Math.min(minX,r-l),h=Math.min(minY,b-t);
   return [edge.includes('w')?clamp(l+dx,0,r-w):l,edge.includes('n')?clamp(t+dy,0,b-h):t,
           edge.includes('e')?clamp(r+dx,l+w,1):r,edge.includes('s')?clamp(b+dy,t+h,1):b];
 }
 function expand(box,margin){
   // Margin is relative to the shorter normalized side, so the same
   // expansion works on a portrait page, a landscape page and a photo.
   const [l,t,r,b]=box,p=Math.min(r-l,b-t)*margin/100;
   return [clamp(l-p),clamp(t-p),clamp(r+p),clamp(b+p)];
 }
 function touches(a,b){
   return a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
 }
 function plan(marks,skip=[],margin=5){
   const omit=new Set(skip),byPage=new Map();
   for(const [index,m] of marks.entries()){
     if(m.color&&omit.has(m.color))continue;
     if(!byPage.has(m.page))byPage.set(m.page,[]);
     byPage.get(m.page).push({index,boxes:m.boxes.map(b=>expand(b,margin))});
   }
   const cards=[];
   // Overlapping answers are one prompt, even if the overlap is transitive.
   // A two-line highlight stays one prompt without hiding the text between lines.
   for(const page of [...byPage.keys()].sort((a,b)=>a-b)){
     const list=byPage.get(page),parent=list.map((_,i)=>i);
     function root(i){
       while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
       return i;
     }
     const sorted=list.flatMap((m,i)=>m.boxes.map(b=>({b,i}))).sort((a,b)=>a.b[0]-b.b[0]);
     for(let u=0;u<sorted.length;u++){
       const {b,i}=sorted[u];
       for(let v=u+1;v<sorted.length&&sorted[v].b[0]<b[2];v++){
         const item=sorted[v];
         if(item.i!==i&&touches(b,item.b))parent[root(item.i)]=root(i);
       }
     }
     const groups=new Map();
     for(const [i,m] of list.entries()){
       const k=root(i);
       if(!groups.has(k))groups.set(k,{page,ids:[],boxes:[]});
       const card=groups.get(k);
       card.ids.push(m.index);card.boxes.push(...m.boxes);
     }
     const compare=(a,b)=>a[1]-b[1]||a[0]-b[0];
     const row=[...groups.values()];
     for(const card of row)card.boxes.sort(compare);
     row.sort((a,b)=>compare(a.boxes[0],b.boxes[0]));
     for(const c of row){c.number=cards.length+1;cards.push(c);}
   }
   return cards;
 }
 function pixelRect(box,width,height){
   // Round outwards on all sides. Do not leave a fraction of the edge
   // showing through because of antialiasing or subpixel positioning.
   const [x,y,u,v]=box;
   const l=Math.floor(x*width),t=Math.floor(y*height);
   return [l,t,Math.ceil(u*width)-l,Math.ceil(v*height)-t];
 }
 function queue(cards,shuffle=false,random=Math.random){
   const order=cards.slice();
   if(shuffle)for(let i=order.length-1;i>0;i--){
     const j=Math.floor(random()*(i+1));
     [order[i],order[j]]=[order[j],order[i]];
   }
   return {order,index:0,shown:false,missed:[]};
 }
 function grade(state,remembered){
   const card=state.order[state.index];
   if(!state.shown||!card||typeof remembered!=='boolean')throw Error('grade');
   return {...state,index:state.index+1,shown:false,missed:remembered?state.missed:[...state.missed,card]};
 }
 function mapState(data,id,pages){
   assert(data&&data.format==='CampusKit/RecallSheet'&&data.version===1);
   assert(data.source===id&&typeof id==='string'&&/^[a-f0-9]{64}$/.test(id)&&data.pages===pages,'source');
   const {marks,skip,margin}=data;
   limits(marks,pages);
   const colors=new Set(marks.map(m=>m.color));
   assert(Array.isArray(skip)&&skip.length<=LIMITS.marks&&skip.every(x=>colorId(x)&&colors.has(x)));
   assert(Number.isInteger(margin)&&margin>=0&&margin<=25&&margin%5===0);
   return {marks:marks.map(m=>({page:m.page,color:m.color,boxes:m.boxes.map(b=>b.slice())})),skip:[...new Set(skip)],margin};
 }
 function encode(state,id,pages){
   const data={format:'CampusKit/RecallSheet',version:1,source:id,pages};
   return JSON.stringify({...data,...mapState({...data,marks:state.marks,skip:state.skip,margin:state.margin},id,pages)});
 }
 function decode(text,id,pages){
   assert(typeof text==='string'&&text.length<=LIMITS.map);
   let data;
   try{data=JSON.parse(text);}catch{throw Error('format');}
   return mapState(data,id,pages);
 }
 return {LIMITS,validBox,limits,ordered,fromQuad,fromAnnotation,move,resize,expand,touches,plan,pixelRect,queue,grade,encode,decode};
})();
if(typeof module!=='undefined')module.exports=Recall;
