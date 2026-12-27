'use strict';
// Mark changes on the rendered sample. Thresholding affects the overlay
// only. It must not turn a different fingerprint into a match.
const DeltaDiff=(()=>{
 function visual(a,b,w,h,threshold=18){
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4200000||
     a.length!==w*h*4||b.length!==a.length||!Number.isFinite(threshold)||threshold<0||threshold>255)throw Error('dimensions');
   const tile=Math.max(4,Math.ceil(Math.max(w,h)/105));
   const cols=Math.ceil(w/tile),rows=Math.ceil(h/tile);
   const bins=new Uint32Array(cols*rows),mask=new Uint8Array(w*h);
   let count=0,all=0,peak=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const k=y*w+x,i=4*k;
     const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]));
     if(d){all++;peak=Math.max(peak,d);}
     if(d<=threshold)continue;
     count++;mask[k]=d;
     bins[Math.floor(y/tile)*cols+Math.floor(x/tile)]++;
   }
   const boxes=[];
   const seen=new Uint8Array(bins.length);
   for(let j=0;j<bins.length;j++){
     if(!bins[j]||seen[j])continue;
     let x0=cols,x1=0,y0=rows,y1=0,weight=0;
     const work=[j];seen[j]=1;
     while(work.length){
       const cell=work.pop(),x=cell%cols,y=Math.floor(cell/cols);
       weight+=bins[cell];
       x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
       for(let r=Math.max(0,y-1);r<=Math.min(y+1,rows-1);r++){
         for(let c=Math.max(0,x-1);c<=Math.min(x+1,cols-1);c++){
           const n=r*cols+c;
           if(!seen[n]&&bins[n]){seen[n]=1;work.push(n);}
         }
       }
     }
     const x=x0*tile,y=y0*tile;
     boxes.push({x,y,w:Math.min(w,(x1+1)*tile)-x,h:Math.min(h,(y1+1)*tile)-y,weight});
   }
   boxes.sort((x,y)=>y.weight-x.weight||x.y-y.y||x.x-y.x);
   return {mask,all,count,peak,boxes,w,h,threshold};
 }
 function zoom(box,w,h,ratio=1.5){
   let width=Math.min(w,Math.max(box.w*1.5,box.h*1.5*ratio,w*.29));
   let height=Math.min(h,Math.max(box.h*1.5,width/ratio));
   width=Math.min(w,Math.max(width,height*ratio));
   const x=Math.max(0,Math.min(w-width,box.x+box.w/2-width/2));
   const y=Math.max(0,Math.min(h-height,box.y+box.h/2-height/2));
   return {x,y,w:width,h:height};
 }
 function diffLines(before,after,max=450){
   const lines=s=>s.split(/\r\n?|\n/).map(l=>l.trim()).filter(Boolean);
   const l=lines(before),r=lines(after);
   const long=l.length>max||r.length>max;
   const n=Math.min(l.length,max),m=Math.min(r.length,max);
   const f=Array.from({length:n+1},()=>new Uint16Array(m+1));
   for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){
     f[i][j]=l[i]===r[j]?f[i+1][j+1]+1:Math.max(f[i+1][j],f[i][j+1]);
   }
   const changes=[];
   let i=0,j=0;
   while(i<n||j<m){
     if(i<n&&j<m&&l[i]===r[j]){i++;j++;continue;}
     const gone=[],added=[],from=i,to=j;
     while(i<n||j<m){
       if(i<n&&j<m&&l[i]===r[j])break;
       if(j===m||(i<n&&f[i+1][j]>=f[i][j+1]))gone.push(l[i++]);
       else added.push(r[j++]);
     }
     changes.push({from,to,gone,added});
   }
   return {changes,long};
 }
 function split(a,b){
   const x=Array.from(a),y=Array.from(b);
   let i=0,j=0;
   while(i<Math.min(x.length,y.length)&&x[i]===y[i])i++;
   while(i+j<Math.min(x.length,y.length)&&x[x.length-j-1]===y[y.length-j-1])j++;
   return [x.slice(0,i).join(''),x.slice(i,x.length-j).join(''),y.slice(i,y.length-j).join(''),x.slice(x.length-j).join('')];
 }
 return {visual,zoom,diffLines,split};
})();
if(typeof module!=='undefined')module.exports=DeltaDiff;
