'use strict';
// Inspect field types only. Do not copy or display personal tag values.
const PhotoFields=(()=>{
 const labels={gps:'GPS 位置目录',device:'设备信息',time:'日期时间',owner:'作者或标识',comment:'图像注释',thumb:'内嵌缩略图',
   exif:'Exif',xmp:'XMP',iptc:'IPTC 或编辑信息',text:'文本块',profile:'颜色配置',extra:'附加数据',tail:'文件末尾附带数据',unknown:'部分字段未识别'};
 const check=(v,message='图片结构不完整或不支持')=>{if(!v)throw Error(message);};
 const ascii=(bytes,offset,n)=>String.fromCharCode(...bytes.subarray(offset,offset+n));
 const signature=[137,80,78,71,13,10,26,10];
 const frame=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
 function exif(bytes,fields,meta){
   fields.add('exif');
   try{
     if(ascii(bytes,0,6)==='Exif\0\0')bytes=bytes.subarray(6);
     const order=ascii(bytes,0,2),le=order==='II',v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
     const u16=at=>v.getUint16(at,le),u32=at=>v.getUint32(at,le);
     check((le||order==='MM')&&u16(2)===42);
     const first=u32(4),todo=[first],seen=new Set();
     let budget=4096;
     for(let i=0;i<todo.length;i++){
       const offset=todo[i];check(offset>=8&&!seen.has(offset)&&seen.size<16);
       seen.add(offset);
       const n=u16(offset),end=offset+2+n*12;
       budget-=n;check(budget>=0&&end+4<=bytes.length);
       for(let j=offset+2;j<end;j+=12){
         const tag=u16(j),type=u16(j+2),count=u32(j+4);
         if(tag===0x8825)fields.add('gps');
         if(tag===0x8769&&type===4&&count===1)todo.push(u32(j+8));
         if(tag===0x0112&&offset===first&&type===3&&count===1){
           const o=u16(j+8);if(o>=1&&o<=8)meta.orientation=o;else fields.add('unknown');
         }
         if([0x010f,0x0110,0x0131,0xa431,0xa433,0xa434,0xa435,0x927c].includes(tag))fields.add('device');
         if([0x0132,0x9003,0x9004,0x9010,0x9011,0x9012].includes(tag))fields.add('time');
         if([0x013b,0x8298,0xa420,0xa430,0x9c9d].includes(tag))fields.add('owner');
         if([0x010e,0x9286,0x9c9b,0x9c9c,0x9c9e,0x9c9f].includes(tag))fields.add('comment');
         if([0x0201,0x0202].includes(tag))fields.add('thumb');
         if(tag===0x02bc)fields.add('xmp');
       }
       if(offset===first&&u32(end))fields.add('thumb');
     }
   }catch{fields.add('unknown');}
 }
 function parse(input,scaled=false){
   const bytes=input instanceof Uint8Array?input:new Uint8Array(input),n=bytes.length;
   check(n>=12&&n<=30*1024*1024,'请使用 30 MiB 内的静态 JPEG、PNG 或 WebP 图片');
   const v=new DataView(bytes.buffer,bytes.byteOffset,n);
   const meta={format:'',width:0,height:0,orientation:1,size:n,tail:0};
   const fields=new Set(),drop=[];
   const word=(o,k)=>ascii(bytes,o,k);
   const tail=pos=>{if(pos<n){fields.add('tail');meta.tail=n-pos;drop.push([pos,n]);}};
   const onlyStill=()=>{throw Error('暂不接受动图，请先导出要分享的静态图片');};
   let parts=0;
   function count(){check(++parts<=16384,'图片分段过多，请换一张静态图片');}
   if(bytes[0]===0xff&&bytes[1]===0xd8){
     meta.format='JPEG';
     let i=2,finished=false,scan=false;
     while(i<n){
       count();
       const start=i;check(bytes[i++]===255);
       while(i<n&&bytes[i]===255)i++;
       check(i<n);
       const marker=bytes[i++];
       if(marker===0xd9){finished=true;tail(i);break;}
       if(marker===1||marker>=0xd0&&marker<=0xd7)continue;
       check(marker!==0&&marker!==0xd8&&i+2<=n);
       const len=v.getUint16(i),a=i+2,end=i+len;
       check(len>=2&&end<=n);
       const data=bytes.subarray(a,end);
       if(frame.has(marker)){
         check(data.length>=6&&!meta.width);meta.height=v.getUint16(a+1);meta.width=v.getUint16(a+3);
       }else if(marker===0xfe){
         fields.add('comment');drop.push([start,end]);
       }else if(marker>=0xe0&&marker<=0xef){
         const jfif=marker===0xe0&&ascii(data,0,5)==='JFIF\0';
         const simple=jfif&&data.length===14&&data[12]===0&&data[13]===0;
         if(!simple){
           drop.push([start,end]);
           if(jfif||marker===0xe0&&ascii(data,0,5)==='JFXX\0')fields.add('thumb');
           else if(marker===0xe1&&ascii(data,0,6)==='Exif\0\0')exif(data,fields,meta);
           else if(marker===0xe1&&ascii(data,0,20).startsWith('http://ns.adobe.com/'))fields.add('xmp');
           else if(marker===0xed)fields.add('iptc');
           else if(marker===0xe2&&ascii(data,0,11)==='ICC_PROFILE')fields.add('profile');
           else fields.add('extra');
         }
       }else if(![0xc4,0xcc,0xda,0xdb,0xdd].includes(marker))fields.add('unknown');
       i=end;
       if(marker===0xda){
         scan=true;
         while(i<n){
           if(bytes[i]!==255){i++;continue;}
           const p=i;
           while(i<n&&bytes[i]===255)i++;
           check(i<n);
           if(bytes[i]===0||bytes[i]>=0xd0&&bytes[i]<=0xd7){i++;continue;}
           i=p;break;
         }
       }
     }
     check(finished&&scan);
   }else if(signature.every((x,i)=>bytes[i]===x)){
     meta.format='PNG';
     let dataSeen=false,closed=false;
     for(let i=8;i<n;){
       count();check(i+12<=n);
       const size=v.getUint32(i),type=word(i+4,4),a=i+8,end=a+size+4;
       check(end<=n&&/^[a-zA-Z]{4}$/.test(type)&&(i!==8||type==='IHDR'));
       if(type==='IHDR'){
         check(i===8&&size===13);meta.width=v.getUint32(a);meta.height=v.getUint32(a+4);
       }else if(type==='IDAT')dataSeen=true;
       else if(type==='IEND'){check(size===0);closed=true;tail(end);break;}
       else if(type==='acTL'||type==='fcTL'||type==='fdAT')onlyStill();
       else if(!['PLTE','tRNS'].includes(type)){
         check(type[0]===type[0].toLowerCase(),'图片使用了不支持的 PNG 扩展');
         drop.push([i,end]);
         if(type==='eXIf')exif(bytes.subarray(a,a+size),fields,meta);
         else if(['iTXt','tEXt','zTXt'].includes(type))fields.add('text');
         else if(type==='tIME')fields.add('time');
         else if(type==='iCCP')fields.add('profile');
         else if(!['cHRM','sRGB','gAMA','pHYs','bKGD','sBIT'].includes(type))fields.add('extra');
       }
       i=end;
     }
     check(closed&&dataSeen);

   }else if(word(0,4)==='RIFF'&&word(8,4)==='WEBP'){
     meta.format='WebP';
     const last=v.getUint32(4,true)+8;check(last<=n);
     const u24=at=>bytes[at]+bytes[at+1]*256+bytes[at+2]*65536;
     tail(last);
     let image=false,extended=false;
     for(let i=12;i<last;){
       count();check(i+8<=last);
       const type=word(i,4),size=v.getUint32(i+4,true),a=i+8,end=a+size+(size%2);
       check(end<=last);
       if(type==='VP8X'){
         check(size>=10&&!extended&&i===12);extended=true;
         if(bytes[a]&2)onlyStill();
         if(bytes[a]&8)fields.add('exif');
         if(bytes[a]&4)fields.add('xmp');
         if(bytes[a]&32)fields.add('profile');
         meta.width=u24(a+4)+1;meta.height=u24(a+7)+1;
       }else if(type==='VP8 '||type==='VP8L'){
         check(!image);image=true;
         let w,h;
         if(type==='VP8 '){
           check(size>=10&&bytes[a+3]===157&&bytes[a+4]===1&&bytes[a+5]===42);
           w=v.getUint16(a+6,true)&16383;h=v.getUint16(a+8,true)&16383;
         }else{
           check(size>=5&&bytes[a]===47);
           const dims=v.getUint32(a+1,true);
           w=(dims&16383)+1;h=((dims>>>14)&16383)+1;
         }
         if(extended)check(w===meta.width&&h===meta.height);
         else{meta.width=w;meta.height=h;}
       }else if(type==='ANIM'||type==='ANMF')onlyStill();
       else if(type==='EXIF')exif(bytes.subarray(a,a+size),fields,meta);
       else if(type==='XMP ')fields.add('xmp');
       else if(type==='ICCP')fields.add('profile');
       else if(type!=='ALPH')fields.add('extra');
       i=end;
     }
     check(image);
   }else throw Error('目前只处理静态 JPEG、PNG、WebP，请先转换其他格式');
   // Only the reduced-resolution scan preview opts into the higher limit.
   const maxPixels=scaled===true?64000000:36000000;
   check(meta.width>=2&&meta.height>=2&&meta.width<=12288&&meta.height<=12288&&meta.width*meta.height<=maxPixels,
     '单张图片需在 '+(maxPixels/10000)+' 万像素内，单边 2 至 12288 像素');
   return {...meta,fields:Object.keys(labels).filter(k=>fields.has(k)),drop};
 }
 // Only remove ancillary segments from a freshly encoded canvas result.
 // Never call this with input file bytes as a substitute for rasterization.
 function finishCanvas(input,format,w,h){
   const data=input instanceof Uint8Array?input:new Uint8Array(input);
   const scanned=parse(data);
   check(['JPEG','PNG'].includes(format)&&scanned.format===format&&scanned.width===w&&scanned.height===h,'输出格式或尺寸不符');
   const output=new Uint8Array(data.length-scanned.drop.reduce((sum,[a,b])=>sum+b-a,0));
   let read=0,write=0;
   for(const [a,b] of scanned.drop){
     check(a>=read&&b<=data.length);
     output.set(data.subarray(read,a),write);write+=a-read;read=b;
   }
   output.set(data.subarray(read),write);
   const info=parse(output);
   check(!info.drop.length&&!info.fields.length&&!info.tail&&info.width===w&&info.height===h,'输出仍包含未识别字段，请改用另一种格式');
   return {output,info};
 }
 return {parse,labels,finishCanvas};
})();
if(typeof module!=='undefined')module.exports=PhotoFields;
