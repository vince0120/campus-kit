'use strict';
// The illustrated example uses Canvas only. Online downloads are limited
// to the same two fixed libraries as the offline bundle. No file URL,
// page count or user content appears in either script request.
const SheetBoot=(()=>{
 const inline=document.documentElement.hasAttribute('data-offline');
 const libs=[
   ['../folio/vendor/pdfjs.js',()=>typeof PdfBundle==='string'],
   ['../handout/vendor/pdf-lib.js',()=>typeof PDFLib!=='undefined']
 ];
 const pending=new Map();
 function add([src,ok]){
   if(ok())return Promise.resolve(true);
   if(inline)return Promise.resolve(false);
   if(pending.has(src))return pending.get(src);
   const task=new Promise(resolve=>{
     const script=document.createElement('script');
     script.async=true;script.fetchPriority='low';script.src=src;script.referrerPolicy='no-referrer';
     script.onload=script.onerror=()=>{
       script.remove();pending.delete(src);resolve(ok());
     };
     document.head.appendChild(script);
   });
   pending.set(src,task);return task;
 }
 const status=value=>{
   document.documentElement.dataset.pdf=value;
   document.dispatchEvent(new Event('sheet-pdf'));
 };
 const ready=()=>libs.every(([,ok])=>ok());
 async function start(){
   if(ready()){status('ready');return true;}
   status('loading');
   const value=(await Promise.all(libs.map(add))).every(Boolean);
   status(value?'ready':'failed');return value;
 }
 if(ready())status('ready');else window.addEventListener('load',start,{once:true});
 return {ready,start};
})();
