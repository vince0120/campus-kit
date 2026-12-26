// npm install --no-save playwright && npx playwright install chromium
// Alternatively set CHANNEL=chrome to use an existing Chrome installation.
const {chromium}=require('playwright'), http=require('node:http'), path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..','docs');
const errors=[];
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',({'.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.html':'text/html'})[path.extname(file)]||'application/octet-stream');
 res.end(fs.readFileSync(file));
});
async function run(test){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try {
  const base='http://127.0.0.1:'+server.address().port+'/';
  const page=async (width=1280)=>{
   const p=await b.newPage({viewport:{width,height:840},hasTouch:width<600,timezoneId:'America/New_York'});
   p.setDefaultTimeout(5000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',req=>{
    if(!req.url().startsWith(base)&&!req.url().startsWith('file:')&&!req.url().startsWith('blob:')&&!req.url().startsWith('data:')) errors.push('Unexpected network '+req.url());
   });
   return p;
  };
  const offline=name=>pathToFileURL(path.resolve(root,'..','dist','CampusKit-'+name+'.html')).href;
  const fits=async p=>assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'Content overflow');
  await test({base,page,offline,fits});
  assert.deepEqual(errors,[]);
 } finally {await b.close();server.close();}
}
module.exports=run;
