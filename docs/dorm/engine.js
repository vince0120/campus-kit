'use strict';
// All lengths in centimetres. Inputs are integers, centre coordinates
// in the route solver are multiples of 0.5. Edge contact is allowed.
function createMove(){
 const sides=['N','E','S','W'];
 const kinds=['bed','desk','wardrobe','chair','trunk','shelf','pillar','other'];
 const limit=26,max=1200;
 const fail=k=>{throw Object.assign(Error(k),{kind:k});};
 const between=(x,a,b)=>Number.isInteger(x)&&a<=x&&x<=b;
 const vertical=side=>side==='E'||side==='W';
 const span=(r,side=r.door.side)=>vertical(side)?r.d:r.w;
 const cross=(r,side=r.door.side)=>vertical(side)?r.w:r.d;
 const box=(x,y,w,d)=>({x,y,w,d});
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.d&&b.y<a.y+a.d;
 const inside=(r,a)=>a.x>=0&&a.y>=0&&a.x+a.w<=r.w&&a.y+a.d<=r.d;
 function valid(r){
   if(!r||!between(r.w,100,max)||!between(r.d,100,max))fail('room');
   const d=r.door,b=r.bag;
   if(!d||!sides.includes(d.side)||!['start','end'].includes(d.hinge)||!['in','out'].includes(d.opens)||
     !between(d.size,20,Math.min(240,span(r)))||!between(d.offset,0,span(r)-d.size)||
     !between(d.thick,0,Math.min(16,d.size-1))||d.opens==='in'&&d.size>cross(r))fail('door');
   if(!b||!between(b.w,1,300)||!between(b.d,1,300)||!between(b.pad,0,30)||
     !between(b.x,0,r.w)||!between(b.y,0,r.d))fail('bag');
   if(!Array.isArray(r.items)||r.items.length>limit)fail('count');
   for(const a of r.items){
     if(!a||!kinds.includes(a.kind)||!sides.includes(a.facing)||typeof a.lock!=='boolean'||
       typeof a.name!=='string'||a.name.length>36||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(a.name)||
       !between(a.reserve,0,300)||!between(a.w,1,max)||!between(a.d,1,max)||
       !between(a.x,0,max)||!between(a.y,0,max))fail('item');
   }
   return r;
 }
 function clean(r){
   valid(r);
   const {w,d,door,bag}=r;
   const fields=(x,s)=>Object.fromEntries(s.split(' ').map(k=>[k,x[k]]));
   return {w,d,door:fields(door,'side offset size hinge opens thick'),bag:fields(bag,'w d pad x y'),
     items:r.items.map(a=>fields(a,'kind x y w d lock facing reserve name'))};
 }
 function door(r){
   const {side,offset,size,opens,hinge,thick}=r.door;
   const alongY=vertical(side),start=hinge==='start',inward=opens==='in';
   const fixed=side==='S'?r.d:side==='E'?r.w:0;
   const at=(along,depth)=>{
     const u=(start?offset+along:offset+size-along);
     const v=fixed+(fixed?-depth:depth);
     return alongY?{x:v,y:u}:{x:u,y:v};
   };
   const h=at(0,0),shut=at(size,0),open=at(0,size),tip=at(thick,size);
   const panel=inward&&thick?box(Math.min(h.x,tip.x),Math.min(h.y,tip.y),Math.abs(h.x-tip.x),Math.abs(h.y-tip.y)):null;
   const quadrant=box(Math.min(h.x,shut.x,open.x),Math.min(h.y,shut.y,open.y),size,size);
   const clockwise=(shut.x-h.x)*(open.y-h.y)-(shut.y-h.y)*(open.x-h.x)>0;
   return {h,shut,open,panel,quadrant,clockwise,inward,alongY,size,offset,fixed,at};
 }
 function swing(d,a){
   if(!d.inward)return false;
   if(d.panel&&hit(a,d.panel))return true;
   if(!hit(a,d.quadrant))return false;
   const x=clamp(d.h.x,a.x,a.x+a.w),y=clamp(d.h.y,a.y,a.y+a.d);
   return (x-d.h.x)**2+(y-d.h.y)**2<d.size*d.size;
 }
 function zone(a){
   const {x,y,w,d,reserve:n}=a;
   if(!n)return null;
   if(a.facing==='N')return box(x,y-n,w,n);
   if(a.facing==='E')return box(x+w,y,n,d);
   if(a.facing==='S')return box(x,y+d,w,n);
   return box(x-n,y,n,d);
 }
 function inspect(r){
   valid(r);
   const entry=door(r),issues=[],zones=r.items.map(zone);
   r.items.forEach((a,i)=>{
     if(!inside(r,a))issues.push({type:'wall',i});
     if(swing(entry,a))issues.push({type:'swing',i});
     const front=zones[i];
     if(front&&!inside(r,front))issues.push({type:'zoneWall',i});
     if(front&&entry.panel&&hit(entry.panel,front))issues.push({type:'zoneDoor',i});
     r.items.forEach((b,j)=>{
       if(i<j&&hit(a,b))issues.push({type:'clash',i,j});
       if(i!==j&&front&&hit(front,b))issues.push({type:'front',i,j});
     });
   });
   return {entry,issues,zones};
 }
 function turn(a){
   const side=sides[(sides.indexOf(a.facing)+1)%4];
   return {...a,w:a.d,d:a.w,facing:side};
 }
 function rotateBag(r){
   return {...r,bag:{...r.bag,w:r.bag.d,d:r.bag.w}};
 }
 // Expand furniture by the two half-sizes of the padded luggage.
 // Abutting open rectangles can leave a valid line or a single point.
 // Keep breakpoints AND test the intervening open intervals.
 function grid(r,b,doorway){
   const hx=b.w/2+b.pad,hy=b.d/2+b.pad;
   const right=r.w-hx,bottom=r.d-hy;
   const {alongY,offset,size,fixed,panel}=doorway;
   const inset=alongY?hx:hy,lateral=alongY?hy:hx;
   const near=offset+lateral,far=offset+size-lateral;
   if(near>far||size-(panel?r.door.thick:0)<2*lateral)return {error:'narrow'};
   if(b.x<hx||b.x>right||b.y<hy||b.y>bottom)return {error:'edge'};
   const xs=[hx,right,b.x],ys=[hy,bottom,b.y];
   (alongY?ys:xs).push(near,far);
   const blocks=[];
   for(const [i,a] of (panel?[...r.items,panel]:r.items).entries()){
     const l=a.x-hx,u=a.x+a.w+hx,t=a.y-hy,v=a.y+a.d+hy;
     if(b.x>l&&b.x<u&&b.y>t&&b.y<v)return {error:'target',i:i<r.items.length?i:-1};
     if(l>=hx)xs.push(l);
     if(u<=right)xs.push(u);
     if(t>=hy)ys.push(t);
     if(v<=bottom)ys.push(v);
     blocks.push([l,u,t,v]);
   }
   const axis=(points,low,high)=>{
     const values=[...new Set(points.filter(a=>a>=low&&a<=high))].sort((a,b)=>a-b);
     const id=new Map(values.map((v,i)=>[v,2*i]));
     const first=v=>v<low?0:v>=high?2*values.length-1:id.get(v)+1;
     const after=v=>v>high?2*values.length-1:v<=low?0:id.get(v);
     return {values,id,first,after};
   };
   const X=axis(xs,hx,right),Y=axis(ys,hy,bottom);
   const w=X.values.length,h=Y.values.length,stride=2*w-1;
   const mask=new Uint8Array(stride*(2*h-1));
   for(const [l,u,t,v] of blocks){
     const begin=X.first(l),end=X.after(u);
     if(begin>=end)continue;
     for(let y=Y.first(t),stop=Y.after(v);y<stop;y++)mask.fill(1,y*stride+begin,y*stride+end);
   }
   const entry=[];
   for(let i=0;i<(alongY?h:w);i++){
     const perpendicular=alongY?(fixed?w-1:0):(fixed?h-1:0);
     const k=alongY?i*w+perpendicular:perpendicular*w+i;
     const pos=(alongY?Y:X).values[i];
     if(pos>=near&&pos<=far&&!mask[2*Math.floor(k/w)*stride+2*(k%w)])entry.push(k);
   }
   if(!entry.length)return {error:'entry'};
   const goal=Y.id.get(b.y)/2*w+X.id.get(b.x)/2;
   return {w,h,stride,mask,entry,goal,alongY,fixed,inset,xs:X.values,ys:Y.values};
 }
 function neighbors(g,k,visit){
   const {w,h,stride:s,mask:m,xs,ys}=g,x=k%w,y=(k-x)/w,i=2*(y*s+x);
   if(x&& !m[i-1]&&!m[i-2])visit(k-1,0,xs[x]-xs[x-1]);
   if(x+1<w&&!m[i+1]&&!m[i+2])visit(k+1,0,xs[x+1]-xs[x]);
   if(y&&!m[i-s]&&!m[i-2*s])visit(k-w,1,ys[y]-ys[y-1]);
   if(y+1<h&&!m[i+s]&&!m[i+2*s])visit(k+w,1,ys[y+1]-ys[y]);
 }
 function feasible(g){
   if(g.error)return false;
   const q=g.entry.slice(),seen=new Uint8Array(g.w*g.h);
   for(const k of q)seen[k]=1;
   const visit=k=>{if(!seen[k]){q.push(k);seen[k]=1;}};
   for(let i=0;i<q.length;i++){
     if(q[i]===g.goal)return true;
     neighbors(g,q[i],visit);
   }
   return false;
 }
 // Shortest rectilinear path, with fewer bends preferred at equal length.
 // Key is half-centimetres × (state count + 1) plus the bend count.
 function solve(g){
   if(g.error)return g;
   const n=g.w*g.h*2,base=n+1;
   const dist=new Float64Array(n).fill(Infinity),from=new Int32Array(n).fill(-1);
   const heap=[];
   function push(k,d,prev){
     if(d>=dist[k])return;
     dist[k]=d;from[k]=prev;
     let i=heap.length;
     while(i>0){
       const p=(i-1)>>1;
       if(heap[p][0]<=d)break;
       heap[i]=heap[p];i=p;
     }
     heap[i]=[d,k];
   }
   function pop(){
     const head=heap[0],tail=heap.pop();
     if(heap.length){
       let i=0;
       while(i*2+1<heap.length){
         let k=i*2+1;
         if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;
         if(tail[0]<=heap[k][0])break;
         heap[i]=heap[k];i=k;
       }
       heap[i]=tail;
     }
     return head;
   }
   for(const k of g.entry)push(2*k+Number(!g.alongY),g.inset*2*base,-1);
   while(heap.length){
     const [d,u]=pop();
     if(dist[u]!==d)continue;
     if((u>>1)===g.goal){
       const list=[];
       for(let j=u;j>=0;j=from[j]){
         const k=j>>1;list.push({x:g.xs[k%g.w],y:g.ys[Math.floor(k/g.w)]});
       }
       const point=list.at(-1);
       list.push(g.alongY?{x:g.fixed,y:point.y}:{x:point.x,y:g.fixed});
       const path=[];
       for(const p of list.reverse()){
         const a=path.at(-2),b=path.at(-1);
         if(a&&(a.x===b.x&&a.x===p.x||a.y===b.y&&a.y===p.y))path.pop();
         path.push(p);
       }
       return {path,distance:Math.floor(d/base)/2,bends:path.length-2};
     }
     neighbors(g,u>>1,(k,dir,cost)=>push(2*k+dir,d+cost*2*base+Number(dir!==(u&1)),u));
   }
   return {error:'blocked'};
 }
 const route=(r,b=r.bag,d=door(r))=>solve(grid(r,b,d));
 function maximum(r,d=door(r)){
   const field=d.alongY?'d':'w';
   let lo=0,hi=d.size;
   while(lo<hi){
     const mid=(lo+hi+1)>>1;
     if(feasible(grid(r,{...r.bag,[field]:mid},d)))lo=mid;else hi=mid-1;
   }
   return lo;
 }
 const shift=(r,i,dx,dy)=>({...r,items:r.items.map((it,j)=>i===j?{...it,x:it.x+dx,y:it.y+dy}:it)});
 function scan(r,d=door(r)){
   const affected=[];
   for(let i=0;i<r.items.length;i++){
     const copy={...r,items:r.items.filter((_,j)=>i!==j)};
     if(feasible(grid(copy,copy.bag,d)))affected.push(i);
   }
   return affected;
 }
 function nudge(r,affected,range=100){
   const entry=door(r),out=[];
   if(inspect(r).issues.length)return out;
   for(const i of affected){
     const a=r.items[i];
     if(a.lock)continue;
     let best=Infinity;
     const directions=[[1,0],[-1,0],[0,1],[0,-1]];
     for(const [u,v] of directions){
       for(let n=1;n<=Math.min(range,best);n++){
         const dx=u*n,dy=v*n;
         const swept=box(a.x+Math.min(0,dx),a.y+Math.min(0,dy),a.w+Math.abs(dx),a.d+Math.abs(dy));
         if(!inside(r,swept)||swing(entry,swept)||r.items.some((b,j)=>j!==i&&hit(b,swept)))break;
         const copy=shift(r,i,dx,dy);
         if(inspect(copy).issues.length||!feasible(grid(copy,copy.bag,entry)))continue;
         out.push({i,dx,dy,n});best=n;break;
       }
     }
   }
   return out.filter(a=>!out.some(b=>b.i===a.i&&b.n<a.n)).sort((a,b)=>a.n-b.n||a.i-b.i);
 }
 function summary(r,advice=true){
   const data=inspect(r);
   if(data.issues.length)return {...data,current:{error:'layout'},alternate:{error:'layout'},width:null,affected:[],moves:[]};
   const current=route(r,r.bag,data.entry),alternate=route(r,rotateBag(r).bag,data.entry);
   const width=maximum(r,data.entry);
   const affected=current.error&&advice?scan(r,data.entry):[];
   const moves=affected.length?nudge(r,affected):[];
   return {...data,current,alternate,width,affected,moves};
 }
 // A width limit can be caused by the target, a door or a staggered
 // turn. Label a physical gap only when the two facing edges share a
 // cross-section actually traversed by a path at the limiting width.
 function gap(r,report){
   if(!report.width||report.issues.length)return null;
   const {entry:e,width}=report;
   const field=e.alongY?'d':'w',b={...r.bag,[field]:width},span=width+2*b.pad;
   const path=route(r,b,e).path;
   if(!path)return null;
   const boxes=r.items.map((a,i)=>e.alongY?{l:a.y,u:a.y+a.d,top:a.x,base:a.x+a.w,i}:
     {l:a.x,u:a.x+a.w,top:a.y,base:a.y+a.d,i});
   const pts=path.map(p=>e.alongY?[p.y,p.x]:[p.x,p.y]);
   for(let i=1;i<pts.length;i++){
     const [x,y]=pts[i],[x0,y0]=pts[i-1];
     if(x!==x0)continue;
     for(const left of boxes){
       if(left.u!==x-span/2)continue;
       for(const right of boxes){
         if(right.l!==x+span/2)continue;
         const start=Math.max(left.top,right.top,Math.min(y,y0));
         const end=Math.min(left.base,right.base,Math.max(y,y0));
         if(end<=start)continue;
         const v=(start+end)/2;
         const point=u=>e.alongY?{x:v,y:u}:{x:u,y:v};
         return {a:point(left.u),b:point(right.l),i:left.i,j:right.i,span};
       }
     }
   }
   return null;
 }
 function locate(path,pos){
   if(!path?.length)return null;
   let distance=0;
   for(let i=1;i<path.length;i++){
     const a=path[i-1],b=path[i];
     const length=Math.abs(b.x-a.x)+Math.abs(b.y-a.y);
     if(distance+length>=pos&&length){
       const q=clamp((pos-distance)/length,0,1);
       return {x:a.x+q*(b.x-a.x),y:a.y+q*(b.y-a.y)};
     }
     distance+=length;
   }
   return {...path.at(-1)};
 }
 function firstSpace(r,piece){
   if(r.items.length>=limit)return null;
   const coords=(wall,size)=>{
     const last=wall-size;
     if(last<0)return [];
     const a=new Set([0,last,Math.round(last/2)]);
     for(let i=0;i<=last;i+=5)a.add(i);
     return [...a].sort((x,y)=>Math.abs(x-last/2)-Math.abs(y-last/2));
   };
   const xs=coords(r.w,piece.w),ys=coords(r.d,piece.d);
   const d=door(r),fronts=r.items.map(zone);
   const candidates=[];
   for(const y of ys)for(const x of xs){
     const item={...piece,x,y};
     if(swing(d,item)||r.items.some((b,i)=>hit(item,b)||fronts[i]&&hit(item,fronts[i])))continue;
     const front=zone(item);
     if(front&&(!inside(r,front)||d.panel&&hit(front,d.panel)||r.items.some(b=>hit(front,b))))continue;
     const {x:u,y:v,w}=item;
     const delta=(u+w/2-r.w/2)**2+(v+piece.d/2-r.d/2)**2;
     candidates.push({item,delta});
   }
   candidates.sort((a,b)=>a.delta-b.delta);
   const easy=candidates.slice(0,80).find(o=>feasible(grid({...r,items:[...r.items,o.item]},r.bag,d)));
   return (easy||candidates[0])?.item??null;
 }
 return {gap,locate,firstSpace,sides,kinds,max,limit,between,vertical,span,cross,clamp,valid,clean,hit,inside,door,swing,zone,inspect,turn,
   rotateBag,grid,feasible,solve,route,maximum,shift,scan,nudge,summary};
}
const DormPlan=createMove();
if(typeof module!=='undefined')module.exports=DormPlan;
