'use strict';
const LinkCards=(()=>{
 const factory=typeof module!=='undefined'?require('./vendor/qrcode.js'):qrcode;
 const reader=typeof module!=='undefined'?require('./vendor/jsQR.js'):jsQR;
 const limits={count:32,url:240,course:32,title:42,note:72,quiet:4};
 const controls=/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\u2028\u2029]/u;
 const ascii=/^[\x21-\x7e]+$/;
 const fail=(message,row=0)=>{throw Object.assign(Error(message),{row});};
 function clean(value,kind,empty=false){
   if(typeof value!=='string'||controls.test(value)||value.isWellFormed?.()===false)fail(kind);
   const s=value.trim();
   if((!empty&&!s)||Array.from(s).length>limits[kind])fail(kind);
   return s;
 }
 function address(raw){
   if(typeof raw!=='string'||controls.test(raw)||raw.length>2048)fail('address');
   const text=raw.trim();
   if(!/^https?:\/\/[^/\\?#\s]/i.test(text)||/[\\\s<>"\u200b\ufeff]/u.test(text)||/%(?![\dA-Fa-f]{2})/.test(text)||
     text.isWellFormed?.()===false)fail('address');
   const authority=text.split('://')[1].split(/[/?#]/,1)[0];
   if(authority.includes('@'))fail('credentials');
   let u;
   try{u=new URL(text);}catch{fail('address');}
   if(!u.hostname||!['http:','https:'].includes(u.protocol)||u.username||u.password||!ascii.test(u.href))fail('address');
   // Retain the exact printable ASCII string. Use URL serialization for
   // non-ASCII hosts and paths so every QR payload is unambiguous bytes.
   const url=ascii.test(text)?text:u.href;
   if(url.length>limits.url)fail('long');
   const flags=[];
   if(url!==text)flags.push('encoded');
   if(u.protocol!=='https:')flags.push('http');
   if(/(^|\.)xn--/i.test(u.hostname)||authority.toLowerCase().replace(/:(?:80|443)$/,'')!==u.host.toLowerCase())flags.push('host');
   if(u.search||u.hash)flags.push('parameters');
   return {url,host:u.host,canonical:u.href,flags};
 }
 function validate(data){
   if(!data||data.type!=='ck-links-1'||!Array.isArray(data.cards))fail('file');
   if(!data.cards.length||data.cards.length>limits.count)fail('count');
   const course=clean(data.course,'course',true),seen=new Map();
   const cards=data.cards.map(({title,url,note}={},i)=>{
     try{
       const ref=address(url);
       const same=seen.get(ref.canonical);
       if(same!=null)ref.duplicate=same;else seen.set(ref.canonical,i);
       return {...ref,title:clean(title,'title'),note:clean(note??'','note',true)};
     }catch(e){fail(e.message,i+1);}
   });
   return {course,cards};
 }
 function serialize(data){
   return JSON.stringify({type:'ck-links-1',course:data.course,
     cards:data.cards.map(({title,url,note})=>({title,url,note:note||''}))},null,2);
 }
 function restore(s){
   if(typeof s!=='string'||s.length>120000)fail('file');
   let data;
   try{data=JSON.parse(s.replace(/^\uFEFF/,''));}catch{fail('file');}
   if(Array.isArray(data?.cards)&&data.cards.some(c=>!c||typeof c!=='object'))fail('file');
   validate(data);
   return JSON.parse(serialize(data));
 }
 function parseRows(text){
   if(typeof text!=='string'||text.length>60000)fail('batch');
   const rows=[];
   for(const [i,raw] of text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).entries()){
     if(!raw.trim())continue;
     const cols=raw.split('\t').map(s=>s.trim());
     if(rows.length===0&&/^(标题|title)$/i.test(cols[0])&&/^(链接|网址|url|link)$/i.test(cols[1]))continue;
     if(cols.length>3)fail('batch',i+1);
     const url=cols.length===1?cols[0]:cols[1];
     try{
       const ref=address(url);
       const title=cols.length===1?Array.from(ref.host).slice(0,limits.title).join(''):cols[0];
       rows.push({title:clean(title,'title'),url,note:clean(cols[2]||'','note',true)});
     }catch(e){fail(e.message,i+1);}
     if(rows.length>limits.count)fail('count',i+1);
   }
   if(!rows.length)fail('batch');
   return rows;
 }
 function make(url){
   if(!ascii.test(url)||address(url).url!==url)fail('address');
   const qr=factory(0,'M');
   qr.addData(url,'Byte');qr.make();
   const size=qr.getModuleCount(),quiet=limits.quiet;
   const runs=[];
   for(let r=0;r<size;r++){
     for(let c=0;c<size;){
       if(!qr.isDark(r,c)){c++;continue;}
       let end=c+1;
       while(end<size&&qr.isDark(r,end))end++;
       runs.push([quiet+c,quiet+r,end-c]);c=end;
     }
   }
   return {side:size+quiet*2,runs};
 }
 function svg(code){
   const n=code.side;
   const path=code.runs.map(([x,y,w])=>'M'+x+' '+y+'h'+w+'v1H'+x+'z').join('');
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+n*12+'" height="'+n*12+'" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges">'+
     '<path fill="#fff" d="M0 0H'+n+'V'+n+'H0z"/><path fill="#000" d="'+path+'"/></svg>';
 }
 function raster(code,scale=6){
   if(!Number.isInteger(scale)||scale<1||scale>24)fail('size');
   const n=code.side*scale;
   const rgba=new Uint8ClampedArray(n*n*4).fill(255);
   for(const [x,y,w] of code.runs)for(let j=0;j<scale;j++){
     const offset=((scale*y+j)*n+scale*x)*4;
     for(let k=offset;k<offset+w*scale*4;k+=4)rgba[k]=rgba[k+1]=rgba[k+2]=0;
   }
   return {rgba,w:n,h:n};
 }
 function decode({rgba,w,h}){
   if(!Number.isInteger(w)||!Number.isInteger(h)||Math.min(w,h)<20||w*h>3200000||
     !(rgba instanceof Uint8ClampedArray)||rgba.length!==w*h*4)fail('size');
   const r=reader(rgba,w,h,{inversionAttempts:'dontInvert'});
   return r?{bytes:r.binaryData,location:r.location}:null;
 }
 function matches(scan,url){
   return !!scan&&scan.bytes.length===url.length&&scan.bytes.every((v,i)=>v===url.charCodeAt(i));
 }
 function lookup(scan,cards){return cards.flatMap(({url},i)=>matches(scan,url)?[i]:[]);}
 function verify(code,url){
   if(!matches(decode(raster(code)),url))fail('verify');
 }
 return {limits,clean,address,validate,serialize,restore,parseRows,make,svg,raster,decode,matches,lookup,verify};
})();
if(typeof module!=='undefined')module.exports=LinkCards;
