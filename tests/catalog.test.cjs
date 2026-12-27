const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const text=f=>fs.readFileSync(path.join(root,f),'utf8');
const tools=fs.readdirSync(path.join(root,'docs')).filter(x=>fs.existsSync(path.join(root,'docs',x,'index.html')));
test('every published app has working guide, English listing, screenshot, offline link and tests',()=>{
 const readme=text('README.md'),english=text('README.en.md'),home=text('docs/index.html');
 for(const slug of tools){
   const site='https://vince0120.github.io/campus-kit/'+slug+'/';
   assert.ok(readme.includes(site)&&english.includes(site)&&home.includes('href="'+slug+'/"'),slug+' site');
   const guide='guides/'+slug+'.md';
   assert.ok(readme.includes(']('+guide+')')&&text(guide).includes('../research/'+slug+'.png'),slug+' guide');
   assert.ok(readme.includes('/releases/latest/download/CampusKit-'+slug+'.html'),slug+' release');
   for(const file of ['research/'+slug+'.png','tests/'+slug+'.test.cjs','tests/'+slug+'.browser.cjs']){
     assert.ok(fs.statSync(path.join(root,file)).size>0,file);
   }
 }
});
test('internal documentation links resolve and share preview matches its declared dimensions',()=>{
 const files=['README.md','README.en.md','research/README.md',...tools.map(s=>'guides/'+s+'.md')];
 for(const f of files)for(const [,url] of text(f).matchAll(/\]\(([^)]+)\)/g)){
   if(url.includes('://')||url.startsWith('#'))continue;
   assert.ok(fs.existsSync(path.resolve(root,path.dirname(f),url.split('#')[0])),f+' → '+url);
 }
 const bytes=fs.readFileSync(path.join(root,'docs/preview.png'));
 assert.ok(bytes.length<1000000);assert.equal(bytes.readUInt32BE(16),1280);assert.equal(bytes.readUInt32BE(20),640);
 assert.match(text('docs/index.html'),/property="og:image" content="https:\/\/vince0120.github.io\/campus-kit\/preview.png"/);
});
