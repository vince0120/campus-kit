'use strict';
const ReceiptRecords=(()=>{
 const node=typeof module!=='undefined';
 const R=node?require('./match.js'):ReceiptMatch;
 const table=node?require('../pair/input.js').table:PairInput.table;
 const due=/^(?:发票号码|票据号码|电子发票号码|Invoice(?:\s*(?:number|no\.?|#))?)\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{5,29})(?=$|\s)/i;
 const totalMark=/(?:价税合计(?:\s*[(（]?小写[)）]?)?|[(（]小写[)）]|小写金额|实付金额|实际支付|应付总额|金额合计|合计金额|\b(?:grand total|invoice total|total due|amount paid|amount due)\b)/i;
 const justNumber=/^(?:[:=]\s*)?(?:(?:RMB|CNY|人民币)\s*)?([¥]?\s*[+-]?(?:\d{1,8}|\d{1,3}(?:,\d{3}){1,2})\.\d{2})(?:\s*(?:元|CNY))?$/i;
 // Extract hints only from text labels with a single explicit amount.
 // Never pick the largest number or infer an amount from the file name.
 function hints(body){
   const lines=body.normalize('NFKC').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   const amounts=new Set(),refs=new Set();
   for(let n=0;n<lines.length;n++){
     const s=lines[n].replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g,'$1');
     const id=s.match(due);
     if(id&&/\d/.test(id[1]))refs.add(id[1]);
     const mark=s.match(totalMark);
     if(!mark)continue;
     let tail=s.slice(mark.index+mark[0].length).trim();
     if(/^(?:[:=]\s*)?[¥]?$/.test(tail)&&lines[n+1])tail+=lines[n+1];
     const m=tail.match(justNumber);
     if(m)try{amounts.add(R.cents(m[1]));}catch{}
   }
   return {amount:amounts.size===1?[...amounts][0]:null,ref:refs.size===1?[...refs][0]:'',ambiguous:amounts.size>1||refs.size>1};
 }
 function parse(raw){
   if(typeof raw!=='string'||raw.length>180000)R.fail('table');
   let parsed;
   try{parsed=table(raw);}catch{R.fail('table');}
   const {headers,rows}=parsed;
   if(rows.length>R.MAX)R.fail('limit');
   const cols=headers.map(s=>s.trim().toLowerCase().normalize('NFKC'));
   const title=cols.findIndex(s=>['摘要','用途','项目','名称','title','item','description'].includes(s));
   const amount=cols.findIndex(s=>['金额','金额(元)','含税金额','amount','total'].includes(s));
   const ref=cols.findIndex(s=>['编号','凭证号','发票号码','单号','reference','id','ref'].includes(s));
   if(title<0||amount<0||cols.length!==(ref>=0?3:2))R.fail('table');
   return rows.map(({cells,line})=>{
     try{
       const record={title:cells[title],amount:R.cents(cells[amount]),ref:ref<0?'':cells[ref]};
       R.addMany(R.blank(),'p',[record]);
       return record;
     }catch(err){ R.fail(err.code||'table',String(line)); }
   });
 }
 function cell(v){
   const raw=String(v);
   const s=/^[\p{White_Space}\p{Cf}]*[=+\-@＝＋－＠]/u.test(raw)?"'"+raw:raw;
   return '"'+s.replaceAll('"','""')+'"';
 }
 function index(data){
   const rows=new Map(data.items.map(x=>[x.id,x]));
   const byId=new Map();
   const groups=data.groups.map((ids,i)=>{
     for(const id of ids)byId.set(id,i);
     return ids.map(id=>rows.get(id));
   });
   return {rows,groups,byId};
 }
 const pad=(n,k=2)=>String(n).padStart(k,'0');
 // Stable ASCII names sort by group, invoice, order, then proof of payment.
 // No original file name or invoice reference appears in an archive path.
 function packet(data,files){
   const {groups}=index(data);
   const entries=[],paths=new Map(),missing=[];
   let unlinked=0;
   groups.forEach((rows,j)=>{
     const group=pad(j+1);
     const refs=rows.flatMap(r=>r.evidence.map(e=>({e,r})));
     for(const r of rows)if(!r.evidence.length)unlinked++;
     ['invoice','order','payment'].forEach((role,k)=>{
       let n=0;
       for(const {e,r} of refs.filter(item=>item.e.role===role)){
         const name=group+'-'+(k+1)+'-'+role+'-'+pad(++n,3)+'-'+R.idOf(r)+'.'+e.ext;
         const file=files.get(e.digest);
         if(!file||file.size!==e.bytes){missing.push(e.digest);continue;}
         entries.push({name,file});
         if(!paths.has(r.id))paths.set(r.id,[]);
         paths.get(r.id).push(name);
       }
     });
   });
   return {entries,paths,missing,unlinked};
 }
 function csv(data,files,en,withRefs=false,confirmedOnly=false){
   const {byId,groups}=index(data),{paths}=packet(data,files);
   const labels=en?['Group','Row','Type','Item','Amount (CNY)','Reference','Invoices','Orders','Payments','To reattach','Archive filenames']:
      ['组序','行号','类别','摘要','金额(元)','编号','发票份数','订单份数','支付证明份数','待重连','包内文件名'];
   const records=[labels.map(cell).join(',')];
   const sorted=groups.flatMap(g=>[...g.filter(r=>r.side==='i'),...g.filter(r=>r.side==='p')]);
   if(!confirmedOnly)sorted.push(...R.remaining(data));
   for(const r of sorted){
     const k=byId.get(r.id);
     const type=r.side==='p'?(en?'Payment':'支付'):(en?'Invoice':'发票');
     const counts=['invoice','order','payment'].map(role=>r.evidence.filter(f=>f.role===role&&files.has(f.digest)).length);
     const lost=r.evidence.filter(f=>!files.has(f.digest)).length;
     const section=k===undefined?(en?'Unmatched':'未确认'):pad(k+1);
     const fields=[cell(section),cell(R.idOf(r)),cell(type),cell(r.title),R.decimal(r.amount),
       cell(withRefs?r.ref:''),...counts,lost,cell((paths.get(r.id)||[]).join(' | '))];
     records.push(fields.join(','));
   }
   return '\ufeff'+records.join('\r\n')+'\r\n';
 }
 function signature(u8){
   const starts=(...xs)=>xs.every((v,i)=>v===u8[i]);
   if(starts(37,80,68,70,45))return 'pdf';
   if(starts(255,216,255))return 'jpg';
   if(starts(137,80,78,71,13,10,26,10))return 'png';
   if(starts(82,73,70,70)&&[87,69,66,80].every((v,i)=>u8[8+i]===v))return 'webp';
   R.fail('signature');
 }
 async function inspect(file,role){
   if(!file?.size||file.size>20*1024*1024)R.fail('evidence');
   if(!globalThis.crypto?.subtle)R.fail('browser');
   const data=await file.arrayBuffer(),ext=signature(new Uint8Array(data,0,Math.min(12,data.byteLength)));
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
   return {digest,bytes:file.size,ext,role};
 }
 function demo(en){
   const make=([title,eng,amt,ref])=>({title:en?eng:title,amount:amt,ref});
   let data=R.addMany(R.blank(en?'Campus film night':'校园放映夜'),'p',[
     ['海报印刷','Posters',3680,'P-01'],['签到贴纸','Stickers',2120,'P-02'],
     ['折页和立牌','Flyers and signs',12000,'P-03'],['茶歇 · 校北店','Snacks · North',2990,'P-04'],
     ['文具 · 校南店','Pens · South',2990,'P-05'],['瓶装水','Bottled water',1800,'P-06']
   ].map(make));
   data=R.addMany(data,'i',[
     ['图文店合开','Print shop',5800,'A-11'],['宣传折页','Flyers',8000,'A-12'],['桌面立牌','Table signs',4000,'A-13'],
     ['校南文具店','South store',2990,'B-51'],['校北便利店','North store',2990,'B-52']
   ].map(make));
   return R.confirm(data,[1,2,7]);
 }
 return {hints,parse,index,packet,csv,signature,inspect,demo};
})();
if(typeof module!=='undefined')module.exports=ReceiptRecords;
