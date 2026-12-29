'use strict';
// Build the same portable files on a development machine and in a browser.
// Every input is an existing UTF-8 project file. Never resolve an arbitrary URL.
const KitPack=(()=>{
 const fileName=s=>'CampusKit-'+s+'.html';
 const bytes=s=>new TextEncoder().encode(s);
 const count=s=>bytes(s).length;
 const safe=s=>typeof s==='string'&&/^(?:[a-z][a-z0-9-]*\/){0,2}[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(?:html|css|svg|js|txt)$/.test(s);
 const slug=s=>typeof s==='string'&&/^[a-z][a-z0-9-]*$/.test(s);
 const ensure=(v,k='format')=>{if(!v)throw Error(k);};
 function resolve(page,url){
   ensure(safe(page));
   const dirs=page.split('/').slice(0,-1);
   if(url.startsWith('../')){
     ensure(dirs.length);
     dirs.pop();url=url.slice(3);
   }
   const name=dirs.concat(url).join('/');
   ensure(safe(name));
   return name;
 }
 function standalone(page,read){
   // Omit the opt-in UI, its result signals and the narrow online CSP
   // exception. This path is shared by downloaded and browser-built kits.
   const get=s=>{
     const contents=read(resolve(page,s));
     if(!['../shared/common.js','shared/common.js','app.js'].includes(s))return contents;
     return contents.replaceAll("/* browser event */document.dispatchEvent(new Event('campuskit:output'));",'');
   };
   ensure(safe(page));
   let source=read(page)
     .replace(/<script src="(?:\.\.\/)?shared\/usage\.js" data-online defer><\/script>\r?\n/,'')
     .replace(/connect-src https:\/\/[a-z0-9.-]+\/api\/count;/,"connect-src 'none';");
   if(page==='duplex/index.html'||page==='backrow/index.html'){
     const marker='<!-- duplex libraries -->';
     ensure(source.includes(marker));
     source=source.replace(marker,'<script src="../folio/vendor/pdfjs.js"></script>\n<script src="../handout/vendor/pdf-lib.js"></script>');
   }
   if(page==='quote/index.html'){
     const marker='<!-- quote PDF library -->';
     ensure(source.includes(marker));
     source=source.replace(marker,'<script src="../folio/vendor/pdfjs.js"></script>');
   }
   if(page==='flow/index.html'){
     const cached='<script src="demo-view.js"></script>';
     ensure(source.includes(cached));
     source=source.replace(cached,'<script src="../folio/vendor/pdfjs.js"></script>');
   }
   ensure(source.includes('<html '));
   return source.replace('<html ','<html data-offline ')
     .replace(/<link rel="icon" href="([^"]+)">/,(_,f)=>'<link rel="icon" href="data:image/svg+xml;base64,'+
        btoa(String.fromCharCode(...bytes(get(f))))+'">')
     .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>'<style>\n'+get(f)+'\n</style>')
     .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>'<script>\n'+get(f).replace(/<\/script/gi,'<\\/script')+'\n</script>');
 }
 function asPart(html){
   ensure(html.includes('<html data-offline '));
   return html.replace('<html data-offline ','<html data-offline data-pack ');
 }
 function subset(html,list){
   ensure(list.length>0&&list.length<=8&&list.every(slug));
   ensure(html.includes('<html data-offline data-pack '));
   return html.replace('<html data-offline data-pack ','<html data-offline data-pack data-subset="'+list.join(',')+'" ');
 }
 function asset(name,entry){
   ensure(safe(name)&&Array.isArray(entry)&&Number.isSafeInteger(entry[0])&&entry[0]>0&&entry[0]<=24*1024*1024&&/^[a-f0-9]{64}$/.test(entry[1]));
   return {name,size:entry[0],hash:entry[1]};
 }
 function plan(book,list){
   ensure(book?.format===1&&Array.isArray(list)&&list.length>0&&list.length<=8&&new Set(list).size===list.length);
   const inputs=new Set(),sources=[],notices=new Map();
   for(const id of list){
     ensure(slug(id)&&Object.hasOwn(book.tools,id));
     const {files,packed}=book.tools[id];
     ensure(Array.isArray(files)&&files.includes(id+'/index.html')&&files.length<=64);
     sources.push({...asset(fileName(id),packed),id});
     for(const name of files){
       ensure(safe(name)&&Object.hasOwn(book.files,name));
       inputs.add(name);
       if(name.includes('/vendor/')){
         const prefix=name.split('/')[0];
         const notice=book.notices[prefix],path=prefix+'/vendor/LICENSES.txt';
         ensure(/^[A-Z0-9-]+-NOTICES\.txt$/.test(notice)&&Object.hasOwn(book.files,path));
         inputs.add(path);notices.set(notice,path);
       }
     }
   }
   ensure(typeof book.license==='string'&&book.license.length<=5000);
   const files=Array.from(inputs,name=>asset(name,book.files[name]));
   const extra=Array.from(notices,([name,path])=>({...asset(name,book.files[path]),path}));
   const total=files.reduce((s,f)=>s+f.size,0);
   ensure(total<128*1024*1024);
   return {list:list.slice(),sources,extra,files,total,license:book.license};
 }
 async function verify(data,file){
   const buf=typeof data==='string'?bytes(data):data;
   ensure(buf.byteLength===file.size,'version');
   const digest=await crypto.subtle.digest('SHA-256',buf);
   const hex=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
   ensure(hex===file.hash,'version');
 }
 function canceled(signal){if(signal?.aborted)throw Error('abort');}
 // Read only matching STORE entries in a full CampusKit release. Payloads
 // must match the file sizes and digests compiled into its local directory.
 async function extract(zip,recipe,progress,signal){
   ensure(zip?.size>=22&&zip.size<300*1024*1024,'zip');
   const wanted=new Map([...recipe.sources,...recipe.extra].map(x=>[x.name,x]));
   const found=new Map();
   let p=0;
   for(let i=0;i<2000&&p+30<=zip.size;i++){
     canceled(signal);
     const header=new DataView(await zip.slice(p,p+30).arrayBuffer());
     if(header.getUint32(0,true)===0x02014b50)break;
     ensure(header.getUint32(0,true)===0x04034b50&&header.getUint16(6,true)===0x800&&header.getUint16(8,true)===0,'zip');
     const size=header.getUint32(18,true),n=header.getUint16(26,true);
     ensure(size===header.getUint32(22,true)&&n>0&&n<=250&&header.getUint16(28,true)===0&&p+30+n+size<=zip.size,'zip');
     const name=await zip.slice(p+30,p+30+n).text();
     p+=30+n;
     const file=wanted.get(name);
     if(file){
       ensure(!found.has(name)&&file.size===size,'version');
       const buf=await zip.slice(p,p+size).arrayBuffer();
       await verify(buf,file);
       found.set(name,new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf));
       progress(found.size,wanted.size);
     }
     p+=size;
   }
   ensure(found.size===wanted.size,'zip');
   canceled(signal);
   return found;
 }
 async function assemble(recipe,map,progress,signal){
   const packed=new Map();
   const read=key=>{ensure(map.has(key),'version');return map.get(key);};
   for(const source of recipe.sources){
     canceled(signal);
     const html=asPart(standalone(source.id+'/index.html',read));
     await verify(html,source);packed.set(source.name,html);
     progress(packed.size,recipe.sources.length);
   }
   for(const file of recipe.extra){
     const text=read(file.path);await verify(text,file);packed.set(file.name,text);
   }
   canceled(signal);
   return packed;
 }
 // The zip writer uses STORE, ASCII names and a fixed 22-byte end record.
 function layout(recipe,index,start){
   const rows=[
     ['index.html',count(index)],['START-HERE.txt',count(start)],['LICENSE.txt',count(recipe.license)],
     ...recipe.sources.map(s=>[s.name,s.size+count('data-subset="'+recipe.list.join(',')+'" ')]),
     ...recipe.extra.map(s=>[s.name,s.size])
   ];
   return rows.reduce((n,[name,size])=>n+size+76+2*count(name),22);
 }
 async function bundle(recipe,map,index,start,archive,progress,signal){
   const entries=[];
   const add=(name,val)=>entries.push({name,file:new Blob([val])});
   add('index.html',index);add('START-HERE.txt',start);add('LICENSE.txt',recipe.license);
   for(const file of recipe.sources){
     ensure(map.has(file.name),'version');
     add(file.name,subset(map.get(file.name),recipe.list));
   }
   for(const file of recipe.extra){
     ensure(map.has(file.name),'version');add(file.name,map.get(file.name));
   }
   canceled(signal);
   const zip=await archive(entries,(i,n)=>{canceled(signal);progress(i,n);});
   ensure(zip.size===layout(recipe,index,start),'version');
   canceled(signal);
   return zip;
 }
 return {resolve,standalone,asPart,subset,plan,fileName,verify,extract,assemble,layout,bundle,count};
})();
if(typeof module!=='undefined')module.exports=KitPack;
