'use strict';
// Resource names come only from the vendored dictionary. No user file or URL is fetched.
const Reader=(()=>{
  let loading;
  const tasks=new WeakMap();
  function bytes(b64){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(b64);
    return Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  }
  async function boot(){
    if(!globalThis.DecompressionStream)throw Error('请换用较新的 Chrome、Edge、Firefox 或 Safari');
    const stream=new Blob([bytes(PdfBundle)]).stream().pipeThrough(new DecompressionStream('deflate'));
    const dict=await new Response(stream).json();
    function js(name){return URL.createObjectURL(new Blob([dict['build/'+name]],{type:'text/javascript'}));}
    const url=js('pdf.min.mjs');
    const lib=await import(url);
    lib.GlobalWorkerOptions.workerSrc=js('pdf.worker.min.mjs');
    URL.revokeObjectURL(url);
    delete dict['build/pdf.min.mjs'];delete dict['build/pdf.worker.min.mjs'];
    class LocalData {
      async fetch({kind,filename}){
        const dir=({cMapUrl:'cmaps',standardFontDataUrl:'standard_fonts',wasmUrl:'wasm'})[kind];
        const key=dir+'/'+filename;
        if(!dir||!Object.hasOwn(dict,key))throw Error('本地缺少 PDF 资源');
        return bytes(dict[key]);
      }
    }
    return {lib,LocalData};
  }
  async function open(file) {
    loading??=boot();
    const {lib,LocalData}=await loading;
    const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),useWorkerFetch:false,
      BinaryDataFactory:LocalData,disableWorkerRendering:true,useSystemFonts:true,disableAutoFetch:true,
      cMapUrl:'cmaps/',standardFontDataUrl:'standard_fonts/',wasmUrl:'wasm/',enableXfa:false,
      maxImageSize:32000000,stopAtErrors:false,isEvalSupported:false});
    try{const doc=await task.promise;tasks.set(doc,task);return doc;}
    catch(e){await task.destroy();throw e;}
  }
  async function close(doc) {
    const task=tasks.get(doc);tasks.delete(doc);if(task)await task.destroy();
  }
  function text(items){
    const lines=[];
    let line='',previous=null;
    const flush=()=>{if(line.trim())lines.push(line.trim());line='';previous=null;};
    for(const item of items) {
      if(typeof item.str!=='string')continue;
      const s=item.str;
      if(previous&&Math.abs(previous.transform[5]-item.transform[5])>Math.max(previous.height,item.height,3)*0.67)flush();
      if(previous && line && !/\s$/.test(line) && !/^\s/.test(s)) {
        const gap=item.transform[4]-previous.transform[4]-previous.width;
        if(gap>Math.max(1,previous.height*.2))line+=' ';
      }
      line+=s;
      previous=item;
      if(item.hasEOL)flush();
    }
    flush();
    return lines.join('\n').replaceAll('\u0000','');
  }
  async function read(doc,p) {
    const page=await doc.getPage(p);
    try {
      const body=await page.getTextContent();
      const out=text(body.items);
      if(out.length>300000)throw Error('单页文字过多');
      return out;
    }finally{page.cleanup();}
  }
  async function render(doc,p,canvas,zoom){
    const page=await doc.getPage(p);
    const box=page.getViewport({scale:1});
    const factor=Math.min(3200/Math.max(box.width,box.height),zoom*1320/box.width);
    const view=page.getViewport({scale:factor});
    canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
    try{await page.render({canvasContext:canvas.getContext('2d'),viewport:view,annotationMode:0}).promise;}
    finally{page.cleanup();}
  }
  return {open,close,read,render,text};
})();
if(typeof module!=='undefined')module.exports=Reader;
