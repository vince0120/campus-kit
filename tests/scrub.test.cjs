'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {parse,finishCanvas}=require('../docs/scrub/inspect');
const {filename}=require('../docs/scrub/render');
const {combine,segment,tagged,tiff}=require('../docs/scrub/demo');
const Binder=require('../docs/bind/engine');
const bytes=s=>new TextEncoder().encode(s);
const short=(n,le=false)=>{
 const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n,le);return a;
};
// Structural fixtures only. Real encoded images are exercised by the browser test.
const frame=segment(0xc0,[8,0,90,0,160,3]);
const scan=combine(segment(0xda,[1,2]),[17,255,0,18,255,212,2]);
const jpeg=(...parts)=>combine([255,216],frame,...parts,scan,[255,217]);
const png=(...chunks)=>combine([137,80,78,71,13,10,26,10],chunk('IHDR',combine(short(100),short(90),[8,2,0,0,0])),
 ...chunks,chunk('IDAT',[1]),chunk('IEND',[]));
function chunk(t,data){return combine(short(data.length),bytes(t),data,[0,0,0,0]);}
const riff=(t,data)=>combine(bytes(t),short(data.length,true),data,data.length%2?[0]:[]);
function webp(...chunks){
 const inner=combine(bytes('WEBP'),...chunks);
 return combine(bytes('RIFF'),short(inner.length,true),inner);
}
test('Both TIFF orders, all eight orientations and a nonzero view offset',()=>{
 for(const le of [true,false])for(let o=1;o<=8;o++){
   const source=tagged(jpeg(),o,le);
   const wrapped=combine([5,4,3],source,[7,8]).subarray(3,3+source.length);
   const data=parse(wrapped);
   assert.deepEqual(data.fields,['gps','device','time','comment','exif']);
   assert.equal(data.orientation,o);assert.equal(data.width,160);assert.equal(data.height,90);
   assert.equal(JSON.stringify(data).includes('DEMO'),false);
   assert.equal(data.drop.length,2);
 }
});
test('Nested camera identifiers, thumbnails and bounded corrupt directories',()=>{
 const t=tiff(),v=new DataView(t.buffer);
 v.setUint16(46,0x8769,true);v.setUint16(66,0xa430,true);v.setUint32(58,150,true);
 assert.ok(parse(png(chunk('eXIf',t))).fields.includes('owner'));
 assert.ok(parse(png(chunk('eXIf',t))).fields.includes('thumb'));
 v.setUint32(54,8,true);
 assert.ok(parse(png(chunk('eXIf',t))).fields.includes('unknown'));
 v.setUint16(8,65000,true);
 assert.ok(parse(png(chunk('eXIf',t))).fields.includes('unknown'));
 assert.ok(parse(png(chunk('eXIf',[1,2]))).fields.includes('unknown'));
});
test('After re-encoding, strip APP, comments between scans and post-image data',()=>{
 const xmp=segment(0xe1,bytes('http://ns.adobe.com/xap/1.0/\0'));
 const app2=segment(0xe2,bytes('ICC_PROFILE\0'));
 const jfxx=segment(0xe0,bytes('JFXX\0'));
 const source=combine(jpeg(scan,xmp,app2,jfxx,segment(0xed,[45]),segment(0xef,[0]),segment(0xfe,[7])),bytes('SECRET'));
 const data=parse(source);
 assert.deepEqual(data.fields,['comment','thumb','xmp','iptc','profile','extra','tail']);
 assert.equal(data.tail,6);
 const finished=finishCanvas(source,'JPEG',160,90);
 assert.deepEqual(finished.output,jpeg(scan));
 assert.deepEqual(finished.info.fields,[]);
 assert.throws(()=>finishCanvas(source,'PNG',160,90));
 assert.throws(()=>finishCanvas(source,'JPEG',90,160));
 assert.throws(()=>finishCanvas(jpeg(segment(0xf0,[4])),'JPEG',160,90),/未识别/);
});
test('PNG optional chunks, appended payloads, text, time, Exif and animation rejection',()=>{
 const source=combine(png(...['tEXt','iTXt','zTXt','tIME','iCCP','abCD','pHYs'].map(s=>chunk(s,[1,2,3])),chunk('eXIf',tiff())),[8,7,6]);
 assert.deepEqual(parse(source).fields,['gps','device','time','exif','text','profile','extra','tail']);
 assert.deepEqual(finishCanvas(source,'PNG',100,90).output,png());
 for(const k of ['acTL','fcTL','fdAT'])assert.throws(()=>parse(png(chunk(k,[]))),/动图/);
 assert.throws(()=>parse(png(chunk('ABCD',[]))),/扩展/);
});
test('WebP VP8, VP8L, extended metadata, padding and animations',()=>{
 const p=riff('VP8 ',[0,0,0,157,1,42,160,0,90,0]);
 const l=riff('VP8L',combine([47],short(159+(89<<14),true)));
 const x=riff('VP8X',[12,0,0,0,159,0,0,89,0,0]);
 for(const c of [p,l]){
   const data=parse(webp(x,c,riff('EXIF',tiff()),riff('XMP ',[3]),riff('ICCP',[1])));
   assert.equal(data.width,160);assert.equal(data.height,90);assert.equal(data.format,'WebP');
   assert.deepEqual(data.fields,['gps','device','time','exif','xmp','profile']);
   assert.throws(()=>parse(webp(c,c)));
   assert.throws(()=>parse(webp(riff('ANIM',[1]),c)),/动图/);
   assert.throws(()=>parse(webp(riff('VP8X',[2,0,0,0,159,0,0,89,0,0]),c)),/动图/);
   assert.throws(()=>parse(webp(riff('VP8X',[0,0,0,0,255,0,0,89,0,0]),c)));
 }
});
test('Truncation and overlarge dimensions fail before normal decoding',()=>{
 const a=png();new DataView(a.buffer).setUint32(16,100000);
 assert.throws(()=>parse(a),/像素/);
 const bad=jpeg();bad[4]=255;
 assert.throws(()=>parse(bad));
 for(const data of [jpeg(),png(),webp(riff('VP8L',combine([47],short(3+(3<<14),true))))]){
   for(let i=0;i<data.length;i++)assert.throws(()=>parse(data.subarray(0,i)));
 }
 assert.throws(()=>parse(bytes('not a photo input')));
});
test('Output numbering ignores incoming names and rotated masks stay inside the expected image',()=>{
 assert.equal(filename(1,'JPEG'),'CampusKit-001.jpg');
 assert.equal(filename(24,'PNG'),'CampusKit-024.png');
 const s=Binder.start();
 s.masks.push(Binder.box(.5,.1,.6,.25));
 s.crop=Binder.box(.1,.1,.9,.95);
 const out=Binder.geometry(1000,800,Binder.turn(s),2500);
 assert.deepEqual([out.outW,out.outH],[680,800]);
 const [x,y,w,h]=out.masks[0];
 assert.ok(x<=560&&x+w>=680&&y<=400&&y+h>=500);
});
