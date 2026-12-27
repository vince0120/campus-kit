'use strict';
const ShuttleSample=(()=>{
 function initial(en){
   const [W,H,E,S]=en?['West Hall','South Gate','East Campus','Studio']:['西区宿舍','南门','东校区','艺术楼'];
   const row=(tag,from,to,days,times,ride,omit='',add='')=>({tag,from,to,days,times,ride:String(ride),omit,add});
   const rows=[
     row('A1',W,H,'1-5','07:45 08:00 08:15 08:45 12:00 13:00 17:20',12,'2027-03-10','2027-03-13'),
     row('B2',H,E,'1-5','07:58 08:21 08:38 09:05 12:30 13:40 17:50',13,'2027-03-10','2027-03-13'),
     row('C3',W,E,'1-5','07:40 08:05 08:32 12:20 13:30 17:40',30,'2027-03-10'),
     row('D4',W,E,'1-4','21:20',28),
     row('S5',W,E,'67','08:00 10:00 16:00',33),
     row('C3',E,W,'1-5','11:10 12:45 16:00-18:00/30 18:40 20:10 21:45',32),
     row('B2',E,H,'1-5','12:20 17:30 18:10 19:10',15),
     row('A1',H,W,'1-5','12:55 18:00 18:40 19:45',11),
     row('S5',E,W,'67','09:30 12:00 17:30',35),
     row('F6',H,S,'*','08:05-09:35/30 13:20 17:15',10),
     row('F6',S,H,'*','09:55 12:45 16:50 17:50',12)
   ];
   return {rows,demo:true,meta:{source:en?'Fictional campus · March sample':'虚构校园 · 三月示例',start:'',end:''},
     trip:{date:'2027-03-08',from:W,to:E,after:'07:30',before:'09:00',tomorrow:false,direct:false,
       walk:6,last:7,queue:3,change:4,early:2,delay:5}};
 }
 // If a second table has different stops, use the endpoints of its first row.
 function replace(state,data){
   let trip=data.trip?{...data.trip}:{...state.trip};
   if(!data.trip){
     const stops=data.schedule.nodes;
     if(!stops.includes(trip.from)||!stops.includes(trip.to)){
       const first=data.schedule.items[0];
       trip.from=first.from;trip.to=first.to;
     }
   }
   return {rows:data.rows,meta:{...data.schedule.meta},demo:!!data.demo,trip};
 }
 return {initial,replace};
})();
if(typeof module!=='undefined')module.exports=ShuttleSample;
