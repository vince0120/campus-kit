'use strict';
const RallyBook=((Q)=>{
 function blank(config){
   const model={config,log:[]};
   return {state:Q.make(config),model,seconds:0};
 }
 function open(data,live=false,clock=Date.now){
   const {model}=data;
   let state=data.state,base=data.seconds,anchor=clock(),seen=base,running=live;
   const redo=[];
   function time(){
     if(running){
       seen=Math.min(Q.END,Math.max(seen,base+Math.floor((clock()-anchor)/1000)));
       if(seen===Q.END)running=false;
     }
     return seen;
   }
   function pause(){
     base=time();running=false;
   }
   function play(){
     if(time()===Q.END)throw Error('time');
     base=seen;anchor=clock();running=true;
   }
   function advance(sec){
     if(running||!Number.isInteger(sec)||sec<0||time()+sec>Q.END)throw Error('time');
     seen+=sec;base=seen;
   }
   function event(item){
     const e={...item,at:time()};
     Q.apply(state,e);
     model.log.push(e);redo.length=0;
   }
   function undo(){
     if(!model.log.length)throw Error('undo');
     const prev=Q.replay({config:model.config,log:model.log.slice(0,-1)});
     redo.push(model.log.pop());state=prev;
   }
   function again(){
     if(!redo.length)throw Error('undo');
     const e=redo.at(-1);
     Q.apply(state,e);model.log.push(redo.pop());
   }
   return {
     time,pause,play,advance,event,undo,again,
     get state(){return state;},get running(){return running;},
     get last(){return model.log.at(-1);},get canRedo(){return !!redo.length;},
     get log(){return model.log;},save(){return Q.pack(model,time());}
   };
 }
 // Use short roster IDs for sharing unless the organizer explicitly includes names.
 const code=id=>String(id+1).padStart(2,'0');
 const label=(s,id,full=false)=>code(id)+(full?' '+s.players[id].name:'');
 const side=(s,ids,full=false)=>ids.map(id=>label(s,id,full)).join(' + ');
 const lineup=(s,ids,full=false)=>side(s,ids.slice(0,2),full)+'   vs   '+side(s,ids.slice(2),full);
 function duration(at){
   const m=Math.floor(at/60),pad=n=>String(n).padStart(2,'0');
   return (m>=60?Math.floor(m/60)+':':'')+pad(m%60)+':'+pad(at%60);
 }
 function board(s,at,en=false,full=false,q=Q.choices(s)[0]){
   const t=(a,b)=>en?b:a;
   const lines=[t('双打叫场','Doubles Queue')+' · '+duration(at)];
   for(const [i,c] of s.courts.entries()){
     const m=c.match;
     lines.push(t((i+1)+' 号场','Court '+(i+1))+'   '+(c.closed?t('停用','Closed'):m?lineup(s,m.ids,full)+' · '+duration(at-m.start):t('空场','Open')));
   }
   if(q)lines.push('',t('下一场建议','Suggested next')+'   '+lineup(s,q.ids,full));
   lines.push('',t('候场顺序','Waiting')+'   '+(s.queue.map(id=>label(s,id,full)).join(' / ')||'—'));
   return lines.join('\n');
 }
 function csv(rows){
   const quote=v=>{
     const x=String(v??'');
     return '"'+(/^[\s\u200b]*[=+\-@＝＋－＠]/u.test(x)?"'":"")+x.replaceAll('"','""')+'"';
   };
   return '\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
 }
 function counts(s,at,en=false,full=false){
   const rows=[en?['ID','Name','State','Games started','Games finished','Court seconds','Wait seconds','Longest wait seconds','Break seconds','Different partners','Bypasses']:
     ['号码','昵称','状态','上场数','完场数','场上秒数','等待秒数','最长等待秒数','休息秒数','不同搭档数','后移次数']];
   for(const m of s.players){
     const p=Q.stats(s,m.id,at);
     rows.push([p.id+1,full?p.name:'',en?p.status:({wait:'候场',play:'场上',rest:'休息'})[p.status],p.calls,p.games,p.play,p.wait,p.longest,p.restTime,p.partners,p.delays]);
   }
   return csv(rows);
 }
 function results(s,en=false,full=false){
   const rows=[en?['Game','Court','Start seconds','End seconds','A1','A2','B1','B2','Score A','Score B']:
     ['场次','场地','开始秒数','结束秒数','甲一','甲二','乙一','乙二','甲得分','乙得分']];
   for(const m of s.finished.slice().sort((a,b)=>a.number-b.number)){
     rows.push([m.number,m.court+1,m.start,m.end,...m.ids.map(id=>label(s,id,full)),...(m.score??['',''])]);
   }
   return csv(rows);
 }
 return {blank,open,label,code,lineup,side,duration,board,counts,results};
})(typeof module!=='undefined'?require('./core'):Rally);
if(typeof module!=='undefined')module.exports=RallyBook;
