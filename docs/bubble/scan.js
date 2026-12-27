'use strict';
// A CK60 self-check, not a general-purpose document scanner.
// Coordinates are tied to the marker centers in form.js, never the edges of the photo.
const BubbleScan=(()=>{
 const F=typeof module!=='undefined'?require('./form.js'):BubbleForm;
 const maxPixels=4200000;
 const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
 const average=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const quantile=(list,q)=>list.slice().sort((a,b)=>a-b)[Math.floor(q*(list.length-1))];
 const must=(ok,why)=>{if(!ok)throw Error(why);};
 function grayscale(image){
   const {width:w,height:h,data}=image;
   must(Number.isInteger(w)&&Number.isInteger(h)&&w>=320&&h>=320&&w*h<=maxPixels&&data.length===w*h*4,
     '请使用清晰完整的照片，短边至少 320 像素');
   const pixels=new Uint8Array(w*h);
   for(let i=0;i<pixels.length;i++)pixels[i]=(77*data[4*i]+150*data[4*i+1]+29*data[4*i+2]+128)>>8;
   return {w,h,pixels};
 }
 function map(corners){
   must(Array.isArray(corners)&&corners.length===4&&corners.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)),
     '请标出四个定位方块的中心');
   const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=corners;
   const a=x1-x2,b=x3-x2,c=x0-x1+x2-x3,d=y1-y2,e=y3-y2,f=y0-y1+y2-y3;
   const det=a*e-b*d;
   must(Math.abs(det)>1,'定位点重合，请重选');
   const p=(c*e-b*f)/det,q=(a*f-c*d)/det;
   must(Math.min(1+p,1+q,1+p+q)>.28&&Math.max(1+p,1+q,1+p+q)<3.55,'拍摄角度太斜，请从正上方拍照');
   const xx=x1*(1+p)-x0,xy=x3*(1+q)-x0,yx=y1*(1+p)-y0,yy=y3*(1+q)-y0;
   return (x,y)=>{
     const u=(x-30)/840,v=(y-30)/1200,s=1/(1+p*u+q*v);
     return [(x0+xx*u+xy*v)*s,(y0+yx*u+yy*v)*s];
   };
 }
 function read(frame,project){
   const {pixels:p,w,h}=frame;
   return (x,y)=>{
     const [u,v]=project(x,y),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
     if(i<0||j<0||i>=w-1||j>=h-1)return 255;
     const at=j*w+i;
     return ((1-a)*p[at]+a*p[at+1])*(1-b)+((1-a)*p[at+w]+a*p[at+w+1])*b;
   };
 }
 // Label locally dark components. A printed finder is a square ring enclosing
 // an independent, much smaller solid dot. Plain bubbles and handwriting lack that pair.
 function finders(frame){
   const {w,h,pixels}=frame,N=w*h,step=w+1;
   const sat=new Uint32Array(step*(h+1)),labels=new Int32Array(N);
   for(let y=0;y<h;y++){
     let row=0;
     for(let x=0;x<w;x++){
       row+=pixels[y*w+x];sat[(y+1)*step+x+1]=sat[y*step+x+1]+row;
     }
   }
   const radius=Math.max(10,Math.round(Math.min(w,h)*.03));
   for(let y=0;y<h;y++){
     const a=Math.max(0,y-radius),b=Math.min(h,y+radius+1);
     for(let x=0;x<w;x++){
       const k=y*w+x;
       if(pixels[k]>196)continue;
       const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1);
       const sum=sat[b*step+r]+sat[a*step+l]-sat[b*step+l]-sat[a*step+r];
       if(pixels[k]*(r-l)*(b-a)<sum*.73)labels[k]=-1;
     }
   }
   const bag=new Int32Array(N),items=new Map();
   const min=Math.max(8,Math.max(w,h)*.009),max=Math.min(w,h)*.17;
   let nextId=0;
   for(let k=0;k<N;k++){
     if(labels[k]!==-1)continue;
     const id=++nextId;
     labels[k]=id;bag[0]=k;
     let sx=0,sy=0,x0=w,x1=0,y0=h,y1=0,len=1;
     for(let i=0;i<len;i++){
       const j=bag[i],x=j%w,y=Math.floor(j/w);
       sx+=x;sy+=y;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
       if(x>0&&labels[j-1]===-1){labels[j-1]=id;bag[len++]=j-1;}
       if(x+1<w&&labels[j+1]===-1){labels[j+1]=id;bag[len++]=j+1;}
       if(y>0&&labels[j-w]===-1){labels[j-w]=id;bag[len++]=j-w;}
       if(y+1<h&&labels[j+w]===-1){labels[j+w]=id;bag[len++]=j+w;}
     }
     const dx=x1-x0+1,dy=y1-y0+1,ratio=len/(dx*dy);
     if(len<5||dx>max||dy>max||x0<1||y0<1||x1>=w-1||y1>=h-1||dx/dy<.38||dx/dy>2.6||ratio<.12)continue;
     items.set(id,{x:sx/len,y:sy/len,dx,dy,len,ratio});
   }
   const out=[];
   for(const [id,r] of items){
     if(Math.min(r.dx,r.dy)<min||r.ratio>.8)continue;
     const center=labels[Math.round(r.y)*w+Math.round(r.x)],dot=items.get(center);
     if(!dot||id===center||dot.len/r.len<.067||dot.len/r.len>.44)continue;
     if(Math.abs(dot.x-r.x)>.13*r.dx||Math.abs(dot.y-r.y)>.13*r.dy)continue;
     if(dot.dx/r.dx>.58||dot.dy/r.dy>.58)continue;
     out.push({point:[dot.x,dot.y],size:r.len,loss:Math.abs(dot.len/r.len-.2)});
   }
   return out.sort((a,b)=>a.loss-b.loss||b.size-a.size).map(v=>v.point);
 }
 function order(points){
   const x=average(points.map(p=>p[0])),y=average(points.map(p=>p[1]));
   return points.slice().sort((a,b)=>Math.atan2(a[1]-y,a[0]-x)-Math.atan2(b[1]-y,b[0]-x));
 }
 function measure(points){
   let area=0;
   for(let i=0;i<4;i++){
     const [x0,y0]=points[i],[x1,y1]=points[(i+1)%4],[x2,y2]=points[(i+2)%4];
     if((x1-x0)*(y2-y1)-(x2-x1)*(y1-y0)<=0)return 0;
     area+=x0*y1-y0*x1;
   }
   return area/2;
 }
 function identify(frame,corners){
   let project;
   try{project=map(corners);}catch{return null;}
   const sample=read(frame,project);
   const pixels=F.marks.map(({x,y})=>{
     let sum=0;
     for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)sum+=sample(x+4*i,y+2*j);
     return sum/9;
   });
   const dark=quantile(pixels.filter((_,i)=>F.marks[i].dark),.5);
   const light=quantile(pixels.filter((_,i)=>!F.marks[i].dark),.5);
   const contrast=light-dark;
   if(contrast<72)return null;
   const errors=pixels.map((v,i)=>clamp(F.marks[i].dark?(v-dark)/contrast:(light-v)/contrast));
   const wrong=errors.filter(e=>e>.48).length;
   if(wrong>1||average(errors)>.19)return null;
   return {corners,dark,light,cost:average(errors)+wrong*.1};
 }
 function locate(frame,points){
   const {w,h}=frame,manual=points!=null;
   if(manual)must(Array.isArray(points)&&points.length===4&&points.every(p=>Array.isArray(p)&&p.length===2&&
     p.every(Number.isFinite)&&p[0]>=0&&p[0]<w&&p[1]>=0&&p[1]<h),'请在照片上标出四个定位方块的中心');
   const found=manual?points:finders(frame);
   must(found.length>=4,'未找到完整的四角标记，请手动点选四角或重拍');
   must(found.length<=12,'检测到过多定位标记，请只拍一张卡或手动点选四角');
   const candidates=[];
   for(let i=0;i<found.length-3;i++)for(let j=i+1;j<found.length-2;j++)
   for(let k=j+1;k<found.length-1;k++)for(let l=k+1;l<found.length;l++){
     const base=order([found[i],found[j],found[k],found[l]]);
     if(measure(base)<Math.max(175000,w*h*.11))continue;
     for(let a=0;a<4;a++)for(const direction of [1,-1]){
       const c=[0,1,2,3].map(b=>base[(a+b*direction+4)%4]);
       const lengths=c.map(([x,y],b)=>Math.hypot(x-c[(b+1)%4][0],y-c[(b+1)%4][1]));
       if(Math.min(...lengths)<245||Math.max(...lengths)>3.3*Math.min(...lengths))continue;
       const candidate=identify(frame,c);
       if(candidate)candidates.push(candidate);
     }
   }
   candidates.sort((a,b)=>a.cost-b.cost);
   must(candidates.length,'无法核对 CK60 定位条。请拍到整张卡，让纸张占满画面，或重新点选四角中心');
   must(candidates.length===1,'找到多种可能的定位，请只保留一张卡并重选定位点');
   return candidates[0];
 }

 // The small squares between question blocks let each row follow modest print drift.
 function pin(sample,x,y){
   const around=[];
   for(let dy=-17;dy<=17;dy+=2)for(let dx=-17;dx<=17;dx+=2)around.push(sample(x+dx,y+dy));
   const light=quantile(around,.84),low=quantile(around,.045);
   if(light-low<58)return null;
   const threshold=light-(light-low)*.56;
   let mass=0,sx=0,sy=0,x0=18,y0=18,x1=-18,y1=-18;
   for(let j=-17;j<=17;j++)for(let i=-17;i<=17;i++){
     if(sample(x+i,y+j)>=threshold)continue;
     mass++;sx+=i;sy+=j;x0=Math.min(x0,i);x1=Math.max(x1,i);y0=Math.min(y0,j);y1=Math.max(y1,j);
   }
   if(mass<75||mass>290||x1-x0>18||y1-y0>18||x1-x0<8||y1-y0<8||
      mass/(1+x1-x0)/(1+y1-y0)<.68||Math.abs(sx/mass)>12||Math.abs(sy/mass)>12)return null;
   const dx=sx/mass,dy=sy/mass,mid=[];
   for(let j=-3;j<=3;j+=2)for(let i=-3;i<=3;i+=2)mid.push(sample(x+dx+i,y+dy+j));
   const dark=average(mid);
   if(light-dark<60)return null;
   return {dx,dy,light,dark};
 }
 function inspectBubble(sample,x,y,dark,light){
   const ring=[],outside=[];
   for(let k=0;k<20;k++){
     const a=Math.PI*k/10,c=Math.cos(a),s=Math.sin(a);
     let ink=255;
     for(const r of [11.5,12.5,13.5,14.5,15.5])ink=Math.min(ink,sample(x+r*c,y+r*s));
     ring.push(ink);outside.push(sample(x+17.5*c,y+17.5*s));
   }
   const paper=quantile(outside,.76),range=paper-dark;
   const strength=v=>clamp((paper-v)/Math.max(64,range));
   let sum=0,n=0,black=0;
   for(let j=-8;j<=8;j+=1.25)for(let i=-8;i<=8;i+=1.25)if(i*i+j*j<=8.5**2){
     const value=strength(sample(x+i,y+j));
     n++;sum+=value;
     if(value>.35)black++;
   }
   const score=sum/n,share=black/n,border=strength(quantile(ring,.55));
   const reliable=range>=70&&Math.abs(light-paper)<.41*Math.max(70,light-dark)&&
     (border>.135||score>.58);
   return {x,y,score,share,border,reliable,strong:score>=.47&&share>=.6,trace:score>=.085||share>=.07};
 }
 function classify(bubbles,aligned){
   const strong=[],trace=[];
   for(const [j,b] of bubbles.entries()){
     if(b.strong)strong.push(F.options[j]);
     if(b.trace)trace.push(F.options[j]);
   }
   const reason=!aligned||bubbles.some(b=>!b.reliable)?'geometry':
     strong.length>1?'multiple':!trace.length?'empty':
     strong.length===1&&trace.length===1?'single':'faint';
   return {reason,pick:reason==='single'?strong[0]:null,trace:trace.join('')};
 }
 function scan(frame,points){
   const alignment=locate(frame,points);
   const project=map(alignment.corners),sample=read(frame,project);
   const pins=F.centers.map(y=>F.columns.map(x=>pin(sample,x,y)));
   const valid=pins.flat().filter(Boolean).length;
   must(valid>=70,'行定位标记缺失过多。请检查四角，铺平卡片并重拍');
   const rows=[];
   for(let i=0;i<60;i++){
     const line=pins[i%20],col=Math.floor(i/20);
     const a=line[col],b=line[col+1],fallback={dx:0,dy:0,dark:alignment.dark,light:alignment.light};
     const l=a||b||fallback,r=b||a||fallback;
     const aligned=a&&b&&Math.abs(a.dx-b.dx)<8&&Math.abs(a.dy-b.dy)<8;
     const bubbles=[];
     for(let j=0;j<5;j++){
       const [x,y]=F.point(i,j),t=(x-F.columns[col])/280;
       const blend=name=>l[name]+(r[name]-l[name])*t;
       bubbles.push(inspectBubble(sample,x+blend('dx'),y+blend('dy'),blend('dark'),blend('light')));
     }
     rows.push({number:i+1,bubbles,...classify(bubbles,aligned)});
   }
   must(rows.filter(r=>r.reason==='geometry').length<=15,
     '选项与模板相差太大。请核对版本、纸面弯曲或反光，重新拍照');
   return {corners:alignment.corners,project,rows,pins,valid,manual:!!points};
 }
 return {maxPixels,grayscale,map,read,finders,locate,scan,classify};
})();
if(typeof module!=='undefined')module.exports=BubbleScan;
