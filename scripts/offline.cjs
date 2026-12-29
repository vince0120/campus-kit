// Bundle individual tools and the local directory from a fixed list of project files.
const fs=require('node:fs'),path=require('node:path');
const {archive}=require('../docs/collect/zip.js');
const root=path.resolve(__dirname,'..','docs');
const out=path.resolve(__dirname,'..','dist');
const utf8=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
function standalone(file){
 const read=s=>utf8(path.resolve(path.dirname(file),s));
 let source=read(path.basename(file));
 // Online examples have an exact view cache. Offline, both samples and
 // user PDFs go straight through the fully embedded local parser.
 if(path.basename(path.dirname(file))==='flow'){
   const cached='<script src="demo-view.js"></script>';
   if(!source.includes(cached))throw Error('Missing flow sample cache');
   source=source.replace(cached,'<script src="../folio/vendor/pdfjs.js"></script>');
 }
 return source.replace('<html ','<html data-offline ')
  .replace(/<link rel="icon" href="([^"]+)">/,(_,f)=>'<link rel="icon" href="data:image/svg+xml;base64,'+Buffer.from(read(f)).toString('base64')+'">')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>'<style>\n'+read(f)+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>'<script>\n'+read(f).replace(/<\/script/gi,'<\\/script')+'\n</script>');
}
async function build(){
 fs.mkdirSync(out,{recursive:true});
 const packed=[];
 const add=(name,body)=>packed.push({name,file:new Blob([body])});
 const asPart=html=>html.replace('<html data-offline ','<html data-offline data-pack ');
 add('index.html',asPart(standalone(path.join(root,'index.html'))));
 // The tour is kept separate so the directory can open without loading
 // any of the examples. The archive stays flat and works under file://.
 const {files}=require('../docs/tour/examples.js');
 const assets=Object.fromEntries(files.map(name=>{
   if(!/^[a-z]+-(?:en-)?(?:[0-2]|thumb)\.webp$/.test(name))throw Error('Unknown tour file');
   return [name,'data:image/webp;base64,'+fs.readFileSync(path.join(root,'tour',name)).toString('base64')];
 }));
 const tour=standalone(path.join(root,'tour.html'));
 const placeholder='/* packed previews */null';
 if(!tour.includes(placeholder))throw Error('Preview list missing');
 add('tour.html',asPart(tour.replace(placeholder,()=>JSON.stringify(assets))));
 add('START-HERE.txt','CampusKit 课间工具箱\r\n\r\n请先解压整个文件夹，再打开 index.html。点左上角的 CampusKit 返回离线目录。\r\n'+
   '反馈、查看 GitHub 和打开分享的在线链接需要网络。请自行保存下载的个人记录。\r\n\r\n'+
   'Extract all files into one folder. Open index.html to start. Use the CampusKit link to return to the local directory.\r\n'+
   'Source and updates: https://github.com/vince0120/campus-kit\r\n');
 add('LICENSE.txt',utf8(path.resolve(root,'..','LICENSE')));
 add('PDFJS-NOTICES.txt',utf8(path.join(root,'folio','vendor','LICENSES.txt')));
 add('PDF-LIB-NOTICES.txt',utf8(path.join(root,'handout','vendor','LICENSES.txt')));
 add('QR-NOTICES.txt',utf8(path.join(root,'links','vendor','LICENSES.txt')));
 add('LEZER-NOTICES.txt',utf8(path.join(root,'notebook','vendor','LICENSES.txt')));
 add('OCR-NOTICES.txt',utf8(path.join(root,'ocr','vendor','LICENSES.txt')));
 add('SQLJS-NOTICES.txt',utf8(path.join(root,'stack','vendor','LICENSES.txt')));
 add('HIGHS-NOTICES.txt',utf8(path.join(root,'swap','vendor','LICENSES.txt')));
 add('POSTAL-MIME-NOTICES.txt',utf8(path.join(root,'apply','vendor','LICENSES.txt')));
 for(const slug of fs.readdirSync(root).sort()){
   const file=path.join(root,slug,'index.html');
   if(!fs.existsSync(file))continue;
   if(!/^[a-z][a-z0-9-]*$/.test(slug))throw Error('Invalid tool folder');
   const html=standalone(file);
   const fn='CampusKit-'+slug+'.html';
   fs.writeFileSync(path.join(out,fn),html);
   add(fn,asPart(html));
   console.log(fn,Buffer.byteLength(html),'bytes');
 }
 const bytes=Buffer.from(await (await archive(packed)).arrayBuffer());
 fs.writeFileSync(path.join(out,'CampusKit-offline.zip'),bytes);
 console.log('CampusKit-offline.zip',bytes.length,'bytes');
}
build().catch(err=>{console.error(err);process.exitCode=1;});
