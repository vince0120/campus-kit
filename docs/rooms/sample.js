'use strict';
const RoomSample=(()=>{
 const defaults=()=>({date:'2027-03-16',start:'13:20',end:'17:00',from:'',to:'',min:25,pack:3,early:8,
   reserve:5,local:2,walk:8,times:'',kind:'quiet',power:false,pin:'',rooms:[]});
 const fields=(name,area,open,free,kind='quiet',power=true,busy='')=>({name,area,open,free,busy,kind,power,skip:false,seen:''});
 function demo(en=false){
   const n=en?'North':'北楼',e=en?'East':'东楼',w=en?'West':'西楼',l=en?'Library':'图书馆';
   const rooms=[
     fields('N 203',n,'08:00-22:00','08:00-10:30, 13:10-15:10'),
     fields('E 406',e,'08:00-21:00','15:10-18:30'),
     fields(en?'Study hall':'静读区',l,'09:00-20:00','14:00-16:35','quiet',false),
     fields('W 302',w,'08:00-18:30','13:30-16:10','both',true,'14:45-15:05'),
     fields('N 105',n,'10:00-20:00','13:00-17:40','talk',true),
     fields('E 501',e,'08:00-21:30','?','quiet',true)
   ];
   return {...defaults(),from:n,to:e,times:n+' | '+l+' | 12\n'+l+' | '+e+' | 11',rooms};
 }
 return {defaults,demo,fields};
})();
if(typeof module!=='undefined')module.exports=RoomSample;
