'use strict';
(()=>{
 const {$,h,icon,toast,copy,download}=Kit,P=PowerBook,L=Ledger,R=PowerReport;
 const {t,en,error}=PowerWords;
 const modal=$('dialog');
 let s,b,demo='',dirty=false,focus=0,past=[],answer='',replica=false;
 const on=(id,fn,type='click')=>{if($(id))$(id)['on'+type]=fn;};
 const many=(key,fn)=>document.querySelectorAll('[data-'+key+']').forEach(el=>el.onclick=()=>fn(el.getAttribute('data-'+key),el));
 const btn=(id,caption,kind='',props='')=>'<button '+(id?'id="'+id+'" ':'')+'class="'+kind+'" '+props+'>'+caption+'</button>';
 const link=(id,label)=>btn(id,label,'link');
 const info=text=>'<p class="hint">'+text+'</p>';
 const callout=text=>'<p class="note">'+text+'</p>';
 const row=(content,style='row wrap')=>'<div class="'+style+'">'+content+'</div>';
 const field=(name,content)=>'<label class="field"><span>'+name+'</span>'+content+'</label>';
 const input=(id,val,kind='text',props='')=>'<input id="'+id+'" type="'+kind+'" autocomplete="off" value="'+h(val)+'" '+props+'>';
 const amt=(id,cents=null,props='')=>input(id,cents===null?'':P.money(cents),'text','inputmode="decimal" placeholder="0.00" maxlength="16" '+props);
 const select=(id,opts,value)=>'<select id="'+id+'">'+opts.map(([i,name])=>'<option value="'+h(i)+'" '+(String(value)===String(i)?'selected':'')+'>'+h(name)+'</option>').join('')+'</select>';
 const member=(id,chosen=0)=>select(id,b.people.map((p,i)=>[i,p]),chosen);
 const pair=(l,r,style='')=>'<div class="between detail '+style+'"><span>'+l+'</span><strong>'+r+'</strong></div>';
 const yu=v=>v===null?'—':'¥'+P.money(v);
 const sign=v=>v===0?yu(0):(v<0?'−':'+')+yu(Math.abs(v));
 const net=v=>v===0?t('已平','Even'):v===null?'—':(v>0?t('待收 ','Receives '):t('待补 ','Owes '))+yu(Math.abs(v));
 const tone=v=>v>0?'green':v<0?'red':'quiet';
 const name=i=>h(b.people[i]),meter=i=>h(b.meters[i].name);
 const nights=n=>n+t(' 晚',n===1?' night':' nights');
 const date=d=>P.when(b.start,d);
 const md=d=>{const [,m,k]=date(d).split('-');return Number(m)+'/'+Number(k);};
 const range=(a,z)=>date(a).slice(0,4)===date(z).slice(0,4)?md(a)+' → '+md(z):
   date(a).slice(2,4)+'/'+md(a)+' → '+date(z).slice(2,4)+'/'+md(z);
 const checked=(key,val)=>$(key).setAttribute('aria-pressed',String(val));
 const enable=flag=>flag?'':'disabled';
 const changed=()=>dirty&&!demo;
 const ask=()=>!changed()||confirm(t('这会替换当前账本。已另存需要的记录吗？','Replace this book? Save a backup first if needed.'));
 const requireValue=(v,key)=>{if(!v)throw Error(key);};
 const positive=k=>{const value=P.parse($(k).value);requireValue(value>0,'positive');return value;};
 function close(){modal.close();}
 function fail(e){
   $('error').textContent=error(e);$('error').hidden=false;
   $('error').scrollIntoView({block:'nearest'});
 }
 function attempt(fn){
   try{fn();}catch(e){if(modal.open)fail(e);else toast(error(e));}
 }
 function show(title,content,bottom='',wide=false){
   $('heading').textContent=title;$('panel').innerHTML=content;$('bottom').innerHTML=bottom;
   $('error').hidden=true;modal.classList.toggle('wide',wide);
   if(!modal.open)modal.showModal();
   modal.scrollTop=0;$('done').focus({preventScroll:true});
 }
 const action=label=>btn('apply',label,'primary grow');
 const apply=fn=>on('apply',()=>attempt(fn));
 function install(raw,example='',modified=false){
   const next=P.evaluate(raw);
   close();s=next;b=s.book;demo=example;replica=!!example&&modified;
   dirty=modified;past=[];focus=0;answer='';render();
 }
 function commit(raw,note){
   const next=P.evaluate(raw);
   past.push({s,dirty,focus,replica});if(past.length>40)past.shift();
   s=next;b=s.book;dirty=true;answer='';if(demo)replica=true;
   close();render();if(note)toast(note);
 }
 function edit(fn,note){
   const raw=structuredClone(b);fn(raw);commit(raw,note);
 }
 function sample(id){
   if(ask())install(P.demo(en(),id),id);
 }
 function remember(){
   download('CampusKit-meter-'+b.start+'.json',JSON.stringify({...b,sample:!!demo},null,2)+'\n','application/json');
   dirty=false;toast(t('请检查下载是否已保存','Check the saved file in Downloads'));
 }
 function totals(){
   $('period').textContent=b.start+' → '+date(b.days)+' · '+nights(b.days)+' · '+b.people.length+t(' 人',' people');
   $('demo').hidden=!demo;$('demo').textContent=replica?t('改过的示例','Edited sample'):t('示例','Sample');
   const out=s.totals,valid=s.reports.every(r=>r.valid);
   const cost=valid?out.used:null;
   const block=(label,num,tail='')=>'<div class="number '+tail+'"><small>'+label+'</small><strong>'+yu(num)+'</strong></div>';
   const op=value=>'<span aria-hidden="true">'+value+'</span>';
   $('sum').classList.toggle('large',Math.max(out.open,out.paid,out.close||0,cost||0)>=100000);
   $('sum').innerHTML=block(t('期初余额','Opening'),out.open)+op('+')+block(t('本期充值','Top-ups'),out.paid)+op('−')+
     block(t('期末余额','Closing'),out.close)+op('=')+block(t('本期消耗','Used'),cost,'used');
 }
 function calendar(){
   const width=$('occupancy').clientWidth;
   const cap=Math.min(b.days,width<340?6:width<445?7:width<590?10:14);
   focus=Math.max(0,Math.min(focus,b.days-cap));
   const end=focus+cap,windowed=cap<b.days,arr=Array.from({length:cap},(_,i)=>focus+i);
   const arrow=(id,dir,label,can)=>btn(id,icon(dir,15),'page','aria-label="'+label+'" '+enable(can));
   const head=windowed?row(arrow('before','left',t('上几晚','Earlier nights'),focus>0)+
     '<b>'+md(focus)+' – '+md(end-1)+'</b>'+arrow('after','right',t('后几晚','Later nights'),end<b.days)+link('jump',t('选日期','Go to date')),'row daysNav'):'';
   const cut=d=>b.meters.some(m=>m.points.some(p=>p.day===d));
   const marker=d=>cut(d)?' cut':'';
   const label=d=>'<span class="tick'+marker(d)+'" title="'+date(d)+'">'+(d===focus||date(d).endsWith('-01')?md(d):Number(date(d).slice(-2)))+'</span>';
   let html='<div class="matrix" style="--count:'+cap+'"><span class="tick first">'+t('入住日','Date')+'</span>'+arr.map(label).join('')+
     '<span class="tick total">'+t('共计','Total')+'</span>';
   for(const [i,person] of b.people.entries()){
     const tint=' color'+(i%6);
     const letters=Array.from(person),suffix=letters.slice(-2).join('');
     const visible=letters.length>4?'<small>#'+(i+1)+'</small> '+h(letters[0]+'…'+suffix):h(person);
     html+=btn('',visible,'person'+tint,'title="'+h(person)+'" aria-label="'+h(person)+'" data-stay="'+i+'"');
     for(const d of arr){
       const present=b.stayed[i][d]==='1';
       const title=person+' · '+date(d)+' · '+(present?t('入住','Present'):t('不在','Away'));
       html+=btn('','<i></i>','night'+tint+marker(d),'title="'+h(title)+'" aria-label="'+h(title)+'" aria-pressed="'+present+'" data-cell="'+i+'-'+d+'"');
     }
     html+='<strong class="total">'+s.attendance.nights[i]+'</strong>';
   }
   html+='</div>';
   $('calendar').innerHTML=head+html+row(
     '<span class="hint">'+t('点格子改一晚，点姓名改整段。','Tap a cell for one night or a name for a date range.')+'</span>'+
     (arr.some(cut)?'<span class="cutKey">'+t('当天开始前抄表','Reading before the day')+'</span>':''),'between wrap guideLine');
   on('before',()=>{focus=Math.max(0,focus-cap);calendar();});
   on('after',()=>{focus=Math.min(b.days-cap,focus+cap);calendar();});
   on('jump',()=>{
     show(t('跳到某天','Go to a date'),field(t('入住日','Night of'),dayInput('pickDay',focus)),action(t('定位','Show')));
     apply(()=>{focus=P.day(b,$('pickDay').value,0,b.days-1);close();calendar();});
   });
   many('stay',i=>stayPanel(+i));
   many('cell',code=>attempt(()=>{
     const [i,d]=code.split('-').map(Number);
     edit(n=>{n.stayed[i]=P.attendance(n,i,d,d+1,n.stayed[i][d]==='0');});
     document.querySelector('[data-cell="'+code+'"]')?.focus({preventScroll:true});
   }));
 }
 const ruleLabel=rule=>rule==='nights'?t('按人夜','Person-nights'):t('逐晚均分','Split each night');
 const ruleText=rule=>rule==='nights'?
   t('每段按各人住的晚数分。一人住一晚算一份。','Each person staying for a night gets one share of that interval.'):
   t('每段先平分到有人的每晚，再分给当晚入住的人。','Split each interval over occupied nights, then among those present each night.');
 function billing(){
   $('addMeter').hidden=b.meters.length>=2;
   $('compare').hidden=!b.meters.some(m=>m.points.length);
   $('compare').disabled=!s.ready;
   $('meters').innerHTML=s.reports.map((r,i)=>{
     const m=b.meters[i];
     const item=(title,value,editKey)=>btn('','<small>'+title+'</small><strong>'+yu(value)+'</strong>','number','data-'+editKey+'="'+i+'"');
     const summary=m.close===null?t('还缺期末余额','Closing credit missing'):
       !m.close?t('无余额','No credit left'):m.use==='pending'?t('待退款','Refund pending'):
       !m.owners.length?t('未分配余额','Unassigned credit'):
         (m.use==='refund'?t('已退给 ','Refunded to '):t('由以下室友接手 ','Carry to '))+m.owners.map(name).join(t('、',', '));
     return '<article class="meter"><div class="between wrap"><h3>'+meter(i)+'</h3>'+
       row(link('config'+i,t('编辑余额','Edit credit'))+link('detail'+i,t('按段核对','Details')+' →'),'row meterControls')+'</div>'+
       '<div class="numbers">'+item(t('期初','Opening'),r.open,'balance')+item(t('充值','Top-ups'),r.paid,'deposit')+
       item(t('期末','Closing'),r.close,'balance')+item(t('消耗','Used'),r.valid?r.used:null,'segments')+'</div>'+
       '<div class="strip">'+r.segments.map((g,j)=>btn('','<span>'+range(g.from,g.to)+'</span> <b>'+yu(g.used)+'</b>',
         (g.used<0?'problem ':'')+'interval','data-segment="'+i+'-'+j+'" style="flex-grow:'+(g.to-g.from)+'"')).join('')+'</div>'+
       row('<small class="grow">'+summary+'</small>'+btn('read'+i,t('抄表','Readings')+' · '+m.points.length,'soft compact'),'between')+'</article>';
   }).join('');
   for(const [i] of b.meters.entries()){
     on('config'+i,()=>settings(i));on('detail'+i,()=>segments(i));on('read'+i,()=>readingList(i));
   }
   many('balance',i=>settings(+i));many('deposit',i=>deposits(+i));many('segments',i=>segments(+i));
   many('segment',id=>{const [i,j]=id.split('-').map(Number);segments(i,j);});
 }
 function notice(v){
   const {key,index,person,from,to,amount}=v;
   const mark=index===undefined?'':meter(index)+' · ';
   const money=yu(amount??0),who=person===undefined?'':name(person);
   const span=from===undefined?'':range(from,to)+' · ';
   const msg={
     missing:t('填写期末余额。','Enter a closing balance.'),
     funds:t('这段消耗超过整期可用的钱，请核对读数。','Use exceeds all funds for this period. Check readings.'),
     rise:t('余额比可用的钱多 '+money+'，核对漏记的充值、读数或补贴。','Balance exceeds recorded funds by '+money+'. Check top-ups, readings and subsidies.'),
     vacant:t('消耗 '+money+'，却没有入住记录。先核对这段算谁的。','There was '+money+' of use and no occupants. Check who covers it.'),
     pending:t(money+' 尚未退到个人账户，到账后再结算。',money+' is pending. Wait for the refund before settling.'),
     owners:t('请指定谁接手剩下的钱。','Check who receives the remaining credit.'),
     estimated:t('中途入住名单有变。缺少换人时的余额，这段按入住记录估算。','Occupancy changed inside this interval. Add readings for a closer split.'),
     empty:t('含空宿的夜晚，费用只分给有人住的夜晚。','Vacant nights have no weight. Check the remaining allocation.'),
     repeat:t(who+' 同日有同额充值，请核实。','Check identical top-ups by '+who+' on the same day.'),
     left:t(who+' 最后一晚没入住，仍接手余额，请确认。',who+' was away on the last night and keeps credit. Please check.'),
     duplicatePayment:t('两条转账的方向和金额相同，请核实。','Check for a repeated transfer with the same amount and direction.')
   };
   return mark+span+msg[key];
 }
 function review(v){
   if(v.key==='duplicatePayment')payments();
   else if(v.key==='repeat')deposits(v.index);
   else if(v.key==='vacant'){focus=v.from;calendar();$('occupancy').scrollIntoView({block:'center'});}
   else if(v.key==='estimated'||v.key==='empty')readingList(v.index);
   else if(v.key==='rise'||v.key==='funds')segments(v.index);
   else settings(v.index);
 }
 function settlement(){
   const ready=s.ready,issues=s.issues.concat(s.warnings);
   $('status').textContent=!ready?t('待补充','Incomplete'):s.warnings.length?t('请核查','Review'):t('收支相符','Balanced totals');
   $('status').classList.toggle('attention',!!issues.length);
   const problem=(v,i)=>btn('',notice(v)+icon('right',15),'issue '+(i<s.issues.length?'warn':'caution'),'data-issue="'+i+'"');
   $('problems').innerHTML=issues.slice(0,3).map(problem).join('')+(issues.length>3?
     '<details><summary>'+t('还有 ','More items · ')+(issues.length-3)+'</summary>'+issues.slice(3).map((v,i)=>problem(v,i+3)).join('')+'</details>':'');
   many('issue',i=>review(issues[i]));
   $('export').disabled=!ready;
   $('people').innerHTML=ready?s.rows.map((r,i)=>btn('',
     '<span class="avatar color'+i%6+'">'+h(Array.from(b.people[i])[0])+'</span>'+
     '<span class="grow"><b>'+name(i)+'</b><small>'+nights(r.nights)+' · '+t('分摊 ','Use ')+yu(r.used)+'</small></span>'+
     '<strong class="'+tone(r.net)+'">'+net(r.net)+'</strong>'+icon('right',14),'roomie','data-person="'+i+'"')).join('')+
     info(t('点姓名核对期初、垫付、分摊与期末余额。','Select a person to check credits, costs and payments.')):'';
   many('person',i=>personal(+i));
   $('route').innerHTML=!ready?info(t('先处理上方待补充项。','Complete the missing items first.')):
     s.transfers.length?s.transfers.map((p,i)=>btn('','<span class="grow">'+name(p.from)+' → '+name(p.to)+'</span><b>'+yu(p.amount)+'</b>'+icon('right',14),
       'transfer','data-transfer="'+i+'"')).join('')+info(t('点一笔核对。实际到账后再登记。','Open a transfer. Record it only after receipt.')):
     callout(t('这期已平账。','No outstanding transfers.'));
   many('transfer',i=>confirmPayment(+i));
   $('renew').disabled=!ready||!!s.transfers.length;
   $('addPayment').textContent=t('已转记录','Past transfers')+' · '+b.paid.length;
 }
 function quiz(){
   $('quiz').hidden=demo!=='switch'||replica;
   $('answer').hidden=!answer;
   for(const id of ['zero','two','thirty'])checked(id,answer===id);
   if(!answer)return;
   const tip=answer==='zero'?t('正好抵清。','Exactly covered.'):answer==='two'?
     t('2 元来自只看头尾的估算。','¥2 is the estimate without the move-day readings.'):
     t('30 元是把充值额除以四。','¥30 splits the deposits four ways.');
   $('answer').innerHTML='<strong>'+tip+'</strong> '+t('换宿前用了 30 元，三人各 10 元。小乔期初已有 10 元，不用再补。',
     'Before the move, three roommates used ¥30. Her ¥10 opening credit covered her share.')+link('quizCompare',t('查 2 元差在哪 →','Trace the ¥2 difference →'));
   on('quizCompare',()=>compare(false));
 }
 function render(){
   totals();calendar();billing();settlement();quiz();
   $('undo').disabled=!past.length;
   $('ruleNote').textContent=ruleText(b.rule);
   for(const key of ['nights','daily'])checked(key,b.rule===key);
   $('work').dataset.ready='yes';
 }
 function personal(i){
   const r=s.rows[i];
   const sums=[
     [t('期初属于我的余额','My opening credit'),r.open],
     [t('本期我充值','My top-ups'),r.paid],
     [t('我该分摊的消耗','My use'),-r.used],
     [t('我接手的期末余额','Credit I keep'),-r.carry],
     [t('已退到我的账户','Refund I received'),-r.refund],
     [t('已转给室友','Sent to roommates'),r.sent],
     [t('已收到室友转账','Received from roommates'),-r.got]
   ];
   show(b.people[i]+' · '+nights(r.nights),'<div>'+sums.map(([k,v])=>pair(k,sign(v))).join('')+
     pair(t('核对结果','Balance'),net(r.net),tone(r.net))+'</div>'+
     info(t('接手的余额留给下期使用，本期先由接手人承担。退到个人账户的钱也要从待收中扣除。',
       'Credit you keep is prepaid for next time. Refunds received also reduce what others owe you.'))+
     '<h3>'+t('消耗分到哪几晚','Use by interval')+'</h3>'+
     s.reports.map((r,k)=>'<div><h3>'+meter(k)+' · '+yu(r.usedBy[i])+'</h3>'+r.segments.map(g=>
       pair(range(g.from,g.to)+' · '+nights(g.nights[i]),yu(g.shares[i]))).join('')+'</div>').join(''),
     btn('personStay',t('编辑入住','Edit stay'),'soft')+btn('personDone',t('看完了','Done'),'primary grow'));
   on('personStay',()=>stayPanel(i));on('personDone',close);
 }
 function compare(rules){
   if(!s.ready){toast(error(Error('blocked')));return;}
   const alt=rules?P.evaluate({...b,rule:b.rule==='daily'?'nights':'daily'}):P.endpoints(b);
   if(!alt.ready){toast(error(Error('blocked')));return;}
   const first=rules?ruleLabel(b.rule):t('分段','Recorded'),second=rules?ruleLabel(alt.book.rule):t('只看头尾','Ends only');
   let text=info(rules?t('两列都是消费分摊额，不含余额接手或已转账。','Both columns show consumption shares before credit and transfers.'):
     t('保留相同的充值和入住记录，右列忽略全部中间读数。下表比较每人的消耗分摊额。',
     'Same stays and top-ups. The right column ignores all intermediate readings. Values show use only.'));
   const line=(a,b,c,k)=>'<div class="cmp '+k+'"><span>'+a+'</span><span>'+b+'</span><span>'+c+'</span></div>';
   text+='<div>'+line(t('室友','Roommate'),first,second,'head')+
     s.rows.map((r,i)=>line(name(i),yu(r.used),yu(alt.rows[i].used),r.used===alt.rows[i].used?'':'diff')).join('')+
     line(t('共计','Total'),yu(s.totals.used),yu(alt.totals.used),'last')+'</div>';
   if(rules)text+=info(ruleText('nights'))+info(ruleText('daily'));
   else if(demo==='switch'&&!replica)text+=callout(t('小乔只住前 4 晚。只看头尾，90 元按 30 人夜分，她被分到 12 元。换宿日两块表共剩 120 元，前 4 晚只用了 30 元，三人各 10 元。','June stayed for the first four nights. Across the full period, ¥90 / 30 person-nights × 4 gives ¥12. At the move there was still ¥120 on the meters. The three roommates used only ¥30, or ¥10 each.'));
   else text+=info(t('改变人员组合或有集中用电时，补上换人当天的真实读数可以缩小估算范围。','Record the balance at a move to narrow the period being estimated.'));
   show(rules?t('两种分法','Compare rules'):t('只看头尾会怎样？','Without the middle readings'),text,
     rules?action(t('改用','Use ')+second):btn('compared',t('返回账本','Back to book'),'primary full'),true);
   if(rules)apply(()=>commit(alt.book));else on('compared',close);
 }
 function dayInput(id,v,lo=0,hi=b.days-1){
   return input(id,date(v),'date','min="'+date(lo)+'" max="'+date(hi)+'"');
 }
 function startPanel(){
   const start=Kit.date(Date.now());
   show(t('新建宿舍账本','New dorm book'),
     info(t('同一块电表请使用同一套人民币金额。准备好期初、期末余额和每笔充值。','Use CNY balances for each meter. Have opening and closing credits and top-ups handy.'))+
     row(field(t('第一晚','First night'),input('start',start,'date'))+field(t('结束日，不计当晚','End, exclusive'),input('end',P.when(start,30),'date')),'two')+
     field(t('室友昵称，每人一行','Roommates, one per line'),'<textarea id="names" rows="4" maxlength="320" placeholder="'+t('小夏、阿林、小乔','Example · Ari, Bo, June')+'"></textarea>')+
     field(t('电表','Meters'),select('count',[[1,t('一块表','One meter')],[2,t('照明和空调分表','Separate lighting and AC')]],1))+
     info(t('初始按每人全程入住。新建后点姓名改日期，点电表填余额。','Everyone starts with a full stay. Select a name to edit dates, then enter meter balances.')),
     action(t('建账并填第一块表','Create and enter first meter')));
   apply(()=>{
     const people=$('names').value.split(/[,，、\r\n]+/).map(x=>x.trim()).filter(Boolean);
     const names=+$('count').value===1?[t('宿舍电表','Room power')]:[t('照明','Lighting'),t('空调','AC')];
     const d=P.create($('start').value,$('end').value,people,names);
     if(ask()){install(d,'',true);settings(0);}
   });
 }
 function roommates(){
   show(t('管理室友','Roommates'),info(t('点姓名批量改入住日期。搬走的人保留已住的晚数和充值记录。','Edit date ranges by name. Keep past nights and deposits for those who move out.'))+
     '<div>'+b.people.map((p,i)=>btn('',name(i)+'<small>'+nights(s.rows[i].nights)+'</small>'+icon('right',16),'record','data-personedit="'+i+'"')).join('')+'</div>'+
     (b.people.length<12?field(t('添加室友，初始为未入住','Add a roommate, initially absent'),input('newPerson','','text','maxlength="18"')):''),
     b.people.length<12?action(t('添加并选日期','Add and set dates')):'');
   many('personedit',i=>stayPanel(+i));
   apply(()=>{const d=P.addPerson(b,$('newPerson').value);commit(d);stayPanel(b.people.length-1);});
 }
 function periods(str){
   const chunks=[];
   for(const match of str.matchAll(/1+/g))chunks.push(range(match.index,match.index+match[0].length));
   return chunks.join(t('、',', '))||t('未入住','No stays');
 }
 function stayPanel(i){
   let bits=b.stayed[i];
   const first=bits.indexOf('1'),last=bits.lastIndexOf('1');
   show(t('编辑入住','Edit stay'),
     field(t('昵称','Nickname'),input('personName',b.people[i],'text','maxlength="18"'))+
     '<div class="note" id="stayView"></div>'+
     row(field(t('起始晚','From night'),dayInput('from',Math.max(first,0)))+
       field(t('结束日，不计当晚','End, exclusive'),dayInput('until',last<0?b.days:last+1,1,b.days)),'two')+
     field(t('应用方式','Edit mode'),select('change',[
       ['only',t('只住这段，替换全部','Replace all stays with this range')],
       ['add',t('添加这段入住','Also stay during this range')],
       ['away',t('这段时间不在','Away for this range')],
       ['keep',t('只改昵称','Only rename')],['none',t('全期未住','Away all period')]
     ],first<0?'only':/10+1/.test(bits)?'keep':'only'))+
     info(t('有多次离开时，可多次添加或标记不在。移动入住日期不会移动电表余额。','Add or remove ranges separately for multiple stays. This does not reassign credits.')),
     (b.people.length>2?btn('removePerson',t('移除室友','Remove'),'link danger'):'')+action(t('应用','Apply')));
   function preview(){
     const mode=$('change').value,keep=mode==='keep'||mode==='none';
     $('from').disabled=$('until').disabled=keep;
     if(keep)bits=mode==='keep'?b.stayed[i]:'0'.repeat(b.days);
     else{
       const a=P.day(b,$('from').value,0,b.days-1),z=P.day(b,$('until').value,1,b.days);
       requireValue(a<z,'outside');
       bits=mode==='only'?'0'.repeat(a)+'1'.repeat(z-a)+'0'.repeat(b.days-z):P.attendance(b,i,a,z,mode==='add');
     }
     $('stayView').textContent=nights(bits.split('1').length-1)+' · '+periods(bits);$('error').hidden=true;
   }
   for(const id of ['change','from','until'])on(id,()=>attempt(preview),'change');
   preview();
   apply(()=>{preview();edit(raw=>{raw.people[i]=$('personName').value;raw.stayed[i]=bits;});});
   on('removePerson',()=>attempt(()=>{
     const d=P.removePerson(b,i);
     if(confirm(t('移除这位室友及其入住记录？','Remove this roommate and their stays?')))commit(d);
   }));
 }
 function settings(i){
   const fresh=i===b.meters.length;
   const normal=fresh?P.freshMeter(b.people.length,t('空调','AC')):b.meters[i];
   const m=structuredClone(normal);
   const list=b.people.map((p,k)=>'<div class="owner">'+
     '<label><input type="checkbox" id="initial'+k+'" '+(m.open[k]||!L.sum(m.open)&&b.stayed[k][0]==='1'?'checked':'')+'>'+name(k)+'</label>'+
     amt('credit'+k,m.open[k],'aria-label="'+h(p+' '+t('期初','opening'))+'"')+'</div>').join('');
   const use=[['carry',t('下期继续用，由选中者平分','Carry equally to selected roommates')],
     ['pending',t('待退款，先不结算','Awaiting refund. Hold settlement')],
     ['refund',t('余额已全额退给一人','Full balance refunded to one person')]];
   show(t('电表余额','Meter credit'),
     field(t('电表名','Meter name'),input('meterName',m.name,'text','maxlength="18"'))+
     info(t('只填可核实的付费余额（元）。先扣掉免费额度，度数请先按适用单价换算。','Enter confirmed paid credit in CNY. Exclude free units. Convert kWh using the applicable rate first.'))+
     row(field(date(0)+t(' 期初',' opening'),amt('opening',L.sum(m.open)))+
       field(date(b.days)+t(' 期末',' closing'),amt('closing',m.close).replace('placeholder="0.00"','placeholder="'+t('留空待填','Blank if unknown')+'"')),'two')+
     '<section class="editBox"><div class="between wrap"><h3>'+t('期初余额属于谁','Who funded the opening credit?')+'</h3>'+btn('even',t('平分给勾选者','Split among checked'),'soft compact')+'</div>'+
     info(t('点平分，或逐人直接填写金额。勾选只用于平分。','Split or type each amount. Checkboxes only control the split button.'))+
     '<div id="credits">'+list+'</div><p class="hint" id="creditTotal"></p></section>'+
     field(t('期末余额去向','What happens to closing credit?'),select('use',use,m.use))+
     '<div id="owners"></div>'+
     info(t('两个余额取当天第一笔充值之前的值。如果是中途抄表，请回到账本点「抄表」。',
       'Read balances before any top-up on that day. Use Readings for dates between these two.')),
     (!fresh&&b.meters.length>1?btn('removeMeter',t('删空表','Remove empty'),'link danger'):'')+action(t('保存余额','Apply balances')),true);
   const credits=()=>b.people.map((_,k)=>P.parse($('credit'+k).value));
   function check(){
     try{
       const delta=P.parse($('opening').value)-L.sum(credits());
       $('creditTotal').textContent=delta?(delta>0?t('还差 ','Unassigned '):t('多填 ','Over by '))+yu(Math.abs(delta)):t('期初份额已对齐','Opening credits add up');
     }catch{$('creditTotal').textContent=t('请核对金额','Check amounts');}
   }
   function owners(){
     const use=$('use').value,prev=m.use===use?m.owners:[];
     $('owners').hidden=!Number($('closing').value.normalize('NFKC'));
     if(use==='pending')$('owners').innerHTML=callout(t('等学校实际退回后，再选收款人。','Choose the recipient once the refund arrives.'));
     if(use==='refund')$('owners').innerHTML=field(t('实际收到退款者','Refund recipient'),select('recipient',[[-1,t('请选择','Choose')],...b.people.map((x,i)=>[i,x])],prev[0]??-1));
     if(use==='carry'){
       const ids=prev.length?prev:b.people.flatMap((_,i)=>b.stayed[i].at(-1)==='1'?[i]:[]);
       $('owners').innerHTML=info(t('由勾选的人接手，结转留到下期。','Check who keeps this credit for next time.'))+
         row(b.people.map((_,i)=>'<label class="check"><input type="checkbox" id="final'+i+'" '+(ids.includes(i)?'checked':'')+'>'+name(i)+'</label>').join(''));
     }
   }
   owners();check();
   for(const id of ['opening',...b.people.map((_,k)=>'credit'+k)])on(id,check,'input');
   on('closing',()=>{$('owners').hidden=!Number($('closing').value.normalize('NFKC'));},'input');
   on('use',owners,'change');
   on('even',()=>attempt(()=>{
     const w=b.people.map((_,k)=>Number($('initial'+k).checked));
     requireValue(L.sum(w),'split');
     L.divide(P.parse($('opening').value),w,i).forEach((v,k)=>$('credit'+k).value=P.money(v));
     check();$('error').hidden=true;
   }));
   on('removeMeter',()=>attempt(()=>{
     requireValue(!m.points.length&&!L.sum(m.open)&&!m.close&&!m.topups.length,'clear');
     if(confirm(t('删除这块空表？','Remove this empty meter?')))edit(n=>n.meters.splice(i,1));
   }));
   apply(()=>{
     const opening=credits();
     requireValue(L.sum(opening)===P.parse($('opening').value),'mismatch');
     const close=$('closing').value.trim()===''?null:P.parse($('closing').value);
     const use=$('use').value;
     const kept=!close?[]:use==='carry'?b.people.flatMap((_,k)=>$('final'+k).checked?[k]:[]):
       use==='refund'&&+$('recipient').value>=0?[+$('recipient').value]:[];
     if(close&&use!=='pending')requireValue(kept.length,'owners');
     edit(raw=>{raw.meters[i]={...m,open:opening,close,use,owners:kept,name:$('meterName').value};});
   });
 }
 function batch(i,kind,source=''){
   const readings=kind==='points';
   const exampleDate=date(readings?1:0);
   const caption=readings?t('批量抄表','Paste readings'):t('批量充值','Paste top-ups');
   const sample=[exampleDate,...(readings?[]:[b.people[0]]),readings?'38.50':'50.00'].join('\t');
   const title=readings?t('日期、剩余付费金额','Date and remaining paid credit'):t('到账日、室友昵称、充值金额','Posted date, nickname and amount');
   const hint=readings?t('只要中间日期，读数取当天充值之前的余额。期初和期末请单独编辑。','Intermediate dates only, before any top-ups that day. Edit opening and closing separately.'):
     t('只记已到账的个人充值。昵称应与入住名单一致。','Use posted deposits and match names to the roommate list.');
   show(b.meters[i].name+' · '+caption,
     info(t('从表格复制连续几列，不含表头。每行一条，可用制表符或逗号分隔。','Copy adjacent columns without the header. Separate values with a tab or comma.'))+
     field(title,'<textarea id="sheet" rows="6" spellcheck="false" placeholder="'+h(sample)+'">'+h(source)+'</textarea>')+
     info(hint)+info(t('预览后再追加，不会覆盖已有记录。','Preview before appending. Existing entries will stay in place.')),
     link('back',t('返回','Back'))+action(t('预览','Preview')),true);
   on('back',()=>readings?readingList(i):deposits(i));
   apply(()=>{
     const text=$('sheet').value;
     const {book,list}=P.batch(b,i,text,kind);
     const result=P.evaluate(book);
     const rows=list.map(v=>pair(date(v.day)+(readings?'':' · '+name(v.by)),yu(v.amount))).join('');
     const count=list.length+t(' 条',' '+(list.length===1?'entry':'entries'));
     const stats=readings?count:count+' · '+yu(L.sum(list.map(v=>v.amount)));
     const summary=result.issues.filter(v=>v.index===i).slice(0,3).map(v=>callout(notice(v))).join('');
     show(t('确认追加','Append entries')+' · '+b.meters[i].name,
       '<h3>'+caption+' · '+stats+'</h3><div class="batchRows">'+rows+'</div>'+summary+
       info(t('可在账本点「撤销」整批还原。','Undo on the main screen removes the whole batch.')),
       link('revise',t('返回修改','Revise'))+action(t('追加 ','Add ')+count),true);
     on('revise',()=>batch(i,kind,text));
     apply(()=>commit(book,t('已追加 ','Added ')+count));
   });
 }
 function readingList(i){
   const m=b.meters[i];
   const missing=s.attendance.changes.filter(d=>!m.points.some(v=>v.day===d));
   const choices=b.meters.map((_,k)=>btn('',meter(k),'','data-readmeter="'+k+'" aria-pressed="'+(k===i)+'"')).join('');
   show(t('抄表记录','Balance readings'),(b.meters.length>1?row(choices,'toggle'):'')+
     info(t('填当天开始时的剩余金额，早于当天的所有充值。只有度数或免费额度时，先核对实际付费金额。',
       'Enter the credit before any top-ups on that date. Verify the paid part first if you see kWh or free credits.'))+
     (missing.length?'<div class="editBox"><p>'+t('这些日期换了人，有读数就可以补上。','Occupancy changed on these dates. Add a reading if you have it.')+'</p>'+
       row(missing.map(d=>btn('','＋ '+md(d),'compact soft','data-missing="'+d+'"')).join(''),'row wrap batchRows')+'</div>':'')+
     '<div>'+pair(date(0)+' · '+t('期初','Opening'),yu(L.sum(m.open)))+
       '<div class="batchRows">'+m.points.map((p,k)=>btn('',date(p.day)+'<b>'+yu(p.amount)+'</b>'+icon('edit',15),'record','data-point="'+k+'"')).join('')+'</div>'+
       pair(date(b.days)+' · '+t('期末','Closing'),yu(m.close))+'</div>',
     btn('toEnds',t('改期初期末','Edit ends'),'soft')+btn('pasteRead',t('粘贴多条','Paste rows'),'soft',enable(m.points.length<b.days-1))+
       btn('newPoint',t('添加中间读数','Add reading'),'primary grow',enable(m.points.length<b.days-1)));
   on('pasteRead',()=>batch(i,'points'));
   many('readmeter',k=>readingList(+k));many('point',k=>reading(i,+k));
   many('missing',d=>reading(i,-1,+d));on('toEnds',()=>settings(i));
   on('newPoint',()=>reading(i,-1,missing[0]||Array.from({length:b.days-1},(_,k)=>k+1).find(d=>!m.points.some(v=>v.day===d))));
 }
 function reading(i,j,d){
   const m=b.meters[i],p=m.points[j];
   show(m.name+' · '+t('中间读数','Reading'),
     field(t('当天开始前','Before that day'),dayInput('readDate',p?.day??d,1,b.days-1))+
     field(t('剩余付费金额（元）','Paid balance (CNY)'),amt('reading',p?.amount??null))+
     info(t('不含当天充值。余额多于上一段可用金额时会暂停结算。','Exclude same-day top-ups. A balance above available funds will pause settlement.')),
     link('back',t('返回','Back'))+(p?btn('deleteRead',t('删除','Delete'),'danger link'):'')+action(t('保存读数','Save reading')));
   on('back',()=>readingList(i));on('deleteRead',()=>edit(n=>n.meters[i].points.splice(j,1)));
   apply(()=>{
     const entry={day:P.day(b,$('readDate').value,1,b.days-1),amount:P.parse($('reading').value)};
     edit(n=>{n.meters[i].points[p?j:m.points.length]=entry;});
   });
 }
 function deposits(i){
   const m=b.meters[i];
   const tabs=b.meters.map((_,k)=>btn('',meter(k),'','data-money="'+k+'" aria-pressed="'+(k===i)+'"')).join('');
   show(t('充值流水','Top-up history'),
     (b.meters.length>1?row(tabs,'toggle'):'')+pair(meter(i),yu(s.reports[i].paid))+
     info(t('只记已到账的个人充值。室友之间的转账在「已转记录」里填。','Only include posted deposits made by individuals. Enter payments to roommates under Past transfers.'))+
     '<div class="batchRows">'+m.topups.map((p,k)=>btn('','<small>'+md(p.day)+'</small><span class="grow">'+name(p.by)+'</span><b>'+yu(p.amount)+'</b>'+icon('edit',15),
       'record','data-top="'+k+'"')).join('')+'</div>',
     btn('pasteTop',t('粘贴多条','Paste rows'),'soft')+btn('addTop',icon('plus')+t('添加充值','New top-up'),'primary grow'));
   on('pasteTop',()=>batch(i,'topups'));
   many('money',k=>deposits(+k));many('top',j=>deposit(i,+j));
   on('addTop',()=>deposit(i));
 }
 function deposit(i=0,j=-1){
   const item=b.meters[i].topups[j];
   const today=Math.max(0,Math.min(b.days-1,P.date(Kit.date(Date.now()))-P.date(b.start)));
   show(t('记一笔充值','Add or edit a top-up'),
     row(field(t('电表','Meter'),select('target',b.meters.map((m,k)=>[k,m.name]),i))+
       field(t('充值人','Paid by'),member('by',item?.by)),'two')+
     row(field(t('到账日','Posted on'),dayInput('postDate',item?.day??today))+
       field(t('金额（元）','CNY'),amt('deposit',item?.amount??null)),'two')+
     info(t('多人充值请分别录入各自垫付金额。不要把期初余额或免费额度再记成充值。','Add one deposit per payer. Exclude the opening balance and free allocations.')),
     link('back',t('看流水','History'))+(item?btn('deleteTop',t('删除','Delete'),'link danger'):'')+action(t('记入账本','Record')));
   on('back',()=>deposits(i));
   on('deleteTop',()=>edit(n=>n.meters[i].topups.splice(j,1)));
   apply(()=>{
     const k=+$('target').value;
     const v={day:P.day(b,$('postDate').value,0,b.days-1),by:+$('by').value,amount:positive('deposit')};
     edit(n=>{
       if(item)n.meters[i].topups.splice(j,1);
       n.meters[k].topups.push(v);
     });
   });
 }
 function segments(i,selected=-1){
   const r=s.reports[i];
   const groups=r.segments.map((g,j)=>{
     const text=g.shares?b.people.map((_,k)=>pair(name(k)+' · '+nights(g.nights[k]),yu(g.shares[k]))).join(''):'';
     const warning=s.issues.concat(s.warnings).filter(v=>v.index===i&&v.from===g.from).map(v=>callout(notice(v))).join('');
     return '<details class="calc" id="part'+j+'" '+(j===selected||selected<0&&j===0?'open':'')+'><summary>'+range(g.from,g.to)+' · '+t('消耗 ','Used ')+yu(g.used)+'</summary>'+
       '<p class="math">'+yu(g.balance)+' ＋ '+yu(g.top)+' − '+yu(g.end)+' ＝ '+yu(g.used)+'</p>'+warning+text+'</details>';
   });
   show(b.meters[i].name+' · '+t('分段核对','Use by interval'),
     info(t('期初余额 ＋ 这段充值 − 段末余额 ＝ 这段的消耗。','Opening + top-ups during the interval − closing = use.'))+
     info(ruleText(b.rule))+groups.join(''),
     btn('segRead',t('抄表记录','Readings'),'soft')+btn('segTop',t('充值流水','Top-ups'),'soft')+
     btn('segEnd',t('编辑余额','Edit credit'),'primary grow'));
   if(selected>0)$('part'+selected)?.scrollIntoView({block:'nearest'});
   on('segRead',()=>readingList(i));on('segTop',()=>deposits(i));on('segEnd',()=>settings(i));
 }
 function convert(){
   show(t('剩余度数换算','Convert remaining kWh'),
     callout(t('只适用于已知统一单价的付费电量。若含免费额度、分档计价或余额更新延迟，请先查学校明细。',
       'For paid kWh at one known rate only. Check school records for free units, tiered prices or delayed updates.'))+
     field(t('剩余付费度数（kWh）','Remaining paid kWh'),input('units','','text','inputmode="decimal" maxlength="14"'))+
     field(t('实际单价（元 / 度）','Your actual rate (CNY / kWh)'),input('price','','text','inputmode="decimal" maxlength="12"'))+
     '<p id="converted" class="note" hidden role="status"></p>'+
     info(t('四舍五入到分。只供填表核对，不会自动改账。','Rounded to the nearest cent, half up. No changes to the book.')),
     action(t('换算金额','Convert')));
   apply(()=>{
     const c=P.convert($('units').value,$('price').value);
     $('converted').textContent=t('折合付费余额 ','Paid balance ')+yu(c);$('converted').hidden=false;$('error').hidden=true;
   });
   for(const id of ['units','price'])on(id,()=>{$('converted').hidden=true;},'input');
 }
 function explainTransfer(p){
   return name(p.from)+' → '+name(p.to)+'　'+yu(p.amount);
 }
 function confirmPayment(j){
   const p=s.transfers[j];
   show(t('实际到账了吗？','Has it arrived?'),
     callout(explainTransfer(p))+info(t('只登记已经完成的转账。未到账请直接关闭。本页不会发起付款。','Record only money received. Close if pending. This page cannot send money.')),
     link('cancel',t('还没有','Not yet'))+action(t('已到账，登记','Record received')));
   on('cancel',close);
   apply(()=>commit(P.record(s,p),t('已登记，可在已转记录里更正','Recorded. Edit in Past transfers.')));
 }
 function payments(){
   show(t('已转记录','Past transfers'),
     info(t('只录入室友之间已经到账的转款。往电表充的钱在「记充值」里填。','Only confirmed transfers between roommates. Use Add top-up for meter deposits.'))+
     (b.paid.length?'<div>'+b.paid.map((p,i)=>btn('',explainTransfer(p)+icon('edit',14),'record','data-paid="'+i+'"')).join('')+'</div>':info(t('还没有转账记录。','No past transfers.'))),
     action(t('新增已转记录','Add past transfer')));
   many('paid',j=>payment(+j));apply(()=>payment());
 }
 function payment(j=-1){
   const p=b.paid[j];
   show(t('室友间已到账的转账','Completed transfer'),
     row(field(t('转出方','From'),member('fromPerson',p?.from??0))+field(t('收款方','To'),member('toPerson',p?.to??1)),'two')+
     field(t('已到账金额（元）','Received amount (CNY)'),amt('amount',p?.amount??null))+
     info(t('录入后，双方余款将重新计算。','The remaining balances will be updated.')),
     link('back',t('返回','Back'))+(p?btn('deletePaid',t('撤销记录','Remove'),'link danger'):'')+action(t('保存','Save')));
   on('deletePaid',()=>edit(n=>n.paid.splice(j,1)));on('back',payments);
   apply(()=>{
     const entry={from:+$('fromPerson').value,to:+$('toPerson').value,amount:P.transferAmount($('amount').value)};
     edit(n=>{n.paid[p?j:n.paid.length]=entry;});
   });
 }
 function renew(){
   show(t('开始下一期','Next period'),
     info(t('从 '+date(b.days)+' 开始。仅结转由室友接手的余额，已退款不结转。按最后一晚的名单初始化入住，可再修改。',
       'Starts '+date(b.days)+'. Only carried credits move forward. Refunded amounts stay here. Initial stays follow the last night.'))+
     s.rows.map((r,i)=>pair(name(i),yu(r.carry))).join('')+
     field(t('下一期结束日（不含）','Next end date, exclusive'),input('nextEnd',date(2*b.days),'date'))+
     '<label class="check"><input type="checkbox" id="archive" checked>'+t('先下载本期 JSON 备份','Download a backup first')+'</label>',
     action(t('确认结转','Start new period')));
   apply(()=>{
     const next=P.next(b,$('nextEnd').value);
     if($('archive').checked)remember();
     else if(!ask())return;
     install(next,demo?'custom':'',true);
   });
 }
 function exports(){
   if(!s.ready){toast(error(Error('blocked')));return;}
   show(t('核对与分享','Review and export'),
     '<label class="check"><input type="checkbox" id="anon" checked>'+t('用室友编号和电表编号代替名字','Use IDs in place of names and meter labels')+'</label>'+
     '<pre id="receipt"></pre>'+
     info(t('摘要含日期、夜数与金额。CSV 还含各段读数、充值与分摊。发给同学前先检查。继续编辑请另存 JSON 账本。',
       'The summary includes dates, stays and amounts. CSV adds readings, deposits and allocations. Review before sharing. Save JSON to continue editing.')),
     btn('copy',t('复制摘要','Copy'),'soft grow')+btn('text',t('存 TXT','TXT'))+btn('csv',t('存明细 CSV','Details CSV'),'primary'),true);
   const fill=()=>{$('receipt').textContent=R.summary(s,$('anon').checked,en(),!!demo);};
   on('anon',fill,'change');fill();
   on('copy',()=>{const value=$('receipt').textContent;close();copy(value,t('已复制，请核对后再分享','Copied. Check before sharing.'));});
   on('text',()=>download('CampusKit-meter.txt',$('receipt').textContent+'\n'));
   on('csv',()=>download('CampusKit-meter.csv',R.csv(s,$('anon').checked,en(),!!demo),'text/csv;charset=utf-8'));
 }
 function help(){
   show(t('怎么分这笔钱','How the split works'),
     '<h3>'+t('先算用掉多少','Find the cost first')+'</h3>'+
     info(t('期初付费余额加本期充值，减期末付费余额，就是本期消耗。余额由谁接手，下期就算谁已垫付。确认退到个人账户的余额，算作这个人已拿回的钱。',
       'Opening paid balance plus top-ups minus closing balance gives use. Credit kept belongs to that person next period. A confirmed refund is money already received.'))+
     callout(t('待收净额 ＝ 期初份额 ＋ 自己充值 − 本期分摊 − 接手余额 − 已收退款 ＋ 已转出 − 已转入。',
       'Net due to you = opening credit + deposits − use − credit kept − refunds + money sent − money received.'))+
     '<h3>'+t('把住的人和日期对齐','Match dates to readings')+'</h3>'+
     info(t('入住日算一晚，退宿日不算。每次余额记在当天所有充值之前。按各电表自己的读数分段。点姓名改一段，点格子改一晚。没有读数时按入住情况估算，不代表个人实际用电量。',
       'Count the move-in night and exclude the move-out day. Read each meter before deposits that day. Edit a stay by name or toggle one night in the grid. The split estimates shared costs, not personal usage.'))+
     info(ruleText('nights')+' '+ruleText('daily'))+
     info(t('部分空宿时，空宿日权重为零。有消耗却全段空宿时暂停结算。分到分为止，余下的分给小数余数大的人，同余数按电表和区间编号轮换。',
       'Vacant nights have zero weight. Costs in a fully empty interval pause settlement. Extra cents go to the largest fractional remainders, with ties rotated by meter and interval.'))+
     '<h3>'+t('先核实再结算','Verify first')+'</h3>'+
     info(t('仅用于室友共同约定的离线试算。不同学校、不同电表的赠电、更新时点、单价及退款办法可能不同。未到账的充值、未确认的退款和免费额度需要先核查。',
       'Use agreed figures. Check school rules, free units, rates, posting times and refunds. Exclude unposted deposits. This is a local estimate only.'))+
     info(t('支持 2–12 人、1–2 块表、1–366 晚。不自动保存。备份含昵称、出入日期和金额，请妥善保存。',
       'Supports 2–12 roommates, one or two meters and up to 366 nights. No autosave. Keep backups private.'))+
     '<a id="shareTool" target="_blank" rel="noopener">'+t('分餐费、材料费等普通开支？打开分分清 ↗','Other group expenses? Open Group Ledger (Chinese) ↗')+'</a>','',true);
   $('shareTool').href=Kit.toolLink('share');
 }
 function examples(){
   show(t('试一份模拟账单','Try a sample'),
     btn('move',t('9 月换宿，给小乔算一笔','A September move'),'soft full')+
     info(t('两块表共充了 120 元。核对小乔离开的当天，电表里还有多少钱。','¥120 in top-ups. See what remained on both meters when June moved.'))+
     btn('refund',t('全员退宿，退款还没到','Everyone moves out'),'soft full')+
     info(t('还有 17 元待退。等到账后，编辑余额，选择实际收到钱的人。','A ¥17 refund is pending. Once received, edit the meter and identify the recipient.')));
   on('move',()=>sample('switch'));on('refund',()=>sample('refund'));
 }
 on('done',close);on('examples',examples);on('new',startPanel);on('backup',remember);
 on('load',()=>{$('file').value='';$('file').click();});
 on('file',async()=>{
   const f=$('file').files[0];if(!f)return;
   try{
     requireValue(f.size<512*1024,'size');
     let d;
     try{d=JSON.parse((await f.text()).replace(/^\ufeff/,''));}catch{throw Error('format');}
     const value=P.normalize(d);
     if(ask())install(value,d.sample===true?'custom':'');
   }catch(e){toast(error(e));}
 },'change');
 on('language',()=>{
   PowerWords.toggle();
   if(!replica&&(demo==='switch'||demo==='refund'))install(P.demo(en(),demo),demo);
   else render();
 });
 on('help',help);on('roommates',roommates);on('export',exports);on('addPayment',payments);on('renew',renew);
 on('compare',()=>compare(false));on('rules',()=>compare(true));
 on('convert',convert);on('addMeter',()=>settings(b.meters.length));on('topup',()=>deposit(0));
 for(const id of ['zero','two','thirty'])on(id,()=>{answer=id;quiz();});
 for(const key of ['nights','daily'])on(key,()=>{if(b.rule!==key)edit(n=>n.rule=key);});
 on('undo',()=>{
   if(!past.length)return;
   const previous=past.pop();
   ({s,dirty,focus,replica}=previous);b=s.book;answer='';render();
 });
 window.addEventListener('beforeunload',e=>{if(changed()){e.preventDefault();e.returnValue=true;}});
 let view=0;
 window.addEventListener('resize',()=>{cancelAnimationFrame(view);view=requestAnimationFrame(calendar);});
 install(P.demo(en()),'switch');
})();
