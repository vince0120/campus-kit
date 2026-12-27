const {PDFDocument,PDFName,degrees,rgb}=require('../docs/handout/vendor/pdf-lib.js');
module.exports=async function fixture(){
 const source=await PDFDocument.create();
 source.setTitle('Original title should not be copied');
 for(const turn of [0,90,180,270]){
   const p=source.addPage([370,230]);
   p.setCropBox(28,19,300,180);
   p.setRotation(degrees(turn));
   p.drawRectangle({x:0,y:0,width:370,height:230,color:rgb(0,0,0)});
   const patch=(dx,dy,r,g,b)=>p.drawRectangle({x:28+dx,y:19+dy,width:150,height:90,color:rgb(r,g,b)});
   patch(0,90,.95,.36,.19);patch(150,90,.12,.41,.85);
   patch(0,0,.18,.72,.45);patch(150,0,.97,.75,.22);
   p.drawText('TOP '+turn,{x:42,y:164,size:19});
   p.drawText('bottom',{x:246,y:36,size:13});
   if(turn===90){
     const annotation=source.context.obj({Type:'Annot',Subtype:'Square',Rect:[28,19,58,49],C:[1,0,0]});
     p.node.set(PDFName.of('Annots'),source.context.obj([source.context.register(annotation)]));
   }
 }
 source.addPage([265,260]);
 return Buffer.from(await source.save());
};
