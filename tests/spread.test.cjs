'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('../docs/spread/split.js');
const sample=(mode='both',opts={})=>({w:800,h:560,cut:.53,turn:0,mode,...opts});
const raster=(w,h,c=250)=>{
 const lum=new Uint8Array(w*h).fill(c);
 return {rect:(x,y,a,b,k)=>{for(let i=y;i<y+b;i++)lum.fill(k,i*w+x,i*w+x+a);},analyze:()=>S.analyze(lum,w,h)};
};
test('both white orientations are flagged, with a separate single-page default',()=>{
 assert.deepEqual(Array.from(S.gray([255,255,255,255,0,0,0,255],2,1)),[255,0]);
 for(const [w,h] of [[400,800],[800,450]]){
   const scan=raster(w,h);assert.equal(scan.analyze().kind,'blank');assert.ok(scan.analyze().pending);
 }
 const portrait=raster(410,600);
 portrait.rect(30,30,250,12,36);
 assert.deepEqual(portrait.analyze(),{mode:'whole',cut:.5,kind:'portrait',pending:false});
 assert.equal(raster(800,580,24).analyze().kind,'dark');
 assert.throws(()=>S.analyze(new Uint8Array(55),5,11),{code:'dimensions'});
});
test('off-center bindings, white gutters and a one-sided scan',()=>{
 for(const x of [338,400,443,490]){
   const scan=raster(800,545);
   for(let y=70;y<480;y+=19){
     scan.rect(44,y,x-86,4,66);
     scan.rect(x+42,y,800-x-86,4,56);
   }
   const gap=scan.analyze();assert.equal(gap.kind,'gap');assert.ok(Math.abs(gap.cut*800-x)<2);
   scan.rect(x-3,0,6,545,34);
   const shade=scan.analyze();assert.equal(shade.kind,'binding');assert.ok(Math.abs(shade.cut*800-x)<2);
 }
 const half=raster(800,510);
 for(let y=60;y<450;y+=19)half.rect(50,y,287,4,73);
 half.rect(410,0,8,510,44);
 assert.equal(half.analyze().mode,'whole');assert.ok(half.analyze().pending);
});
test('dark board with inset book needs a continuous crease, suggested frame is opt-in',()=>{
 const s=raster(800,560,18);s.rect(90,130,652,358,209);
 assert.equal(s.analyze().kind,'backdrop');
 s.rect(412,130,5,358,78);
 const p=s.analyze();assert.equal(p.kind,'book');
 assert.ok(Math.abs(p.cut*800-414)<3);assert.ok(p.frame[1]>.1);
 assert.deepEqual(S.crop(p),[0,0,1,1]);
});
test('right-to-left flips pairs, never source order, even between skipped sheets',()=>{
 const rows=['whole','both','skip','left','right','both'].map(mode=>sample(mode));
 const out=S.pages(rows,true);
 assert.deepEqual(out.map(p=>p.source),[0,1,1,3,4,5,5]);
 assert.deepEqual(out.map(p=>p.side),['whole','right','left','left','right','right','left']);
 assert.deepEqual(out.map(p=>p.n),[1,2,3,4,5,6,7]);
 assert.equal(S.pages([sample('skip')]).length,0);
 const csv=S.csv(out);assert.ok(csv.startsWith('\ufeffoutput,source,part,turn_clockwise,'));
 assert.equal(csv.split('\r\n')[2],'2,2,right,0,424,0,376,560');
});
test('cuts touch exactly and together cover the cropped area across dimensions and rotations',()=>{
 let seed=92153;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<2000;i++){
   const w=240+1700*rng(),h=240+1700*rng();
   const b=[.1*rng(),.3*rng(),1-.1*rng(),1-.3*rng()];
   const p=sample('both',{w,h,box:b,turn:(i%4)*90,cut:.15+.7*rng()});
   const [l,r]=S.pages([p]);assert.equal(l.turn,p.turn);
   assert.equal(r.height,l.height);assert.equal(l.top,b[1]*h);
   assert.ok(Math.abs(l.left+l.width-r.left)<1e-7);
   assert.ok(Math.abs((l.width+r.width)*l.height-w*h*(b[2]-b[0])*(b[3]-b[1]))<1e-6);
   assert.equal(S.pages([p],true)[0].left,r.left);
 }
});
test('bad geometric input must never silently produce negative or tiny panels',()=>{
 for(const options of [{cut:NaN},{cut:.9},{turn:45},{box:[.22,0,.8,1],cut:.25},
    {box:[0,0,1,.17]},{box:[.1,0,1.2,1]},{box:[0,0,,1]},{w:0},{h:Infinity},{mode:'broken'}])
   assert.throws(()=>S.pages([sample('both',options)]));
 assert.doesNotThrow(()=>S.pages([sample('whole',{box:[.7,.1,1,.52]})]));
 assert.doesNotThrow(()=>S.pages([sample('both',{box:[.66,0,.84,.18],cut:.7})]));
});
test('source range deduplicates and accepts Chinese separators but rejects omissions and overflow',()=>{
 assert.deepEqual(S.range(' 8、2–4， 3-5, 1 ',8),[0,1,2,3,4,7]);
 for(const bad of ['','3,,4','11','8-4','-2',' 1, ','1.5','0-4','1..3','5 , 2-3-4','1,'.repeat(1300)+'2'])
   assert.throws(()=>S.range(bad,10),{code:'range'});
});
