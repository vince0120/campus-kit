'use strict';
// A new page contains exactly one visible JPEG, plus a non-painting
// Unicode layer built from the user's current transcription.
const ScanOutput=(()=>{
 const {PDFDocument,PDFString,PDFName}=PDFLib,{check,clean,normalize}=ScanIndex;
 const {free,active}=ScanFiles;
 const str=s=>PDFString.of(s);
 const fixed=n=>String(Math.round(n*100000)/100000);
 const hex=n=>n.toString(16).padStart(4,'0').toUpperCase();
 function utf16(ch){
   let out='';for(let i=0;i<ch.length;i++)out+=hex(ch.charCodeAt(i));
   return out;
 }
 function textWidth(ch){
   if(ch===' ')return 300;
   if(/^[.,:;!'|ilI]$/u.test(ch))return 288;
   if(/^[MmWw@]$/u.test(ch))return 835;
   return ch.codePointAt(0)<=0x2ff?546:1000;
 }
 const title=(r,english,names)=>{
   const header=names?clean(r.file.name):(english?'File ':'文件 ')+(r.fileIndex+1);
   return header+' · '+(english?'p. '+r.number:'第 '+r.number+' 页');
 };
 function text(rows,english,names){
   const parts=rows.filter(r=>r.result).map(r=>{
     const lines=r.result.lines.map(l=>l.text).filter(Boolean);
     return '—— '+title(r,english,names)+' ——\r\n'+(lines.join('\r\n')||(english?'[No text]':'[无文字]'));
   });
   check(parts.length,'none');return '\ufeff'+parts.join('\r\n\r\n')+'\r\n';
 }
 function layer(rows,out){
   const c=out.context;
   const chars=new Map();
   for(const r of rows)for(const l of r.result.lines)for(const ch of l.text){
     if(!chars.has(ch))chars.set(ch,chars.size+1);
   }
   check(chars.size<32000,'glyphs');
   if(!chars.size)return null;
   const fontBytes=Uint8Array.from(atob(ScanFont),c=>c.charCodeAt(0));
   const file=c.register(c.flateStream(fontBytes,{Length1:fontBytes.length}));
   const fontName='CampusLayer-Regular';
   const descriptor=c.register(c.obj({Type:'FontDescriptor',FontName:fontName,
     Flags:4,FontBBox:[0,-180,1000,820],ItalicAngle:0,Ascent:820,Descent:-180,
     CapHeight:720,StemV:80,FontFile2:file}));
   const cid=new Uint8Array((chars.size+1)*2);
   const entries=[],widths=[];
   for(const [ch,id] of chars){
     cid[id*2+1]=1;
     entries.push('<'+hex(id)+'> <'+utf16(ch)+'>');widths.push(textWidth(ch));
   }
   const info=c.obj({Registry:str('Adobe'),Ordering:str('Identity'),Supplement:0});
   const child=c.register(c.obj({Type:'Font',Subtype:'CIDFontType2',BaseFont:fontName,
     CIDSystemInfo:info,FontDescriptor:descriptor,DW:1000,W:[1,widths],
     CIDToGIDMap:c.register(c.flateStream(cid))}));
   const map=['/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
     '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
     '/CMapName /CampusLayer-UCS def','/CMapType 2 def',
     '1 begincodespacerange','<0000> <FFFF>','endcodespacerange'];
   for(let i=0;i<entries.length;i+=96){
     const group=entries.slice(i,i+96);
     map.push(group.length+' beginbfchar',...group,'endbfchar');
   }
   map.push('endcmap','CMapName currentdict /CMap defineresource pop','end','end','');
   const unicode=c.register(c.flateStream(map.join('\n')));
   const font=c.register(c.obj({Type:'Font',Subtype:'Type0',BaseFont:fontName,Encoding:'Identity-H',
     DescendantFonts:[child],ToUnicode:unicode}));
   return {font,chars};
 }
 function addLines(out,page,lines,ref){
   if(!ref||!lines.length)return;
   const {width:w,height:h}=page.getSize();
   const ops=['q','BT','/CKLayer 1 Tf','3 Tr'];
   for(const l of lines){
     if(!l.text)continue;
     let codes='',width=0;
     for(const ch of l.text){codes+=hex(ref.chars.get(ch));width+=textWidth(ch)/1000;}
     const b=l.box;
     const sx=w*b.w/width,sy=h*b.h,x=w*b.x,y=h*(1-b.y-.82*b.h);
     check([sx,sy,x,y].every(Number.isFinite)&&sx>0&&sy>0,'geometry');
     ops.push([sx,0,0,sy,x,y].map(fixed).join(' ')+' Tm','<'+codes+'> Tj');
   }
   ops.push('ET','Q','');
   page.node.setFontDictionary(PDFName.of('CKLayer'),ref.font);
   page.node.addContentStream(out.context.register(out.context.flateStream(ops.join('\n'))));
 }
 async function verify(blob,rows,signal,progress){
   const doc=await Reader.open(blob);
   try{
     check(doc.numPages===rows.length,'verify');
     for(let i=0;i<rows.length;i++){
       active(signal);progress('verify',i+1,rows.length);
       const src=normalize(rows[i].result.lines.map(l=>l.text).join(''));
       const found=normalize(await Reader.read(doc,i+1));
       // Allow PDF readers to reorder columns and split runs, but never
       // silently return a page with its entire intended text layer gone.
       check(!src.length||found.length>0,'verify');
     }
   }finally{await Reader.close(doc);}
 }
 async function pdf(pages,signal,progress){
   const rows=pages.filter(r=>r.result);
   check(rows.length,'none');active(signal);
   const out=await PDFDocument.create();
   out.setTitle('CampusKit | Scan Finder');out.setCreator('CampusKit');
   const font=layer(rows,out);
   let size=0;
   for(let i=0;i<rows.length;i++){
     active(signal);progress('draw',i+1,rows.length);
     const r=rows[i];
     const {canvas,unit}=await ScanFiles.show(r,r.settings,signal);
     try{
       const {width,height}=canvas;
       check(width===r.result.width&&height===r.result.height,'geometry');
       const k=Math.min(unit,14400/Math.max(width,height));
       const page=out.addPage([width*k,height*k]);
       const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.935));
       check(blob?.type==='image/jpeg','image');size+=blob.size;
       check(size<=120*1024*1024,'sizeOut');
       const pic=await out.embedJpg(await blob.arrayBuffer());
       page.drawImage(pic,{x:0,y:0,width:width*k,height:height*k});
       addLines(out,page,r.result.lines,font);
     }finally{free(canvas);}
   }
   active(signal);progress('save',0,0);
   const data=await out.save({objectsPerTick:40,addDefaultPage:false});
   check(data.byteLength<=135*1024*1024,'sizeOut');
   const blob=new Blob([data],{type:'application/pdf'});
   active(signal);await verify(blob,rows,signal,progress);active(signal);
   return blob;
 }
 return {title,text,pdf};
})();
