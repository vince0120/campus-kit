'use strict';
// Fixed variations of synthetic screens. Measure independent image overlap,
// weekday + period labels and the effect of one manually supplied anchor.
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
async function run(){
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage();
   await p.context().setOffline(true);
   await p.addScriptTag({path:path.resolve(__dirname,'../docs/grid/detect.js')});
   const results=await p.evaluate(async start=>{
     const G=GridDetector,totals={};
     // Vary day count, phone and desktop aspect ratio, palette, skipped
     // mornings, class length and view scale. Use the same 60 layouts for
     // all conditions. The fourth stress case combines blur from lossy
     // compression with a midday gap rather than isolating each change.
     async function one(seed,condition){
       let state=seed;
       const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
       for(let i=0;i<10;i++)rnd();
       const days=rnd()<.5?5:7,periods=rnd()<.5?10:12;
       const w=[416,732,1152][Math.floor(3*rnd())],h=Math.round(w*(.72+rnd()*1.35));
       const dx=w*.878/days,dy=h*.75/periods;
       const x0=w*.11,y0=h*.15,night=rnd()<.5,late=rnd()<.25;
       const source=Object.assign(document.createElement('canvas'),{width:w,height:h});
       const g=source.getContext('2d',{willReadFrequently:true});
       function paint(x,y,bw,bh,color,r=0){
         g.fillStyle=color;g.beginPath();g.roundRect(x,y,bw,bh,r);g.fill();
       }
       const gap=['break','both'].includes(condition)?dy*.84:0;
       paint(0,0,w,h,night?'#12202c':'#eef1f6');
       g.font='bold '+Math.round(w*.034)+'px sans-serif';g.fillStyle=night?'white':'#234054';
       g.fillText('WEEK 07',w*.05,h*.066);
       const ref=[];
       const ink=night?'#fbfcff':'#223744';
       const label=(s,x,y,c=ink)=>{
         g.font='600 '+Math.max(7,Math.round(Math.min(dx*.16,dy*.36)))+'px sans-serif';g.fillStyle=c;
         g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y,dx*.73);
       };
       for(let i=0;i<periods;i++)label(String(i+1),w*.05,y0+dy*(i+.5)+(i>=4?gap:0));
       for(let j=0;j<days;j++){
         label('M T W T F S S'.split(' ')[j],x0+dx*(j+.5),y0-h*.037);
         let i=late?2:0;
         while(i<periods){
           const length=Math.min(i<4?4-i:periods-i,[1,2,2,2,2,3][Math.floor(6*rnd())]);
           if(rnd()<.39){
             const gx=Math.max(2,Math.round(dx*.05)),gy=Math.min(Math.max(2,Math.round(dy*.065)),Math.floor(dy*.18));
             const x=Math.round(x0+dx*j+gx),y=Math.round(y0+dy*i+gy+(i>=4?gap:0)),bw=Math.round(dx-2*gx),bh=Math.round(dy*length-2*gy);
             const hue=Math.floor(rnd()*360),sat=45+Math.round(38*rnd());
             const shade=night?27+Math.round(13*rnd()):72+Math.round(15*rnd());
             paint(x,y,bw,bh,'hsl('+hue+' '+sat+'% '+shade+'%)',Math.min(bw*.15,bh*.15));
             label('Lab '+(j+1),x+bw/2,y+bh*.37);label('B 204',x+bw/2,y+bh*.69);
             ref.push({x:x/w,y:y/h,w:bw/w,h:bh/h,day:j+1,first:i+1,last:i+length});
           }
           i+=length;
         }
       }
       if(condition==='jpeg'||condition==='both'){
         const blob=await new Promise(res=>source.toBlob(res,'image/jpeg',.76));
         const decoded=await createImageBitmap(blob);
         g.drawImage(decoded,0,0);decoded.close();
       }
       const raw=g.getImageData(0,0,w,h).data;
       const list=G.boxes(raw,w,h);
       const pairs=[];
       for(const [i,a] of list.entries())for(const [j,b] of ref.entries()){
         const ov=G.overlap(a,b),iou=ov/(G.area(a)+G.area(b)-ov);
         if(iou>=.55)pairs.push({i,j,iou});
       }
       const seen=new Set(),used=new Set(),matches=[];
       for(const v of pairs.sort((a,b)=>b.iou-a.iou)){
         if(seen.has(v.i)||used.has(v.j))continue;
         seen.add(v.i);used.add(v.j);matches.push(v);
       }
       const count=scale=>matches.filter(({i,j})=>{
         const pos=G.locate(list[i],scale),b=ref[j];
         return pos.day===b.day&&pos.first===b.first&&pos.last===b.last;
       }).length;
       const base=matches.length?count(G.infer(list).scale):0;
       const scale=G.infer(list,raw,w,h)?.scale;
       const defaultCorrect=matches.length?count(scale):0;
       const anchor=matches.sort((a,b)=>a.i-b.i)[0],truth=anchor&&ref[anchor.j];
       const manual=anchor?count(G.calibrate(list,anchor.i,truth.day,truth.first,truth.last)):0;
       const fixed=anchor?count(G.calibrate(list,anchor.i,truth.day,truth.first,truth.last,scale)):0;
       const row={screens:1,labels:ref.length,proposed:list.length,matched:matches.length,
         foundRail:Number(!!scale?.rail),uniform:base,uniformAnchor:manual,exact:defaultCorrect,withOneAnchor:fixed,
         all:Number(defaultCorrect===ref.length&&list.length===ref.length)};
       const total=totals[condition]??={};
       for(const [k,n] of Object.entries(row))total[k]=(total[k]||0)+n;
       source.width=source.height=1;
     }
     for(let seed=start;seed<start+60;seed++)for(const condition of ['clean','jpeg','break','both'])await one(seed,condition);
     return totals;
   },process.argv.includes('--confirm')?73100:process.argv.includes('--held-out')?52000:12100);
   for(const [key,v] of Object.entries(results)){
     assert.equal(v.screens,60);assert.ok(v.matched<=v.labels&&v.matched<=v.proposed&&v.exact<=v.matched);
     console.log(key,JSON.stringify(v));
   }
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
