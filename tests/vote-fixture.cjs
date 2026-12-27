'use strict';
const {words}=require('../docs/vote/card.js');
// Inverse pinhole camera, independent of VoteScan.project. Dimensions are
// pixels per side of the dark square, not of the entire sheet.
function scene(w,h,tags,{noise=0,background=185,seed=10001}={}){
 const pixels=new Uint8Array(w*h).fill(background);
 for(const {id,x:cx,y:cy,size=90,choice='A',roll=0,p=0,q=0,mirror=false,flip=0,mask=false,dark=20,light=240,aspect=1} of tags){
   const theta=roll*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),r=size*1.2;
   for(let y=Math.max(0,Math.floor(cy-r));y<h&&y<=cy+r;y++)for(let x=Math.max(0,Math.floor(cx-r));x<w&&x<=cx+r;x++){
     const a=(x-cx)/size,b=(y-cy)/size;
     const u=(a*c+b*s)/aspect,v=-a*s+b*c;
     const z=1/(1-p*u-q*v);
     let i=z*u*(mirror?-1:1),j=z*v;
     if(Math.max(Math.abs(i),Math.abs(j))>5/7)continue;
     for(let k=0;k<'ABCD'.indexOf(choice);k++)[i,j]=[-j,i];
     const col=Math.floor(i*7+3.5),row=Math.floor(j*7+3.5);
     let ink=false;
     if(col>=0&&row>=0&&col<=6&&row<=6){
       ink=col===0||row===0||col===6||row===6||!!((words[id-1]^flip)&(1<<((row-1)*5+col-1)));
     }
     if(mask&&i>0&&j>-.2)ink=false;
     pixels[y*w+x]=ink?dark:light;
   }
 }
 if(noise)for(let i=0;i<pixels.length;i++){
   seed=(Math.imul(seed,22695477)+1)>>>0;
   pixels[i]=Math.max(0,Math.min(255,Math.round(pixels[i]+noise*(seed/2147483648-1))));
 }
 return {w,h,pixels};
}
module.exports=scene;
