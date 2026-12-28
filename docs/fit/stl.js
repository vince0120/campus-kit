'use strict';
const PrintSTL=(()=>{
 const LIMIT=160000,MAX_FILE=24*1048576;
 const fail=code=>{throw Object.assign(Error(code),{code});};
 const check=(ok,code='stl')=>{if(!ok)fail(code);};
 const subtract=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>{const k=Math.hypot(...a);return k>0?scale(a,1/k):[0,0,0];};
 const normal=(a,b,c)=>unit(cross(subtract(b,a),subtract(c,a)));
 const point=(data,i)=>[data[i],data[i+1],data[i+2]];
 function validate(data){
   check(data.length&&data.length%9===0&&data.length/9<=LIMIT,'size');
   for(const v of data)check(Number.isFinite(v)&&Math.abs(v)<=1e9,'coordinate');
 }
 function bounds(data){
   const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<data.length;i+=3)for(let j=0;j<3;j++){
     low[j]=Math.min(low[j],data[i+j]);high[j]=Math.max(high[j],data[i+j]);
   }
   return {low,high,center:low.map((a,i)=>a+(high[i]-a)/2),span:subtract(high,low)};
 }
 function binary(view,n){
   check(n>0&&n<=LIMIT,'size');
   const data=new Float64Array(n*9);
   for(let i=0;i<n;i++)for(let j=0;j<9;j++)data[i*9+j]=view.getFloat32(96+i*50+j*4,true);
   return {data,source:'binary',solids:null};
 }
 const scalar=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
 function ascii(buffer){
   let text;
   try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);}catch{fail('stl');}
   check(!/[\x00-\x08\x0e-\x1f]/.test(text));
   const storage=new Float64Array(Math.min(LIMIT,Math.floor(text.length/42))*9);
   let step=0,end=0,n=0,solids=0,last=0;
   // Read one line at a time. Do not split the entire file into tokens.
   while(end<text.length){
     let start=end;
     while(end<text.length&&text[end]!=='\n'&&text[end]!=='\r')end++;
     check(end-start<8192,'stl');
     const line=text.slice(start,end++).trim();
     if(!line)continue;
     if(step===0){
       check(/^solid(?:\s|$)/i.test(line));
       solids++;last=n;step=1;continue;
     }
     if(step===1&&/^endsolid(?:\s|$)/i.test(line)){
       check(n>last);step=0;continue;
     }
     const words=line.toLowerCase().split(/\s+/);
     if(step===1){
       check(n+9<=storage.length,'size');
       check(words.length===5&&words[0]==='facet'&&words[1]==='normal'&&words.slice(2).every(v=>scalar.test(v)&&Number.isFinite(Number(v))));
     }else if(step===2)check(words.join(' ')==='outer loop');
     else if(step<=5){
       check(words.length===4&&words[0]==='vertex');
       for(const v of words.slice(1)){
         check(v.length<80&&scalar.test(v));storage[n++]=Number(v);
       }
     }else if(step===6)check(words.length===1&&words[0]==='endloop');
     else if(step===7)check(words.length===1&&words[0]==='endfacet');
     step=step===7?1:step+1;
   }
   check(step===0&&n&&n%9===0);
   return {data:storage.slice(0,n),source:'ascii',solids};
 }
 function parse(buffer){
   check(buffer instanceof ArrayBuffer&&buffer.byteLength>0&&buffer.byteLength<=MAX_FILE,'size');
   const view=new DataView(buffer),n=buffer.byteLength>=84?view.getUint32(80,true):0;
   // A binary header is allowed to start with the word "solid".
   const item=n&&84+50*n===buffer.byteLength?binary(view,n):ascii(buffer);
   validate(item.data);return item;
 }
 function encode(data){
   validate(data);
   const n=data.length/9,buffer=new ArrayBuffer(84+50*n),view=new DataView(buffer);
   new Uint8Array(buffer,0,80).set(new TextEncoder().encode('CampusKit | coordinates in mm | check scale in slicer'));
   view.setUint32(80,n,true);
   for(let i=0;i<n;i++){
     const off=84+50*i,k=i*9;
     const dir=normal(point(data,k),point(data,k+3),point(data,k+6));
     for(let j=0;j<3;j++)view.setFloat32(off+j*4,dir[j],true);
     for(let j=0;j<9;j++)view.setFloat32(off+12+j*4,data[k+j],true);
   }
   return buffer;
 }
 return {LIMIT,MAX_FILE,check,fail,normal,subtract,scale,cross,dot,unit,point,parse,bounds,encode,validate};
})();
if(typeof module!=='undefined')module.exports=PrintSTL;
