'use strict';
const PosterPDF=(()=>{
 const P=typeof module==='undefined'?PDFLib:require('../handout/vendor/pdf-lib.js');
 const L=typeof module==='undefined'?PosterLayout:require('./layout.js');
 const {PDFDocument,StandardFonts,PDFName,rgb}=P,{MM}=L;
 const ink=rgb(.10,.18,.21),line=rgb(.35,.40,.42),green=rgb(.04,.39,.30),blue=rgb(.12,.31,.54);
 const check=(ok,key)=>{if(!ok)throw Error(key);};
 const fixed=x=>Number(x.toFixed(3)).toString();
 const at=(page,top)=>page.getHeight()-top*MM;
 const draw=(page,x,y,x2,y2,color=ink,thickness=.4)=>{
   page.drawLine({start:{x:x*MM,y:at(page,y)},end:{x:x2*MM,y:at(page,y2)},thickness,color});
 };
 function text(page,font,str,x,y,max=120,size=8,center=false,color=ink){
   const w=font.widthOfTextAtSize(str,size);
   if(w>max*MM)size*=max*MM/w;
   if(size<4)return;
   page.drawText(str,{font,size,x:x*MM-(center?font.widthOfTextAtSize(str,size)/2:0),y:at(page,y),color});
 }
 function marks(page,p,tile,font){
   const {x,y,w,h}=tile.pos,right=x+w,bottom=y+h;
   for(const [a,dx] of [[x,-1],[right,1]])for(const [b,dy] of [[y,-1],[bottom,1]]){
     draw(page,a+dx*.4,b,a+dx*4.6,b);
     draw(page,a,b+dy*.4,a,b+dy*4.6);
   }
   // Short ticks in the removable band indicate the interior boundary of
   // each overlap. No alignment line crosses the printed artwork.
   const o=p.cfg.overlap;
   if(o>0){
     const ox=o/p.paper.gain.x,oy=o/p.paper.gain.y;
     const xs=[],ys=[];
     if(tile.c>0)xs.push(x+ox);
     if(tile.c<p.cols-1)xs.push(right-ox);
     if(tile.r>0)ys.push(y+oy);
     if(tile.r<p.rows-1)ys.push(bottom-oy);
     for(const k of xs)for(const [b,d] of [[y,-1],[bottom,1]])draw(page,k,b+.4*d,k,b+2.2*d,blue,.7);
     for(const k of ys)for(const [a,d] of [[x,-1],[right,1]])draw(page,a+.4*d,k,a+2.2*d,k,blue,.7);
   }
   const mid=x+w/2,space=Math.max(0,w-2*(p.cfg.overlap/p.paper.gain.x+4));
   const tag=tile.tag+'     Sheet '+(tile.index+1)+' of '+p.total;
   const left=mid-Math.min(23,space/2),rightEnd=mid+Math.min(23,space/2);
   if(space>28){
     text(page,font,tag,mid,y-1.6,rightEnd-left,8,true);
     text(page,font,'Print at 100%  |  '+fixed(p.cols>1||p.rows>1?o:0)+' mm overlap',mid,bottom+4,space,7.5,true);
   }else{
     const spare=p.paper.printable;
     text(page,font,tile.tag,spare.x+spare.w/2,y-2,spare.w*.5,7,true);
   }
 }
 function place(page,p,tile,paint){
   const {pos,normalized:q}=tile;
   const fullW=pos.w/q.w*MM,fullH=pos.h/q.h*MM;
   const clip={x:pos.x*MM,y:at(page,pos.y+pos.h),w:pos.w*MM,h:pos.h*MM};
   const full={x:clip.x-q.x*fullW,y:at(page,pos.y)-(1-q.y)*fullH,w:fullW,h:fullH};
   page.pushOperators(P.pushGraphicsState(),P.rectangle(clip.x,clip.y,clip.w,clip.h),P.clip(),P.endPath());
   paint({clip,full});
   page.pushOperators(P.popGraphicsState());
 }
 function pageInfo(page){
   const media=page.getMediaBox(),crop=page.getCropBox();
   const box={left:Math.max(media.x,crop.x),bottom:Math.max(media.y,crop.y),
     right:Math.min(media.x+media.width,crop.x+crop.width),
     top:Math.min(media.y+media.height,crop.y+crop.height)};
   const w=box.right-box.left,h=box.top-box.bottom;
   const rot=(page.getRotation().angle%360+360)%360;
   const unit=page.node.lookupMaybe(PDFName.of('UserUnit'),P.PDFNumber)?.asNumber()??1;
   check(unit>0&&w>0&&h>0&&[w,h,unit,rot].every(Number.isFinite)&&rot%90===0,'page');
   return {box,w,h,rot,unit,width:(rot%180?h:w)*unit/MM,height:(rot%180?w:h)*unit/MM};
 }
 function transform(info,f){
   const {rot,w,h}=info;
   if(rot===0)return [f.w/w,0,0,f.h/h,f.x,f.y];
   if(rot===90)return [0,-f.h/w,f.w/h,0,f.x,f.y+f.h];
   if(rot===180)return [-f.w/w,0,0,-f.h/h,f.x+f.w,f.y+f.h];
   return [0,f.h/w,-f.w/h,0,f.x+f.w,f.y];
 }
 async function vector(out,source,p){
   const bytes=await source.file.arrayBuffer();
   const doc=await PDFDocument.load(bytes,{updateMetadata:false});
   const page=doc.getPage(source.num-1);
   const info=pageInfo(page);
   check(Math.abs(info.width-p.src.w)<.01&&Math.abs(info.height-p.src.h)<.01,'page');
   check(page.node.Contents(),'blank');
   const annotated=!!page.node.Annots()?.size();
   // Embed the selected page once as a form. Remove page-level interactive
   // features. A crop is a view, not a redaction of the embedded source.
   for(const key of page.node.keys()){
     if(!['Type','Parent','Resources','Contents','MediaBox','CropBox','Rotate'].includes(key.decodeText()))
       page.node.delete(key);
   }
   const [embedded]=await out.embedPages([page],[info.box]);
   await embedded.embed();
   return {annotated,paint:(dest,{full})=>{
     dest.pushOperators(P.concatTransformationMatrix(...transform(info,full)));
     dest.drawPage(embedded);
   }};
 }
 async function save(doc){
   const bytes=await doc.save({addDefaultPage:false,objectsPerTick:64});
   check(bytes.length<=128*1024*1024,'output');
   return bytes;
 }
 async function compose(source,p,indices,{progress=()=>{},signal}={}){
   check(!p.over&&p.tiles.length,'many');
   const ids=indices??p.tiles.map(t=>t.index);
   check(Array.isArray(ids)&&ids.length&&new Set(ids).size===ids.length&&
     ids.every(i=>Number.isInteger(i)&&p.tiles[i]),'selection');
   const test=()=>check(!signal?.aborted,'cancel');
   test();
   const out=await PDFDocument.create({updateMetadata:false});
   const font=p.cfg.marks?await out.embedFont(StandardFonts.HelveticaBold):null;
   const {w,h}=p.paper;
   let body;
   if(source.mode==='vector')body=await vector(out,source,p);
   else if(source.mode==='image'){
     const image=source.type==='png'?await out.embedPng(source.bytes):await out.embedJpg(source.bytes);
     body={paint:(page,{full})=>page.drawImage(image,{x:full.x,y:full.y,width:full.w,height:full.h})};
   }else check(source.mode==='raster'&&typeof source.render==='function','mode');
   let size=0;
   for(const [j,i] of ids.entries()){
     test();
     const tile=p.tiles[i];
     const page=out.addPage([w*MM,h*MM]);
     if(body)place(page,p,tile,rect=>body.paint(page,rect));
     else{
       const bytes=await source.render(tile,signal);
       test();size+=bytes.length;check(size<=110*1024*1024,'output');
       const jpg=await out.embedJpg(bytes);
       place(page,p,tile,({clip})=>page.drawImage(jpg,{x:clip.x,y:clip.y,width:clip.w,height:clip.h}));
     }
     if(font)marks(page,p,tile,font);
     await progress(j+1,ids.length);
   }
   test();
   return {bytes:await save(out),annotated:!!body?.annotated};
 }
 async function reference(p){
   const doc=await PDFDocument.create({updateMetadata:false});
   const font=await doc.embedFont(StandardFonts.Helvetica);
   const {w,h}=p.paper;
   const page=doc.addPage([w*MM,h*MM]);
   const m=w/2,n=h/2,x=m-50,y=n-50;
   text(page,font,'CampusKit  |  X and Y test  |  Print at 100%',m,y-4,w-18,9,true,green);
   for(const a of [0,100]){
     draw(page,x,y+a,x+100,y+a,ink,.65);
     draw(page,x+a,y,x+a,y+100,ink,.65);
   }
   for(let i=0;i<=100;i++){
     const l=i%10===0?4:i%5===0?2.5:1;
     draw(page,x+i,y,x+i,y+l);
     draw(page,x,y+i,x+l,y+i);
   }
   text(page,font,'X = 100 mm',m,y+13,80,13,true);
   text(page,font,'Y = 100 mm',m,n,80,13,true);
   draw(page,m-16,y+18,m+16,y+18,green,.8);
   draw(page,x+10,n-14,x+10,n+14,green,.8);
   for(const dir of [-1,1]){
     draw(page,m+dir*13,y+16,m+dir*16,y+18,green,.8);
     draw(page,m+dir*13,y+20,m+dir*16,y+18,green,.8);
     draw(page,x+8,n+11*dir,x+10,n+14*dir,green,.8);
     draw(page,x+12,n+11*dir,x+10,n+14*dir,green,.8);
   }
   text(page,font,'Measure the outside square between line centers.',m,n+30,84,8,true);
   text(page,font,'Sheet: '+fixed(w)+' x '+fixed(h)+' mm',m,n+39,84,8,true);
   text(page,font,'Do not fit or shrink. Keep the same printer settings.',m,y+106,w-14,8,true);
   return save(doc);
 }
 async function guide(p){
   const doc=await PDFDocument.create({updateMetadata:false});
   const bold=await doc.embedFont(StandardFonts.HelveticaBold),font=await doc.embedFont(StandardFonts.Helvetica);
   const {w,h}=p.paper;
   const page=doc.addPage([w*MM,h*MM]);
   text(page,bold,'CampusKit  /  Poster Tiles',14,17,w-28,14,false,green);
   text(page,font,fixed(p.w)+' x '+fixed(p.h)+' mm   /   '+p.cols+' x '+p.rows+' sheets   /   '+fixed(p.total>1?p.cfg.overlap:0)+' mm overlap',14,25,w-28,10);
   const listHeight=23+p.tiles.length*6;
   const inset=p.zones&&listHeight<=(h-77)*.45?listHeight:0;
   const mapHeight=h-77-inset;
   const s=Math.min((w-28)/p.w,mapHeight/p.h);
   const x=(w-p.w*s)/2,y=31+(mapHeight-p.h*s)/2;
   for(const t of p.tiles){
     const z=t.window,unit=MM*s;
     const vis=t.visible||{x:z.x,y:z.y,w:z.w-(t.c+1<p.cols?p.cfg.overlap:0),h:z.h-(t.r+1<p.rows?p.cfg.overlap:0)};
     const scaleX=vis.w*s,scaleY=vis.h*s;
     page.drawRectangle({x:(x+z.x*s)*MM,y:at(page,y+(z.y+z.h)*s),width:z.w*unit,height:z.h*unit,
       color:green,opacity:.06,borderColor:green,borderWidth:.6});
     text(page,bold,t.tag,x+vis.x*s+scaleX/2,y+vis.y*s+scaleY/2+1.3,
       scaleX*.89,Math.min(13,scaleY*1.3),true,ink);
   }
   const rect=p.tiles[0].pos;
   text(page,font,p.zones?'Trim sizes may vary. Each new sheet goes ON TOP of the previous one.':
     'Tile on PDF: '+fixed(rect.w)+' x '+fixed(rect.h)+' mm. Left '+fixed(rect.x)+' mm. Top '+fixed(rect.y)+' mm.',14,h-36,w-28,9);
   text(page,font,'1. Print tiles with actual size / 100%. Check the 100 mm reference.',14,h-25,w-28,9);
   text(page,font,'2. Trim to the tile edges. Start at A1 and work left to right.',14,h-19,w-28,9);
   text(page,font,'3. Align the shared art. Lay each new row ON TOP of the one above.',14,h-13,w-28,9);
   if(p.zones||Math.min(p.w*s/p.cols,p.h*s/p.rows)<9){
     // Exact crop positions cover variable-width pieces and very long banners.
     const across=[.02,.16,.37,.57,.78];
     for(let i=0;i<p.tiles.length;){
       const sheet=inset?page:doc.addPage([w*MM,h*MM]);
       const top=inset?h-39-inset:16;
       text(sheet,bold,'Tile positions on PDF   /   mm',12,top,w-24,12,false,green);
       const row=(fields,y,font)=>fields.forEach((v,j)=>text(sheet,font,String(v),12+across[j]*(w-24),y,(w-24)*.15,9));
       row(['ID','Left','Top','Width','Height'],top+9,bold);
       for(let y=top+17;y<h-12&&i<p.tiles.length;y+=6){
         const {tag,pos}=p.tiles[i++];
         row([tag,...[pos.x,pos.y,pos.w,pos.h].map(fixed)],y,font);
       }
     }
   }
   return save(doc);
 }
 return {compose,reference,guide,transform,pageInfo};
})();
if(typeof module!=='undefined')module.exports=PosterPDF;
