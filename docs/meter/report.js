'use strict';
const PowerReport=(()=>{
 const P=typeof module==='object'?require('./account'):PowerBook;
 function context(s,anon,en){
   if(!s.ready)throw Error('blocked');
   const t=(zh,eng)=>en?eng:zh;
   const name=P.names(s,anon,en);
   const meters=s.book.meters.map((m,i)=>anon?t('电表 ','Meter ')+(i+1):m.name);
   const date=d=>P.when(s.book.start,d);
   const range=(a,b)=>date(a)+' → '+date(b);
   const yuan=n=>'¥'+P.money(n);
   const net=n=>n?(n>0?t('待收 ','Receives '):t('待补 ','Owes '))+yuan(Math.abs(n)):t('已平','Even');
   const rule=s.book.rule==='nights'?t('按人夜','Person-nights'):t('逐晚均分','Split each occupied night');
   return {name,meters,t,range,date,yuan,net,rule};
 }
 function summary(s,anon=true,en=false,sample=false){
   const {name,meters,t,range,yuan,net,rule}=context(s,anon,en);
   const b=s.book,r=s.totals;
   const lines=[
     'CampusKit · '+t('宿舍电账','Dorm Power')+(sample?t(' · 示例',' · Sample'):''),
     range(0,b.days)+t('（不含结束日）',' (end excluded)')+' · '+rule,
     t('期初 ','Opening ')+yuan(r.open)+t(' ＋ 充值 ',' + top-ups ')+yuan(r.paid)+
       t(' − 期末 ',' − closing ')+yuan(r.close)+t(' ＝ 本期消耗 ',' = used ')+yuan(r.used)
   ];
   for(const m of s.reports){
     const i=m.index;
     lines.push(meters[i]+' · '+t('消耗 ','Used ')+yuan(m.used)+' · '+
       (b.meters[i].use==='refund'?t('已退 ','Refunded '):t('结转 ','Carry '))+yuan(m.close));
   }
   if(s.warnings.length)lines.push(t('有待核查的估算或记录，请核对明细。','Some entries or estimates need review. Check details.'));
   lines.push('');
   for(const [i,row] of s.rows.entries()){
     lines.push(name[i]+' · '+row.nights+t(' 晚',' nights')+' · '+net(row.net));
     lines.push(t('期初 ','Opening ')+yuan(row.open)+t('，充值 ',' · top-ups ')+yuan(row.paid)+
       t('，分摊 ',' · use ')+yuan(row.used)+t('，接手 ',' · carry ')+yuan(row.carry)+
       t('，已收退款 ',' · refund ')+yuan(row.refund));
     if(row.got||row.sent)lines.push(t('已转出 ','Sent ')+yuan(row.sent)+t('，已收到 ',' · received ')+yuan(row.got));
   }
   lines.push('',s.transfers.length?t('待核对的剩余转账','Remaining transfers to check'):t('已平账','Balanced'));
   for(const tr of s.transfers)lines.push(name[tr.from]+' → '+name[tr.to]+'　'+yuan(tr.amount));
   lines.push(t('只按录入的余额和入住约定试算。已登记的转账已扣除，请核对后再操作。',
     'Based on entered credits and agreed stays. Already recorded transfers are deducted. Check before paying.'));
   return lines.join('\n');
 }
 const value=x=>(x<0?'-':'')+P.money(Math.abs(x));
 function cell(v){
   const str=String(v);
   return '"'+(/^[\s\uFEFF]*[+\-=@＝＋－＠]/u.test(str)?"'":'')+str.replaceAll('"','""')+'"';
 }
 function csv(s,anon=true,en=false,sample=false){
   const {name,meters,date}=context(s,anon,en);
   const b=s.book;
   const cols=['type','meter','start','end_exclusive','roommate','other','nights','opening_yuan','topups_yuan','closing_yuan','used_yuan','carry_yuan','refund_yuan','sent_yuan','received_yuan','net_receivable_yuan','amount_yuan','memo'];
   const lines=[['source','rule',...cols].join(',')];
   const row=fields=>{
     const data=cols.map(key=>{
       const x=fields[key];
       if(x===undefined)return '';
       if(key.endsWith('_yuan'))return value(x);
       if(key==='nights')return String(x);
       return cell(x);
     });
     lines.push([sample?'sample':'local',b.rule,...data].join(','));
   };
   for(const [i,r] of s.rows.entries())row({
     type:'balance',start:date(0),end_exclusive:date(b.days),roommate:name[i],nights:r.nights,
     opening_yuan:r.open,topups_yuan:r.paid,used_yuan:r.used,carry_yuan:r.carry,refund_yuan:r.refund,
     sent_yuan:r.sent,received_yuan:r.got,net_receivable_yuan:r.net
   });
   for(const m of s.reports){
     const id=m.index,meter=meters[id],original=b.meters[id];
     row({type:'meter',meter,opening_yuan:m.open,topups_yuan:m.paid,closing_yuan:m.close,used_yuan:m.used,memo:original.use});
     for(const [i,v] of original.open.entries()){
       if(v||m.reserve[i])row({type:'credit',meter,roommate:name[i],opening_yuan:v,closing_yuan:m.reserve[i],memo:original.use});
     }
     for(const t of original.topups)row({type:'topup',meter,start:date(t.day),roommate:name[t.by],amount_yuan:t.amount});
     for(const g of m.segments){
       const span={meter,start:date(g.from),end_exclusive:date(g.to)};
       row({type:'interval',...span,opening_yuan:g.balance,topups_yuan:g.top,closing_yuan:g.end,used_yuan:g.used,
         memo:[g.changes.length?'occupancy_changed':'',g.empty?'vacant_nights_with_no_weight':''].filter(Boolean).join(' ')});
       for(const [i,c] of g.shares.entries())row({type:'portion',...span,roommate:name[i],nights:g.nights[i],used_yuan:c});
     }
   }
   for(const [kind,list] of [['recorded',b.paid],['suggested',s.transfers]]){
     for(const tr of list)row({type:kind,roommate:name[tr.from],other:name[tr.to],amount_yuan:tr.amount});
   }
   return '\ufeff'+lines.join('\r\n')+'\r\n';
 }
 return {summary,csv,cell};
})();
if(typeof module==='object')module.exports=PowerReport;
