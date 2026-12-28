'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const R=require('../docs/mask/recall.js');
const id='10'.repeat(32),yellow='#ffdf01',teal='#5fb194';
const mark=(box,color=null,page=1)=>({page,color,boxes:[box]});
const view={width:400,height:240,transform:[1,0,0,-1,-30,280]};
function highlight(values){
 return {subtype:'Highlight',color:new Uint8ClampedArray([255,223,1]),quadPoints:new Float32Array(values),
   annotationFlags:4,opacity:.5,contentsObj:{str:'Do not keep'},url:'https://private.invalid/',id:'id'};
}
const close=(a1,b)=>a1.forEach((v,i)=>a.ok(Math.abs(v-b[i])<1e-8,v+' !~= '+b[i]));
test('PDF highlights honor crop origins, display rotation, multi-line grouping and inert text',()=>{
 const obj=highlight([38,256,230,256,38,232,230,232,42,160,150,160,42,136,150,136]);
 const high=R.fromAnnotation(obj,view,3);
 a.deepEqual(high,{page:3,color:yellow,boxes:[[.02,.1,.5,.2],[.03,.5,.3,.6]]});
 for(const [transform,box] of [
   [[0,1,1,0,-40,-30],[.8,.02,.9,.5]],
   [[-1,0,0,1,430,-40],[.5,.8,.98,.9]],
   [[0,-1,-1,0,280,430],[.1,.5,.2,.98]]
 ]){
   const size=transform[0]===0?{width:240,height:400}:view;
   a.deepEqual(R.fromAnnotation(obj,{...size,transform},1).boxes[0],box);
 }
 const warped=[42,232,230,256,38,253,220,240];
 a.deepEqual(R.fromQuad(warped,view),[.02,.1,.5,.2]);
 a.deepEqual(R.fromQuad([8,320,240,320,8,100,240,100],view),[0,0,.525,.75]);
});
test('Do not guess note rectangles, masked-out annotations or unusable coordinates',()=>{
 const item=highlight([38,256,230,256,38,232,230,232]);
 for(const extra of [{subtype:'Link'},{subtype:'Underline'},{subtype:'Text'},{annotationFlags:2},{annotationFlags:32},
  {opacity:0},{quadPoints:null,rect:[45,115,173,200]},{quadPoints:[1,2,3]},{quadPoints:Array(8).fill(0)},
  {quadPoints:[100,10,105,10,105,20,100,20]},{quadPoints:[NaN,5,3,6,8,9,4,5]}])
   a.equal(R.fromAnnotation({...item,...extra},view,1),null);
 a.throws(()=>R.fromAnnotation({...item,quadPoints:new Float32Array(2401*8)},view,1),/limit/);
});
test('One occlusion per connected group, never the bounding box across lines or pages',()=>{
 const m={page:2,color:yellow,boxes:[[.1,.1,.3,.2],[.2,.7,.4,.8]]};
 const input=[m,mark([.15,.3,.22,.4],teal,2),mark([.35,.7,.43,.8],null,2),
   mark([.422,.7,.7,.75],yellow,2),mark([.15,.1,.3,.2],null,1),mark([.3,.1,.5,.2],null,2)];
 const cards=R.plan(input,[],0);
 a.deepEqual(cards.map(c=>[c.page,c.number,c.ids]),[[1,1,[4]],[2,2,[0,2,3]],[2,3,[5]],[2,4,[1]]]);
 a.equal(cards[1].boxes.length,4);
 a.equal(R.plan(input,[],5).length,3);
 a.deepEqual(R.plan(input,[yellow],0).flatMap(c=>c.ids).sort(),[1,2,4,5]);
 a.equal(R.plan(input,[teal],0).some(c=>c.ids.includes(1)),false);
});
test('Grouped masks agree with direct graph traversal for 600 generated layouts',()=>{
 let seed=117;
 const rand=()=>(seed=(1664525*seed+1013904223)>>>0)/2**32;
 for(let rep=0;rep<600;rep++){
   const rect=()=>{const x=.81*rand(),y=.8*rand();return [x,y,x+.18*rand()+.002,y+.19*rand()+.002];};
   const list=Array.from({length:3+Math.floor(35*rand())},()=>({
     page:1+Math.floor(rand()*3),color:rand()<.5?yellow:null,
     boxes:Array.from({length:1+Math.floor(3*rand())},rect)
   }));
   const skip=rep%4===0?[yellow]:[],margin=(rep%6)*5;
   const rest=new Set(list.map((_,i)=>i).filter(i=>!skip.includes(list[i].color)));
   const groups=[];
   while(rest.size){
     const id=rest.values().next().value,queue=[id];rest.delete(id);
     for(const i of queue)for(const j of rest){
       if(list[i].page!==list[j].page)continue;
       if(list[i].boxes.some(x=>list[j].boxes.some(y=>{
         const p=R.expand(x,margin),q=R.expand(y,margin);
         return Math.min(p[2],q[2])>Math.max(p[0],q[0])&&Math.min(p[3],q[3])>Math.max(p[1],q[1]);
       }))){queue.push(j);rest.delete(j);}
     }
     groups.push(queue.sort((a,b)=>a-b).join(','));
   }
   a.deepEqual(R.plan(list,skip,margin).map(c=>c.ids.join(',')).sort(),groups.sort());
 }
});
test('Pixel rounding covers the full mark and move / resize stay inside the sheet',()=>{
 close(R.move([.1,.3,.6,.8],.9,-.7),[.5,0,1,.5]);
 close(R.resize([.1,.3,.6,.8],'nw',.91,-.6,.05),[.55,0,.6,.8]);
 close(R.resize([.1,.3,.6,.8],'se',3,-.75,.07,.03),[.1,.3,1,.33]);
 for(let i=0;i<997;i++){
   const b=R.expand([i/1000,i/1200,i/1000+.002,i/1200+.023],i%26);
   const [x,y,w,h]=R.pixelRect(b,1379,523);
   a.ok(x>=0&&x+w<=1379&&y>=0&&y+h<=523&&w>0&&h>0);
   a.ok(x<=b[0]*1379&&x+w>=b[2]*1379&&y<=b[1]*523&&y+h>=b[3]*523);
 }
});
test('Saving and loading keep geometry only, bind the exact document and reject invalid input',()=>{
 const m={...mark([.1,.15,.9,.25],teal),name:'campus-notes.pdf',text:'Do not keep'};
 const state={marks:[m],skip:[teal],margin:10,score:77,source:'fake'};
 const encoded=R.encode(state,id,2);
 a.doesNotMatch(encoded,/pdf|name|text|score|fake|Do not keep/);
 a.deepEqual(R.decode(encoded,id,2),{marks:[mark(m.boxes[0],teal)],skip:[teal],margin:10});
 a.throws(()=>R.decode(encoded,id.replace('1','2'),2),/source/);
 a.throws(()=>R.decode(encoded,id,3),/source/);
 for(const change of [{version:2},{marks:[{...m,page:0}]},{marks:[{...m,page:3}]},
  {marks:[{...m,color:'"><img>'}]},{marks:[{...m,boxes:[]}]},{margin:3},{margin:26},{skip:[yellow]},
  {marks:[mark([.4,.2,.1,.8])]},{marks:[mark([-.3,0,.7,.5])]},{marks:[mark([0,0,1,1.2])]},
  {marks:[mark([0,0,0,0])]},{marks:Array(601).fill(m)},{marks:[{...m,boxes:Array(2401).fill(m.boxes[0])}]}])
    a.throws(()=>R.decode(JSON.stringify({...JSON.parse(encoded),...change}),id,2));
 a.throws(()=>R.decode('X'.repeat(R.LIMITS.map+1),id,2),/format/);
 a.throws(()=>R.decode('[',id,2),/format/);
});
test('Self-grading needs a reveal and retries keep the original IDs',()=>{
 const cards=R.plan([mark([0,0,.3,.3]),mark([.6,.6,.8,.8]),mark([.3,.4,.6,.5])]);
 let q=R.queue(cards,true,()=>0);
 a.deepEqual(q.order.map(m=>m.number),[2,3,1]);
 a.throws(()=>R.grade(q,true));
 for(const ok of [false,true,false]){
   q=R.grade({...q,shown:true},ok);
   a.ok(!q.shown);a.throws(()=>R.grade(q,false));
 }
 a.deepEqual(R.queue(q.missed).order.map(c=>c.number),[2,1]);
 a.throws(()=>R.grade({...q,shown:true},true));
 a.deepEqual(cards.map(c=>c.number),[1,2,3]);
});
