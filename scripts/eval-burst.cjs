'use strict';
// Run with the path to an installed scikit-image data folder. Inputs are
// read-only. Evaluation variants exist in browser memory for this run only.
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path');
const list=['brick.png','camera.png','chelsea.png','coffee.png','coins.png','grass.png','gravel.png','horse.png',
 'hubble_deep_field.jpg','moon.png','motorcycle_left.png','motorcycle_right.png','page.png','rocket.jpg','text.png'];
(async()=>{
 if(!process.argv[2])throw Error('Pass the scikit-image data folder path.');
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage();
   await p.context().setOffline(true);
   for(const s of ['bind/engine','collect/zip','scrub/inspect','scrub/render','burst/group','burst/detail','burst/choices','burst/files'])
     await p.addScriptTag({path:'docs/'+s+'.js'});
   const data=[];
   for(const name of list)data.push((await fs.readFile(path.resolve(process.argv[2],name))).toString('base64'));
   const out=await p.evaluate(async data=>{
     const files=[],noop=async()=>{},G=BurstGroup,F=BurstFiles;
     const offsets=[[0,0],[0,0],[23,-11],[-17,18],[40,21]];
     const W=1276,H=960;
     for(const [k,src] of data.entries()){
       const raw=await createImageBitmap(new Blob([Uint8Array.from(atob(src),t=>t.charCodeAt(0))]));
       const scale=Math.max((W+126)/raw.width,(H+126)/raw.height);
       for(const [j,[dx,dy]] of offsets.entries()){
         const c=F.canvas(W,H),ctx=c.getContext('2d',{alpha:false,willReadFrequently:true});
         ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
         if(j===3)ctx.filter='blur(1.7px) brightness(1.08)';
         if(j===4)ctx.filter='brightness(.89) saturate(.85)';
         ctx.drawImage(raw,Math.round((W-raw.width*scale)/2)+dx,Math.round((H-raw.height*scale)/2)+dy,
           Math.round(raw.width*scale),Math.round(raw.height*scale));
         files.push(new File([await F.jpeg(c,j===1?.41:.93)],k+'-'+j+'.jpg',{type:'image/jpeg'}));
         c.width=c.height=1;
       }
       raw.close();
     }
     const items=await F.load(files,noop);
     const matrix=await G.matrix(items);
     const threshold=[.78,.83,.91].map(value=>{
       const groups=G.groups(matrix,value),mistakes=new Set();
       let hit=0,fp=0;
       for(const g of groups)for(const i of g)for(const j of g){
         if(i>=j)continue;
         const a=Math.floor(i/offsets.length),b=Math.floor(j/offsets.length);
         if(a===b)hit++;
         else{fp++;mistakes.add(a+'/'+b);}
       }
       return {value,count:groups.length,hit,fp,mistakes:[...mistakes]};
     });
     const errors=[],reject={};
     for(let i=0;i<items.length;i+=offsets.length){
       const left=await F.bitmap(items[i]);
       for(let j=1;j<offsets.length;j++){
         const right=await F.bitmap(items[i+j]);
         const [dx,dy]=offsets[j];
         for(const [x,y] of [[.5,.5],[.35,.33],[.62,.67],[.66,.36],[.31,.6]]){
           const guess=matrix[i][i+j];
           const result=BurstDetail.align(left,right,{x,y},{x:x+guess.dx,y:y+guess.dy});
           if(!result.ok){reject[result.why]=(reject[result.why]||0)+1;continue;}
           const err=Math.hypot((result.target.x-x)*W-dx,(result.target.y-y)*H-dy);
           errors.push({source:i/offsets.length,j,x,y,err});
         }
         right.close();
       }
       left.close();
     }
     errors.sort((a,b)=>a.err-b.err);
     const bad=errors.filter(e=>e.err>2);
     return {threshold,accepted:errors.length,reject,within2:errors.length-bad.length,
       median:errors[Math.floor(errors.length*.5)]?.err,p95:errors[Math.floor(errors.length*.95)]?.err,max:errors.at(-1)?.err,
       large:bad.slice(-6)};
   },data);
   console.log(JSON.stringify({browser:b.version(),sources:list.length,...out},null,2));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
