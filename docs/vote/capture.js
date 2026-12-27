'use strict';
const VoteCapture=(()=>{
 const S=VoteScan;
 async function load(blob){
   const url=URL.createObjectURL(blob);
   try{
     const img=new Image();img.src=url;
     await img.decode();
     return img;
   }finally{URL.revokeObjectURL(url);}
 }
 async function photo(file){
   if(!file.size||file.size>24*1024*1024)throw Error('Size');
   PhotoFields.parse(await file.arrayBuffer());
   return load(file);
 }
 function scan(source,canvas,maxEdge=1800){
   const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
   if(!w||!h)throw Error('Image');
   const scale=Math.min(1,maxEdge/Math.max(w,h));
   const width=Math.max(1,Math.round(scale*w)),height=Math.max(1,Math.round(scale*h));
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
   const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
   ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(source,0,0,width,height);
   return S.locate(S.gray(ctx.getImageData(0,0,width,height)));
 }
 function mark(canvas,hits,live=false){
   const ctx=canvas.getContext('2d'),s=Math.max(canvas.width,canvas.height)/825;
   ctx.font='bold '+s*14+'px Arial';ctx.textBaseline='middle';
   for(const hit of hits){
     const {corners,id,choice}=hit;
     ctx.strokeStyle=live&&!(hit.frames>=3)?'#ec9b31':'#15ab83';ctx.lineWidth=3*s;
     ctx.beginPath();
     corners.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
     ctx.closePath();ctx.stroke();
     const mx=corners.reduce((sum,p)=>sum+p[0],0)/4,my=corners.reduce((sum,p)=>sum+p[1],0)/4;
     ctx.fillStyle='#122923';ctx.fillRect(mx-22*s,my-11*s,44*s,22*s);
     ctx.fillStyle='white';ctx.textAlign='center';
     ctx.fillText(Kit.pad(id)+(live?'':' '+choice),mx,my);
   }
 }
 // Draw the same vector cards as the handout and pass those pixels to the
 // normal photo reader. No answer array is copied to the collection.
 async function practice(tags){
   const parts=tags.map(({id,choice},i)=>{
     const x=(i%6)*216+108,y=Math.floor(i/6)*216+108;
     return '<g transform="translate('+x+' '+y+') rotate('+((i*7)%17-8)+') scale(.175) translate(-500 -500)">'+VoteCard.svg(id,choice)+'</g>';
   });
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1296" height="432"><rect width="100%" height="100%" fill="#d3e3d6"/>'+parts.join('')+'</svg>';
   return load(new Blob([svg],{type:'image/svg+xml'}));
 }
 return {photo,scan,mark,practice};
})();
