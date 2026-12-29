'use strict';
// Minimal reader for Event -> Summary -> numeric scalars. Only inspect
// known fields, never instantiate plugins or execute content from a log.
function createRunEvents(){
 const fail=(kind,at)=>{throw Object.assign(Error(kind),{kind,at});};
 const need=(ok,k='proto')=>{if(!ok)fail(k);};
 const utf=new TextDecoder('utf-8',{fatal:true});
 const viewOf=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
 const decoder=a=>{need(a.length<=1024,'tag');return utf.decode(a);};
 // TFRecord length and payload both have masked CRC-32C checksums.
 const table=Uint32Array.from({length:256},(_,i)=>{
   for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0x82f63b78:0);
   return i;
 });
 function crc(a){
   let v=0xffffffff;
   for(let i=0;i<a.length;i++)v=(v>>>8)^table[(v^a[i])&255];
   return (v^0xffffffff)>>>0;
 }
 const masked=a=>{
   const c=crc(a);return (((c>>>15)|(c<<17))+0xa282ead8)>>>0;
 };
 function fields(a,fn){
   const d=viewOf(a);
   let pos=0;
   function take(){
     let x=0n;
     for(let i=0;i<10;i++){
       need(pos<a.length);
       const b=a[pos++];
       if(i===9)need(b<=1);
       x|=BigInt(b&127)<<BigInt(7*i);
       if(b<128)return x;
     }
     fail('proto');
   }
   while(pos<a.length){
     const head=Number(take()),k=Math.floor(head/8),wire=head%8;
     need(k>0&&k<=536870911);
     if(wire===0){fn(k,0,take());continue;}
     let count;
     if(wire===2)count=Number(take());
     else if(wire===1)count=8;
     else if(wire===5)count=4;
     else fail('proto');
     need(count>=0&&count<=a.length-pos);
     fn(k,wire,a.subarray(pos,pos+count));
     pos+=count;
   }
 }
 function numeric(v){
   return v===null||!Number.isSafeInteger(Number(v))?null:Number(v);
 }
 const scalarInt=(b,v)=>{
   if(b===3)return Number(BigInt.asIntN(32,v));
   if(b===9)return numeric(BigInt.asIntN(64,v));
   if(b===23)return numeric(v);
   if(b===22)return Number(BigInt.asUintN(32,v));
   if(b===10)return v===0n?0:1;
   if(b===4)return Number(BigInt.asUintN(8,v));
   if(b===5)return Number(BigInt.asIntN(16,v));
   if(b===6)return Number(BigInt.asIntN(8,v));
   if(b===17)return Number(BigInt.asUintN(16,v));
   if(b===14||b===19)return real16(Number(BigInt.asUintN(16,v)),b);
   return null;
 };
 function real16(bits,type){
   if(type===14){
     const tmp=new DataView(new ArrayBuffer(4));tmp.setUint32(0,bits<<16);return tmp.getFloat32(0);
   }
   const sign=bits&32768?-1:1,exp=(bits>>10)&31,f=bits&1023;
   if(exp===31)return f?NaN:sign*Infinity;
   return sign*(exp?2**(exp-15)*(1+f/1024):2**-24*f);
 }
 function packedInteger(a){
   if(!a.length||a.length>10)return null;
   let v=0n;
   for(let i=0;i<a.length;i++){
     if((a[i]<128)!==(i===a.length-1)||i===9&&a[i]>1)return null;
     v|=BigInt(a[i]&127)<<BigInt(i*7);
   }
   return v;
 }
 const kindByType={1:5,2:6,3:7,4:7,5:7,6:7,9:10,10:11,14:13,17:7,19:13,22:16,23:17};
 function tensor(a){
   let dtype=0,scalar=true,raw=null,encoded=null,many=false,field=0;
   fields(a,(k,w,v)=>{
     if(k===1&&w===0)dtype=Number(v);
     else if(k===2&&w===2)fields(v,(q,b,x)=>{
       if((q===2&&b===2)||(q===3&&b===0&&x!==0n))scalar=false;
     });
     else if(k===4&&w===2)raw=v;
     else if([5,6,7,10,11,13,16,17].includes(k)){
       if(encoded!==null)many=true;
       encoded=v;field=k;
     }
   });
   if(!scalar||!Object.hasOwn(kindByType,dtype))return null;
   if(raw?.length){
     const d=viewOf(raw),le=true;
     const sizes={1:4,2:8,3:4,4:1,5:2,6:1,9:8,10:1,14:2,17:2,19:2,22:4,23:8};
     if(raw.length!==sizes[dtype])return null;
     switch(dtype){
       case 1:return d.getFloat32(0,le);
       case 2:return d.getFloat64(0,le);
       case 3:return d.getInt32(0,le);
       case 4:return d.getUint8(0);
       case 5:return d.getInt16(0,le);
       case 6:return d.getInt8(0);
       case 9:return numeric(d.getBigInt64(0,le));
       case 10:return d.getUint8(0)?1:0;
       case 14:case 19:return real16(d.getUint16(0,le),dtype);
       case 17:return d.getUint16(0,le);
       case 22:return d.getUint32(0,le);
       case 23:return numeric(d.getBigUint64(0,le));
     }
   }
   if(many||encoded===null||field!==kindByType[dtype])return null;
   if(dtype===1)return encoded.length===4?viewOf(encoded).getFloat32(0,true):null;
   if(dtype===2)return encoded.length===8?viewOf(encoded).getFloat64(0,true):null;
   const x=typeof encoded==='bigint'?encoded:packedInteger(encoded);
   return x===null?null:scalarInt(dtype,x);
 }
 function summary(a){
   let tag='',num=null,plugin='',category=0;
   fields(a,(k,w,v)=>{
     if(k===1&&w===2)tag=decoder(v);
     if(k===2&&w===5)num=viewOf(v).getFloat32(0,true);
     if(k===8&&w===2)num=tensor(v);
     if(k===9&&w===2)fields(v,(q,b,x)=>{
       if(q===1&&b===2)fields(x,(u,z,value)=>{if(u===1&&z===2)plugin=decoder(value);});
       if(q===4&&b===0)category=Number(x);
     });
   });
   if(!tag||num===null||plugin&&plugin!=='scalars'||category>1)return null;
   return {tag,num};
 }
 function read(a,emit){
   const d=viewOf(a);
   let pos=0,records=0,skipped=0,points=0,restarts=0;
   while(pos<a.length){
     const at=records+1;
     if(a.length-pos<12){if(!records)fail('short',at);break;}
     if(masked(a.subarray(pos,pos+8))!==d.getUint32(pos+8,true))fail('crc',at);
     const n=d.getUint32(pos,true);
     if(d.getUint32(pos+4,true)!==0||n>96*1024*1024)fail('length',at);
     if(n+16>a.length-pos){if(!records)fail('short',at);break;}
     const body=a.subarray(pos+12,pos+12+n);
     if(masked(body)!==d.getUint32(pos+12+n,true))fail('crc',at);
     let step=0,wall=null,log=null,summaryData=null;
     try{
       fields(body,(k,w,v)=>{
         if(k===1&&w===1)wall=viewOf(v).getFloat64(0,true);
         if(k===2&&w===0)step=numeric(BigInt.asIntN(64,v));
         if(k===5&&w===2)summaryData=v;
         if(k===7&&w===2)log=v;
       });
       if(!Number.isFinite(wall)||wall<0)wall=null;
       if(log){
         let started=false;
         fields(log,(k,w,v)=>{if(k===1&&w===0)started=v===1n;});
         if(started){
           need(step!==null&&step>=0,'step');emit(step,wall,at,null);restarts++;
         }
       }
       if(summaryData)fields(summaryData,(k,w,v)=>{
         if(k!==1||w!==2)return;
         const result=summary(v);
         if(!result){skipped++;return;}
         need(step!==null&&step>=0,'step');emit(step,wall,at,result);points++;
       });
     }catch(e){fail(e.kind||'proto',at);}
     records++;pos+=n+16;
   }
   return {records,skipped,points,restarts,tail:a.length-pos};
 }
 return {read,crc,masked,tensor};
}
const RunEvents=createRunEvents();
if(typeof module!=='undefined')module.exports=RunEvents;
