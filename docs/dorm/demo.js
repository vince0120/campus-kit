'use strict';
// Illustrative room and route, not a floor plan of a particular residence.
const DormExample=()=>{
 const item=(kind,x,y,w,d,lock=false,facing='S',reserve=0)=>({kind,x,y,w,d,lock,facing,reserve,name:''});
 return {
   w:320,d:420,
   door:{side:'S',offset:115,size:90,hinge:'start',opens:'in',thick:4},
   bag:{w:54,d:32,pad:2,x:152,y:67},
   items:[
     item('bed',0,0,90,205,true,'E'),
     item('bed',230,0,90,205,true,'W'),
     item('desk',0,205,55,100,true,'E'),
     item('desk',265,205,55,100,true,'W'),
     item('wardrobe',0,360,80,60,true,'N',42),
     item('wardrobe',240,360,80,60,true,'N',42),
     item('chair',55,245,42,45,false,'W'),
     item('chair',223,245,42,45,false,'E'),
     item('trunk',100,155,80,50,false,'S')
   ]
 };
};
if(typeof module!=='undefined')module.exports=DormExample;
