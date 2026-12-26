// Bundle each tool as one self-contained HTML file without a build dependency.
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..','docs');
const out=path.resolve(__dirname,'..','dist');
fs.mkdirSync(out,{recursive:true});
for(const entry of fs.readdirSync(root,{withFileTypes:true})) {
 if(!entry.isDirectory())continue;
 const file=path.join(root,entry.name,'index.html');
 if(!fs.existsSync(file))continue;
 const read=s=>fs.readFileSync(path.resolve(path.dirname(file),s),'utf8').replace(/\r\n/g,'\n');
 const html=read('index.html').replace('<html ','<html data-offline ')
  .replace(/<link rel="icon" href="([^"]+)">/,(_,f)=>'<link rel="icon" href="data:image/svg+xml;base64,'+Buffer.from(read(f)).toString('base64')+'">')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>'<style>\n'+read(f)+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>'<script>\n'+read(f).replace(/<\/script/gi,'<\\/script')+'\n</script>');
 const fn='CampusKit-'+entry.name+'.html';
 fs.writeFileSync(path.join(out,fn),html);
 console.log(fn,Buffer.byteLength(html),'bytes');
}
