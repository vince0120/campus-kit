'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const Z=require('../docs/deck/package.js'),M=require('../docs/deck/media.js'),S=require('../docs/deck/summary.js'),demo=require('../docs/deck/demo.js');
const path='ppt/slides/slide1.xml',rp=Z.relsPath(path);
const sample={where:'local',suffix:'mp4',kind:'video',name:'turn-card.mp4',ref:'folder/turn-card.mp4',canFix:true};
test('OPC target resolution respects package roots and the owner part',()=>{
 a.equal(rp,'ppt/slides/_rels/slide1.xml.rels');
 a.equal(Z.relative(path,'../media/asset.mp4#time'),'ppt/media/asset.mp4');
 a.equal(Z.relative(path,'/ppt/theme/color.xml'),'ppt/theme/color.xml');
 for(const u of ['../../../a.png','//host/share','file:///C:/demo.png','../x\\demo.png','https://example.org/demo'])a.equal(Z.relative(path,u),null);
 const map=new Map([['ppt/media/测 试.jpg',1]]);
 a.equal(Z.lookup(map,path,'../media/%E6%B5%8B%20%E8%AF%95.jpg'),'ppt/media/测 试.jpg');
 for(const n of ['', '../page','C:/thing','files/.','foo//bar','x\u0000.doc'])a.equal(Z.valid(n),false);
});
test('local target names omit private directories, tokens and bidi controls',()=>{
 a.deepEqual(M.address('file:///D:\\lab\\My%20Result.MP4?secret=private#start'),{where:'local',name:'My Result.MP4',suffix:'mp4'});
 a.equal(M.address('\\\\host\\share\\live.wav').where,'local');
 a.equal(M.address('../assets/m\u202eovie.mp4').name,'movie.mp4');
 a.equal(M.address('folder%2Fprivate%2Fhello.png').name,'hello.png');
 a.equal(M.address('mailto:team@example.org').where,'other');
 for(const str of ['https://example.org/clip.mp4','//example.org/clip.mp4','http://example.org/clip.mp4'])a.deepEqual(M.address(str),{where:'web',name:'',suffix:''});
 a.equal(M.format({...sample,where:'web'}),null);
 a.equal(M.format({...sample,kind:'hyperlink'}),null);
});
test('only unique local file matches are suggested',()=>{
 const file=demo.clip(),b={...sample,key:'b'};
 a.equal(M.suggestions([sample,b],[file]).filter(m=>m.file===file).length,2);
 a.ok(M.suggestions([sample,{...b,ref:'other'}],[file]).every(m=>m.ambiguous&&!m.file));
 a.equal(M.suggestions([sample],[file,demo.clip()])[0].file,null);
 a.equal(M.suggestions([{...sample,canFix:false}],[file]).length,0);
 a.deepEqual(M.suggestions([sample],[{name:'turn card.mp4'}]),[]);
});
test('media gates check type, name, size and signatures',async()=>{
 const file=demo.clip();
 a.equal(await M.verify(sample,file),'video/mp4');
 for(const [ext,head] of [['png',[137,80,78,71,13,10,26,10]],['jpeg',[255,216,255]],['mp3',[73,68,51]],['wav',Buffer.from('RIFF....WAVE')],['m4a',Buffer.from('....ftyp')]]){
   const clip=new File([Uint8Array.from(head),new Uint8Array(12)],'test.'+(ext==='jpeg'?'jpg':ext));
   a.equal(await M.verify({...sample,suffix:ext,kind:M.formats[ext][0]},clip),M.formats[ext][1]);
 }
 for(const [f,code] of [[new File([file],'media.wav'),'extension'],[new File(['dummy contents'],'fake.mp4'),'signature'],[new File([],'empty.mp4'),'mediaSize'],[{size:160*Z.MiB+1},'mediaSize']]){
   await a.rejects(()=>M.verify(sample,f),{code});
 }
 a.equal(M.nextPath('mp4',new Set(['ppt/media/campus-1.mp4'])),'ppt/media/campus-2.mp4');
});
test('the original classroom deck is path-free and has two media IDs',async()=>{
 const z=await Z.open(demo.file());
 const targets=await z.text(rp);
 a.equal((targets.match(/Target="turn-card.mp4"/g)||[]).length,2);
 a.equal((await z.text('ppt/presentation.xml')).match(/<p:sldId /g).length,2);
 for(const file of z.entries.keys()){
   if(!/\.(xml|rels)$/.test(file))continue;
   a.doesNotMatch(await z.text(file),/file:\/|[A-Za-z]:\\|Users\\|<dc:creator|<cp:lastModifiedBy|@[\w-]+\.(com|edu|cn)/i);
 }
});
test('rebuild preserves every untouched payload and validates new bytes',async()=>{
 const old=await Z.open(demo.file()),clip=demo.clip();
 const changes=new Map([['ppt/media/extra.mp4',clip],[path,new Blob(['<test/>'])]]);
 const built=await old.rebuild(changes),copy=await Z.open(built);
 a.equal(copy.entries.size,old.entries.size+1);
 a.equal(await copy.text(path),'<test/>');
 a.deepEqual(await copy.read('ppt/media/extra.mp4'),await Z.bytes(clip));
 for(const [k,v] of old.entries){
   if(changes.has(k))continue;
   a.deepEqual(await old.read(k),await copy.read(k));
   a.equal(copy.entries.get(k).method,v.method);
 }
 const bytes=await Z.bytes(built);
 bytes[copy.entries.get(path).local+30+path.length]^=1;
 await a.rejects(async()=>(await Z.open(new Blob([bytes]))).read(path),{code:'crc'});
 await a.rejects(()=>old.rebuild(new Map([['../outside',clip]])),{code:'zip'});
 await a.rejects(()=>old.rebuild(new Map([['PPT/slides/slide1.xml',clip]])),{code:'zip'});
});
test('malformed or oversized archives fail before rebuilding',async()=>{
 await a.rejects(()=>Z.open({size:Z.MAX_FILE+1}),{code:'size'});
 const source=demo.file(),z=await Z.open(source);
 await a.rejects(()=>Z.open(source.slice(0,-1)),{code:'zip'});
 await a.rejects(()=>z.read(path,2),{code:'size'});
 await a.rejects(()=>z.read('no such file'),{code:'missing'});
 const bytes=await Z.bytes(source),v=new DataView(bytes.buffer),cd=v.getUint32(bytes.length-6,true);
 bytes[cd+8]|=1;
 await a.rejects(()=>Z.open(new Blob([bytes])),{code:'compression'});
});
test('the shared checklist contains fixed terms only, without source strings',()=>{
 const i={...sample,slide:1,target:'private drive',name:'private name'};
 const slides=[{num:1,title:'Private',notes:true,items:[i],hidden:true},{num:2,items:[]}];
 const r={items:[i],slides,other:[],families:new Map([['private font',[1]]]),layoutFonts:new Map(),fontParts:new Map()};
 for(const t of [(zh,en)=>zh,(zh,en)=>en]){
   const text=S.checklist(r,new Set([2]),t);
   a.doesNotMatch(text,/private|turn-card/i);
   a.match(text,/\[x\] .*2/);
   a.match(text,/Speaker notes|讲者备注/);
 }
 a.equal(S.ranges([1,2,2,3,5,7,8]),'1–3, 5, 7–8');
});
