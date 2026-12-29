// Bundle individual tools and the local directory from a fixed list of project files.
const fs=require('node:fs'),path=require('node:path');
const {archive}=require('../docs/collect/zip.js');
const root=path.resolve(__dirname,'..','docs');
const out=path.resolve(__dirname,'..','dist');
const utf8=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const {createHash}=require('node:crypto');
const KitPack=require('../docs/kit/pack');
const read=key=>utf8(path.join(root,key));
const label=s=>[Buffer.byteLength(s),createHash('sha256').update(s).digest('hex')];
const {asPart,standalone}=KitPack;
const notices={
  folio:'PDFJS-NOTICES.txt',handout:'PDF-LIB-NOTICES.txt',links:'QR-NOTICES.txt',
  notebook:'LEZER-NOTICES.txt',ocr:'OCR-NOTICES.txt',stack:'SQLJS-NOTICES.txt',
  swap:'HIGHS-NOTICES.txt',apply:'POSTAL-MIME-NOTICES.txt',copycheck:'SHA256-NOTICES.txt',
  shelf:'MARKDOWN-NOTICES.txt'
};
function catalog(){
 const book={format:1,license:utf8(path.resolve(root,'..','LICENSE')),notices,tools:{},files:{}};
 const apps=[];
 for(const slug of fs.readdirSync(root).sort()){
   const page=slug+'/index.html';
   if(!fs.existsSync(path.join(root,page)))continue;
   if(!/^[a-z][a-z0-9-]*$/.test(slug))throw Error('Invalid tool folder');
   const inputs=new Set();
   const html=standalone(page,name=>{
     const text=read(name);
     book.files[name]??=label(text);inputs.add(name);return text;
   });
   const packed=asPart(html);
   book.tools[slug]={files:[...inputs],packed:label(packed)};
   apps.push({name:KitPack.fileName(slug),html,packed});
 }
 for(const slug of Object.keys(notices)){
   const key=slug+'/vendor/LICENSES.txt';
   book.files[key]=label(read(key));
 }
 for(const slug of Object.keys(book.tools))KitPack.plan(book,[slug]);
 return {book,apps};
}
// Rebuild the tracked allowlist along with the release. Its entries include
// only the tools, and never the directory that contains the list itself.
function writeCatalog(book){
 const data=JSON.stringify(book,null,1)+'\n';
 const file=path.join(root,'kit','catalog.json');
 if(!fs.existsSync(file)||utf8(file)!==data)fs.writeFileSync(file,data);
}
async function build(){
 fs.mkdirSync(out,{recursive:true});
 const {book,apps}=catalog();
 writeCatalog(book);
 const packed=[];
 const add=(name,body)=>packed.push({name,file:new Blob([body])});
 const inject='/* local inventory */null';
 const builders=require('../docs/directory').packer.map(f=>'<script src="'+f+'"></script>').join('\n');
 const home=standalone('index.html',key=>key==='index.html'?
   read(key).replace('<!-- offline kit builder -->',builders):read(key));
 if(!home.includes(inject))throw Error('Local catalog slot missing');
 add('index.html',asPart(home.replace(inject,()=>JSON.stringify(book).replaceAll('<','\\u003c'))));
 // The tour is kept separate so the directory can open without loading
 // any of the examples. The archive stays flat and works under file://.
 const {files}=require('../docs/tour/examples.js');
 const assets=Object.fromEntries(files.map(name=>{
   if(!/^[a-z]+-(?:en-)?(?:[0-2]|thumb)\.webp$/.test(name))throw Error('Unknown tour file');
   return [name,'data:image/webp;base64,'+fs.readFileSync(path.join(root,'tour',name)).toString('base64')];
 }));
 const tour=standalone('tour.html',read);
 const placeholder='/* packed previews */null';
 if(!tour.includes(placeholder))throw Error('Preview list missing');
 add('tour.html',asPart(tour.replace(placeholder,()=>JSON.stringify(assets))));
 add('START-HERE.txt','CampusKit 课间工具箱\r\n\r\n请先解压整个文件夹，再打开 index.html。点左上角的 CampusKit 返回离线目录。\r\n'+
   '反馈、查看 GitHub 和打开分享的在线链接需要网络。请自行保存下载的个人记录。\r\n\r\n'+
   'Extract all files into one folder. Open index.html to start. Use the CampusKit link to return to the local directory.\r\n'+
   'Source and updates: https://github.com/vince0120/campus-kit\r\n');
 add('LICENSE.txt',book.license);
 for(const [id,name] of Object.entries(notices))add(name,read(id+'/vendor/LICENSES.txt'));
 for(const {name,html,packed} of apps){
   fs.writeFileSync(path.join(out,name),html);
   add(name,packed);
   console.log(name,Buffer.byteLength(html),'bytes');
 }
 const bytes=Buffer.from(await (await archive(packed)).arrayBuffer());
 fs.writeFileSync(path.join(out,'CampusKit-offline.zip'),bytes);
 console.log('CampusKit-offline.zip',bytes.length,'bytes');
}
module.exports={catalog};
if(require.main===module)build().catch(err=>{console.error(err);process.exitCode=1;});
