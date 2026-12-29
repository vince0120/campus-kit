'use strict';
const TopicReport=(()=>{
 const {t,english,rank,rule,how,avg,status}=TopicWords;
 const {lines,csv,backup}=TopicForms;
 const modes=['sum','worst'];
 const item=(name,text)=>({name,file:new Blob([text])});
 function template(d){
   return Packet.archive(TopicForms.kinds.map(k=>item(k+'.csv',csv(lines(d,k,english())))));
 }
 // Only aggregate numeric fields and fixed labels reach this report.
 // No identifiers, resource names, individual ballots or raw input.
 function summary(base,trial,key){
   const result=trial?.test||base,current=result[key].metrics;
   const total=current.count+current.waiting+current.blank;
   const tag=t('选题试分','Topic Match');
   const esc=Kit.h;
   const fields=[
     [total,t('名单人数','Roster')],
     [current.count,t('分到题目','Placed')],
     [current.waiting,t('已填候补','Waiting')],
     [current.blank,t('未填志愿','No choices')]
   ];
   const head=t(['计算方式','平均顺位','最末顺位','第一志愿人数'],['Objective','Average','Worst rank','First choices']);
   const tr=(cells,tag='td',cls='')=>'<tr class="'+cls+'">'+cells.map(x=>'<'+tag+'>'+esc(x)+'</'+tag+'>').join('')+'</tr>';
   function table(plan){
     return '<table><thead>'+tr(head,'th')+'</thead><tbody>'+modes.map(k=>{
       const m=plan[k].metrics;
       return tr([rule(k),avg(m),m.worst||'—',m.first],'td',k===key?'on':'');
     }).join('')+'</tbody></table>';
   }
   const list=current.profile.map((n,i)=>'<div class="hist"><b>'+rank(i+1)+'</b><span><i style="width:'+
     (100*n/Math.max(current.count,1)).toFixed(3)+'%"></i></span><strong>'+n+'</strong></div>').join('');
   return '<!doctype html><html lang="'+t('zh-CN','en')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
     '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'">'+
     '<title>'+tag+' · CampusKit</title><style>'+
     '*{box-sizing:border-box}body{font:16px/1.6 system-ui,"Microsoft YaHei",sans-serif;color:#173a30;margin:0 auto;padding:3vw 4vw;max-width:940px;background:#f9fbf7}h1,h2,p{margin:6px 0 14px}h1{font-size:clamp(23px,5vw,36px)}h2{font-size:19px;margin-top:25px}p{font-size:14px;color:#425849}header{font-weight:700;color:#127254}section{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:20px 0}section div{text-align:center;background:#154e40;color:white;padding:12px 6px;border-radius:12px;font-size:14px}section b{display:block;font-size:28px;color:#e0fc99}table{border-collapse:collapse;width:100%;table-layout:fixed}td,th{border-bottom:1px solid #b5cebe;padding:10px 6px;text-align:right;overflow-wrap:anywhere}td:first-child,th:first-child{text-align:left;width:35%}.on{background:#dcf3d7;font-weight:700}.hist{display:grid;grid-template-columns:96px 1fr 42px;gap:10px;align-items:center;margin:7px 0;font-size:14px;break-inside:avoid}.hist span,.hist i{display:block;border-radius:5px;background:#e3ece5;height:16px}.hist i{background:#168362}.hist strong{text-align:right}footer{margin-top:24px;padding-top:14px;border-top:1px solid #cad5cc;font-size:13px}table{break-inside:avoid}@media(max-width:550px){td,th{font-size:13px}section{grid-template-columns:1fr 1fr}}@media print{body{background:white;padding:0;print-color-adjust:exact}h2{break-after:avoid}@page{margin:16mm}}'+
     '</style></head><body><header>CampusKit　/　'+tag+'</header><h1>'+
     (trial?t('调整名额后的试算','Capacity scenario'):t('全班选题试算','Class allocation preview'))+'</h1>'+
     '<p>'+t('先尽量让更多人分到填过的题目。同一档的并列题目顺位相同。未填和候补单列，均不计入顺位统计。','Both rules place as many students as possible using only listed choices. Tied topics share a rank. Averages and worst ranks cover placed students only.')+'</p>'+
     '<section>'+fields.map(([n,s])=>'<div><b>'+n+'</b>'+s+'</div>').join('')+'</section>'+
     '<h2>'+t('两种规则的结果','Compare both rules')+'</h2>'+table(result)+
     '<p>'+modes.map(k=>'<b>'+rule(k)+'</b>　'+how(k)).join('<br>')+'</p>'+
     '<h2>'+rule(key)+' · '+t('顺位分布','Assigned ranks')+'</h2>'+
     (list||'<p>'+t('没有已填志愿。','No ranked choices.')+'</p>')+
     (trial?'<h2>'+t('调整前','Before the change')+'</h2>'+table(base)+
       '<p>'+t('原先分到题目的有 '+base[key].metrics.count+' 人。按所选规则，'+trial.changes[key].length+' 人的结果会改变。','Originally placed '+base[key].metrics.count+'. Changed placements under the selected rule · '+trial.changes[key].length+'.')+'</p>':'')+
     '<footer>'+t('复现编号 ','Tie seed ')+result.d.seed+' · '+
     t('同一目标可能有多份同等名单。请先确认分配规则。此表用于讨论，不代表正式选题结果。','Equivalent rosters may exist. Agree on rules before use. This is a planning summary, not an official allocation.')+'</footer></body></html>';
 }
 async function privateFiles(base,trial,key){
   const current=trial?.test||base,d=current.d,en=english();
   const entries=[item('preview.html',summary(base,trial,key)),item('plan.json',backup(base,trial?.test,key))];
   const byTopic=new Map(d.topics.map(t=>[t.id,t]));
   for(const k of TopicForms.kinds)entries.push(item(k+'.csv',csv(lines(d,k,en))));
   for(const mode of modes){
     const roster=current[mode].rows;
     const head=t(['学生代号','题号','题名','状态','顺位','同等方案中可分到的题号','同等方案中可候补','复现编号'],
       ['Student','Code','Topic','Status','Rank','Possible topics at this optimum','Waiting possible','Seed']);
     const body=roster.map((r,i)=>[r.id,r.topic,byTopic.get(r.topic)?.title||'',
       status(r,d.people[i]),r.rank||'',r.options.join(' / '),r.canWait?t('是','Yes'):t('否','No'),d.seed]);
     entries.push(item('roster-'+mode+'.csv',csv([head,...body])));
     if(trial){
       const delta=t(['学生代号','原题号','原顺位','新题号','新顺位'],['Student','Previous code','Previous rank','New code','New rank']);
       const changes=trial.changes[mode].map(r=>[r.id,r.from,r.rankFrom||'',r.to,r.rankTo||'']);
       entries.push(item('changes-'+mode+'.csv',csv([delta,...changes])));
     }
   }
   return Packet.archive(entries);
 }
 return {summary,template,privateFiles};
})();
