'use strict';
const CardPhoto=(()=>{
 const F=BubbleForm,S=BubbleScan;
 async function open(file,demo=false){
   let blob=file;
   if(demo)blob=new Blob([F.card(F.sample)],{type:'image/svg+xml'});
   else{
     if(!file.size||file.size>24*1024*1024)throw Error('请使用 24 MiB 以内的静态照片');
     PhotoFields.parse(await file.arrayBuffer());
   }
   const url=URL.createObjectURL(blob);
   try{
     const image=new Image();
     image.src=url;
     await image.decode();
     const scale=Math.min(1,1960/Math.max(image.naturalWidth,image.naturalHeight));
     const canvas=document.createElement('canvas');
     canvas.width=Math.round(scale*image.naturalWidth);canvas.height=Math.round(scale*image.naturalHeight);
     const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
     ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
     ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
     ctx.drawImage(image,0,0,canvas.width,canvas.height);
     const raw=ctx.getImageData(0,0,canvas.width,canvas.height),frame=S.grayscale(raw);
     return {frame,raw,canvas};
   }finally{URL.revokeObjectURL(url);}
 }
 function draw(canvas,photo,scan,items,index,points){
   const {w,h}=photo.frame;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   const ctx=canvas.getContext('2d');
   ctx.drawImage(photo.canvas,0,0);
   const ratio=Math.max(w,h)/1100;
   function outline(pairs,color,width=2,fill=''){
     ctx.beginPath();pairs.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
     if(fill){ctx.fillStyle=fill;ctx.fill();}
     ctx.strokeStyle=color;ctx.lineWidth=ratio*width;ctx.stroke();
   }
   if(points){
     points.forEach(([x,y],i)=>{
       ctx.beginPath();ctx.arc(x,y,17*ratio,0,Math.PI*2);
       ctx.strokeStyle='#ef692c';ctx.lineWidth=4*ratio;ctx.stroke();
       ctx.fillStyle='#aa420f';ctx.font='bold '+16*ratio+'px sans-serif';ctx.fillText(i+1,x+15*ratio,y+12*ratio);
     });
     return;
   }
   if(!scan)return;
   for(const [i,t] of items.entries()){
     const row=scan.rows[i],a=row.bubbles[0],b=row.bubbles[4];
     if(i===index||!t.choice){
       const active=i===index;
       outline([[a.x-64,a.y-18],[b.x+19,b.y-18],[b.x+19,b.y+18],[a.x-64,a.y+18]].map(p=>scan.project(...p)),
         active?'#1165ab':'#d3701d',active?3:2,active?'#1591ed16':'#e9951218');
     }
     if(t.choice&&F.options.includes(t.choice)){
       const q=row.bubbles[F.options.indexOf(t.choice)];
       const circle=Array.from({length:18},(_,j)=>scan.project(q.x+16*Math.cos(j*Math.PI/9),q.y+16*Math.sin(j*Math.PI/9)));
       outline(circle,'#077757',2.3);
     }
   }
 }
 // Sample the color photo directly. Do not draw the computed answer into this close-up.
 function detail(canvas,photo,scan,i){
   const {raw:{width:w,height:h,data}}=photo;
   const ctx=canvas.getContext('2d');
   const W=canvas.width,H=canvas.height,pixels=ctx.createImageData(W,H);
   const left=scan.rows[i].bubbles[0],right=scan.rows[i].bubbles.at(-1);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const u=(x+.5)/W*1.25-.125;
     const [a,b]=scan.project(left.x+u*(right.x-left.x),left.y+u*(right.y-left.y)+(y+.5-H*.5)*40/H);
     const sx=Math.round(a),sy=Math.round(b);
     const p=(sy*w+sx)*4,k=4*(y*W+x);
     for(let c=0;c<3;c++)pixels.data[k+c]=sx<0||sy<0||sx>=w||sy>=h?255:data[p+c];
     pixels.data[k+3]=255;
   }
   ctx.putImageData(pixels,0,0);
 }
 function hit(scan,pos,n){
   for(let i=0;i<n;i++){
     const [a,,,,b]=scan.rows[i].bubbles;
     const corners=[[a.x-73,a.y-22],[b.x+40,b.y-22],[b.x+40,b.y+22],[a.x-73,a.y+22]].map(p=>scan.project(...p));
     const cross=corners.map(([x,y],k)=>{
       const [u,v]=corners[(k+1)%4];
       return (pos[0]-x)*(v-y)-(pos[1]-y)*(u-x);
     });
     if(cross.every(v=>v>=0)||cross.every(v=>v<=0))return i;
   }
   return -1;
 }
 return {open,draw,detail,hit};
})();
