'use strict';
// A wrong pick leaves the learner at the same station. Asking for help
// marks that question for review, even if the next choice is correct.
const LoopGame=(()=>{
 const R=typeof module==='object'?require('./route'):LoopRoute;
 function begin(deck,start=0){
   R.invalid(Number.isInteger(start)&&start>=0&&start<deck.items.length,'start');
   return {start,here:start,visited:[],misses:[],tried:[],hint:false,hit:false,done:false};
 }
 function pick(deck,state,station){
   if(state.done||state.hit)return state;
   R.invalid(Number.isInteger(station)&&station>=0&&station<deck.items.length,'start');
   if(station===deck.next[state.here])return {...state,hit:true};
   const tried=state.tried.includes(station)?state.tried:[...state.tried,station];
   return {...state,tried,last:station};
 }
 function reveal(state){
   return state.done||state.hit?state:{...state,hint:true};
 }
 function next(deck,state){
   if(!state.hit||state.done)return state;
   const here=deck.next[state.here],visited=[...state.visited,state.here];
   const misses=state.hint||state.tried.length?[...state.misses,state.here]:state.misses;
   const done=here===state.start;
   R.invalid(done?visited.length===deck.items.length:!visited.includes(here),'order');
   return {start:state.start,here,visited,misses,hit:false,tried:[],hint:false,done};
 }
 return {begin,pick,next,reveal};
})();
if(typeof module==='object')module.exports=LoopGame;
