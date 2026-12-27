'use strict';
const LabExamples=(()=>{
 const U=typeof module==='undefined'?Measurement:require('./model.js');
 const variable=(name,unit,data,type='none',amount='',group='')=>({...U.empty(name,unit,data,group),type,amount});
 const out=(name,formula,unit='')=>({name,formula,unit});
 const pack=(inputs,outputs,common=[])=>({schema:U.schema,k:'2',inputs,outputs,common});
 const ids=['ruler','pendulum','density','gum','curve'];
 function load(id){
   if(id==='ruler')return pack([
     variable('a','mm','12.1 12.2 12.1 12.0 12.2','step','0.1'),
     variable('b','mm','86.3 86.5 86.4 86.2 86.4','step','0.1')
   ],[out('L','b - a','mm')],[{name:'Zero',effects:['0.20','0.20']}]);
   if(id==='pendulum')return pack([
     variable('L','cm','79.84 79.87 79.85 79.88 79.86','half','0.05'),
     variable('t','s','35.91 35.89 35.78 35.93 35.83','step','0.01'),
     variable('N','','20')
   ],[out('g','4*pi^2*L/(t/N)^2','m/s^2'),out('T','t/N','s')]);
   if(id==='density')return pack([
     variable('m','g','103.13 103.12 103.14 103.10','standard','0.02'),
     variable('d','mm','25.03 25.05 25.04 25.02','step','0.01'),
     variable('h','mm','26.70 26.69 26.72 26.71','step','0.01')
   ],[out('rho','m/(pi*(d/2)^2*h)','g/cm^3'),out('V','pi*(d/2)^2*h','cm^3')],
     [{name:'Caliper',effects:['0','0.01','0.01']}]);
   // Five observations from JCGM 100:2008, H.2, Table H.2, in V, mA, rad.
   // https://www.bipm.org/documents/20126/2071204/JCGM_100_2008_E.pdf/cb0ef43f-baa5-11cf-3f85-4dcd86f77bd6#page=98
   if(id==='gum')return pack([
     variable('V','V','5.007 4.994 5.005 4.990 4.999','none','','A'),
     variable('I','mA','19.663 19.639 19.640 19.685 19.678','none','','A'),
     variable('phi','rad','1.0456 1.0438 1.0468 1.0428 1.0433','none','','A')
   ],[out('R','V/I*cos(phi)','Ω'),out('X','V/I*sin(phi)','Ω'),out('Z','V/I','Ω')]);
   if(id==='curve')return pack([variable('x','mm','0','standard','0.2')],[out('A','x^2','mm^2')]);
   if(id==='new')return pack([variable('x','','')],[out('y','x')]);
   throw Error('Example');
 }
 return {ids,load};
})();
if(typeof module!=='undefined')module.exports=LabExamples;
