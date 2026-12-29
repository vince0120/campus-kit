'use strict';
// A small original report. The missing verso is deliberate. Headings and
// diagrams are real PDF text and vectors, with illustrative observations.
const BindingDemo=(()=>{
 const P=typeof module!=='undefined'?require('../handout/vendor/pdf-lib.js'):PDFLib;
 async function build(){
   const {PDFDocument,StandardFonts,rgb}=P;
   const doc=await PDFDocument.create({updateMetadata:false}),u=72/25.4;
   const [reg,bold,serif,mono]=await Promise.all([StandardFonts.Helvetica,StandardFonts.HelveticaBold,StandardFonts.TimesRomanBold,StandardFonts.Courier].map(f=>doc.embedFont(f)));
   const color=h=>rgb(...h.match(/\w\w/g).map(x=>parseInt(x,16)/255));
   const [pine,jade,leaf,lime,amber,dark,quiet,sand,water,line,white]=['123F3A','127763','66AB89','D7F783','F6AA48','142F35','496561','F7F3E8','D9EBEF','C4D8CF','FFFFFF'].map(color);
   let p,l,r,w;
   function text(t,x,y,s=10,f=reg,c=dark,right=false){
     p.drawText(t,{font:f,size:s,x:x*u-(right?f.widthOfTextAtSize(t,s):0),y:(297-y)*u,color:c});
   }
   function rect(x,y,w,h,c=jade){p.drawRectangle({x:x*u,y:(297-y-h)*u,width:w*u,height:h*u,color:c});}
   function circle(x,y,r,c=leaf){p.drawCircle({x:x*u,y:(297-y)*u,size:r*u,color:c});}
   function stroke(x,y,x2,y2,c=line,v=.4){p.drawLine({start:{x:x*u,y:(297-y)*u},end:{x:x2*u,y:(297-y2)*u},thickness:v*u,color:c});}
   function lines(t,x,y,s=11,gap=5.5,f=reg,c=quiet){t.forEach((s1,i)=>text(s1,x,y+i*gap,s,f,c));}
   function page(i,section){
     p=doc.addPage([210*u,297*u]);l=i%2?31:15;r=i%2?195:179;w=r-l;
     rect(l,18,3.3,3.3,jade);text('FIELD NOTES    /    0'+section,l+6,21,9,bold,jade);
     text('CAMPUS   +   CLIMATE',r,21,9,bold,quiet,true);
     stroke(l,26,r,26);
     stroke(l,270,r,270);
     text('URBAN ECOLOGY     /     SAMPLE REPORT',l,277,8.6,mono,quiet);
     text('0'+i,r,277,10,bold,pine,true);
   }
   function canopy(x,y,q){
     circle(x,y,q,pine);circle(x-q*.22,y-q*.17,q*.82,jade);circle(x-q*.38,y-q*.25,q*.54,leaf);
     stroke(x-.6*q,y+.55*q,x+.5*q,y-.55*q,lime,.36);
   }
   function map(x,y,w,h,variant){
     rect(x,y,w,h,sand);
     for(let i=1;i<w/9;i++)stroke(x+9*i,y,x+9*i,y+h,white,.35);
     for(let i=1;i<h/9;i++)stroke(x,y+9*i,x+w,y+9*i,white,.35);
     const band=(a,b,c,d,col)=>rect(x+w*a,y+h*b,w*c,h*d,col);
     band(.08,.09,.31,.24,pine);band(.17,.17,.22,.16,sand);
     band(.46,.1,.15,.54,water);band(.66,.53,.24,.35,pine);
     band(.71,.61,.14,.27,sand);band(.08,.69,.3,.16,line);
     for(const [a,b,s] of [[.26,.44,8],[.34,.34,6],[.51,.73,6],[.73,.17,7],[.78,.31,9],[.87,.21,7],[.17,.58,4]])canopy(x+w*a,y+h*b,s* Math.min(1,h/75));
     const trail=variant%2?[[.08,.44],[.2,.44],[.2,.58],[.41,.58],[.41,.39],[.65,.39],[.65,.22],[.89,.22]]:[[.12,.5],[.44,.5],[.44,.84],[.6,.84],[.6,.39],[.91,.39]];
     const pts=trail.map(([a,b])=>[x+w*a,y+h*b]);
     for(let i=1;i<pts.length;i++)stroke(...pts[i-1],...pts[i],amber,1.8);
     for(const a of [pts[0],pts.at(-1)]){circle(...a,2.6,pine);circle(...a,1.4,lime);}
     text('N',x+w-6,y+8,8,bold,pine,true);stroke(x+w-7,y+11,x+w-7,y+16,pine,.55);
     rect(x+5,y+h-6,19,.9,pine);text('50 m',x+26,y+h-5.2,7,mono,pine);
   }
   function bars(x,y,w,h,variant){
     const data=variant===0?[23,51,73,88,68,48,37]:variant===1?[44,59,79,56,61,26,35]:[27,44,62,51,39,31,19];
     rect(x,y,w,h,sand);
     const base=y+h-15,span=h-34,step=(w-25)/7;
     text('AREA IN SHADE   /   %',x+7,y+9,9,bold,pine);
     for(let i=0;i<=4;i++){
       const v=base-i*span/4;
       stroke(x+14,v,x+w-6,v,line,.3);text(String(i*25),x+12,v+1,7.5,mono,quiet,true);
     }
     for(const [j,value] of data.entries()){
       const a=x+18+step*j,b=base-value*span/100;
       rect(a,b,step*.62,base-b,j===3?amber:j===2||j===4?pine:jade);
       text(String(value),a+1.7,b-2.2,9,bold,pine);
       text(String(j+9).padStart(2,'0')+'h',a+.8,base+6,8,mono,quiet);
     }
   }
   p=doc.addPage([210*u,297*u]);l=31;w=164;r=l+w;
   rect(l,18,w,204,pine);
   text('CAMPUS   /   FIELD NOTES',l+12,37,13,bold,lime);
   text('Under the',l+12,76,52,serif,white);text('tree canopy',l+12,97,52,serif,white);
   text('Tracing the shaded walk to class',l+12,115,14,reg,white);
   circle(l+119,163,33,amber);circle(l+56,174,23,leaf);circle(l+91,151,23,jade);
   for(let i=0;i<6;i++)stroke(l+9+i*24,207,l+47+i*20,169,lime,.8);
   rect(l,232,w,.6,line);text('URBAN ECOLOGY',l,245,13,bold,pine);
   text('STUDIO 04',r,245,13,bold,pine,true);
   text('Illustrative observations for a print exercise',l,262,11,reg,quiet);
   page(1,1);
   text('A walk in the shade',l,47,30,serif,pine);
   lines(['How much of the path from the library to the lecture hall lies under trees?',
          'We followed a short route across the quad and marked seven stops.'],l,59);
   map(l,77,w,103,1);
   text('01    /    The library route',l,190,11,bold,pine);
   text('PLAN   A',r,190,9,mono,quiet,true);
   stroke(l,199,r,199);
   for(const [j,[top,sub]] of [['420 m','Route length'],['7','Stops'],['6 min','Time on foot']].entries()){
     const x=l+j*57;
     text(top,x,219,21,bold,jade);text(sub,x,226,10,reg,quiet);
   }
   lines(['At each stop we recorded whether a shadow covered the centre of the path.',
          'The map distinguishes the route in orange from the tree crowns in green.'],l,243);
   page(2,1);
   text('Across the quad',l,47,30,serif,pine);
   lines(['We compared the shaded part of a fixed patch at seven times of day.',
          'The centre of the quad is sunny in the morning and shaded near noon.'],l,59);
   bars(l,77,w,103,0);
   text('02    /    Shade by time of day',l,190,11,bold,pine);text('PLOT   A',r,190,9,mono,quiet,true);
   rect(l,201,w,33,pine);text('88%',l+8,222,28,serif,lime);
   text('of the patch was in shade at noon.',l+41,215,12,bold,white);
   text('The 09h observation was 23%.',l+41,222,10,reg,white);
   lines(['Take a second reading from the other side of the path before comparing sites.',
          'The angle of the shadow changes throughout the day.'],l,247);
   for(const [i,title,body] of [
     [3,'The garden path','A shorter path crosses the garden. It is mostly open beside the library.'],
     [4,'A second reading','The garden has less shade than the quad at midday in our example.'],
     [5,'Following the pond','The pond path stays near the water, with very little cover on the last turn.'],
     [6,'A late walk','On the pond path the shaded area peaked earlier and faded after lunch.']
   ]){
     page(i,Math.ceil(i/2));text(title,l,47,30,serif,pine);
     text(body,l,60,11,reg,quiet);
     if(i%2)map(l,76,w,110,i+1);
     else bars(l,76,w,110,i/2-1);
     text('0'+i+'    /    '+(i%2?'Route map':'Shaded area'),l,197,11,bold,pine);
     rect(l,211,w,41,water);
     text('FIELD QUESTION',l+6,222,9,bold,jade);
     lines((i%2?['Which section would you measure twice? Mark the place on the map.',
                   'Write down one thing that a plan view cannot show.']:
                  ['Compare this site with the quad. Does the peak occur at the same time?',
                   'Explain how you would choose a route for an afternoon class.']),l+6,234);
   }
   page(7,4);
   text('Three walks, one hour',l,47,28,serif,pine);
   text('We compare the same time window on each route.',l,60,11,reg,quiet);
   // The table intentionally extends beyond both target margins.
   const xs=[14,63,81,99,117,135,153,171];
   rect(9,75,192,15,pine);
   ['Route','09h','10h','11h','12h','13h','14h','15h'].forEach((s,j)=>text(s,xs[j],85,10,bold,white));
   for(const [i,row] of [['Quad',23,51,73,88,68,48,37],['Garden',44,59,79,56,61,26,35],['Pond',27,44,62,51,39,31,19]].entries()){
     rect(9,90+i*18,192,18,i%2?sand:water);
     row.forEach((s,j)=>text(String(s)+(j?'%':''),xs[j],101+i*18,10,j?reg:bold,pine));
   }
   text('07    /    Shaded area at all three sites',l,156,11,bold,pine);
   text('A route for lunch',l,187,21,serif,pine);
   lines(['The quad offers the most shade at noon. The garden path has more shade',
          'before the first class. A route that works well in the morning may be less',
          'comfortable on the way back. Repeat the survey on a different day.'],l,201,11,6);
   page(8,4);text('On your next walk',l,47,29,serif,pine);
   text('Pick a stop on the map. Measure the same patch before and after lunch.',l,61,11,reg,quiet);
   map(l,75,w,78,2);
   for(const [i,s] of ['Time and place','Amount of shade','What changed?'].entries()){
     const y=174+30*i;text(s,l,y,12,bold,pine);stroke(l,y+10,r,y+10,line);stroke(l,y+19,r,y+19,line);
   }
   return doc.save({addDefaultPage:false});
 }
 return {build};
})();
if(typeof module!=='undefined')module.exports=BindingDemo;
