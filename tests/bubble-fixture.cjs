'use strict';
// Synthetic camera frames for detector tests. This renderer is independent of the
// SVG renderer and the solver's forward map. Coordinates are in CK60 print units.
function plate(tokens,missing=[],noCode=false){
 const W=900,H=1260,p=new Uint8Array(W*H).fill(247);
 const rect=(x,y,w,h,value=18)=>{
   for(let j=y-h/2;j<y+h/2;j++)p.fill(value,j*W+x-w/2,j*W+x+w/2);
 };
 function disk(x,y,r,value){
   for(let j=-Math.ceil(r);j<=Math.ceil(r);j++)for(let i=-Math.ceil(r);i<=Math.ceil(r);i++)
     if(i*i+j*j<=r*r)p[(y+j)*W+x+i]=value;
 }
 for(const x of [30,870])for(const y of [30,1230]){
   rect(x,y,42,42);rect(x,y,28,28,247);rect(x,y,14,14);
 }
 if(!noCode){
   for(const [y,bits] of [[31,'111001001011'],[1229,'100110101000']]){
     for(const [i,v] of [...bits].entries())if(v==='1')rect(153+i*54,y,22,12);
   }
 }
 for(let i=0;i<60;i++){
   const col=Math.floor(i/20),r=i%20,y=205+44*r+26*Math.floor(r/5);
   if(!col)for(let j=0;j<4;j++)if(!missing.includes(4*r+j))rect(30+j*280,y,12,12);
   const base=30+col*280;
   rect(base+30,y,9+1,15+1,91);
   for(let choice=0;choice<5;choice++){
     const x=base+75+41*choice,t=tokens[i]||'',letter='ABCDE'[choice];
     disk(x,y,14.4,93);disk(x,y,12.6,247);
     if(t.includes(letter))disk(x+(i%3-1)*2,y+(choice%3-1),11.5,31+i%54);
     if(t.includes(letter.toLowerCase()))disk(x,y,10.5,183);
   }
 }
 return p;
}
// Independent inverse camera model with rotation, non-square scale, keystone,
// smooth page curl, background, illumination gradient and seeded pixel noise.
function photo(sheet,{w=1110,h=1110,angle=0,scale=.64,px=0,py=0,curve=0,noise=0,shade=0,mirror=false}={}){
 const c=Math.cos(angle),s=Math.sin(angle),dx=mirror?-1:1;
 function toScreen(x,y){
   const u=x-450,v=y-630,m=scale/(1+px*u/900+py*v/1260);
   return [w/2+m*(u*c*dx-v*s),h/2+m*(u*s*dx+v*c)];
 }
 const corners=[[30,30],[870,30],[870,1230],[30,1230]].map(t=>toScreen(...t));
 const pixels=new Uint8Array(w*h);
 let z=34;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=((x-w/2)*c+(y-h/2)*s)*dx/scale,v=(-(x-w/2)*s+(y-h/2)*c)/scale;
   const div=1-u*px/900-v*py/1260;
   const tx=u/div+450,ty=v/div+630;
   const cx=Math.floor(tx),cy=Math.floor(ty-curve*Math.sin((tx-30)*Math.PI/840)*Math.sin((ty-30)*Math.PI/1200));
   const sample=cx<0||cy<0||cx>=900||cy>=1260?93:sheet[cy*900+cx];
   const light=1-shade*(.5+.36*Math.cos(x/w*5+y/h*2.4)+.14*y/h);
   z=Math.imul(z,1664525)+1013904223|0;
   pixels[y*w+x]=Math.max(0,Math.min(255,Math.round(sample*light+z/2147483648*noise)));
 }
 return {w,h,pixels,corners};
}
module.exports={plate,photo};
