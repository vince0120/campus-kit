'use strict';
const RallyDemo=((Q)=>{
 function example(en=false){
   const names=en?['Jo','Sam','Kai','Rey','Lin','Jesse','Sky','Alex','Nico','Lou','Tao','Yan']:
     ['小乔','阿松','思齐','阿禾','林溪','程越','小满','阿哲','明轩','子晴','阿卓','一宁'];
   const config={people:names.map((name,i)=>({name,level:[1,2,3,2,2,2,1,3,2,2,3,1][i]})),courts:2,mode:'mix',even:false};
   const state=Q.make(config),log=[];
   const push=e=>{Q.apply(state,e);log.push(e);};
   // Two courts, four minutes out of phase. Each quartet has tried all three partnerships.
   for(let i=0;i<=9;i++){
     const court=i%2,at=(Math.floor(i/2)*12+court*4)*60;
     if(state.courts[court].match)push({type:'end',court,at,rest:[],score:null});
     if(i<9)push({type:'start',court,at,ids:Q.choices(state)[0].ids});
   }
   return {state,model:{config,log},seconds:52*60};
 }
 return {example};
})(typeof module!=='undefined'?require('./core'):Rally);
if(typeof module!=='undefined')module.exports=RallyDemo;
